import { clamp01, defineEffect, ease, fade, keys, lerp } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { hologramPanel } from '../../shapes/tech-hologram.ts';

const UP = Math.PI / 2;
/** One roll of the bar. 3 s is a whole number of frames at 12 fps (pixel) and 15 fps (toon), so stepped themes loop exactly. */
const PERIOD = 3;
// Seconds the ending takes after stop().
const RELEASE = 0.5;
// Half-width and half-height of the panel in units, at size 1; the panel's bottom edge floats this far above the emitter.
const HALF_W = 1.25;
const HALF_H = 1.65;
const LIFT = 0.35;
// Pieces the panel is cut into for the glitch flecks thrown off where the bar goes by.
const ROWS = 6;

export default defineEffect({
  id: 'tech.holograms',
  title: 'Scanline roll hologram',
  category: 'tech',
  kind: 'sweep',
  objects: [],
  use: 'A hologram portrait floats above its emitter while a dark bar rolls slowly down it, tearing its scanlines until they settle into a steady grid. Play it over a console or comms table and leave it running.',
  find: {
    en: ['hologram', 'holographic display', 'scanlines', 'scanline roll', 'projected portrait', 'crt roll', 'signal glitch', 'hologram flicker', 'comms call', 'interference bar'],
    zh: ['全息影像', '全息投影', '扫描线', '信号干扰', '通讯投影', '画面滚动', '故障'],
  },
  events: ['objective'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.3,
  center: [0, 1.6],
  extentMax: 6,
  params: {
    roll: { default: 1, min: 0.8, max: 1.6, about: 'How fast the bar rolls down the picture: 0.8 a slow crawl taking most of the loop, 1.6 a quick pass followed by a long steady spell.' },
    band: { default: 0.18, min: 0.08, max: 0.4, about: 'Height of the rolling bar, as a share of half the picture\'s height: thin for a hairline, tall for a heavy bar.' },
    lines: { default: 28, min: 14, max: 44, about: 'Scanlines over the height of the picture; few lines make a coarse, chunky raster. Rounded to a whole number.' },
    warp: { default: 0.1, min: 0.03, max: 0.3, about: 'How far the bar pushes the portrait out of line, and how far apart its two split copies are.' },
    size: { default: 1, min: 0.6, max: 1.5, about: 'Size of the whole picture, as a share of the usual one.' },
    flicker: { default: 0.5, min: 0, max: 1, about: 'How much the whole picture flickers; 0 holds it steady.' },
    motes: { default: 10, min: 0, max: 30, about: 'Specks of light drifting up around the picture each second; 0 for none.' },
    flecks: { default: 12, min: 0, max: 30, about: 'Glitch flecks thrown sideways off the rolling bar on each pass; 0 for none.' },
  },
  variants: {
    amber: {
      about: 'An old amber monitor: a coarse orange raster with a heavy slow bar.',
      colors: ['#ffb02e', '#ff6a1f', '#fff1b8'], params: { lines: 14, band: 0.3, roll: 0.8, warp: 0.2 },
    },
    glitch: {
      about: 'A failing signal: a quick thin bar that tears the portrait hard and throws a spray of flecks.',
      colors: ['#7df9ff', '#ff3dd9', '#f4ff8a'], params: { roll: 1.6, band: 0.1, warp: 0.3, flicker: 1, flecks: 30 },
    },
    mini: {
      about: 'A small fine-lined comms hologram with no motes, light enough to sit on a desk.',
      scale: 0.6, params: { lines: 34, band: 0.14, motes: 0 },
    },
    ghost: {
      about: 'A pale ghost image: soft, faintly flickering and hardly warped, with its raster fading into the dark.',
      colors: ['#c9d6ff', '#7f8cff', '#ffffff'], opacity: 0.75, params: { warp: 0.04, flicker: 1, motes: 24, flecks: 0 }, parts: { bar: { opacity: 0.5 } },
    },
  },
  source: 'holograms/scanline-roll',
  build(fx) {
    const n = fx.intensity;
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;
    const k = fx.p.size;
    const halfW = HALF_W * k;
    const halfH = HALF_H * k;
    const cy = LIFT + halfH;
    const band = fx.p.band;
    const lines = Math.round(fx.p.lines);
    const flick = fx.p.flicker;

    // The bar enters above the picture, rolls down through it in `cross` of the loop and leaves below; after that the
    // grid sits steady until the next loop. It is slow at the start and does not stop at the end.
    const cross = Math.min(0.85, 0.7 / fx.p.roll);
    const start = 0.04;
    const roll = (u: number): number => lerp(1 + band * 1.3, -1 - band * 1.3, ease.inOut(clamp01((u - start) / cross)) * 0.35 + 0.65 * clamp01((u - start) / cross));
    // The loop time at which the bar's middle is at height `h` of the picture (1 top, -1 bottom): roll turned inside out.
    const whenAt = (h: number): number => {
      let lo = start;
      let hi = start + cross;
      for (let i = 0; i < 20; i += 1) {
        const mid = (lo + hi) / 2;
        if (roll(mid) > h) lo = mid;
        else hi = mid;
      }
      return (lo + hi) / 2;
    };
    const out = (u: number): boolean => u < start || u > start + cross;
    // Where the bar is, in units of the world.
    const barY = (u: number): number => cy + roll(u) * halfH;
    // A flicker made of whole numbers of beats per loop, so it joins up at the seam.
    const flickerAt = (u: number): number => 1 - flick * 0.28 * (0.5 + 0.5 * Math.sin(2 * Math.PI * 23 * u)) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 7 * u + 1));
    const shrinkOut = { size: keys([0, 1], [0.35, 0]) };

    // ---- the emitter on the floor, and the soft cone of light it throws up to the picture
    if (flat) {
      fx.shape(solidRing, {
        name: 'projector', dur: PERIOD, space: 'ground', size: 0.85 * k, color: 'accent', color2: 'primary', color3: 'secondary', glow: 0,
        p: { radius: 0.62, width: 0.1 * chunk },
        close: { size: keys([0, 1], [1, 0]) },
      });
    } else {
      fx.shape(ring, {
        name: 'projector', dur: PERIOD, space: 'ground', size: 0.85 * k, color: 'accent', color2: 'primary', color3: 'secondary', glow: 0.8,
        alpha: (u) => 0.75 + 0.25 * Math.sin(2 * Math.PI * 3 * u), p: { radius: 0.62, width: 0.09, bloom: 0.8 },
        close: { size: keys([0, 1], [1, 0]) },
      });
      fx.shape(glow, {
        name: 'projector', dur: PERIOD, pos: [0, LIFT * 0.5 + 0.6 * k], size: [0.75 * k, 0.9 * k], color: 'secondary', color2: 'primary', glow: 1,
        alpha: (u) => 0.12 * flickerAt(u), p: { power: 1.8 },
        close: { size: keys([0, 1], [1, 0]) },
      });
    }

    // ---- the picture: a scanlined bust in a panel, with the rolling bar going down it
    fx.shape(hologramPanel, {
      name: 'portrait', dur: PERIOD, pos: [0, cy], size: [halfW, halfH], color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.7,
      alpha: (u) => (soft ? flickerAt(u) : 1),
      p: {
        bar: (u) => (out(u) ? 3 : roll(u)), band, lines, warp: fx.p.warp,
        wob: (u) => (out(u) || u < start + 0.05 ? 0 : 0.5 + 0.5 * flick), grid: soft ? 0.3 : pix ? 0 : 0.45, frame: 1,
      },
      close: { size: keys([0, 1], [0.6, 0.9], [1, 0]) },
    });

    // ---- the bar: the two bright edges of the band, drawn across the picture as the band goes by
    const across = (dy: number) => (s: number, u: number): [number, number] => [(s * 2 - 1) * halfW * 1.04, barY(u) + dy * halfH];
    const edgeWidth = (u: number): number => (out(u) ? 0 : 0.05 * k * chunk ** 0.5 * (0.7 + 0.3 * flickerAt(u)));
    for (const dy of [-band, band]) {
      fx.ribbon({
        name: 'bar', dur: PERIOD, segments: 2, path: across(dy), width: edgeWidth, taper: () => 1,
        color: ['accent', 'core', 'accent'], alpha: (u) => (out(u) ? 0 : 0.9), glow: 0.9,
        close: { size: keys([0, 1], [0.4, 0]), alpha: keys([0, 1], [0.6, 0]) },
      });
    }

    // ---- glitch flecks thrown sideways off the picture where the bar is going by
    for (let i = 0; i < ROWS; i += 1) {
      const e = (i + 0.5) / ROWS;
      const tRow = whenAt(1 - 2 * e) * PERIOD;
      const y = cy + (1 - 2 * e) * halfH * 0.9;
      fx.sprites({
        name: 'flecks', sprite: 'shard', at: tRow, count: (fx.p.flecks / ROWS) * n, emit: 0.08, life: [0.25, 0.5],
        from: { shape: 'line', from: [-halfW * 0.8, y], to: [halfW * 0.8, y] }, dir: i % 2 === 0 ? 0 : Math.PI, spread: 0.3, speed: [1.2, 3.2], drag: 3,
        size: [0.05, 0.1], aspect: [2.5, 5], rot: 0, sizeOver: keys([0, 1], [0.7, 0.8], [1, 0]), alphaOver: pix ? undefined : fade(0.05, 0.5),
        color: ['accent', 'core', 'primary'], glow: 0.9, close: shrinkOut,
      });
    }

    // ---- motes of light rising off the picture's top and sides, and settling
    fx.sprites({
      name: 'motes', sprite: 'mote', rate: fx.p.motes * n, life: [1, 1.5],
      from: { shape: 'box', w: 2 * halfW * 0.9, h: 0.4 * halfH, at: [0, cy - halfH * 0.6] }, dir: UP, spread: 0.5, speed: [0.3, 0.9], gravity: -0.5, drag: 0.4,
      size: [0.04, 0.09], sizeOver: pix ? keys([0, 1], [0.7, 0.8], [1, 0]) : keys([0, 0.5], [0.15, 1], [1, 0.2]), alphaOver: pix ? undefined : fade(0.1, 0.5),
      wobble: { amp: 0.08, freq: 0.9 }, color: ['primary', 'secondary', 'core'], glow: 0.9, close: shrinkOut,
    });

    fx.light({ name: 'light', dur: PERIOD, pos: [0, cy], color: 'primary', intensity: (u) => 0.5 * flickerAt(u), radius: 2.5 + 1.2 * k });

    fx.sound('sweep', { volume: 0.25 });
  },
});
