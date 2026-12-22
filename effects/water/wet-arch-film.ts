import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import type { Vec3 } from '../../core/types.ts';
import { archFace, archPuddle, archRipple, waterDrop, wetFilm } from '../../shapes/wet-arch-film.ts';

type Params = 'span' | 'coverage' | 'count' | 'flow' | 'dropSize' | 'formTime' | 'spray' | 'pool' | 'ripple';

// One period of the held loop: 4 s is a whole number of drawings at 15 fps (toon) and 12 fps (pixel).
// Every layer repeats every period from its own start, and its curves are zero outside its own window.
const PERIOD = 4;
const RELEASE = 0.7;

// The arch in base units (a half-width of 1.5): springing height, outer radius, opening radius and thickness.
const H0 = 0.92;
const R_OUT = 1.5;
const R_IN = 0.9;
const DEPTH = 0.52;
const TOP = H0 + R_OUT;
const CY = TOP / 2; // centre height of the arch at base scale
const CARD_HW = 1.59; // half-width of the face card, with a margin round the arch
const CARD_HH = CY + 0.06; // half-height of the face card (the bottom sits 0.06 below the ground line)
const R_MID = (R_OUT + R_IN) / 2;

// Normalised card coordinates of the arch face (1 unit = CARD_HH effect units at scale 1), shared by both cards.
const Q_ASPECT = CARD_HW / CARD_HH;
const Q_YC = CY / CARD_HH;
const Q_ROUT = R_OUT / CARD_HH;
const Q_RIN = R_IN / CARD_HH;
const Q_Y0 = H0 / CARD_HH;

const GRAV = 8.4; // nominal fall acceleration of a drop, units per second squared
const V0 = 0.24; // small downward speed when a drop lets go, units per second
const SPLAT_DUR = 0.44; // seconds a landed drop flattens and spreads
const RIPPLE_DUR = 1.15; // seconds for an impact ring to spread and thin
const BELLY = 0.15; // half-width of a drop's belly at dropSize 1, before site and scale factors

// Where the drops gather: under the crown of the opening and at both springing corners of the inner arc.
const SITES: readonly { x: number; y: number; z: number; swing: number }[] = [
  { x: 0, y: H0 + R_IN, z: 0.04, swing: 1 },
  { x: -R_IN + 0.03, y: H0, z: 0.13, swing: 0.86 },
  { x: R_IN - 0.03, y: H0, z: -0.08, swing: 1.06 },
];

/** The archway's front elevation in [right, up] units, a simple outline with the opening cut from the bottom. */
function archOutline(): Array<readonly [number, number]> {
  const pts: Array<readonly [number, number]> = [[-R_OUT, 0], [-R_OUT, H0]];
  const no = 18;
  for (let i = 1; i < no; i += 1) {
    const a = Math.PI - (i * Math.PI) / no;
    pts.push([R_OUT * Math.cos(a), H0 + R_OUT * Math.sin(a)]);
  }
  pts.push([R_OUT, H0], [R_OUT, 0], [R_IN, 0], [R_IN, H0]);
  const ni = 10;
  for (let i = 1; i < ni; i += 1) {
    const a = (i * Math.PI) / ni;
    pts.push([R_IN * Math.cos(a), H0 + R_IN * Math.sin(a)]);
  }
  pts.push([-R_IN, H0], [-R_IN, 0]);
  return pts;
}

const wrap = (t: number, d: number): number => ((t % d) + d) % d;

