import { act, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { LunarMapResizeSync } from '../components/map/LunarMapResizeSync';

const map = vi.hoisted(() => ({
  getContainer: vi.fn(),
  invalidateSize: vi.fn(),
  fitBounds: vi.fn(),
  setView: vi.fn(),
  setZoom: vi.fn(),
}));
vi.mock('react-leaflet', () => ({ useMap: () => map }));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it('refreshes the existing map on workspace resizing without fitting bounds, resetting zoom or replacing its view', () => {
  let resize = () => {};
  const observe = vi.fn();
  const disconnect = vi.fn();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resize = callback;
      }
      observe = observe;
      disconnect = disconnect;
    },
  );
  const container = document.createElement('div');
  map.getContainer.mockReturnValue(container);
  const { unmount } = render(<LunarMapResizeSync />);
  expect(observe).toHaveBeenCalledWith(container);
  act(() => resize());
  expect(map.invalidateSize).toHaveBeenCalledWith({ animate: false, debounceMoveend: true });
  expect(map.fitBounds).not.toHaveBeenCalled();
  expect(map.setView).not.toHaveBeenCalled();
  expect(map.setZoom).not.toHaveBeenCalled();
  unmount();
  expect(disconnect).toHaveBeenCalledOnce();
});
