import { describe, expect, it } from 'vitest';
import { BANK_FRAME_ROLLS_DEG, bankFrameIndex, bankFromMotion, rollSprite, type PixelImage } from '../bankFrames';

/** A plain wing: a solid bar across the sprite. */
function wing(): PixelImage {
  const width = 101;
  const height = 60;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 15; y < 36; y += 1) {
    for (let x = 0; x < width; x += 1) data.set([120, 120, 120, 255], (y * width + x) * 4);
  }
  return { data, width, height };
}

function measure(img: PixelImage) {
  const column = (x: number) => {
    let chord = 0;
    let light = 0;
    for (let y = 0; y < img.height; y += 1) {
      const i = (y * img.width + x) * 4;
      if (img.data[i + 3] > 128) {
        chord += 1;
        light = img.data[i];
      }
    }
    return { chord, light };
  };
  let left = 0;
  let right = 0;
  for (let x = 0; x < 50; x += 1) if (column(x).chord) left += 1;
  for (let x = 51; x < 101; x += 1) if (column(x).chord) right += 1;
  return { left, right, leftWing: column(25), rightWing: column(75) };
}

describe('banking frames', () => {
  it('leaves a level plane as painted', () => {
    const m = measure(rollSprite(wing(), 0));
    expect(m).toEqual(measure(wing()));
  });

  it('drops the right wing on a right bank: shorter, narrower and darker', () => {
    const m = measure(rollSprite(wing(), 42));
    expect(m.right).toBeLessThan(m.left);
    expect(m.left).toBeLessThan(50);
    expect(m.rightWing.chord).toBeLessThan(m.leftWing.chord);
    expect(m.rightWing.light).toBeLessThan(m.leftWing.light);
  });

  it('mirrors on a left bank', () => {
    const l = measure(rollSprite(wing(), -42));
    const r = measure(rollSprite(wing(), 42));
    expect(l.left).toBe(r.right);
    expect(l.leftWing.chord).toBe(r.rightWing.chord);
  });

  it('shows the level frame when flying straight, whichever way the nose points', () => {
    const n = BANK_FRAME_ROLLS_DEG.length;
    const up = -Math.PI / 2;
    expect(BANK_FRAME_ROLLS_DEG[bankFrameIndex(bankFromMotion(0, -280, up), n)]).toBe(0);
    expect(BANK_FRAME_ROLLS_DEG[bankFrameIndex(bankFromMotion(280, 0, 0), n)]).toBe(0);
    // Nose up and sliding right leans right; nose down and sliding right leans left.
    expect(bankFrameIndex(bankFromMotion(280, 0, up), n)).toBe(n - 1);
    expect(bankFrameIndex(bankFromMotion(280, 0, -up), n)).toBe(0);
  });
});
