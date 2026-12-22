import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { holoContact, holoFoil, steamWisp, stickerFront } from '../../shapes/holo-sticker-steam.ts';

type Params = 'size' | 'lobes' | 'tilt' | 'bands' | 'warp' | 'dispersion' | 'steam' | 'drift' | 'glints';

const PERIOD = 2;
const RELEASE = 0.45;
const frac = (v: number): number => v - Math.floor(v);
const steamPaint = { material: 'steam' as const, color: 'accent' as const, color2: 'core' as const, color3: 'light' as const };

/** Scalloped die-cut outline of the sticker seal, in local units of one half-height. */
function stickerOutline(lobes: number): [number, number][] {
  const n = lobes * 8;
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * TAU;
    const r = 0.90 + 0.085 * Math.cos(lobes * a);
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

/** One builder for the full motion and the calmer reduced-motion version. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { size, lobes, tilt, bands, warp, dispersion, steam, drift, glints } = fx.p as Record<Params, number>;
  const S = size * Math.sqrt(fx.intensity);
  const count = Math.round(lobes);
  const phase = fx.rand.next();
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const motion = calm ? 0.32 : 1;
  const sway = drift * (calm ? 0.5 : 1);
  // Steam grows and thins with its parameter without changing the framing.
  const outward = 1 + 0.22 * (steam - 1);
  const dens = 1.0 + 0.72 * steam;

  // Each puff climbs once per loop with an envelope that reaches zero exactly at the loop seam.
  // Soft themes fade it in and out; flat themes grow and shrink a solid cloud instead.
  const cycle = (u: number, off: number): number => frac(u + off);
  const swell = (u: number, off: number): number => Math.sin(Math.PI * cycle(u, off));
  const grow = (u: number, off: number): number => (flat ? swell(u, off) : 0.42 + 0.62 * swell(u, off));
  const veil = (u: number, off: number, peak: number): number => (
    flat ? Math.min(1, swell(u, off) * 4.5) * 0.94 : peak * swell(u, off)
  );

  // Foil viewing angle: whole cycles per loop, so the rainbow sweeps and returns without a seam.
  const angle = (u: number): number => tilt * motion * (
    0.74 * Math.sin(TAU * u + phase * TAU) + 0.26 * Math.sin(TAU * 2 * u + phase * TAU * 3)
  );
  const shut = { size: keys([0, 1], [0.42, 0]), alpha: keys([0, 1], [0.42, 0]) };
  const shrinkClose = { size: keys([0, 1], [0.42, 0]) };

  // 1. Contact shadow on the floor at the sticker's foot.
  fx.shape(holoContact, {
    name: 'contact', space: 'ground', pos: [0, 0.04 * S], size: [S * 0.98, S * 0.58],
    color: 'dark', alpha: 0.66,
    close: { size: keys([0, 1], [0.35, 0]), alpha: keys([0, 1], [0.35, 0]) },
  });

  // 2. Steam rising behind the sticker, drifting past its die-cut edge in 3D.
  const back = frac(phase + 0.5);
  fx.volume({
    ...steamPaint,
    name: 'steam', fallback: steamWisp,
    pos: (u: number) => {
      const c = cycle(u, back);
      return [S * (-0.30 - 0.36 * sway * Math.sin(TAU * c + phase * TAU)), S * (0.44 + (0.95 + 0.22 * sway) * c), -0.32 * S];
    },
    size: [
      (u: number) => S * 0.60 * outward * grow(u, back),
      (u: number) => S * 0.68 * outward * grow(u, back),
    ],
    thickness: 0.62,
    density: dens,
    turbulence: 0.55 + 0.32 * warp,
    flow: 0.42 + 0.25 * sway,
    alpha: (u: number) => veil(u, back, 0.86), glow: soft ? 0.4 : 0,
    p: { phase: back, curl: 0.72 + 0.24 * steam, billow: 0.15 + 0.35 * steam, veil: 0.95 },
    close: shut,
  });

  // 3. The die-cut sticker itself: a solid extruded seal standing upright on the floor.
  fx.mesh({
    name: 'sticker', geometry: { kind: 'extrude', outline: stickerOutline(count), depth: 0.16, bevel: 0.026 },
    size: S, pos: [0, 0, S], variation: 0, rot: 0, tilt: 0,
    color: 'core', color2: 'secondary', color3: 'primary', rim: 0.55, emissive: 0.06,
    close: shrinkClose,
    fallback: {
      shape: stickerFront,
      spec: {
        name: 'sticker', pos: [0, S], size: S, color: 'core', color2: 'secondary', color3: 'primary',
        glow: 0, p: { lobes: count }, close: shrinkClose,
      },
    },
  });

  // 4. The holographic foil print on its face, rainbow bands bent by the rising steam.
  fx.shape(holoFoil, {
    name: 'foil', pos: [0, S, 0.093 * S], facing: 'upright', size: S,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.18 : 0,
    p: {
      angle, lobes: count, bands, warp: warp * (calm ? 0.45 : 1), phase, dispersion,
      spectrum: fx.recoloured('foil') ? 0 : 1, sway: 0.34 + 0.14 * drift, sparkle: 0.45 + 0.22 * glints,
      flat: fx.look.solid > 0 ? 1 : 0,
    },
    close: shrinkClose,
  });

  // 5. Steam drifting in front of the sticker, warping its colours.
  const front = frac(phase);
  fx.volume({
    ...steamPaint,
    name: 'steam', fallback: steamWisp,
    pos: (u: number) => {
      const c = cycle(u, front);
      return [S * (0.24 + 0.34 * sway * Math.sin(TAU * c + phase * TAU * 2)), S * (0.42 + (0.98 + 0.22 * sway) * c), 0.34 * S];
    },
    size: [
      (u: number) => S * 0.64 * outward * grow(u, front),
      (u: number) => S * 0.74 * outward * grow(u, front),
    ],
    thickness: 0.62,
    density: dens,
    turbulence: 0.55 + 0.32 * warp,
    flow: 0.42 + 0.25 * sway,
    alpha: (u: number) => veil(u, front, 0.82), glow: soft ? 0.4 : 0,
    p: { phase: front, curl: 0.72 + 0.24 * steam, billow: 0.15 + 0.35 * steam, veil: 0.9 },
    close: shut,
  });

  // 6. Fine steam motes drifting through the air in front of and around the sticker.
  fx.field({
    name: 'wisps', sprite: 'puff', material: 'steam',
    rate: 24 * steam * fx.intensity * (calm ? 0.6 : 1), life: [0.5, 1],
    from3d: { shape: 'box', at: [0, S, 0.10 * S], w: 1.35 * S, h: 1.5 * S, d: 0.9 * S },
    dir: Math.PI / 2, spread: 0.55, tilt: 0.45, speed: [0.08, 0.22],
    gravity: -0.45, drag: 0.9,
    flow: { strength: 0.28 + 0.16 * sway, scale: 0.55, scroll: 0.9, z: 0.16 },
    size: [0.07, 0.14], sizeOver: (u: number) => 0.7 + 0.7 * u,
    color: ['primary', 'accent', 'core'],
    alphaOver: fade(0.18, 0.55), glow: soft ? 0.5 : 0,
  });

  // 7. Twinkling glints scattered over the foil face.
  fx.sprites({
    name: 'glints', sprite: 'flare', rate: 8 * glints * fx.intensity * (calm ? 0.55 : 1), life: [0.5, 1],
    from: { shape: 'box', w: 1.42 * S, h: 1.5 * S, at: [0, S] },
    speed: [0, 0.05], drag: 1.5,
    size: [0.06, 0.15], sizeOver: keys([0, 0.4], [0.35, 1], [1, 0.55]),
    alphaOver: keys([0, 0], [0.22, 1], [0.62, 1], [1, 0]),
    rot: [0, Math.PI], spin: [-1.2, 1.2],
    color: ['core', 'accent', 'primary', 'secondary'], glow: soft ? 0.9 : 0,
    depthOffset: 0.105 * S,
  });

  fx.sound('hiss', { loop: true, volume: 0.22, pitch: 1.05 });
}

export default defineEffect({
  id: 'ambient.holo-sticker-steam',
  title: 'Steam-warped holographic sticker',
  category: 'ambient',
  use: 'Play on a holographic die-cut sticker standing on the floor while drifting steam bends the rainbow bands across its foil.',
  find: {
    en: ['steam warps holographic sticker colors', 'steam bends rainbow on a holo sticker', 'holographic foil in drifting steam', 'iridescent sticker with rising steam', 'tilted foil shifts colors in mist'],
    zh: ['蒸汽弯曲全息贴纸的彩虹色', '水汽让镭射贴纸变色', '全息贴纸与蒸汽', '彩虹箔被蒸汽扭曲'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: PERIOD, attack: 0.2, release: RELEASE,
  extent: 1.5, extentMax: 3, center: [0, 1.05],
  kind: 'vapour', objects: ['sticker'], elemental: true,
  params: {
    size: { default: 1, min: 0.78, max: 1.38, about: 'Half-height of the die-cut sticker standing on the origin, in units.' },
    lobes: { default: 8, min: 5, max: 12, about: 'Scallops around the die-cut sticker outline.' },
    tilt: { default: 0.85, min: 0.25, max: 1.15, about: 'How far the foil viewing angle rocks either way, in radians: it sweeps the rainbow across the face.' },
    bands: { default: 1.5, min: 0.7, max: 2.6, about: 'Number of rainbow bands across the foil.' },
    warp: { default: 1, min: 0.2, max: 2, about: 'How strongly the rising steam bends the rainbow bands.' },
    dispersion: { default: 0.85, min: 0.25, max: 1.3, about: 'Spread of viewing angles across the face, which curves the bands.' },
    steam: { default: 1, min: 0.25, max: 1.8, about: 'Thickness and amount of drifting steam.' },
    drift: { default: 1, min: 0.4, max: 1.8, about: 'How far the steam billows sway and climb across the sticker.' },
    glints: { default: 1, min: 0.25, max: 2, about: 'How many glints twinkle on the foil.' },
  },
  variants: {
    opal: { about: 'A soft pastel foil with broad bands and a gentle rock.', colors: ['#ffb3ec', '#9be7ff', '#fff2a8'], params: { tilt: 0.5, bands: 0.9, dispersion: 0.55, warp: 0.85 }, speed: 0.82 },
    billows: { about: 'Thick rolling steam curls the rainbow while the foil barely glints.', colors: ['#d8f2ff', '#7a9cc4', '#ffffff'], params: { steam: 1.8, warp: 2, drift: 1.6, glints: 0.4, tilt: 0.7 } },
    still: { about: 'A dry sticker in still air: bold tilt-driven foil with no steam.', params: { tilt: 1.1, bands: 2.2, warp: 0.2 }, parts: { steam: { off: true }, wisps: { off: true } } },
    mini: { about: 'A small quick sticker with tight scallops for a tiny prop.', scale: 0.66, speed: 1.4, params: { lobes: 12, size: 0.9, glints: 1.6 } },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