/** Shared builder for the normal and reduced-motion plays; `calm` slows the film and softens the splashes. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = p.span / 1.5;
  const soft = fx.look.edge > 0.2;
  const closeShrink = { size: keys([0, 1], [1, 0]) };
  const closeGrow = { p: { grow: keys([0, 1], [1, 0]) }, alpha: keys([0, 1], [0.85, 1], [1, 0]) };
  const closeRibbon = { size: keys([0, 0.22], [1, 0], [1, 0]), alpha: (e: number): number => (e < 0.22 ? 1 : 0) };
  const seed = fx.rand.next();
  const voussoirs = 9;
  const faceCommon = { aspect: Q_ASPECT, yc: Q_YC, rout: Q_ROUT, rin: Q_RIN, y0: Q_Y0 };
  const face = { dur: PERIOD, pos: [0, CY * k, 0] as Vec3, facing: 'upright' as const, size: [CARD_HW * k, CARD_HH * k] as const, close: closeGrow };
  const zFront = (DEPTH * k) / 2;

  // ---- 1. pool: a shallow puddle already lying on the floor under the arch opening, its sheen drifting slowly.
  const poolSeed = 1.1 + fx.rand.next() * 2.4;
  const sheenPhase = fx.rand.range(0, TAU);
  const poolW = 1.05 * k * p.pool;
  const poolD = poolW * 0.58;
  fx.shape(archPuddle, {
    name: 'pool', space: 'ground', dur: PERIOD, pos: [0, 0, 0.02],
    size: [poolW, poolD],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.18 : 0.05,
    close: closeShrink,
    p: {
      seed: poolSeed, gloss: 0.9, wob: calm ? 0.3 : 1,
      sheen: (u: number): number => (calm ? 0.52 : 0.5 + 0.45 * Math.sin(TAU * u + sheenPhase)),
    },
  });

  // ---- 2. arch: the solid stone archway standing on the floor, with a front-face card for its masonry.
  const archSolid = { kind: 'extrude' as const, outline: archOutline(), depth: DEPTH, bevel: 0.02 };
  fx.mesh({
    name: 'arch', geometry: archSolid, dur: PERIOD, size: k, pos: [0, 0, 0], variation: 0,
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.55, emissive: soft ? 0.16 : 0.08,
    close: closeShrink, fallback: 'none',
  });
  fx.shape(archFace, {
    ...face, name: 'arch', pos: [0, CY * k, zFront + 0.02 * k],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.12 : 0.04,
    p: { ...faceCommon, grow: 1, seed, rows: 5, voussoirs, gloss: 1 },
  });

  // ---- 3. film: the wet film on the arch face, its front creeping down from the crown in streaming rivulets.
  fx.shape(wetFilm, {
    ...face, name: 'film', pos: [0, CY * k, zFront + 0.04 * k],
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: soft ? 0.26 : 0.06,
    p: {
      ...faceCommon, grow: 1, cover: p.coverage, streams: Math.max(1, Math.round(p.count)),
      flow: calm ? p.flow * 0.42 : p.flow, seed: seed + 0.37, gloss: 1,
    },
  });

  // ---- 4. runnels: raised water threads hugging the face, running down both curves of the ring and the piers.
  const runnelPhase = fx.rand.range(0, TAU);
  const arcLen = R_MID * (Math.PI / 2);
  const dropLen = H0 - 0.08;
  const fracArc = arcLen / (arcLen + dropLen);
  const runZ = zFront + 0.07 * k;
  const runW = 0.09 * k;
  for (const side of [-1, 1] as const) {
    const ph = runnelPhase + (side < 0 ? 0 : 1.9);
    fx.ribbon({
      name: 'runnels', dur: PERIOD, segments: 24,
      path: (s: number, u: number): Vec3 => {
        let x: number;
        let y: number;
        if (s < fracArc) {
          const theta = (Math.PI / 2) * (1 - s / fracArc);
          x = side * R_MID * Math.cos(theta);
          y = H0 + R_MID * Math.sin(theta);
        } else {
          const q = (s - fracArc) / (1 - fracArc);
          x = side * R_MID;
          y = H0 - q * dropLen;
        }
        const sway = 0.045 * Math.sin(TAU * u + s * 4.0 + ph);
        const bulge = 0.03 * Math.sin(TAU * (u * 2.0) + s * 7.0 + ph);
        return [x * k + side * sway * k, y * k + bulge * k, runZ + 0.02 * k * Math.sin(TAU * u + s * 5.0 + ph)];
      },
      width: (u: number): number => runW * (0.86 + 0.14 * Math.sin(TAU * (u * 2.0) + ph)),
      taper: (s: number): number => 0.35 + 0.65 * Math.pow(Math.sin(Math.PI * clamp01(s)), 0.7),
      color: ['primary', 'accent', 'core'],
      glow: soft ? 0.42 : 0.1,
      close: closeRibbon,
    });
  }

  // ---- 5. drips: each site swells a drop, lets it go, falls under the game's gravity and wind, splats and rings.
  const n = SITES.length;
  const hitPhase = 0.5 + (fx.rand.next() - 0.5) * 0.4;
  const ripReach = p.ripple * k;
  for (let i = 0; i < n; i += 1) {
    const site = SITES[i]!;
    const x = site.x * k;
    const attachY = site.y * k;
    const z = site.z * k;
    const scaleR = BELLY * p.dropSize * k * site.swing * fx.rand.range(0.92, 1.06);
    const swellDur = p.formTime * fx.rand.range(0.86, 1.14);
    const maxLen = Math.max(0.12 * k, attachY - 0.14 * k);
    const hangLen = Math.min(maxLen, scaleR * 2.6);
    const hHang = hangLen / 1.6;
    const wHang = (scaleR / 0.72) * 0.92;
    const wFall = scaleR / 0.72;
    const hFall = wFall * 1.12;
    const wSplat = wFall * 1.9;
    const hSplat = wFall * 0.5;
    const centerDetach = attachY - 0.76 * hHang;
    const landY = 0.8 * hFall;
    const fallDist = Math.max(0.08, centerDetach - landY);
    const fallDur = (-V0 + Math.sqrt(V0 * V0 + 2 * GRAV * fallDist)) / GRAV;
    const hitLocal = swellDur + fallDur;
    const endLocal = hitLocal + SPLAT_DUR;
    const hitWorld = wrap(((i + 0.5 + 0.18 * fx.rand.range(-1, 1)) / n) * PERIOD + hitPhase * PERIOD, PERIOD);
    const formStart = wrap(hitWorld - hitLocal, PERIOD);
    const detachWorld = wrap(hitWorld - fallDur, PERIOD);
    const xImpact = x + 0.5 * fx.look.wind * fallDur * fallDur;
    const ripSeed = poolSeed + i * 1.7;
    const tAt = (u: number): number => u * PERIOD;

    const tailAt = (t: number): number => {
      if (t < swellDur) return 0.72 + 0.28 * clamp01(t / swellDur);
      if (t < swellDur + 0.14) return 1.0 - 0.92 * clamp01((t - swellDur) / 0.14);
      return 0.08;
    };
    const sizeAt = (t: number): readonly [number, number] => {
      if (t <= 0 || t >= endLocal) return [0, 0];
      if (t < swellDur) {
        const g = 0.12 + 0.88 * ease.outCubic(clamp01(t / (0.62 * swellDur)));
        return [wHang * g, hHang * g];
      }
      if (t < hitLocal) {
        const f = ease.outCubic(clamp01((t - swellDur) / Math.min(0.16, fallDur)));
        return [wHang + (wFall - wHang) * f, hHang + (hFall - hHang) * f];
      }
      const v = clamp01((t - hitLocal) / SPLAT_DUR);
      const spread = ease.outCubic(clamp01(v / 0.32));
      const shrink = 1 - ease.in(clamp01((v - 0.55) / 0.45));
      return [(wFall + (wSplat - wFall) * spread) * shrink, (hFall + (hSplat - hFall) * spread) * shrink];
    };
    const posAt = (t: number): Vec3 => {
      if (t < swellDur) {
        const h = sizeAt(t)[1];
        return [x, attachY - 0.76 * h, z];
      }
      if (t < hitLocal) {
        const tF = Math.max(0, t - swellDur);
        const acc = 0.5 * tF * tF;
        const y = centerDetach - V0 * tF + (fx.look.lift - GRAV * fx.look.gravity) * acc;
        return [x + fx.look.wind * acc, y, z];
      }
      const h = sizeAt(t)[1];
      return [xImpact, 0.8 * h, z];
    };
    const alphaAt = (t: number): number => {
      if (t <= 0 || t >= endLocal) return 0;
      if (t < hitLocal) return 1;
      return keys([0, 1], [0.72, 1], [1, 0])(clamp01((t - hitLocal) / SPLAT_DUR));
    };

    fx.shape(waterDrop, {
      name: 'drips', at: formStart, dur: PERIOD,
      pos: (u: number): Vec3 => posAt(tAt(u)),
      size: [(u: number): number => sizeAt(tAt(u))[0], (u: number): number => sizeAt(tAt(u))[1]],
      color: 'core', color2: 'primary', color3: 'accent',
      glow: soft ? 0.55 : 0.09,
      alpha: (u: number): number => alphaAt(tAt(u)),
      close: closeShrink,
      p: { tail: (u: number): number => tailAt(tAt(u)), gloss: 0.9, wob: calm ? 0.25 : 0.55 },
    });

    const ripAt = (u: number): number => u * PERIOD;
    fx.shape(archRipple, {
      name: 'ripples', at: hitWorld, dur: PERIOD, space: 'ground',
      pos: [xImpact, -site.z * k, 0.015],
      size: (u: number): number => {
        const t = ripAt(u);
        if (t <= 0 || t >= RIPPLE_DUR) return 0;
        return ripReach * 1.06 * (0.33 + 0.67 * ease.outCubic(t / RIPPLE_DUR));
      },
      color: 'accent', color2: 'primary', color3: 'core',
      glow: soft ? 0.28 : 0.07,
      alpha: (u: number): number => {
        const t = ripAt(u);
        if (t <= 0 || t >= RIPPLE_DUR) return 0;
        return keys([0, 1], [0.55, 0.94], [1, 0])(t / RIPPLE_DUR);
      },
      close: closeShrink,
      p: {
        radius: (u: number): number => 0.24 + 0.54 * ease.outCubic(clamp01(ripAt(u) / RIPPLE_DUR)),
        width: (u: number): number => Math.max(0, 0.27 * (1 - Math.pow(clamp01(ripAt(u) / RIPPLE_DUR), 0.8))),
        seed: ripSeed,
      },
    });

    fx.sound('drip', { at: detachWorld, volume: 0.3, pitch: 0.84 + 0.1 * (i % 2) });
    fx.sound('splash', { at: hitWorld, volume: 0.18, pitch: 0.72 + 0.12 * ((i + 1) % 2) });
  }

  // ---- 6. spray: fine droplets shed from the arch's underside, filling the opening in depth and falling to the floor.
  fx.field({
    name: 'spray', sprite: 'drop', rate: Math.max(1, p.spray * fx.intensity),
    life: [0.4, 0.5],
    from: { shape: 'line', from: [-0.75 * k, 0.9 * k], to: [0.75 * k, 0.9 * k] },
    from3d: { shape: 'box', at: [0, 0.9 * k, 0.02 * k], w: 1.5 * k, h: 0.36 * k, d: 0.34 * k },
    dir: -Math.PI / 2, spread: 0.32, speed: [0.04, 0.26], gravity: 5.6, drag: 0.15,
    size: [0.03 * k, 0.062 * k],
    sizeOver: keys([0, 1], [0.3, 1], [0.82, 0.86], [1, 0]),
    alphaOver: keys([0, 1], [0.72, 0.92], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.55 : 0.12,
    close: closeShrink,
  });

  fx.sound('rain', { loop: true, volume: Math.min(0.5, 0.08 + 0.018 * p.spray) });
}

export default defineEffect({
  id: 'water.wet-arch-film',
  title: 'Wet film dripping down an arch',
  category: 'water',
  use: 'Place on a wet stone archway in rain to show a glossy film creeping over its face and drops gathering under the crown and springing to fall into the puddle below.',
  find: {
    en: ['wet film dripping down arch', 'water running down stone arch', 'dripping archway', 'wet masonry arch', 'drops falling from arch'],
    zh: ['水膜沿拱门流下', '湿石拱门滴水', '拱门滴水', '雨水从拱顶流下', '石拱流水'],
  },
  events: ['weather.rain', 'weather.storm'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.7,
  extentMax: 2.5,
  center: [0, 1.21],
  kind: 'drops',
  objects: ['arch'],
  elemental: true,
  params: {
    span: { default: 1.5, min: 1.15, max: 1.95, about: 'Half-width of the arch in units.' },
    coverage: { default: 0.46, min: 0.22, max: 1, about: 'How far down the arch face the wet film reaches from the crown; 1 wets it to the floor.' },
    count: { default: 6, min: 3, max: 9, about: 'Number of rivulets streaming down the wet film.' },
    flow: { default: 1, min: 0.55, max: 1.75, about: 'Speed of the rivulets and beads down the face.' },
    dropSize: { default: 1, min: 0.65, max: 1.45, about: 'Size multiplier of each hanging and falling drop.' },
    formTime: { default: 1.05, min: 0.7, max: 1.5, about: 'Seconds each drop swells at its corner before letting go.' },
    spray: { default: 12, min: 2, max: 20, about: 'Fine droplets falling from the arch underside per second.' },
    pool: { default: 1, min: 0.6, max: 1.45, about: 'Size multiplier of the floor puddle under the arch.' },
    ripple: { default: 0.56, min: 0.34, max: 0.86, about: 'Reach of each impact ripple spreading over the floor, in units.' },
  },
  variants: {
    monsoon: {
      about: 'A storm-soaked arch: the film covers the whole face, dense fast rivulets run down and heavy drops fill a wide rippling pool.',
      speed: 1.15,
      colors: ['#54c4f0', '#1e4f80', '#ffd166'],
      params: { coverage: 1, count: 9, flow: 1.7, dropSize: 1.35, formTime: 0.72, spray: 20, pool: 1.35, ripple: 0.82 },
    },
    seep: {
      about: 'A slow mossy seep: a shallow film creeps over the crown while a few lazy drops fall into a small puddle.',
      speed: 0.7,
      colors: ['#7fd6a8', '#2b6b4e', '#b7ffd0'],
      params: { coverage: 0.32, count: 3, flow: 0.6, dropSize: 0.75, formTime: 1.45, spray: 4, pool: 0.7, ripple: 0.38 },
    },
    glisten: {
      about: 'Only the raised runnels, drops and puddle shine on bare stone, with the wet film switched off.',
      speed: 1.05,
      parts: { film: { off: true } },
      params: { count: 9, flow: 1.3, dropSize: 1.2, formTime: 0.9, ripple: 0.72 },
    },
    frostmelt: {
      about: 'Cold meltwater: slow pale streams, large clinging drops and a wide blue pool.',
      speed: 0.78,
      colors: ['#8fd4ff', '#274a80', '#ffd9f0'],
      params: { coverage: 0.85, count: 5, flow: 0.65, dropSize: 1.3, formTime: 1.42, spray: 6, pool: 1.2, ripple: 0.75 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
