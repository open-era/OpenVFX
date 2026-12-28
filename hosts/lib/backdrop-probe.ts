// A host takes one small snapshot before drawing effects, shared across plays and frames.
import type { BackdropProbe } from '../../core/backdrop.ts';
import type { Vfx } from '../../core/player.ts';

export const WIDTH = 64;
export const HEIGHT = 40;
export const unavailable: BackdropProbe = () => null;

/** Display-referred luma, not the energy of the light in the scene. */
export function luma(r: number, g: number, b: number): number {
  return (2126 * r + 7152 * g + 722 * b) / 10000;
}

/** Coordinates are fractions of the picture. Ignore pixels that tell us nothing about what is underneath. */
export function pixelsProbe(data: ArrayLike<number>, width: number, height: number, premultiplied = false): BackdropProbe {
  return (x, y, rx, ry) => {
    const left = Math.max(0, Math.floor((x - rx) * width));
    const right = Math.min(width, Math.ceil((x + rx) * width));
    const top = Math.max(0, Math.floor((y - ry) * height));
    const bottom = Math.min(height, Math.ceil((y + ry) * height));
    let total = 0;
    let weight = 0;
    for (let row = top; row < bottom; row += 1) {
      for (let col = left; col < right; col += 1) {
        const i = (row * width + col) * 4;
        const a = data[i + 3] ?? 0;
        if (!a) continue;
        total += luma(data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0) * (premultiplied ? 255 : a);
        weight += a;
      }
    }
    return weight > 0 ? Math.min(1, total / (255 * weight)) : null;
  };
}

type Matrix = { a: number; b: number; c: number; d: number; e: number; f: number };

/** Transform both the centre and the bounds (including a rotated or mirrored camera). */
export function through(probe: BackdropProbe, m: Matrix, width = 1, height = 1): BackdropProbe {
  return (x, y, rx, ry) => probe(
    (m.a * x + m.c * y + m.e) / width, (m.b * x + m.d * y + m.f) / height,
    (Math.abs(m.a) * rx + Math.abs(m.c) * ry) / width, (Math.abs(m.b) * rx + Math.abs(m.d) * ry) / height,
  );
}

/** Map host coordinates into the scene picture. GL targets are bottom-up, canvas and image rows are top-down. */
export function inView(probe: BackdropProbe, view: Float32Array, bottomUp = false, sx = 1, sy = 1): BackdropProbe {
  const k = bottomUp ? 1 : -1;
  return through(probe, {
    a: view[0] ?? 0, b: k * (view[1] ?? 0), c: view[4] ?? 0, d: k * (view[5] ?? 0),
    e: 1 + (view[12] ?? 0), f: 1 + k * (view[13] ?? 0),
  }, 2 / sx, 2 / sy);
}

export type Clock = Pick<Vfx, 'time' | 'options'>;

/** Cache the picture, not a play's location or colour. A seek backwards invalidates the snapshot. */
export class Snapshot {
  private at?: number;
  current = unavailable;

  cold({ time }: Clock): boolean {
    return this.at === undefined || time < this.at || time - this.at > 0.5 || this.current === unavailable;
  }

  due({ time, options }: Clock): boolean {
    const ms = options.backdropIntervalMs ?? 200;
    const interval = Number.isFinite(ms) ? Math.max(100, Math.min(250, ms)) : 200;
    return this.at === undefined || time < this.at || (time - this.at) * 1000 + 1e-6 >= interval;
  }

  sample(clock: Clock, read: () => BackdropProbe): BackdropProbe {
    if (this.due(clock)) {
      this.at = clock.time;
      this.current = read();
    }
    return this.current;
  }
}

export class SceneProbe {
  private snapshot = new Snapshot();

  sample(clock: Clock, source: TexImageSource | (() => TexImageSource | null)): BackdropProbe {
    return this.snapshot.sample(clock, () => this.read(typeof source === 'function' ? source() : source));
  }

  private ctx?: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;

  reset() {
    if (this.ctx?.canvas) {
      this.ctx.canvas.width = 0;
      this.ctx.canvas.height = 0;
    }
    this.ctx = null;
  }

  shrink(source: CanvasImageSource, cpu = false) {
    try {
      if (!this.ctx) {
        const canvas = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(WIDTH, HEIGHT) : document.createElement('canvas');
        canvas.width = WIDTH;
        canvas.height = HEIGHT;
        this.ctx = canvas.getContext('2d', { willReadFrequently: cpu }) as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
      }
      const ctx = this.ctx;
      if (!ctx) return null;
      ctx.imageSmoothingQuality = 'medium';
      ctx.clearRect(0, 0, WIDTH, HEIGHT);
      ctx.drawImage(source, 0, 0, WIDTH, HEIGHT);
      return ctx;
    } catch {
      this.reset();
      return null;
    }
  }

  read(source: TexImageSource | null): BackdropProbe {
    if (!source) return unavailable;
    try {
      // ImageData is already on the CPU and cannot be passed to drawImage. Sample it without a full-size copy.
      if (typeof ImageData !== 'undefined' && source instanceof ImageData) {
        // Average up to 8x8 evenly spaced samples per cell, weighting colour by coverage.
        const small = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
        const nx = Math.min(8, Math.ceil(source.width / WIDTH));
        const ny = Math.min(8, Math.ceil(source.height / HEIGHT));
        const count = nx * ny;
        for (let y = 0; y < HEIGHT; y++) {
          for (let x = 0; x < WIDTH; x++) {
            let r = 0, g = 0, b = 0, a = 0;
            for (let j = 0; j < ny; j++) {
              const row = Math.floor((y + (j + 0.5) / ny) * source.height / HEIGHT);
              for (let k = 0; k < nx; k++) {
                const col = Math.floor((x + (k + 0.5) / nx) * source.width / WIDTH);
                const i = (row * source.width + col) * 4;
                const alpha = source.data[i + 3]!;
                r += source.data[i]! * alpha;
                g += source.data[i + 1]! * alpha;
                b += source.data[i + 2]! * alpha;
                a += alpha;
              }
            }
            const offset = (y * WIDTH + x) * 4;
            small[offset] = r / (255 * count);
            small[offset + 1] = g / (255 * count);
            small[offset + 2] = b / (255 * count);
            small[offset + 3] = a / count;
          }
        }
        return pixelsProbe(small, WIDTH, HEIGHT, true);
      }
      const ctx = this.shrink(source as CanvasImageSource, true);
      if (!ctx) return unavailable;
      return pixelsProbe(ctx.getImageData(0, 0, WIDTH, HEIGHT).data, WIDTH, HEIGHT);
    } catch {
      // For example a cross-origin picture. Do not keep a tainted canvas for the next, readable frame.
      this.reset();
      return unavailable;
    }
  }
}
