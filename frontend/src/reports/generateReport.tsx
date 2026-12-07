import { pdf } from '@react-pdf/renderer';
import QRCode from 'qrcode';
import { LocationReportDocument } from './LocationReportDocument';
import {
  buildEvidence,
  checksumFile,
  reportFilename,
  sha256,
  type LocationReport,
  type ReportProgress,
  type ReportRenderOptions,
  type ReportVisualization,
} from './reportModel';
import { reportLink } from './reportPresentation';

export interface GeneratedLocationReport {
  pdf: Blob;
  evidence: Blob;
  checksums: Blob;
  basename: string;
  evidenceFingerprint: string;
  evidenceSha256: string;
  pdfSha256: string;
}
export async function generateLocationReport(
  report: LocationReport,
  options: ReportRenderOptions,
  origin: string,
  onProgress: (progress: ReportProgress) => void,
  visualization?: ReportVisualization,
): Promise<GeneratedLocationReport> {
  onProgress('Building charts');
  const destination = reportLink(report, origin, import.meta.env?.VITE_PUBLIC_APP_URL);
  const link = destination.url;
  const evidence = await buildEvidence(report, options, link, visualization);
  const qr = options.includeQr
    ? await QRCode.toDataURL(link, { width: 200, margin: 1, errorCorrectionLevel: 'M' })
    : undefined;
  onProgress('Rendering PDF');
  const blob = await pdf(
    LocationReportDocument({
      report,
      evidenceHash: evidence.jsonSha256,
      explorerUrl: link,
      qrDataUrl: qr,
      visualization,
      linkIsPublic: destination.isPublic,
    }),
  ).toBlob();
  onProgress('Calculating checksums');
  const pdfSha256 = await sha256(new Uint8Array(await blob.arrayBuffer()));
  const basename = reportFilename(report);
  return {
    pdf: blob,
    evidence: new Blob([evidence.json], { type: 'application/json' }),
    checksums: new Blob([checksumFile(pdfSha256, evidence.jsonSha256, basename)], {
      type: 'text/plain',
    }),
    basename,
    evidenceFingerprint: evidence.fingerprint,
    evidenceSha256: evidence.jsonSha256,
    pdfSha256,
  };
}
