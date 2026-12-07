import type { ReactNode } from 'react';
import {
  Document,
  Page,
  View,
  Text,
  Svg,
  Path,
  Polyline,
  Rect,
  Line,
  Text as PdfText,
  Image,
  Link,
  StyleSheet,
} from '@react-pdf/renderer';
import {
  compositionRows,
  type LocationReport,
  type ReportSample,
  type ReportVisualization,
} from './reportModel';

const C = {
  navy: '#0f1626',
  ink: '#26344b',
  grey: '#526075',
  pale: '#f1f5f9',
  line: '#dbe3ed',
  cyan: '#0891b2',
  violet: '#6366f1',
  amber: '#92400e',
  warning: '#fffbeb',
  white: '#ffffff',
};
const S = StyleSheet.create({
  page: {
    paddingTop: 66,
    paddingBottom: 58,
    paddingHorizontal: 42,
    fontFamily: 'Helvetica',
    fontSize: 9,
    color: C.ink,
    lineHeight: 1.4,
  },
  header: {
    position: 'absolute',
    top: 22,
    left: 42,
    right: 42,
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: C.line,
    paddingBottom: 9,
  },
  footer: {
    position: 'absolute',
    bottom: 20,
    left: 42,
    right: 42,
    borderTopWidth: 1,
    borderTopColor: C.line,
    paddingTop: 6,
    fontSize: 6.5,
    color: C.grey,
  },
  footerRow: { flexDirection: 'row', justifyContent: 'space-between' },
  h1: {
    fontSize: 27,
    fontFamily: 'Helvetica-Bold',
    color: C.navy,
    lineHeight: 1.15,
    marginBottom: 12,
  },
  h2: { fontSize: 17, fontFamily: 'Helvetica-Bold', color: C.navy, marginBottom: 12 },
  h3: { fontSize: 11, fontFamily: 'Helvetica-Bold', color: C.navy, marginBottom: 6 },
  body: { marginBottom: 8 },
  small: { fontSize: 7.5, color: C.grey, lineHeight: 1.4 },
  card: { padding: 12, borderWidth: 1, borderColor: C.line, borderRadius: 5, marginBottom: 12 },
  callout: {
    padding: 10,
    backgroundColor: C.pale,
    borderLeftWidth: 3,
    borderLeftColor: C.cyan,
    marginBottom: 10,
  },
  warning: {
    padding: 9,
    backgroundColor: C.warning,
    borderLeftWidth: 3,
    borderLeftColor: '#d97706',
    color: C.amber,
    fontSize: 8,
    marginBottom: 8,
  },
  row: { flexDirection: 'row' },
  column: { width: '50%', paddingRight: 10 },
  table: { marginBottom: 10, borderWidth: 1, borderColor: C.line },
  tableRow: { flexDirection: 'row', borderBottomWidth: 0.5, borderBottomColor: C.line },
  cell: { flex: 1, padding: 6, fontSize: 8 },
  label: { fontSize: 7, color: C.grey, textTransform: 'uppercase', marginBottom: 4 },
  mono: { fontFamily: 'Courier', fontSize: 7, color: C.grey },
  badge: { fontSize: 8, color: C.cyan, fontFamily: 'Helvetica-Bold', marginBottom: 8 },
});

