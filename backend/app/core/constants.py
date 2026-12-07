"""Canonical constants for the Phase 1 Chandrayaan-2 CLASS Mendeley dataset."""

from __future__ import annotations

DATASET_ID = "class_mendeley_v1"
DATASET_NAME = "CLASS_CHANDRAYAAN2"
DATASET_DOI = "10.17632/6mmd96j5bg.1"
DATASET_VERSION = "1"
DATASET_CONTRIBUTOR = "Shyama Narendranath"
DATASET_INSTITUTION = "Indian Space Research Organisation"
DATASET_LICENSE = "CC BY 4.0"
DATASET_SOURCE_URL = "https://data.mendeley.com/datasets/6mmd96j5bg/1"
DATASET_PUBLIC_API_FILES_URL = (
    "https://data.mendeley.com/public-api/datasets/6mmd96j5bg/files?folder_id=root&version=1"
)
DATASET_PUBLIC_API_META_URL = "https://data.mendeley.com/public-api/datasets/6mmd96j5bg?version=1"
DATA_ORIGIN_MISSION = "mission"

CLASS_CHANNEL_TO_KEV = 0.0135

ELEMENT_NAMES: dict[str, str] = {
    "O": "Oxygen",
    "Na": "Sodium",
    "Mg": "Magnesium",
    "Al": "Aluminium",
    "Si": "Silicon",
    "Ca": "Calcium",
    "Ti": "Titanium",
    "Fe": "Iron",
}

PRADAN_RASTER_DATASET_ID = "pradan_class_derived_maps"
PRADAN_RASTER_DATASET_NAME = "CHANDRAYAAN2_CLASS_PRADAN_DERIVED_MAPS"
PRADAN_MISSION = "Chandrayaan-2"
PRADAN_INSTRUMENT = "CLASS"
PRADAN_SOURCE_ARCHIVE = "ISRO Science Data Archive / PRADAN (ISSDC)"
PRADAN_SOURCE_URL = "https://pradan.issdc.gov.in/pradan/"
PRADAN_ACKNOWLEDGEMENT = (
    "We acknowledge the use of data from the Chandrayaan-II, second lunar mission of "
    "the Indian Space Research Organisation (ISRO), archived at the Indian Space "
    "Science Data Centre (ISSDC)."
)
PRADAN_PROCESSING_VERSION = "3d.1.0"
PRADAN_VALID_STATUSES = ("valid", "valid_with_warnings")
PRADAN_ALL_VALIDATION_STATUSES = ("valid", "valid_with_warnings", "invalid", "unsupported")

NUMERIC_ABUNDANCE_COLORMAP_NAME = "viridis"
RATIO_COLORMAP_NAME = "plasma"

# Observed CLASS L2 V1 boundary thresholds (product-specific caveats, never auto-invalid)
AL_UPPER_CAP_WT_PCT = 20.0
FE_LOWER_FLOOR_WT_PCT = 1.0
FE_UPPER_CAP_WT_PCT = 20.0
BOUNDARY_MATCH_EPSILON = 1e-4

REPRESENTATION_NUMERIC_ABUNDANCE = "numeric_scalar_wt_pct"
REPRESENTATION_RGBA_DISPLAY = "rgba_display_only"
REPRESENTATION_NUMERIC_RATIO = "numeric_line_intensity_ratio"
REPRESENTATION_UNKNOWN = "unknown"
