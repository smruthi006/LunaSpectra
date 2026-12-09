import type { PixelSample, RasterLayerSummary } from '../../types/api';

export interface QualityBadgeDefinition {
  key: string;
  label: string;
  tone: 'emerald' | 'cyan' | 'amber' | 'red' | 'neutral';
  description: string;
  kind: 'ratio' | 'rgba' | 'level' | 'covered' | 'nodata' | 'withheld' | 'aux';
}

export function buildLayerQualityBadges(layer: RasterLayerSummary): QualityBadgeDefinition[] {
  const badges: QualityBadgeDefinition[] = [
    {
      key: `level-${layer.processing_level}-${layer.version}`,
      label: `${layer.processing_level} ${layer.version.toUpperCase()}`,
      tone: 'neutral',
      kind: 'level',
      description: `${layer.scientific_role ?? `Processing level ${layer.processing_level}`} (${layer.start_time?.slice(0, 10) ?? '—'} to ${layer.end_time?.slice(0, 10) ?? '—'}).`,
    },
  ];

  if (layer.numeric_values_available && layer.map_kind === 'elemental_ratio') {
    badges.push({
      key: 'numeric-ratio',
      label: 'Numeric ratio',
      tone: 'cyan',
      kind: 'ratio',
      description: 'Genuine dimensionless Band-1 line-intensity ratio from Float32 raster.',
    });
  } else if (layer.numeric_values_available && layer.map_kind === 'elemental_abundance') {
    badges.push({
      key: 'numeric-wt-pct',
      label: 'Numeric wt% (V1)',
      tone: 'emerald',
      kind: 'covered',
      description:
        'Genuine Band-1 Float32 wt% values extracted from source GeoTIFF (no per-pixel uncertainty/quality band).',
    });
  } else {
    badges.push({
      key: 'display-only-rgba',
      label: 'Display-only RGBA',
      tone: 'amber',
      kind: 'rgba',
      description: 'Visual RGBA product without a recoverable scalar wt% lookup table.',
    });
  }

  return badges;
}

export function buildSampleQualityBadges(
  sample: Pick<
    PixelSample,
    'status' | 'in_coverage' | 'valid' | 'numeric_values_available' | 'auxiliary_band_value'
  > &
    Partial<Pick<PixelSample, 'map_kind' | 'boundary_warning'>>,
): QualityBadgeDefinition[] {
  const badges: QualityBadgeDefinition[] = [];

  if (sample.status === 'valid' && sample.valid) {
    badges.push({
      key: 'covered',
      label: 'Covered',
      tone: 'emerald',
      kind: 'covered',
      description: 'Source raster indicates valid measured coverage at this coordinate.',
    });
    if (sample.map_kind === 'elemental_abundance') {
      badges.push({
        key: 'numeric-wt-pct',
        label: 'Numeric wt% (V1)',
        tone: 'emerald',
        kind: 'ratio',
        description:
          'Reported Float32 wt% value from source Band 1; no per-pixel uncertainty or quality flags supplied.',
      });
    } else {
      badges.push({
        key: 'numeric-ratio',
        label: 'Numeric ratio',
        tone: 'cyan',
        kind: 'ratio',
        description: 'Genuine dimensionless Band-1 line-intensity ratio.',
      });
    }
    if (sample.boundary_warning) {
      badges.push({
        key: 'boundary-warning',
        label: 'Observed range boundary',
        tone: 'amber',
        kind: 'withheld',
        description: sample.boundary_warning,
      });
    }
  } else if (sample.status === 'display_only_rgba') {
    badges.push({
      key: 'covered',
      label: 'Covered',
      tone: 'emerald',
      kind: 'covered',
      description: 'Source RGBA raster alpha > 0 indicates valid spatial coverage.',
    });
    badges.push({
      key: 'display-only-rgba',
      label: 'Display-only RGBA',
      tone: 'amber',
      kind: 'rgba',
      description: 'Visual product without recoverable scalar wt%.',
    });
    badges.push({
      key: 'value-withheld',
      label: 'Value withheld',
      tone: 'amber',
      kind: 'withheld',
      description:
        'Coverage exists, but no scientifically justified scalar abundance can be returned.',
    });
  } else {
    badges.push({
      key: 'nodata',
      label: 'No data',
      tone: 'red',
      kind: 'nodata',
      description: 'Source raster has no valid sample at this coordinate (never zero abundance).',
    });
  }

  if (sample.auxiliary_band_value !== null) {
    badges.push({
      key: 'aux-unlabelled',
      label: 'Auxiliary band unlabelled',
      tone: 'neutral',
      kind: 'aux',
      description:
        'Secondary Band 2 array exists in the GeoTIFF, but its physical meaning is not officially confirmed.',
    });
  }

  return badges;
}