// Built-in PDF fonts are used offline; punctuation is normalized without changing values.
function text(value: unknown): string {
  const raw =
    typeof value === 'string'
      ? value
      : value === null || value === undefined
        ? 'Unavailable'
        : JSON.stringify(value);
  return raw
    .replace(/[–—]/g, '-')
    .replace(/≥/g, '>=')
    .replace(/≤/g, '<=')
    .replace(/×/g, 'x')
    .replace(/→/g, 'to')
    .replace(/°/g, ' deg')
    .replace(/…/g, '...')
    .replace(/[^\x20-\x7e\n]/g, ' ');
}
function number(value: number | null | undefined, digits = 2) {
  return value == null ? 'Unavailable' : value.toFixed(digits);
}
function period(sample: ReportSample) {
  return `${sample.observation_start?.slice(0, 10) ?? 'Not supplied'} to ${sample.observation_end?.slice(0, 10) ?? 'not supplied'}`;
}
function Logo({ small = false }: { small?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Svg width={small ? 21 : 38} height={small ? 21 : 38} viewBox="0 0 44 52">
        <Path d="M31 5A21 21 0 1 0 31 47A16 21 0 0 1 31 5Z" fill="#22d3ee" />
        <Polyline
          points="7,31 14,24 20,28 26,14 32,20 39,10"
          fill="none"
          stroke={C.violet}
          strokeWidth={2.5}
        />
      </Svg>
      <View style={{ marginLeft: 7 }}>
        <Text style={{ fontFamily: 'Helvetica-Bold', fontSize: small ? 11 : 22, color: C.navy }}>
          LunaSpectra
        </Text>
        {!small && (
          <Text style={{ fontSize: 7, color: C.grey }}>EXPLORE THE MOON THROUGH DATA</Text>
        )}
      </View>
    </View>
  );
}
function Para({ children }: { children: ReactNode }) {
  return <Text style={S.body}>{children}</Text>;
}
function Heading({ children }: { children: ReactNode }) {
  return <Text style={S.h3}>{children}</Text>;
}
function Table({
  headers,
  rows,
  compact = false,
}: {
  headers: string[];
  rows: string[][];
  compact?: boolean;
}) {
  return (
    <View style={S.table}>
      <View style={[S.tableRow, { backgroundColor: C.navy }]} fixed={false}>
        {headers.map((h, i) => (
          <Text
            key={i}
            style={[
              S.cell,
              { color: C.white, fontFamily: 'Helvetica-Bold' },
              compact ? { padding: 4, fontSize: 7.2, lineHeight: 1.2 } : {},
            ]}
          >
            {text(h)}
          </Text>
        ))}
      </View>
      {rows.map((row, i) => (
        <View
          key={i}
          wrap={false}
          style={[S.tableRow, { backgroundColor: i % 2 ? C.pale : C.white }]}
        >
          {row.map((value, col) => (
            <Text
              key={col}
              style={[S.cell, compact ? { padding: 4, fontSize: 7.2, lineHeight: 1.2 } : {}]}
            >
              {text(value)}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}
function CompositionChart({ report }: { report: LocationReport }) {
  const rows = compositionRows(report),
    maximum = Math.max(5, Math.ceil(Math.max(0, ...rows.map((r) => r.value)) / 5) * 5);
  return (
    <View wrap={false} style={S.card}>
      <Heading>Available V1 elemental estimates (wt%)</Heading>
      {rows.length ? (
        <Svg
          viewBox={`0 0 500 ${rows.length * 32 + 36}`}
          width="100%"
          height={rows.length * 24 + 32}
        >
          <Line
            x1={42}
            x2={435}
            y1={rows.length * 32 + 8}
            y2={rows.length * 32 + 8}
            stroke={C.line}
          />
          {rows.map((row, i) => (
            <Rect
              key={`${row.label}-bar`}
              x={42}
              y={i * 32 + 5}
              width={(row.value / maximum) * 393}
              height={18}
              fill={row.boundary_warning ? '#d97706' : C.cyan}
            />
          ))}
          {rows.map((row, i) => (
            <PdfText
              key={`${row.label}-label`}
              x={0}
              y={i * 32 + 19}
              style={{ fontSize: 11 }}
              fill={C.ink}
            >
              {row.label}
              {row.boundary_warning ? '*' : ''}
            </PdfText>
          ))}
          {rows.map((row, i) => (
            <PdfText
              key={`${row.label}-value`}
              x={447}
              y={i * 32 + 19}
              style={{ fontSize: 10 }}
              fill={C.ink}
            >
              {row.value.toFixed(2)}
            </PdfText>
          ))}
          <PdfText x={42} y={rows.length * 32 + 26} style={{ fontSize: 9 }} fill={C.grey}>
            0
          </PdfText>
          <PdfText x={400} y={rows.length * 32 + 26} style={{ fontSize: 9 }} fill={C.grey}>
            {maximum} wt%
          </PdfText>
        </Svg>
      ) : (
        <Para>No numeric V1 values are available for the requested section.</Para>
      )}
      <Text style={S.small}>
        Source: native CLASS V1 Float32 samples. Cyan: available estimate; amber/*: product-boundary
        warning. Missing values are absent, never zero. Bars are not normalized to 100%.
      </Text>
    </View>
  );
}
function Composition({ report }: { report: LocationReport }) {
  return (
    <>
      <CompositionChart report={report} />
      <Table
        compact={report.request.report_type === 'technical'}
        headers={
          report.request.report_type === 'technical'
            ? [
                'Element / availability',
                'Estimate wt%',
                'Dataset median',
                'Source range wt%',
                'V1 observation period',
              ]
            : ['Element / availability', 'Estimate', 'V1 observation period']
        }
        rows={report.abundance_profile.map((s) => [
          s.label + (s.valid ? '' : ` - ${s.status}`),
          s.valid ? `${number(s.value)} wt%${s.boundary_warning ? ' *' : ''}` : 'Unavailable',
          ...(report.request.report_type === 'technical'
            ? [number(s.dataset_median), `${number(s.source_min)} to ${number(s.source_max)}`]
            : []),
          period(s),
        ])}
      />
      {report.abundance_profile
        .filter((s) => s.boundary_warning)
        .map((s) => (
          <Text key={s.label} style={S.warning}>
            {text(s.boundary_warning)}
          </Text>
        ))}
      <Para>
        wt% expresses parts by mass per 100 parts of material. The listed elements are incomplete
        and are not expected to sum to 100%. Oxygen, calcium, titanium and other constituents may be
        absent.
      </Para>
      <Para>
        Missing elements: {report.missing_elements.join(', ') || 'none at this coordinate'}. Na uses
        its own shifted grid and shorter observation period.
      </Para>
      {report.abundance_profile.map((s) => (
        <Text key={s.label} style={S.small}>
          {text(s.interpretation)}
        </Text>
      ))}
    </>
  );
}
function Interpretation({ report }: { report: LocationReport }) {
  return (
    <View style={S.row}>
      <View style={S.column}>
        <Heading>What these results indicate</Heading>
        <Para>
          Available derived values and coverage at the selected coordinate. Valid ratios compare
          X-ray line intensities.
        </Para>
        <Para>{text(report.cluster_summary)}</Para>
        <Para>{text(report.anomaly_summary)}</Para>
      </View>
      <View style={S.column}>
        <Heading>What these results do not establish</Heading>
        <Para>
          Mineral or rock-type confirmation, resource discovery, complete composition, in-situ
          validation, per-pixel uncertainty or geological ground truth.
        </Para>
        <Para>
          Internal unsupervised metrics describe mathematical patterns; they do not establish
          scientific importance.
        </Para>
      </View>
    </View>
  );
}
function Analysis({ report }: { report: LocationReport }) {
  const a = report.analysis_result;
  if (!a)
    return (
      <Para>
        No coordinate-level ML result is included or available. Other report evidence remains
        usable.
      </Para>
    );
  const features = a.features;
  return (
    <>
      <View style={S.callout}>
        <Heading>
          {a.cluster_id === null
            ? 'No cluster assignment available'
            : `Cluster ${a.cluster_id} - mathematical grouping`}
        </Heading>
        <Para>{text(a.cluster_summary)}</Para>
        <Text style={S.small}>
          {text(a.run_id)} | {text(a.tier)} | {text(a.scaling)} | selected k={a.selected_k}
        </Text>
      </View>
      <Table
        headers={['Anomaly method', 'Score / percentile', 'Rank / flag']}
        rows={[
          [
            a.anomaly_method,
            `${number(a.anomaly_score, 5)} / ${number(a.anomaly_percentile, 1)}`,
            `${a.anomaly_rank ?? 'Unavailable'} / ${a.flagged ? 'Flagged candidate' : 'Not flagged'}`,
          ],
        ]}
      />
      <Para>{text(a.anomaly_summary)}</Para>
      <Para>
        Ranking threshold: percentile &gt;= {number(a.threshold_percentile, 1)}. Boundary-withheld:{' '}
        {a.boundary_withheld ? 'yes' : 'no'}. Product boundary present:{' '}
        {a.product_boundary ? 'yes' : 'no'}. No known anomaly prevalence is assumed.
      </Para>
      <Heading>Native Tier A profile comparison (wt%)</Heading>
      <Table
        headers={['Feature', 'Selected value', 'Cluster median', 'Dataset median']}
        rows={features.map((f) => [
          f.replace('_wt_pct', ''),
          number(a.selected_values?.[f]),
          number(a.cluster_medians[f]),
          number(a.dataset_medians[f]),
        ])}
      />
      <Text style={S.small}>
        Source: recorded Tier A run medians and native sampled values. Columns compare raw wt%,
        without normalization. No abundance percentile is inferred.
      </Text>
      <Para>
        Cluster size: {a.cluster_size?.toLocaleString('en-US') ?? 'Unavailable'} pixels of{' '}
        {a.row_count.toLocaleString('en-US')}. Run registered {text(a.created_at)}.
      </Para>
      {a.pca_coordinate ? (
        <Para>
          Recorded sampled PCA coordinate: PC1 {number(a.pca_coordinate.pc1, 3)}, PC2{' '}
          {number(a.pca_coordinate.pc2, 3)}.
        </Para>
      ) : (
        <Para>
          This coordinate is not present in the recorded PCA projection sample; no PCA position is
          fabricated.
        </Para>
      )}
      <Text style={S.warning}>
        Exploratory analysis without geological ground truth, per-pixel uncertainty or verified
        quality flags.
      </Text>
    </>
  );
}
function Provenance({ report }: { report: LocationReport }) {
  return (
    <>
      <Para>
        Mission/instrument: Chandrayaan-2 CLASS. Archive: ISRO / ISSDC PRADAN. Source SHA-256 values
        below identify the numeric or visual products actually sampled. Full XML checksums and
        resolution metadata are retained in the companion evidence JSON.
      </Para>
      <Table
        compact
        headers={[
          'Product / level / version',
          'Observation window / native grid',
          'Source SHA-256',
        ]}
        rows={report.product_provenance.map((product) => [
          `${text(product.product_id)}\n${text(product.processing_level)} / ${text(product.version)}`,
          `${text(product.observation_start).slice(0, 10)} to ${text(product.observation_end).slice(0, 10)}\n${text(product.grid_id)}`,
          text(product.checksum_sha256),
        ])}
      />
      <Text style={S.small}>
        V1: native numeric Float32 wt%; V2: visual-only RGBA; L1.5: dimensionless line-intensity
        ratios. Na uses its own shifted transform. A grid fingerprint is not an Earth datum.
      </Text>
    </>
  );
}

export interface LocationReportDocumentProps {
  report: LocationReport;
  evidenceHash: string;
  explorerUrl: string;
  qrDataUrl?: string;
  visualization?: ReportVisualization;
}
export function LocationReportDocument({
  report,
  evidenceHash,
  explorerUrl,
  qrDataUrl,
  visualization,
}: LocationReportDocumentProps) {
  const technical = report.request.report_type === 'technical';
  const a = report.analysis_result;
  const pca = report.pca_summary;
  const ratios = report.ratio_profile.filter((r) => r.valid && r.value !== null);
  const metrics = Array.isArray(report.model_provenance?.candidates)
    ? (report.model_provenance.candidates as Record<string, unknown>[])
    : [];
  const artifacts = Array.isArray(report.model_provenance?.artifacts)
    ? (report.model_provenance.artifacts as Record<string, unknown>[])
    : [];
  const pcaRatios = Array.isArray(pca.explained_variance_ratio)
    ? (pca.explained_variance_ratio as number[])
    : [];
  const WrapPage = ({ title, children }: { title: string; children: ReactNode }) => (
    <Page size="A4" style={S.page}>
      <View fixed style={S.header}>
        <Logo small />
        <Text style={S.small}>
          {technical ? 'TECHNICAL REPORT' : 'SUMMARY REPORT'} | {text(title)}
        </Text>
      </View>
      <Text style={S.h2}>{text(title)}</Text>
      {children}
      <View fixed style={[S.footer, { height: 32 }]}>
        <Text style={{ position: 'absolute', top: 5, left: 0 }}>
          LunaSpectra - Educational scientific visualization
        </Text>
        <Text
          style={{ position: 'absolute', top: 5, right: 0 }}
          render={({ pageNumber, totalPages }) => `Page ${pageNumber} / ${totalPages}`}
        />
        <Text style={{ position: 'absolute', top: 17, left: 0 }}>
          {text(report.report_id)} | Evidence JSON SHA-256: {evidenceHash.slice(0, 16)}...
        </Text>
      </View>
    </Page>
  );
  return (
    <Document
      title={text(report.request.title)}
      author="LunaSpectra"
      subject="Educational lunar location evidence"
      creator="LunaSpectra reports 5.0.0"
      producer="LunaSpectra / React PDF"
      creationDate={new Date(report.generated_at_utc)}
      modificationDate={new Date(report.generated_at_utc)}
      language="en"
    >
      <WrapPage title="Lunar Location Analysis Report">
        <View style={{ marginVertical: 15 }}>
          <Logo />
        </View>
        <Text style={S.badge}>EDUCATIONAL USE | EXPLORATORY ANALYSIS</Text>
        <Text style={S.h1}>{text(report.request.title)}</Text>
        <Para>{text(report.coordinate_display)}</Para>
        {!visualization && (
          <View style={[S.card, { backgroundColor: C.navy, padding: 18, marginTop: 8 }]}>
            <Text style={{ color: '#67e8f9', fontSize: 8 }}>SELECTED LUNAR LOCATION</Text>
            <Text style={{ color: C.white, fontSize: 25, marginVertical: 9 }}>
              {text(report.coordinate_display)}
            </Text>
            <Text style={{ color: '#cbd5e1', fontSize: 8 }}>
              {text(report.coordinate.convention)}
            </Text>
          </View>
        )}
        {visualization && (
          <View wrap={false} style={{ marginBottom: 10 }}>
            <Image
              src={visualization.dataUrl}
              style={{ width: '100%', height: 155, objectFit: 'contain' }}
            />
            <Text style={S.small}>
              {text(visualization.caption)} Numeric evidence comes from backend source samples, not
              image colours.
            </Text>
          </View>
        )}
        <Heading>Executive summary</Heading>
        <Para>{text(report.executive_summary)}</Para>
        <View style={S.row}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={S.small}>Report ID: {text(report.report_id)}</Text>
            <Text style={S.small}>Generated (UTC): {text(report.generated_at_utc)}</Text>
            <Text style={S.small}>
              Selected run: {text(a?.run_id ?? report.request.analysis_run_id ?? 'None')}
            </Text>
            <Link src={explorerUrl} style={{ color: C.cyan, fontSize: 8, marginTop: 8 }}>
              Open this coordinate in LunaSpectra Explorer
            </Link>
          </View>
          {qrDataUrl && <Image src={qrDataUrl} style={{ width: 64, height: 64 }} />}
        </View>
        <Text style={[S.small, { marginTop: 12 }]}>
          Original student-project branding. Mission and imagery acknowledgements do not imply
          endorsement. A coordinate card is used when a current-view image is not supplied.
        </Text>
      </WrapPage>
      <WrapPage title="Location overview and elemental composition">
        <Para>
          Location: {text(report.coordinate_display)}. {text(report.coordinate.convention)}.
        </Para>
        <Para>
          Available numeric V1 elements: {text(report.data_availability.abundances)} / 5. Valid
          ratios: {text(report.data_availability.ratios)}. Coordinate analysis:{' '}
          {report.data_availability.analysis ? 'available' : 'unavailable or not requested'}.
        </Para>
        {report.request.include_abundances ? (
          <Composition report={report} />
        ) : (
          <Para>The elemental-abundance section was not requested.</Para>
        )}
      </WrapPage>
      {technical && (
        <WrapPage title="Ratios, visual coverage and interpretation">
          {report.request.include_ratios && (
            <>
              <Heading>Line-intensity ratios (dimensionless)</Heading>
              {ratios.length ? (
                <Table
                  headers={['Ratio', 'Value', 'Observation period']}
                  rows={ratios.map((s) => [s.label, number(s.value, 3), period(s)])}
                />
              ) : (
                <Para>No valid numeric ratio is available at this coordinate.</Para>
              )}
              {ratios.map((s) => (
                <View key={s.label}>
                  <Para>{text(s.interpretation)}</Para>
                  {s.auxiliary_band_warning && (
                    <Text style={S.warning}>{text(s.auxiliary_band_warning)}</Text>
                  )}
                </View>
              ))}
            </>
          )}
          <Heading>V2 visual-only coverage</Heading>
          <Table
            headers={['Product / version', 'Coverage', 'Observation period']}
            rows={report.visual_product_coverage.map((s) => [
              s.label + ' ' + (s.version ?? ''),
              s.in_coverage ? 'Visual coverage; no scalar value' : 'Unavailable',
              period(s),
            ])}
          />
          <Para>
            V2 RGB colours are never converted to wt% and no V2-minus-V1 numeric difference is
            computed.
          </Para>
          <Interpretation report={report} />
        </WrapPage>
      )}
      <WrapPage title="Exploratory cluster and anomaly analysis">
        {report.request.include_analysis && report.request.analysis_run_id ? (
          <Analysis report={report} />
        ) : (
          <Para>No analysis run was selected for this report.</Para>
        )}
        {!technical && report.request.include_ratios && (
          <>
            <Heading>Available line-intensity ratios</Heading>
            {ratios.length ? (
              <Table
                headers={['Ratio', 'Dimensionless value', 'Interpretation']}
                rows={ratios.map((s) => [s.label, number(s.value, 3), s.interpretation])}
              />
            ) : (
              <Para>No valid line-intensity ratio is available at this coordinate.</Para>
            )}
          </>
        )}
      </WrapPage>
      {technical && report.request.include_methodology && (
        <WrapPage title="Methodology, PCA and model selection">
          {Object.entries(report.methodology).map(([key, value]) => (
            <Para key={key}>
              {key.replaceAll('_', ' ')}: {text(value)}
            </Para>
          ))}
          {a && (
            <>
              <View style={S.row}>
                <View style={S.column}>
                  <Heading>Recorded model parameters</Heading>
                  <Table
                    compact
                    headers={['Parameter', 'Recorded value']}
                    rows={Object.entries(a.parameters).map(([key, value]) => [key, text(value)])}
                  />
                </View>
                <View style={S.column}>
                  <Heading>Spatially responsible sampling</Heading>
                  <Table
                    compact
                    headers={['Property', 'Recorded value']}
                    rows={Object.entries(a.spatial_sampling).map(([key, value]) => [
                      key,
                      text(value),
                    ])}
                  />
                </View>
              </View>
              <Text style={S.small}>
                Recorded software: {text(report.model_provenance?.software)}. Preprocessing:{' '}
                {text(report.model_provenance?.preprocessing)}
              </Text>
              <Heading>PCA explained variance</Heading>
              <Para>
                {pcaRatios.map((v, i) => `PC${i + 1}: ${(v * 100).toFixed(2)}%`).join(' | ')}
              </Para>
              <Heading>Candidate k metrics</Heading>
              <Table
                compact
                headers={['k', 'Silhouette', 'Davies-Bouldin', 'Calinski-Harabasz', 'Mean ARI']}
                rows={metrics.map((c) => [
                  text(c.k),
                  number(typeof c.silhouette === 'number' ? c.silhouette : null, 3),
                  number(typeof c.davies_bouldin === 'number' ? c.davies_bouldin : null, 3),
                  number(typeof c.calinski_harabasz === 'number' ? c.calinski_harabasz : null, 1),
                  number(typeof c.stability_mean_ari === 'number' ? c.stability_mean_ari : null, 3),
                ])}
              />
            </>
          )}
        </WrapPage>
      )}
      {technical && (
        <WrapPage title="Source-product provenance">
          <Provenance report={report} />
        </WrapPage>
      )}
      <WrapPage title="Interpretation limits, sources and acknowledgements">
        {!technical && <Interpretation report={report} />}
        <Heading>Contextual scientific limitations</Heading>
        {report.limitations.map((limitation, i) => (
          <Text key={i} style={[S.body, { fontSize: 8 }]}>
            {text(limitation)}
          </Text>
        ))}
        <Heading>Sources and acknowledgements</Heading>
        {report.acknowledgements.map((ack, i) => (
          <Text key={i} style={[S.body, { fontSize: 8 }]}>
            {text(ack)}
          </Text>
        ))}
        {report.request.include_methodology && !technical && (
          <Text style={S.small}>
            {text(report.methodology.sampling)} V1 is numeric; V2 is visual-only. ML uses the
            recorded Tier A configuration and spatial sampling, not supervised geological labels.
          </Text>
        )}
        <Heading>Evidence integrity</Heading>
        <Text style={S.small}>Companion evidence JSON SHA-256 (full file):</Text>
        <Text style={S.mono}>{evidenceHash}</Text>
        <Para>
          The PDF's final hash is calculated after generation and supplied in the separate checksum
          file. It is not embedded in this PDF.
        </Para>
        <Link src={explorerUrl} style={{ color: C.cyan, fontSize: 7 }}>
          {explorerUrl}
        </Link>
        {technical && (
          <>
            <Heading>Glossary</Heading>
            {Object.entries(report.glossary).map(([term, definition]) => (
              <Text key={term} style={S.small}>
                {term}: {text(definition)}
              </Text>
            ))}
          </>
        )}
      </WrapPage>
      {technical && report.request.include_technical_appendix && (
        <WrapPage title="Technical appendix and evidence manifest">
          <Table
            compact
            headers={['Evidence field', 'Value']}
            rows={[
              [
                'Report / schema version',
                `${report.report_data_version} / ${report.schema_version}`,
              ],
              ['Report ID', report.report_id],
              ['Coordinate', report.coordinate_display],
              ['Analysis run', a?.run_id ?? 'None'],
            ]}
          />
          <Text style={S.small}>Evidence JSON SHA-256 (full file):</Text>
          <Text style={S.mono}>{evidenceHash}</Text>
          <Text style={S.small}>Factual payload fingerprint:</Text>
          <Text style={S.mono}>{text(report.evidence_manifest.factual_payload_sha256)}</Text>
          <Heading>Native sample indices and grids</Heading>
          <Table
            compact
            headers={['Product label', 'Native column / row', 'Grid fingerprint reference']}
            rows={[...report.abundance_profile, ...ratios].map((s) => [
              s.label,
              s.pixel ? `${s.pixel.col} / ${s.pixel.row}` : 'Unavailable',
              s.grid_id?.split('_').at(-1) ?? 'Unavailable',
            ])}
          />
          <Heading>Recorded model artifact references</Heading>
          {artifacts.map((artifact, i) => (
            <View
              key={i}
              wrap={false}
              style={{
                flexDirection: 'row',
                paddingVertical: 4,
                borderBottomWidth: 0.5,
                borderBottomColor: C.line,
              }}
            >
              <Text style={[S.small, { width: 150 }]}>{text(artifact.name)}</Text>
              <Text style={[S.mono, { flex: 1, fontSize: 6.5 }]}>{text(artifact.sha256)}</Text>
            </View>
          ))}
          <Heading>Processing warnings</Heading>
          <Text style={S.small}>
            Product warning codes (full messages retained with each product in evidence JSON):{' '}
            {Array.from(
              new Set(
                report.product_provenance.flatMap((p) =>
                  Array.isArray(p.warnings)
                    ? p.warnings
                        .filter((w): w is string => typeof w === 'string')
                        .map((w) => w.split(':')[0])
                    : [],
                ),
              ),
            ).join('; ') || 'None recorded'}
          </Text>
          {report.warnings.length ? (
            report.warnings.map((warning, i) => (
              <Text key={i} style={S.small}>
                {text(warning)}
              </Text>
            ))
          ) : (
            <Text style={S.small}>No additional warnings were recorded.</Text>
          )}
        </WrapPage>
      )}
    </Document>
  );
}
