"""Reproducible Tier A exploratory analysis. Never deserialize executable models."""

from __future__ import annotations

import hashlib
import itertools
import json
import platform
import shutil
from dataclasses import asdict, dataclass
from importlib.metadata import version
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
import rasterio
import sklearn
from app.adapters.pradan_maps import PradanMapAdapter, sha256_file
from app.core.constants import PRADAN_ACKNOWLEDGEMENT
from PIL import Image
from sklearn.cluster import KMeans
from sklearn.decomposition import PCA
from sklearn.ensemble import IsolationForest
from sklearn.metrics import (
    adjusted_rand_score,
    calinski_harabasz_score,
    davies_bouldin_score,
    silhouette_score,
)
from sklearn.preprocessing import RobustScaler
from threadpoolctl import threadpool_limits

FEATURES = ["al_wt_pct", "fe_wt_pct", "mg_wt_pct", "si_wt_pct"]
ELEMENTS = ["Al", "Fe", "Mg", "Si"]
VERSION = "4.0.1"
LIMITATIONS = [
    "This is a mathematical grouping of derived abundance values, not a verified geological "
    "or mineral class.",
    "Anomaly ranking describes unusual multivariate composition relative to this dataset; "
    "it does not establish scientific importance or ground-truth validation.",
    "Derived orbital abundance estimates lack per-pixel uncertainties and verified quality flags.",
    "Al near 20 wt% and Fe near 1 or 20 wt% may reflect product boundaries; boundary pixels "
    "retain scores but are excluded from flagged candidates.",
    "Spatial autocorrelation and orbital-track selection bias remain; metrics are exploratory.",
    "O, Ca, Ti and minor elements are absent. Values are never normalized to 100%.",
]
COLORS = ["#38bdf8", "#f59e0b", "#a78bfa", "#34d399", "#fb7185", "#22d3ee", "#e879f9", "#a3e635"]


@dataclass(frozen=True)
class AnalysisConfig:
    seeds: tuple[int, ...] = (17, 29, 43)
    candidates: tuple[int, ...] = (2, 3, 4, 5, 6, 7, 8)
    n_init: int = 5
    max_iter: int = 300
    block_size: int = 64
    fit_max: int = 60000
    metric_max: int = 1200
    trees: int = 150
    threshold_percentile: float = 99.0

    def validate(self) -> None:
        if (
            len(set(self.seeds)) < 2
            or not self.candidates
            or min(self.candidates) < 2
            or max(self.candidates) > 8
            or self.block_size < 1
            or self.fit_max < 20
            or self.metric_max < 20
            or self.n_init < 1
            or self.max_iter < 1
            or self.trees < 1
            or not 90 <= self.threshold_percentile < 100
        ):
            raise ValueError("Invalid analysis configuration")


def write_json(path: Path, value: Any) -> None:
    path.write_text(
        json.dumps(value, sort_keys=True, indent=2, allow_nan=False) + "\n",
        encoding="utf-8",
        newline="\n",
    )


