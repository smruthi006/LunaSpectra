import { ChevronDown, ChevronUp, HelpCircle, Info } from 'lucide-react';
import { useId, useState } from 'react';
import type { PixelSample, RasterLayerSummary } from '../../types/api';
import { Badge } from '../common/Badge';
import { formatEastLongitude, formatLunarLatitude } from './globeCoordinates';
import { GlobeQualityBadges } from './GlobeQualityBadges';
import {
  interpretPixelSample,
  WHY_NO_EXACT_NUMBER_TOOLTIP,
  WT_PERCENT_GLOSSARY,
} from './sampleInterpretation';

export interface SelectedLocationInterpretationProps {
  sample: PixelSample;
  layer?: Pick<
    RasterLayerSummary,
    | 'display_name'
    | 'processing_level'
    | 'version'
    | 'start_time'
    | 'end_time'
    | 'element'
    | 'numerator_element'
    | 'denominator_element'
    | 'map_kind'
    | 'range_warning'
  > | null;
  isOutsideLayerBounds?: boolean;
  compact?: boolean;
  detailsOnly?: boolean;
}

export function SelectedLocationInterpretation({
  sample,
  layer,
  isOutsideLayerBounds = false,
  compact = false,
  detailsOnly = false,
}: SelectedLocationInterpretationProps) {
  const [techExpanded, setTechExpanded] = useState(false);
  const [glossaryOpen, setGlossaryOpen] = useState<'none' | 'wt' | 'why'>('none');
  const techRegionId = useId();

  const interp = interpretPixelSample(sample, layer);
  const coordText = `${formatLunarLatitude(sample.requested_coordinate.latitude, compact ? 3 : 4)}, ${formatEastLongitude(sample.requested_coordinate.longitude, compact ? 3 : 4)}`;

  function resultDetails() {
    return (
      <div className="space-y-2">
        {interp.observationPeriod && <p>Observation period: {interp.observationPeriod}</p>}
        {interp.boundaryWarning && (
          <p role="alert">Range boundary notice: {interp.boundaryWarning}</p>
        )}
        {interp.wtPercentExplanation && <p>{interp.wtPercentExplanation}</p>}
      </div>
    );
  }
  return (
    <div className={compact ? 'space-y-2.5 text-xs' : 'space-y-3 text-xs'}>
      {!detailsOnly && (
        <>
          {/* 1. Subject & Plain-language Availability Heading */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-lunar-cyan">
                {interp.subjectName}
              </span>
              <span className="font-mono text-[11px] text-lunar-muted">
                {coordText}
                {isOutsideLayerBounds ? ' · Outside map bounds' : ''}
              </span>
            </div>

            <h3
              className={
                compact
                  ? 'text-xs font-semibold text-lunar-text'
                  : 'text-sm font-semibold text-lunar-text'
              }
            >
              {interp.heading}
            </h3>

            <ul className="flex flex-wrap gap-1.5" aria-label="Plain-language result status">
              {interp.plainBadges.map((b) => (
                <li key={b.label}>
                  <Badge tone={b.tone}>{b.label}</Badge>
                </li>
              ))}
            </ul>
          </div>

          {/* 2. Genuine Numeric Result (Abundance wt% or X-ray Ratio — shown only when genuine) */}
          {interp.kind === 'abundance_valid' && interp.formattedAbundanceValue !== null ? (
            <div className="rounded-md border border-lunar-emerald/40 bg-lunar-emerald/10 px-3 py-2.5 space-y-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <span className="text-[11px] text-lunar-muted">Reported map value: </span>
                  <span className="font-mono text-base font-semibold text-lunar-text">
                    {interp.formattedAbundanceValue} wt%
                  </span>
                </div>
                <span className="text-[11px] text-emerald-200">{interp.measuredUnit}</span>
              </div>
              {interp.wtPercentExplanation ? (
                <p className="text-[11px] text-lunar-text">{interp.wtPercentExplanation}</p>
              ) : null}
              {interp.observationPeriod ? (
                <p className="text-[11px] text-lunar-muted">
                  Observation period:{' '}
                  <span className="font-mono text-lunar-text">{interp.observationPeriod}</span>
                </p>
              ) : null}
            </div>
          ) : null}

          {interp.kind === 'ratio_valid' && interp.formattedRatioValue !== null ? (
            <div className="rounded-md border border-lunar-emerald/35 bg-lunar-emerald/10 px-3 py-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <span className="text-[11px] text-lunar-muted">Measured X-ray ratio: </span>
                  <span className="font-mono text-base font-semibold text-lunar-text">
                    {interp.formattedRatioValue}
                  </span>
                </div>
                <span className="text-[11px] text-emerald-200">{interp.measuredUnit}</span>
              </div>
              {interp.comparisonNote ? (
                <p className="mt-1 text-[11px] text-lunar-text">{interp.comparisonNote}</p>
              ) : null}
            </div>
          ) : null}

          {interp.boundaryWarning ? (
            <div
              role="alert"
              className="rounded-md border border-lunar-amber/50 bg-lunar-amber/15 px-3 py-2 text-[11px] text-amber-100"
            >
              <strong>Range boundary notice:</strong> {interp.boundaryWarning}
            </div>
          ) : null}

          {/* 3. Human-readable Explanation & Deterministic Summary */}
          <div className="space-y-1.5">
            <p className="leading-relaxed text-lunar-text">{interp.explanation}</p>
            <p className="rounded border border-lunar-border/70 bg-lunar-panel/50 px-2.5 py-1.5 text-[11px] text-lunar-muted">
              <strong className="text-lunar-text">Summary:</strong> {interp.conciseSummary}
            </p>
          </div>
        </>
      )}
      {detailsOnly && resultDetails()}
      {/* 4. Scientific Limitations / What this does not mean + Glossary Triggers */}
      <div className="space-y-1.5 rounded-md border border-lunar-amber/35 bg-lunar-amber/10 px-3 py-2">
        <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-amber-100">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lunar-amber" aria-hidden="true" />
          <span>
            <strong>What this does not mean:</strong> {interp.limitationOrConclusion}
          </span>
        </p>
        {interp.kind === 'abundance_valid' ? (
          <ul className="list-disc space-y-0.5 pl-5 text-[11px] text-amber-100/90">
            {interp.scientificLimitationsList.map((lim) => (
              <li key={lim}>{lim}</li>
            ))}
          </ul>
        ) : null}

        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <button
            type="button"
            title={WT_PERCENT_GLOSSARY}
            aria-expanded={glossaryOpen === 'wt'}
            onClick={() => setGlossaryOpen((prev) => (prev === 'wt' ? 'none' : 'wt'))}
            className="inline-flex items-center gap-1 rounded border border-lunar-amber/40 bg-lunar-bg/60 px-2 py-0.5 text-[11px] text-amber-100 hover:bg-lunar-panel"
          >
            <HelpCircle className="h-3 w-3" aria-hidden="true" />
            What is wt%?
          </button>

          {interp.kind === 'l2_covered' ? (
            <button
              type="button"
              title={WHY_NO_EXACT_NUMBER_TOOLTIP}
              aria-expanded={glossaryOpen === 'why'}
              onClick={() => setGlossaryOpen((prev) => (prev === 'why' ? 'none' : 'why'))}
              className="inline-flex items-center gap-1 rounded border border-lunar-amber/40 bg-lunar-bg/60 px-2 py-0.5 text-[11px] text-amber-100 hover:bg-lunar-panel"
            >
              <HelpCircle className="h-3 w-3" aria-hidden="true" />
              Why no exact number?
            </button>
          ) : null}
        </div>

        {glossaryOpen === 'wt' ? (
          <p role="note" className="rounded bg-lunar-bg/80 p-2 text-[11px] text-lunar-text">
            {WT_PERCENT_GLOSSARY}
          </p>
        ) : null}
        {glossaryOpen === 'why' ? (
          <p role="note" className="rounded bg-lunar-bg/80 p-2 text-[11px] text-lunar-text">
            {WHY_NO_EXACT_NUMBER_TOOLTIP}
          </p>
        ) : null}
      </div>

      {/* 5. Provenance & Coordinates footer + Expandable Technical Details */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-lunar-border pt-2 text-[11px] text-lunar-muted">
        <span>Source: {interp.sourceAttribution}</span>
        <button
          type="button"
          aria-expanded={techExpanded}
          aria-controls={techRegionId}
          onClick={() => setTechExpanded((open) => !open)}
          className="inline-flex items-center gap-1 rounded border border-lunar-border bg-lunar-panel px-2 py-1 text-[11px] font-medium text-lunar-text hover:border-lunar-subtle"
        >
          <span>Technical details</span>
          {techExpanded ? (
            <ChevronUp className="h-3 w-3" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3 w-3" aria-hidden="true" />
          )}
        </button>
      </div>

      {techExpanded ? (
        <div
          id={techRegionId}
          className="space-y-2.5 rounded-md border border-lunar-border bg-lunar-panel/40 p-3 text-[11px]"
        >
          <GlobeQualityBadges sample={sample} />

          <dl className={compact ? 'grid gap-2' : 'grid gap-2.5 sm:grid-cols-2'}>
            <div>
              <dt className="text-lunar-muted">Product ID &amp; Processing Level</dt>
              <dd className="mt-0.5 font-mono text-lunar-text">
                {sample.product_id} (
                {layer?.processing_level ?? (sample.map_kind === 'elemental_ratio' ? 'L1.5' : 'L2')}
                )
              </dd>
            </div>
            <div>
              <dt className="text-lunar-muted">Map Kind &amp; Numeric LUT</dt>
              <dd className="mt-0.5 font-mono text-lunar-text">
                {sample.map_kind} · Numeric array:{' '}
                {sample.numeric_values_available
                  ? 'Available (Float32)'
                  : 'Withheld (RGBA LUT absent)'}
              </dd>
            </div>
            <div>
              <dt className="text-lunar-muted">Nodata &amp; Source Status</dt>
              <dd className="mt-0.5 font-mono text-lunar-text">
                status={sample.status} (in_coverage={String(sample.in_coverage)})
              </dd>
            </div>
            <div>
              <dt className="text-lunar-muted">Coordinate Convention</dt>
              <dd className="mt-0.5 font-mono text-lunar-text">
                {sample.requested_coordinate.latitude_convention} /{' '}
                {sample.requested_coordinate.longitude_convention}
              </dd>
            </div>
            {sample.pixel ? (
              <div>
                <dt className="text-lunar-muted">Raster Pixel &amp; Resolution</dt>
                <dd className="mt-0.5 font-mono text-lunar-text">
                  [col={sample.pixel.col}, row={sample.pixel.row}] ·{' '}
                  {sample.resolution.pixel_size_x.toFixed(4)}° ×{' '}
                  {sample.resolution.pixel_size_y.toFixed(4)}°
                </dd>
              </div>
            ) : null}
            {sample.value !== null ? (
              <div>
                <dt className="text-lunar-muted">Full-Precision Band 1 Value</dt>
                <dd className="mt-0.5 font-mono text-lunar-text">
                  {sample.value.toFixed(5)} ({sample.unit})
                </dd>
              </div>
            ) : null}
            {sample.numeric_values_available ? (
              <div>
                <dt className="text-lunar-muted">Uncertainty &amp; Quality Flags</dt>
                <dd className="mt-0.5 font-mono text-lunar-text">
                  uncertainty_available={String(sample.uncertainty_available)} ·
                  quality_flags_available={String(sample.quality_flags_available)}
                </dd>
              </div>
            ) : null}
            {sample.raw_rgba ? (
              <div>
                <dt className="text-lunar-muted">Source RGBA Pixel Bytes</dt>
                <dd className="mt-0.5 font-mono text-lunar-text">
                  Withheld scalar wt% · RGBA({sample.raw_rgba.join(', ')})
                </dd>
              </div>
            ) : null}
            <div>
              <dt className="text-lunar-muted">Source File &amp; Alignment Group</dt>
              <dd
                className="mt-0.5 truncate font-mono text-lunar-subtle"
                title={sample.source_filename}
              >
                {sample.source_filename} ({sample.alignment_group})
              </dd>
            </div>
          </dl>

          {interp.auxiliaryBandExplanation ? (
            <div className="rounded border border-lunar-border bg-lunar-bg/60 p-2 text-lunar-muted">
              <p className="font-medium text-lunar-text">Unlabelled Auxiliary Band 2 Notice</p>
              <p className="mt-0.5">{interp.auxiliaryBandExplanation}</p>
              {sample.auxiliary_band_value !== null ? (
                <p className="mt-1 font-mono text-[10px] text-lunar-subtle">
                  Raw Band 2 array value: {sample.auxiliary_band_value.toFixed(5)}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
