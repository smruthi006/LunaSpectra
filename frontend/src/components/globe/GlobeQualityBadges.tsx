import { CheckCircle2, Eye, HelpCircle, Layers, MinusCircle, ShieldAlert } from 'lucide-react';
import type { PixelSample, RasterLayerSummary } from '../../types/api';
import { Badge } from '../common/Badge';
import {
  buildLayerQualityBadges,
  buildSampleQualityBadges,
  type QualityBadgeDefinition,
} from './globeQuality';

function BadgeIcon({ kind }: { kind: QualityBadgeDefinition['kind'] }) {
  switch (kind) {
    case 'ratio':
    case 'covered':
      return <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />;
    case 'rgba':
      return <Eye className="h-3 w-3 shrink-0" aria-hidden="true" />;
    case 'level':
      return <Layers className="h-3 w-3 shrink-0" aria-hidden="true" />;
    case 'withheld':
      return <ShieldAlert className="h-3 w-3 shrink-0" aria-hidden="true" />;
    case 'nodata':
      return <MinusCircle className="h-3 w-3 shrink-0" aria-hidden="true" />;
    case 'aux':
      return <HelpCircle className="h-3 w-3 shrink-0" aria-hidden="true" />;
  }
}

export interface GlobeQualityBadgesProps {
  layer?: RasterLayerSummary | null;
  sample?:
    | (Pick<
        PixelSample,
        'status' | 'in_coverage' | 'valid' | 'numeric_values_available' | 'auxiliary_band_value'
      > &
        Partial<Pick<PixelSample, 'map_kind' | 'boundary_warning'>>)
    | null;
}

export function GlobeQualityBadges({ layer, sample }: GlobeQualityBadgesProps) {
  const items = sample
    ? buildSampleQualityBadges(sample)
    : layer
      ? buildLayerQualityBadges(layer)
      : [];

  if (items.length === 0) {
    return null;
  }

  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Scientific data-quality badges">
      {items.map((item) => (
        <li key={item.key}>
          <Badge tone={item.tone}>
            <span
              className="inline-flex items-center gap-1"
              title={item.description}
              aria-label={`${item.label}: ${item.description}`}
            >
              <BadgeIcon kind={item.kind} />
              <span>{item.label}</span>
            </span>
          </Badge>
        </li>
      ))}
    </ul>
  );
}