def build_tier_a(
    raw_dir: Path, output: Path
) -> tuple[pd.DataFrame, dict[str, Any], dict[str, Any]]:
    """Validate pairs and full native grids; preserve unchanged values in row-major order."""
    inspected = PradanMapAdapter(raw_dir).inspect_all()["products"]
    products = []
    arrays = []
    profile: dict[str, Any] = {}
    reference = None
    for element in ELEMENTS:
        product = next(
            (
                p
                for p in inspected
                if p["element"] == element
                and p["product_version"] == "v1"
                and p["validation_status"] in ("valid", "valid_with_warnings")
                and p["numeric_values_available"]
            ),
            None,
        )
        if product is None:
            raise ValueError(f"Missing validated numeric V1 product: {element}")
        with rasterio.open(product["resolved_tif_path"]) as src:
            grid = (
                src.shape,
                tuple(src.transform),
                str(src.crs),
                product["start_time"],
                product["end_time"],
            )
            if reference is not None and grid != reference:
                raise ValueError("Tier A requires identical native grid and observation period")
            if src.count != 1 or src.dtypes[0] != "float32" or src.nodata != 0.0:
                raise ValueError("Tier A expects single-band Float32 with nodata 0.0")
            reference = grid
            profile = dict(src.profile)
            arrays.append(src.read(1))
            products.append(
                {
                    k: product[k]
                    for k in (
                        "product_id",
                        "checksum_sha256",
                        "xml_checksum_sha256",
                        "grid_id",
                        "start_time",
                        "end_time",
                        "validation_warnings",
                    )
                }
            )
    valid = np.logical_and.reduce([np.isfinite(a) & (a != 0) for a in arrays])
    rows, cols = np.where(valid)
    if len(rows) < 40:
        raise ValueError("Insufficient valid pixels for spatial analysis")
    latlon = rasterio.transform.xy(profile["transform"], rows, cols, offset="center")
    frame = pd.DataFrame(
        {
            "pixel_id": rows * profile["width"] + cols,
            "row": rows,
            "column": cols,
            "latitude": latlon[1],
            "longitude": latlon[0],
        }
    )
    for feature, a, product in zip(FEATURES, arrays, products, strict=True):
        frame[feature] = a[valid]
        prefix = feature[:2]
        frame[f"{prefix}_product_id"] = product["product_id"]
        frame[f"{prefix}_observation_start"] = product["start_time"]
        frame[f"{prefix}_observation_end"] = product["end_time"]
    frame["al_boundary"] = np.isclose(frame.al_wt_pct, 20, atol=0.001, rtol=0)
    frame["fe_boundary"] = np.isclose(frame.fe_wt_pct, 1, atol=0.001, rtol=0) | np.isclose(
        frame.fe_wt_pct, 20, atol=0.001, rtol=0
    )
    frame["product_boundary"] = frame.al_boundary | frame.fe_boundary
    frame["valid"] = True
    frame["grid_id"] = products[0]["grid_id"]
    frame["data_tier"] = "tier_a"
    output.mkdir(parents=True, exist_ok=True)
    path = output / "tier_a_native_al_fe_mg_si.parquet"
    frame.to_parquet(path, index=False, compression="zstd")
    meta = {
        "tier": "tier_a",
        "features": FEATURES,
        "row_count": len(frame),
        "products": products,
        "grid_id": products[0]["grid_id"],
        "feature_table_sha256": sha256_file(path),
        "missing_values": frame[FEATURES].isna().sum().to_dict(),
        "ranges": {f: [float(frame[f].min()), float(frame[f].max())] for f in FEATURES},
        "excluded_counts_by_feature": {
            f: int((~np.isfinite(a) | (a == 0)).sum())
            for f, a in zip(FEATURES, arrays, strict=True)
        },
        "boundary_count": int(frame.product_boundary.sum()),
    }
    write_json(output / "feature_manifest.json", meta)
    return frame, meta, profile


def spatial_sample(blocks: np.ndarray, maximum: int, seed: int) -> np.ndarray:
    """Equal-block round-robin sampling; no dense block monopolizes the bounded sample."""
    rng = np.random.default_rng(seed)
    groups = [rng.permutation(np.flatnonzero(blocks == b)) for b in np.unique(blocks)]
    picked = []
    for depth in range(max(map(len, groups), default=0)):
        for group in groups:
            if depth < len(group):
                picked.append(int(group[depth]))
                if len(picked) == maximum:
                    return np.array(picked, dtype=int)
    return np.array(picked, dtype=int)


def robust_scores(x: np.ndarray) -> tuple[np.ndarray, dict[str, Any]]:
    median = np.median(x, axis=0)
    mad = np.median(np.abs(x - median), axis=0)
    iqr = np.percentile(x, 75, axis=0) - np.percentile(x, 25, axis=0)
    scale = np.where(mad > 1e-12, mad / 0.67448975, np.where(iqr > 1e-12, iqr / 1.349, 1.0))
    scores = np.abs((x - median) / scale)
    return scores, {
        "median": median.tolist(),
        "mad": mad.tolist(),
        "scale": scale.tolist(),
        "zero_mad_policy": "IQR/1.349 fallback, otherwise 1 wt% scale",
    }


def select_candidate(candidates: list[dict[str, Any]]) -> dict[str, Any]:
    """Fixed composite rule; tiny clusters and poor stability cannot silently win."""
    for c in candidates:
        c["eligible"] = c["min_fraction"] >= 0.01 and c["stability_mean_ari"] >= 0.75
        c["selection_score"] = (
            0.35 * ((c["silhouette"] + 1) / 2)
            + 0.20 / (1 + c["davies_bouldin"])
            + 0.20 * c["stability_mean_ari"]
            + 0.15 * c["balance"]
            + 0.10 * (8 - c["k"]) / 6
        )
    pool = [c for c in candidates if c["eligible"]] or candidates
    return max(pool, key=lambda c: (c["selection_score"], -c["k"]))


