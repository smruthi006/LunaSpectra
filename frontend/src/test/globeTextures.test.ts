import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePradanOverlayTexture } from '../components/globe/globeTextures';

const revokeObjectUrl = vi.fn();

describe('Scientific overlay texture lifecycle', () => {
  beforeEach(() => {
    revokeObjectUrl.mockClear();
    vi.stubGlobal(
      'Image',
      class {
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        set src(_value: string) {
          queueMicrotask(() => this.onload?.());
        }
      },
    );
    vi.stubGlobal('URL', {
      createObjectURL: vi.fn(() => 'blob:overlay'),
      revokeObjectURL: revokeObjectUrl,
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  it('removes old layer pixels during loading and after failure, then retries and disposes', async () => {
    let rejectFetch: (error: Error) => void = () => {};
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      blob: () => Promise.resolve(new Blob(['overlay'])),
    });
    vi.stubGlobal('fetch', fetchMock);
    const { result, rerender, unmount } = renderHook(({ url }) => usePradanOverlayTexture(url), {
      initialProps: { url: '/al.png' },
    });
    await waitFor(() => expect(result.current.texture).not.toBeNull());
    const oldTexture = result.current.texture!;
    const disposeOld = vi.spyOn(oldTexture, 'dispose');
    fetchMock.mockImplementationOnce(
      () => new Promise((_resolve, reject) => (rejectFetch = reject)),
    );
    rerender({ url: '/fe.png' });
    expect(result.current.texture).toBeNull();
    expect(result.current.isLoading).toBe(true);
    expect(disposeOld).toHaveBeenCalledTimes(1);
    act(() => rejectFetch(new Error('HTTP 503 while loading texture')));
    await waitFor(() => expect(result.current.error).toMatch(/503/));
    expect(result.current.texture).toBeNull();
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.texture).not.toBeNull());
    const disposeCurrent = vi.spyOn(result.current.texture!, 'dispose');
    unmount();
    expect(disposeCurrent).toHaveBeenCalledTimes(1);
    expect(revokeObjectUrl).toHaveBeenCalledTimes(2);
  });

  it('aborts superseded layer requests so late responses cannot replace the active layer', async () => {
    const fetchMock = vi.fn().mockImplementationOnce(() => new Promise(() => {}));
    fetchMock.mockResolvedValue({
      ok: true,
      blob: () => Promise.resolve(new Blob(['new overlay'])),
    });
    vi.stubGlobal('fetch', fetchMock);
    const { result, rerender } = renderHook(({ url }) => usePradanOverlayTexture(url), {
      initialProps: { url: '/old.png' },
    });
    const options = fetchMock.mock.calls[0]![1] as { signal: AbortSignal };
    const oldSignal = options.signal;
    rerender({ url: '/new.png' });
    expect(oldSignal.aborted).toBe(true);
    await waitFor(() => expect(result.current.texture).not.toBeNull());
    expect(result.current.error).toBeNull();
  });
});
