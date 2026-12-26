import { clampOffset, effectiveVolume } from '../volume';

describe('volume', () => {
  it('effectiveVolume clamps to 0..100', () => {
    expect(effectiveVolume(90, 30)).toBe(100);
    expect(effectiveVolume(10, -30)).toBe(0);
    expect(effectiveVolume(50, 10)).toBe(60);
  });

  it('clampOffset bounds to -30..+30', () => {
    expect(clampOffset(45)).toBe(30);
    expect(clampOffset(-45)).toBe(-30);
    expect(clampOffset(12)).toBe(12);
  });
});