def analyze(frame: pd.DataFrame, config: AnalysisConfig) -> tuple[pd.DataFrame, dict[str, Any]]:
    config.validate()
    x = frame[FEATURES].to_numpy(dtype=np.float64)
    if not np.isfinite(x).all():
        raise ValueError("Analysis requires finite feature values")
    block_cols = int(frame.column.max()) // config.block_size + 1
    blocks = (
        frame.row.to_numpy() // config.block_size * block_cols
        + frame.column.to_numpy() // config.block_size
    )
    unique = np.unique(blocks)
    if len(unique) < 2:
        raise ValueError("At least two occupied spatial blocks required")
    heldout = unique[::5]
    fit_pool = np.flatnonzero(~np.isin(blocks, heldout))
    eval_pool = np.flatnonzero(np.isin(blocks, heldout))
    fit = fit_pool[spatial_sample(blocks[fit_pool], config.fit_max, config.seeds[0])]
    evaluate = eval_pool[spatial_sample(blocks[eval_pool], config.metric_max, config.seeds[0])]
    if len(evaluate) <= max(config.candidates) or len(fit) <= max(config.candidates):
        raise ValueError("Insufficient spatial fit/evaluation samples")
    scaler = RobustScaler().fit(x[fit])
    z = scaler.transform(x)
    candidates = []
    with threadpool_limits(limits=1):
        pca = PCA(svd_solver="full").fit(z)
        projection = pca.transform(z[evaluate])
        for k in config.candidates:
            seed_metrics = []
            assignments = []
            for seed in config.seeds:
                model = KMeans(
                    n_clusters=k,
                    n_init=config.n_init,
                    max_iter=config.max_iter,
                    random_state=seed,
                    algorithm="lloyd",
                ).fit(z[fit])
                labels = model.predict(z)
                sampled = labels[evaluate]
                if len(np.unique(sampled)) != k:
                    raise ValueError("Spatial evaluation sample omits a cluster; increase sample")
                sizes = np.bincount(labels, minlength=k)
                by_block = [len(np.unique(blocks[labels == c])) for c in range(k)]
                seed_metrics.append(
                    {
                        "seed": seed,
                        "inertia": float(model.inertia_),
                        "silhouette": float(silhouette_score(z[evaluate], sampled)),
                        "davies_bouldin": float(davies_bouldin_score(z[evaluate], sampled)),
                        "calinski_harabasz": float(calinski_harabasz_score(z[evaluate], sampled)),
                        "cluster_sizes": sizes.tolist(),
                        "occupied_blocks": by_block,
                        "n_iter": int(model.n_iter_),
                        "converged": bool(model.n_iter_ < config.max_iter),
                    }
                )
                assignments.append(sampled)
            aris = [
                float(adjusted_rand_score(a, b)) for a, b in itertools.combinations(assignments, 2)
            ]
            fractions = np.array([s["cluster_sizes"] for s in seed_metrics]) / len(x)
            candidates.append(
                {
                    "k": k,
                    "seed_metrics": seed_metrics,
                    **{
                        metric: float(np.mean([s[metric] for s in seed_metrics]))
                        for metric in ("silhouette", "davies_bouldin", "calinski_harabasz")
                    },
                    "min_fraction": float(fractions.min()),
                    "balance": float(
                        np.mean(-np.sum(fractions * np.log(fractions), axis=1) / np.log(k))
                    ),
                    "stability_mean_ari": float(np.mean(aris)),
                    "pairwise_ari": aris,
                }
            )
        selected = select_candidate(candidates)
        final = KMeans(
            n_clusters=selected["k"],
            n_init=config.n_init,
            max_iter=config.max_iter,
            random_state=config.seeds[0],
            algorithm="lloyd",
        ).fit(z[fit])
        labels = final.predict(z) + 1
        forest = IsolationForest(
            n_estimators=config.trees,
            max_samples=min(4096, len(fit)),
            contamination="auto",
            random_state=config.seeds[0],
            n_jobs=1,
        ).fit(z[fit])
        raw = -forest.score_samples(z)
    percentile = pd.Series(raw).rank(method="average", pct=True).to_numpy() * 100
    robust, robust_meta = robust_scores(x)
    result = frame.copy()
    result["block_id"] = blocks
    result["cluster_id"] = labels.astype(np.uint8)
    result["anomaly_score"] = raw
    result["anomaly_percentile"] = percentile
    result["anomaly_rank"] = (
        pd.Series(raw).rank(method="min", ascending=False).to_numpy().astype(int)
    )
    result["robust_score"] = np.sqrt(np.mean(robust**2, axis=1))
    for i, feature in enumerate(FEATURES):
        result[f"robust_{feature}"] = robust[:, i]
    result["flagged"] = (percentile >= config.threshold_percentile) & ~frame.product_boundary
    medians = np.median(x, axis=0)
    clusters = []
    for label in range(1, selected["k"] + 1):
        subset = x[labels == label]
        median = np.median(subset, axis=0)
        higher = [e for e, m, base in zip(ELEMENTS, median, medians, strict=True) if m > base]
        lower = [e for e, m, base in zip(ELEMENTS, median, medians, strict=True) if m < base]
        summary = (
            f"Cluster {label} has comparatively higher median {', '.join(higher) or 'none'} "
            f"and lower median {', '.join(lower) or 'none'} than the complete Tier A dataset."
        )
        clusters.append(
            {
                "cluster_id": label,
                "name": f"Cluster {label}",
                "color": COLORS[label - 1],
                "count": len(subset),
                "median": dict(zip(FEATURES, median.tolist(), strict=True)),
                "occupied_blocks": len(np.unique(blocks[labels == label])),
                "boundary_fraction": float(frame.product_boundary[labels == label].mean()),
                "summary": summary + " " + LIMITATIONS[0],
            }
        )
    loadings = pca.components_.tolist()
    pca_summaries = [
        f"PC{i + 1} is most strongly influenced by "
        + " and ".join(ELEMENTS[j] for j in np.argsort(np.abs(component))[-2:][::-1])
        + " in this run."
        for i, component in enumerate(pca.components_)
    ]
    metadata = {
        "config": asdict(config),
        "features": FEATURES,
        "tier": "tier_a",
        "algorithm": "KMeans + PCA + robust MAD + IsolationForest",
        "selected_k": selected["k"],
        "candidates": candidates,
        "clusters": clusters,
        "selection_rule": "0.35 silhouette[0,1] + 0.20/(1+DB) + 0.20 ARI + "
        "0.15 normalized size entropy + 0.10 simplicity; "
        "eligible minimum fraction >=1% and ARI>=0.75; tie: smaller k",
        "selection_fallback": not selected["eligible"],
        "preprocessing": {
            "scaler": "RobustScaler",
            "center": scaler.center_.tolist(),
            "scale": scaler.scale_.tolist(),
            "feature_order": FEATURES,
            "fit_scope": "spatially balanced fit blocks only",
            "clipping": False,
            "sum_normalization": False,
        },
        "spatial": {
            "strategy": "64-style native raster blocks; every fifth occupied block held out",
            "block_size": config.block_size,
            "occupied_blocks": len(unique),
            "fit_blocks": np.unique(blocks[fit]).tolist(),
            "evaluation_blocks": heldout.tolist(),
            "sampling": "equal-block round-robin seeded permutation",
            "fit_count": len(fit),
            "evaluation_count": len(evaluate),
            "metric_max": config.metric_max,
            "seed": config.seeds[0],
            "block_summaries": [
                {
                    "block_id": int(b),
                    "count": int((blocks == b).sum()),
                    "median_anomaly_score": float(np.median(raw[blocks == b])),
                }
                for b in unique
            ],
        },
        "pca": {
            "loadings": loadings,
            "explained_variance_ratio": pca.explained_variance_ratio_.tolist(),
            "cumulative_variance": np.cumsum(pca.explained_variance_ratio_).tolist(),
            "feature_order": FEATURES,
            "fit_scope": "complete scaled Tier A",
            "preprocessing_reference": "preprocessing",
            "summaries": pca_summaries,
            "sample": [
                {
                    "pixel_id": int(frame.pixel_id.iloc[idx]),
                    "pc1": float(pc[0]),
                    "pc2": float(pc[1]),
                    "cluster_id": int(labels[idx]),
                }
                for idx, pc in zip(evaluate, projection, strict=True)
            ],
        },
        "anomaly": {
            "method": "IsolationForest",
            "score": "negative score_samples; higher is more unusual",
            "threshold_percentile": config.threshold_percentile,
            "contamination": "auto; ranking threshold is not a known anomaly rate",
            "trees": config.trees,
            "max_samples": min(4096, len(fit)),
            "seed": config.seeds[0],
            "flagged_count": int(result.flagged.sum()),
            "boundary_excluded_count": int(
                ((percentile >= config.threshold_percentile) & frame.product_boundary).sum()
            ),
            "robust_baseline": robust_meta,
        },
        "dataset_medians": dict(zip(FEATURES, medians.tolist(), strict=True)),
        "limitations": LIMITATIONS,
        "acknowledgement": PRADAN_ACKNOWLEDGEMENT,
    }
    return result, metadata


