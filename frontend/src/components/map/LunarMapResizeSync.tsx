import { useEffect } from 'react';
import { useMap } from 'react-leaflet';

/** Grid/panel resizing changes the viewport without a window resize event. */
export function LunarMapResizeSync() {
  const map = useMap();
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined' || !map.getContainer || !map.invalidateSize) return;
    const observer = new ResizeObserver(() => {
      map.invalidateSize({ animate: false, debounceMoveend: true });
    });
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);
  return null;
}
