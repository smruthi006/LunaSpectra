import { ExternalLink, Globe2, ShieldAlert } from 'lucide-react';
import { useDatasetsQuery, useDatasetSummaryQuery } from '../api/queries';
import { Alert } from '../components/common/Alert';
import { Badge } from '../components/common/Badge';
import { Card } from '../components/common/Card';
import { ErrorState } from '../components/common/ErrorState';
import { LoadingSkeleton } from '../components/common/LoadingSkeleton';
import { PageHeader } from '../components/common/PageHeader';
import { SectionHeader } from '../components/common/SectionHeader';

export function DataSourcesPage() {
  const datasets = useDatasetsQuery();
  const summary = useDatasetSummaryQuery();

  const active = datasets.data?.items[0];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Data Sources & Attribution"
        description="Official provenance, dual-dataset separation (Mendeley CLASS vs. ISRO/ISSDC PRADAN derived maps), licensing terms, and scientific limitations."
        badge={<Badge tone="emerald">CC BY 4.0 + ISRO/ISSDC PRADAN Attribution</Badge>}
      />

      {datasets.isLoading || summary.isLoading ? (
        <LoadingSkeleton rows={4} label="Loading dataset provenance from backend" />
      ) : datasets.error || summary.error ? (
        <ErrorState
          error={datasets.error ?? summary.error}
          onRetry={() => {
            void datasets.refetch();
            void summary.refetch();
          }}
        />
      ) : null}

      <Card className="space-y-4">
        <SectionHeader
          title={active?.name ?? 'CLASS_CHANDRAYAAN2'}
          subtitle="Active Phase 1 real Chandrayaan-2 CLASS dataset metadata"
          actions={
            <div className="flex flex-wrap gap-2">
              <Badge tone="emerald">Origin: {active?.data_origin ?? 'mission'}</Badge>
              <Badge tone="cyan">{active?.license ?? 'CC BY 4.0'}</Badge>
            </div>
          }
        />

        <dl className="grid gap-4 text-xs sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="text-lunar-muted">DOI</dt>
            <dd className="mt-1 font-mono text-lunar-text">
              {active?.doi ?? '10.17632/6mmd96j5bg.1'}
            </dd>
          </div>
          <div>
            <dt className="text-lunar-muted">Contributor</dt>
            <dd className="mt-1 text-lunar-text">{active?.contributor ?? 'Shyama Narendranath'}</dd>
          </div>
          <div>
            <dt className="text-lunar-muted">Institution</dt>
            <dd className="mt-1 text-lunar-text">
              {active?.institution ?? 'Indian Space Research Organisation'}
            </dd>
          </div>
          <div>
            <dt className="text-lunar-muted">Version</dt>
            <dd className="mt-1 font-mono text-lunar-text">v{active?.version ?? '1'}</dd>
          </div>
          <div>
            <dt className="text-lunar-muted">Observation Scope</dt>
            <dd className="mt-1 font-mono text-lunar-text">
              {summary.data?.date_range.distinct_dates.join(', ') ?? '2019-11-18, 2020-05-29'} (
              {summary.data?.observation_count ?? 2} observations)
            </dd>
          </div>
          <div>
            <dt className="text-lunar-muted">Source URL</dt>
            <dd className="mt-1">
              <a
                href={active?.source_url ?? 'https://data.mendeley.com/datasets/6mmd96j5bg/1'}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-lunar-cyan hover:underline"
              >
                Mendeley Data Record
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </dd>
          </div>
        </dl>

        {active?.available_content_types ? (
          <div className="space-y-2 border-t border-lunar-border pt-3">
            <p className="text-xs font-medium text-lunar-muted">
              Available Measurement &amp; Content Types
            </p>
            <div className="flex flex-wrap gap-1.5">
              {active.available_content_types.map((ct) => (
                <Badge key={ct} tone="neutral">
                  {ct}
                </Badge>
              ))}
            </div>
          </div>
        ) : null}

        <div className="space-y-2 border-t border-lunar-border pt-3 text-xs text-lunar-muted">
          <p className="font-medium text-lunar-text">Discovered Formats (23 Files)</p>
          <p>
            <code>FITS</code> (.fits), <code>PHA_FITS</code> (.pha),{' '}
            <code>TXT_OGIP_SPECTRUM_TABLE</code>, <code>TXT_LINE_FLUX_TABLE</code>,{' '}
            <code>TXT_ABUNDANCE_SCRIPT</code>, <code>TXT_NUMERIC_TWO_COL</code>,{' '}
            <code>TEXT_README</code>, and <code>ZIP_ARCHIVE</code>.
          </p>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-3">
          <SectionHeader
            title="Required ISRO / ISSDC &amp; CC BY 4.0 Attribution"
            subtitle="Distinct separation between scientific mission data and student software"
          />
          <blockquote className="rounded-md border border-lunar-border bg-lunar-panel/60 p-3 text-xs italic text-lunar-text">
            &ldquo;We acknowledge the use of data from the Chandrayaan-II, second lunar mission of
            the Indian Space Research Organisation (ISRO), archived at the Indian Space Science Data
            Centre (ISSDC).&rdquo;
          </blockquote>
          <p className="text-xs leading-relaxed text-lunar-muted">
            Mendeley Data dataset <em>CLASS_CHANDRAYAAN2</em> (Shyama Narendranath, ISRO,{' '}
            <code>DOI: 10.17632/6mmd96j5bg.1</code>) is licensed under{' '}
            <strong className="text-lunar-text">CC BY 4.0</strong>. Student-authored application
            code in this repository is licensed separately under the{' '}
            <strong className="text-lunar-text">MIT License</strong>, which does not relicense ISRO
            or Mendeley scientific products.
          </p>
          <Alert tone="info">
            Note: Mendeley Data is a public research-paper dataset contributed by an ISRO scientist;
            it is <strong>not</strong> the official ISRO mission archive. Official archived
            Chandrayaan-2 mission products are distributed through ISRO&apos;s{' '}
            <a
              href="https://pradan.issdc.gov.in/pradan"
              target="_blank"
              rel="noreferrer"
              className="text-lunar-cyan underline"
            >
              ISSDC / PRADAN
            </a>{' '}
            portal.
          </Alert>
        </Card>

        <Card className="space-y-3">
          <SectionHeader
            title="PRADAN Derived GeoTIFF Maps (ISRO / ISSDC)"
            subtitle="Authenticated archive download — separate from Mendeley DOI 10.17632/6mmd96j5bg.1"
          />
          <div className="space-y-2 text-xs leading-relaxed text-lunar-muted">
            <p>
              <strong className="text-lunar-text">L2 Numeric Abundance Maps (V1):</strong> Al, Fe,
              Mg, Na and Si use single-band Float32 wt% GeoTIFFs (1000 columns by 2000 rows).
              Al/Fe/Mg/Si span 2021-04-01 to 2022-08-31; Na ends 2022-05-31 and uses a shifted
              native grid. Nodata 0.0 means unavailable, never zero abundance. Values are derived
              orbital estimates without per-pixel uncertainties or verified quality flags.
            </p>
            <p>
              <strong className="text-lunar-text">
                L2 Elemental Maps (v2, 2021-04 to 2023-05):
              </strong>{' '}
              <code>ch2_cla_l2_map_al_v2</code>, <code>ch2_cla_l2_map_fe_v2</code>,{' '}
              <code>ch2_cla_l2_map_mg_v2</code>, <code>ch2_cla_l2_map_na_v2</code>,{' '}
              <code>ch2_cla_l2_map_si_v2</code> (ISRO URSC CLASS DP team; 3000&times;3000 RGBA
              GeoTIFFs; no calcium map downloaded).
            </p>
            <p>
              <strong className="text-lunar-text">
                L1.5 Line Intensity Ratio Maps (v1, 2019-11 to 2024-07):
              </strong>{' '}
              <code>ch2_cla_l1-5_map_al-si_combined_v1</code> and{' '}
              <code>ch2_cla_l1-5_map_mg-al_combined_v1</code> (IIT Bombay Intertech winning team,
              2025 PDS4 citation; 1024&times;2048 Float32 GeoTIFFs).
            </p>
            <p>
              <strong className="text-lunar-text">Acquisition Metadata:</strong> Archive portal{' '}
              <code>https://pradan.issdc.gov.in/pradan/</code> · Download Date:{' '}
              <code>[PRADAN Download Date Placeholder — local data/raw/pradan_class/]</code>
            </p>
          </div>
          <div className="flex items-start gap-2.5 text-xs text-lunar-muted">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-lunar-amber" aria-hidden="true" />
            <p>
              <strong>No Raw-Data Redistribution:</strong> Raw PRADAN GeoTIFFs, PDS4 XML labels, and
              processed PNG/Parquet map layers are excluded from Git (<code>.gitignore</code>).
              Users reproduce processed layers locally from legitimately obtained PRADAN files.
            </p>
          </div>
          <div className="flex items-start gap-2.5 text-xs text-lunar-muted">
            <Globe2 className="mt-0.5 h-4 w-4 shrink-0 text-lunar-cyan" aria-hidden="true" />
            <p>
              <strong>Limitations:</strong> Mendeley observations remain un-geolocated; PRADAN L2 v2
              maps withhold scalar wt% LUTs (RGBA overlay only) and differ in grid resolution from
              L1.5 combined ratio maps.
            </p>
          </div>
        </Card>
      </div>

      <Card className="space-y-3">
        <SectionHeader
          title="NASA Scientific Visualization Studio — CGI Moon Kit (Base Visual Texture)"
          subtitle="Surface reference imagery used exclusively for 3D spherical visual context"
          actions={<Badge tone="neutral">LROC WAC Mosaic · 2048×1024</Badge>}
        />
        <div className="space-y-2 text-xs leading-relaxed text-lunar-muted">
          <p>
            The 3D Lunar Globe uses <code>lroc_color_2k.jpg</code> from the{' '}
            <a
              href="https://svs.gsfc.nasa.gov/4720/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-lunar-cyan hover:underline"
            >
              NASA Scientific Visualization Studio CGI Moon Kit (SVS ID 4720)
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
            , derived from NASA Lunar Reconnaissance Orbiter Camera (LROC) Wide Angle Camera data
            and centered on <code>0°</code> longitude for spherical 3D rendering.
          </p>
          <p>
            Use is solely for educational and informational visualization underneath genuine
            ISRO/ISSDC PRADAN Chandrayaan-2 CLASS overlays and does not imply endorsement by NASA or
            LRO instrument teams. Coordinate sampling always queries the backend PRADAN GeoTIFF
            rasters, never base texture RGB pixels.
          </p>
        </div>
      </Card>
    </div>
  );
}