def write_artifacts(
    output: Path, frame: pd.DataFrame, profile: dict[str, Any], metadata: dict[str, Any]
) -> list[dict[str, Any]]:
    output.mkdir(parents=True, exist_ok=True)
    frame.to_parquet(output / "assignments.parquet", index=False, compression="zstd")
    shape = (profile["height"], profile["width"])
    rows, cols = frame.row.to_numpy(), frame.column.to_numpy()
    for name, column, dtype, nodata in (
        ("clusters", "cluster_id", "uint8", 0),
        ("anomalies", "anomaly_score", "float32", -9999),
    ):
        values = np.full(shape, nodata, dtype=dtype)
        values[rows, cols] = frame[column].to_numpy()
        raster_profile = {
            **profile,
            "driver": "GTiff",
            "count": 1,
            "dtype": dtype,
            "nodata": nodata,
            "compress": "deflate",
        }
        with rasterio.open(output / f"{name}.tif", "w", **raster_profile) as dst:
            dst.write(values, 1)
        rgba = np.zeros((*shape, 4), dtype=np.uint8)
        if name == "clusters":
            for cluster in metadata["clusters"]:
                color = tuple(bytes.fromhex(cluster["color"][1:]))
                rgba[values == cluster["cluster_id"]] = (*color, 255)
        else:
            flagged = frame.flagged.to_numpy()
            rgba[rows[flagged], cols[flagged]] = (251, 113, 133, 255)
        Image.fromarray(rgba).save(output / f"{name}.png", optimize=True)
    write_json(
        output / "legend.json",
        {
            "clusters": metadata["clusters"],
            "anomaly": {
                "color": "#fb7185",
                "label": "Compositionally unusual relative to this dataset",
                "threshold_percentile": metadata["anomaly"]["threshold_percentile"],
                "boundary_policy": "Boundary pixels withheld from flags",
            },
        },
    )
    write_json(output / "preprocessing.json", metadata["preprocessing"])
    write_json(output / "pca.json", metadata["pca"])
    return [
        {
            "type": p.stem,
            "relative_path": p.name,
            "sha256": sha256_file(p),
            "width": shape[1] if p.suffix in (".tif", ".png") else None,
            "height": shape[0] if p.suffix in (".tif", ".png") else None,
        }
        for p in sorted(output.iterdir())
        if p.name != "run.json"
    ]


