import { useSessionPreference } from '../common/presentationPreferences';

export function DataStatusStrip() {
  const [expanded, setExpanded] = useSessionPreference('lunaspectra-data-details');
  return (
    <section aria-label="Mission data status" className="data-status-strip">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p>
          Genuine Chandrayaan-2 CLASS data · 12 validated PRADAN products · Transparent regions mean
          no data
        </p>
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls="mission-data-details"
          onClick={() => setExpanded(!expanded)}
          className="text-lunar-cyan underline"
        >
          Details
        </button>
      </div>
      <p id="mission-data-details" hidden={!expanded} className="mt-2 max-w-4xl leading-relaxed">
        Active release: Chandrayaan-2 CLASS Mendeley observations (2 dates, non-geolocated) and
        genuine ISRO/ISSDC PRADAN derived GeoTIFF lunar maps (Al, Fe, Mg, Na, Si, Al/Si, Mg/Al).
        Five numeric V1 elemental maps, five visual-only V2 products and two numeric ratio products.
        Transparent pixels represent unavailable data, not zero.
      </p>
    </section>
  );
}
