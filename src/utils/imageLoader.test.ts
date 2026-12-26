// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { downscaleDataUrl } from './imageLoader';

describe('imageLoader', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('rejects images whose natural dimensions are zero', async () => {
    class ZeroImage {
      width = 0;
      height = 0;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_val: string) {
        queueMicrotask(() => this.onload?.());
      }
    }
    vi.stubGlobal('Image', ZeroImage);
    await expect(downscaleDataUrl('data:image/png;base64,abc')).rejects.toThrow(/kích thước bằng 0/);
  });
});