def run_analysis(raw_dir: Path, output: Path, config: AnalysisConfig) -> dict[str, Any]:
    config.validate()
    frame, manifest, profile = build_tier_a(raw_dir, output)
    versions = {
        "python": platform.python_version(),
        "sklearn": sklearn.__version__,
        "numpy": np.__version__,
        "pandas": pd.__version__,
        "rasterio": rasterio.__version__,
        **{name: version(name) for name in ("scipy", "pyarrow", "Pillow", "threadpoolctl")},
    }
    identity = {
        "pipeline_version": VERSION,
        "config": asdict(config),
        "feature_manifest": manifest,
        "software": versions,
    }
    run_id = (
        "tier-a-" + hashlib.sha256(json.dumps(identity, sort_keys=True).encode()).hexdigest()[:20]
    )
    print(f"Analyzing {len(frame):,} Tier A pixels: {run_id}", flush=True)
    assignments, metadata = analyze(frame, config)
    bounds = rasterio.transform.array_bounds(
        profile["height"], profile["width"], profile["transform"]
    )
    metadata.update(identity)
    metadata.update(
        {
            "run_id": run_id,
            "status": "complete",
            "row_count": len(frame),
            "bounds": dict(zip(("west", "south", "east", "north"), bounds, strict=True)),
            "shape": [profile["height"], profile["width"]],
            "transform": list(profile["transform"]),
            "crs": str(profile["crs"]),
            "tier_b_status": "Deferred: explicit Na alignment and epoch sensitivity study required",
        }
    )
    run_dir = output / run_id
    run_dir.mkdir(parents=True, exist_ok=True)
    for name in ("tier_a_native_al_fe_mg_si.parquet", "feature_manifest.json"):
        shutil.copyfile(output / name, run_dir / name)
    metadata["artifacts"] = write_artifacts(run_dir, assignments, profile, metadata)
    write_json(run_dir / "run.json", metadata)
    return metadata
