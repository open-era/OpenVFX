import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import type { Vec3 } from '../../core/types.ts';
import { greaseDrip, greasePool, greaseRipple, railBar } from '../../shapes/grease-rail-drip.ts';

type Params = 'span' | 'railHeight' | 'count' | 'dropSize' | 'formTime' | 'sag' | 'pool' | 'ripple' | 'splash';

// One period of the held loop: 5 s is a whole number of drawings at both 15 fps (toon) and 12 fps (pixel).
// Every drip layer repeats every period from its own start, and its curves are zero outside its event window,
// so the loop seam is continuous. The release shrinks every standing part cleanly to nothing in every theme.
const PERIOD = 5;
const RELEASE = 0.7;
const RAIL_H = 0.11; // half-height of the steel rail
const RAIL_W = 0.1; // half-depth of the rail across its width
const RAIL_GRAV = 10; // nominal downward acceleration of a thick drop, units per second squared
const V0 = 0.35; // small downward speed at the moment a drop lets go, units per second
const RIPPLE_DUR = 1.05; // seconds for an impact ring to spread and flatten
const SPLAT_DUR = 0.42; // seconds a landed clump spreads before merging into the puddle
const BASE_BELLY = 0.23; // half-width of a drop's round belly at default dropSize, in units

/** Flat side-view I-beam section in [across, up] local units, extruded along the rail. */
const IBEAM: readonly (readonly [number, number])[] = [
  [-0.1, 0.11], [0.1, 0.11], [0.1, 0.068], [0.026, 0.068],
  [0.026, -0.068], [0.095, -0.068], [0.095, -0.11], [-0.095, -0.11],
  [-0.095, -0.068], [-0.026, -0.068], [-0.026, 0.068], [-0.1, 0.068],
];

/** Clean shrink to nothing over the release, shared by every part in both builds. */
const closeShrink = { size: keys([0, 1], [1, 0]) };

/** Ribbons close by narrowing and cutting their alpha off before the last frame, so no zero-width vertices linger. */
const closeRibbonFlat = { size: keys([0, 0.56], [1, 0], [1, 0]), alpha: (e: number): number => (e < 0.56 ? 1 : 0) };
const closeRibbonSoft = { size: keys([0, 0.8], [1, 0], [1, 0]), alpha: keys([0, 1], [0.8, 0.55], [1, 0]) };

const wrap = (t: number, d: number): number => ((t % d) + d) % d;

/** Shared builder for the normal and reduced-motion plays; `calm` holds the sway and thins the spatter. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const closeRibbon = fx.look.solid > 0 ? closeRibbonFlat : closeRibbonSoft;
  const halfLen = p.span * k;
  const Y = p.railHeight;
  const attachY = Y - RAIL_H + 0.012;
  const railHalfW = halfLen + 0.02;
  const n = Math.max(2, Math.min(5, Math.round(p.count * Math.min(2, fx.intensity))));
  const formDur = p.formTime;
  const sag = p.sag;
  const R = BASE_BELLY * p.dropSize * k;
  const poolW = Math.max(0.5, halfLen * 0.95 * p.pool);
  const poolD = poolW * 0.36;
  const rippleReach = Math.max(0.22, p.ripple * k);
  const poolSeed = 1.1 + fx.rand.next() * 2.2;
  const coatPhase = fx.rand.range(0, TAU);
  const sheenPhase = fx.rand.range(0, TAU);
  const phase = fx.rand.next();

  // ---- 1. pool: thick grease already pooled on the floor beneath the rail, its sheen drifting slowly.
  fx.shape(greasePool, {
    name: 'pool', space: 'ground', dur: PERIOD, pos: [0, 0],
    size: [poolW, poolD],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.2 : 0.05,
    close: closeShrink,
    p: {
      seed: poolSeed, gloss: 0.9, wob: calm ? 0.25 : 1,
      sheen: (u: number): number => (calm ? 0.52 : 0.5 + 0.45 * Math.sin(TAU * u + sheenPhase)),
    },
  });

  // ---- 2. rail: the solid steel rail the grease clings to. The solid lies along the scene at height Y;
  // the flat fallback draws the same bar's side elevation where solids are shown as silhouettes.
  const railGeom = { kind: 'extrude' as const, outline: IBEAM, depth: 2 * railHalfW, bevel: 0.006 };
  fx.mesh({
    name: 'rail', geometry: railGeom, dur: PERIOD, size: 1, pos: [0, 0, Y], rot: Math.PI / 2, variation: 0,
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.55, emissive: soft ? 0.2 : 0.1,
    close: closeShrink,
    fallback: {
      shape: railBar,
      spec: {
        name: 'rail', dur: PERIOD, pos: [0, Y], size: [railHalfW, RAIL_H * 1.05],
        color: 'primary', color2: 'secondary', color3: 'accent',
        glow: soft ? 0.2 : 0.05, p: { gloss: 0.9 }, close: closeShrink,
      },
    },
  });

  // ---- 3. coating: a thick uneven band of grease draped along the rail's underside and front edge in 3D,
  // with a thin gloss ribbon running along it. Their paths carry z so they sit in space on the rail.
  const coatY = Y - RAIL_H * 1.32;
  const coatZ = RAIL_W * 0.9;
  const coatThick = 0.27 * k;
  fx.ribbon({
    name: 'coating', dur: PERIOD, segments: 26,
    path: (s: number, u: number): Vec3 => {
      const x = -halfLen + 2 * halfLen * s;
      const lump = 0.5 + 0.5 * Math.sin(s * 9.0 + coatPhase + Math.sin(s * 23.0 - coatPhase) * 0.6);
      const y = coatY - 0.068 * k * lump * (0.6 + 0.4 * sag);
      const z = coatZ + 0.06 * k * Math.sin(s * 6.0 + coatPhase * 0.7 + TAU * u);
      return [x, y, z];
    },
    width: (u: number): number => coatThick * (0.90 + 0.12 * Math.sin(TAU * u + coatPhase)),
    taper: (s: number): number => 0.45 + 0.55 * Math.pow(Math.sin(Math.PI * clamp01(s)), 0.45),
    color: 'primary',
    glow: soft ? 0.22 : 0.05,
    close: closeRibbon,
  });
  fx.ribbon({
    name: 'coating', dur: PERIOD, segments: 20,
    path: (s: number, u: number): Vec3 => {
      const x = -halfLen * 1.01 + 2.02 * halfLen * s;
      const y = coatY + 0.07 * k + 0.016 * Math.sin(s * 11.0 + coatPhase * 1.4);
      const z = coatZ + 0.07 * k + 0.024 * Math.sin(s * 5.0 + coatPhase + TAU * u);
      return [x, y, z];
    },
    width: 0.045 * k,
    taper: (s: number): number => 0.35 + 0.65 * Math.sin(Math.PI * s),
    color: ['accent', 'core', 'accent'],
    glow: soft ? 0.55 : 0.16,
    close: closeRibbon,
  });

  // ---- 4. drips: each heavy drop swells under the rail, sags into a long neck, lets go, falls under the game's
  // gravity and wind, then flattens on the floor; a slow thick ring and a few sticky droplets follow its impact.
  const usable = Math.max(0.1, halfLen - 0.16);
  const hitPhase = 0.5 + (phase - 0.5) * 0.4;
  for (let i = 0; i < n; i += 1) {
    const slot = (i + 0.5 + fx.rand.range(-0.20, 0.20)) / n;
    const x = -usable + 2 * usable * clamp01(slot);
    const z = RAIL_W * fx.rand.range(-0.62, 0.55);
    const scaleR = R * fx.rand.range(0.88, 1.12);
    const swellDur = formDur * fx.rand.range(0.88, 1.12);

    // A sagging drop hangs at most to just above the floor; thick grease stretches into a long strand.
    const maxLen = Math.max(0.12, attachY - 0.16);
    const hangLen = Math.min(maxLen, scaleR * (1.5 + 1.9 * sag));
    const hHang = hangLen * 0.5;
    const wHang = scaleR / 0.58;
    const hFall = scaleR * 1.45;
    const wFall = scaleR / 0.682;
    const hSplat = scaleR * 0.55;
    const wSplat = scaleR * 2.6;
    const centerDetach = attachY - hHang;
    const impactLift = 0.86 * hFall;
    const fallDist = Math.max(0.06, centerDetach - impactLift);
    const fallDur = (-V0 + Math.sqrt(V0 * V0 + 2 * RAIL_GRAV * fallDist)) / RAIL_GRAV;
    const hitLocal = swellDur + fallDur;
    const endLocal = hitLocal + SPLAT_DUR;
    const hitWorld = wrap((i + 0.5 + 0.18 * fx.rand.range(-1, 1)) / n * PERIOD + hitPhase * PERIOD, PERIOD);
    const formStart = wrap(hitWorld - hitLocal, PERIOD);
    const detachWorld = wrap(hitWorld - fallDur, PERIOD);
    const xImpact = x + 0.5 * fx.look.wind * fallDur * fallDur;
    const ripSeed = poolSeed + i * 1.7;
    const tAt = (u: number): number => u * PERIOD;

    const tailAt = (t: number): number => {
      if (t < swellDur) return 0.35 + 0.65 * Math.pow(clamp01(t / swellDur), 0.8);
      if (t < hitLocal) return 1.0 - 0.68 * ease.outCubic(clamp01((t - swellDur) / fallDur / 0.45));
      return 0.32 - 0.27 * ease.outCubic(clamp01((t - hitLocal) / SPLAT_DUR / 0.42));
    };
    const heightAt = (t: number): number => {
      if (t < swellDur) return hHang * (0.16 + 0.84 * Math.pow(clamp01(t / swellDur), 1.45));
      if (t < hitLocal) return hHang + (hFall - hHang) * ease.outCubic(clamp01((t - swellDur) / fallDur / 0.35));
      const v = clamp01((t - hitLocal) / SPLAT_DUR);
      const spread = ease.outCubic(clamp01(v / 0.36));
      const shrink = 1 - ease.in(clamp01((v - 0.6) / 0.4));
      return (hFall + (hSplat - hFall) * spread) * shrink;
    };
    const widthAt = (t: number): number => {
      if (t < swellDur) return wHang * (0.06 + 0.94 * ease.outCubic(clamp01(t / swellDur)));
      if (t < hitLocal) return wHang + (wFall - wHang) * ease.outCubic(clamp01((t - swellDur) / fallDur / 0.35));
      const v = clamp01((t - hitLocal) / SPLAT_DUR);
      const spread = ease.outCubic(clamp01(v / 0.36));
      const shrink = 1 - ease.in(clamp01((v - 0.6) / 0.4));
      return (wFall + (wSplat - wFall) * spread) * shrink;
    };
    const sizeAt = (t: number): [number, number] => (t <= 0 || t >= endLocal ? [0, 0] : [widthAt(t), heightAt(t)]);
    const posAt = (t: number): Vec3 => {
      if (t < swellDur) return [x, attachY - heightAt(t), z];
      if (t < hitLocal) {
        const tF = Math.max(0, t - swellDur);
        const acc = 0.5 * tF * tF;
        const y = centerDetach - V0 * tF + (fx.look.lift - RAIL_GRAV * fx.look.gravity) * acc;
        return [x + fx.look.wind * acc, y, z];
      }
      return [xImpact, 0.86 * heightAt(t), z];
    };
    const alphaAt = (t: number): number => {
      if (t <= 0 || t >= endLocal) return 0;
      if (t < hitLocal) return 1;
      return keys([0, 1], [0.72, 1], [1, 0])(clamp01((t - hitLocal) / SPLAT_DUR));
    };

    // Slow thick impact ring spreading on the floor around the landing point.
    const ripAt = (u: number): number => u * PERIOD;
    const rippleSize = (u: number): number => {
      const t = ripAt(u);
      if (t <= 0 || t >= RIPPLE_DUR) return 0;
      return rippleReach * 1.08 * (0.34 + 0.66 * ease.outCubic(t / RIPPLE_DUR));
    };
    const rippleAlpha = (u: number): number => {
      const t = ripAt(u);
      if (t <= 0 || t >= RIPPLE_DUR) return 0;
      return keys([0, 1], [0.55, 0.94], [1, 0])(t / RIPPLE_DUR);
    };
    fx.shape(greaseRipple, {
      name: 'ripples', at: hitWorld, dur: PERIOD, space: 'ground',
      pos: [xImpact, -z], size: rippleSize,
      color: 'accent', color2: 'primary', color3: 'core',
      glow: soft ? 0.3 : 0.06,
      alpha: rippleAlpha,
      close: closeShrink,
      p: {
        radius: (u: number): number => 0.22 + 0.56 * ease.outCubic(clamp01(ripAt(u) / RIPPLE_DUR)),
        width: (u: number): number => Math.max(0, 0.26 * (1 - Math.pow(clamp01(ripAt(u) / RIPPLE_DUR), 0.8))),
        seed: ripSeed,
      },
    });

    fx.shape(greaseDrip, {
      name: 'drips', at: formStart, dur: PERIOD,
      pos: (u: number): Vec3 => posAt(tAt(u)),
      size: [(u: number): number => sizeAt(tAt(u))[0], (u: number): number => sizeAt(tAt(u))[1]],
      color: 'primary', color2: 'secondary', color3: 'accent',
      glow: soft ? 0.36 : 0.05,
      alpha: (u: number): number => alphaAt(tAt(u)),
      close: closeShrink,
      p: {
        tail: (u: number): number => tailAt(tAt(u)),
        gloss: 0.9,
        wob: calm ? 0.2 : 0.55,
      },
    });

    // Small sticky droplets flung up from the impact, born in the impact spot with real 3D depth and gravity.
    const hop = Math.sqrt(p.dropSize) * (calm ? 0.55 : 1);
    const splCount = Math.max(1, Math.round(p.splash * (calm ? 0.5 : 1) * fx.intensity));
    fx.sprites({
      name: 'spatter', at: hitWorld, dur: PERIOD,
      sprite: 'drop', count: splCount, emit: 0.04,
      life: [0.3, 0.5],
      from: { shape: 'line', from: [xImpact - 0.06, 0.05], to: [xImpact + 0.06, 0.05] },
      flight: { from3d: { shape: 'sphere', at: [xImpact, 0.05, z], r: 0.07 * k }, tilt: 0.12 },
      dir: Math.PI / 2, spread: 1.15,
      speed: [0.7 * hop, 1.7 * hop], drag: 0.9, gravity: 9.5,
      size: [0.045 * k, 0.075 * k], aspect: [1.05, 1.4],
      sizeOver: keys([0, 0.75], [0.24, 1], [0.72, 0.86], [1, 0]),
      alphaOver: keys([0, 1], [0.68, 0.9], [1, 0]),
      color: ['accent', 'primary', 'secondary'],
      glow: soft ? 0.3 : 0.06,
      depthOffset: (pt) => (pt.r[3] - 0.5) * 0.14 * k,
      close: closeShrink,
    });

    fx.sound('drip', { at: detachWorld, volume: 0.3, pitch: 0.82 + 0.1 * (i % 2) });
    fx.sound('pop', { at: hitWorld, volume: 0.26, pitch: 0.66 + 0.12 * ((i + 1) % 2) });
  }
}

export default defineEffect({
  id: 'liquid.grease-rail-drip',
  title: 'Thick grease dripping off a rail',
  category: 'liquid',
  use: 'Place on the floor directly below a horizontal rail or beam whenever thick grease coats its underside and drips slowly into a pool below.',
  find: {
    en: ['thick grease dripping off rail', 'grease dripping from a beam', 'heavy grease drops off rail', 'sticky oil dripping from railing', 'rail grease drips into puddle'],
    zh: ['厚油脂从栏杆滴落', '浓稠油滴从横梁滴下', '栏杆滴下厚油', '粘稠油脂滴落成滩'],
  },
  events: ['water.splash'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  kind: 'drops',
  objects: ['rail'],
  extent: 1.85,
  extentMax: 2.5,
  center: [0, 0.62],
  params: {
    span: { default: 1.35, min: 1.0, max: 1.75, about: 'Half-length of the horizontal rail in units.' },
    railHeight: { default: 1.15, min: 0.95, max: 1.4, about: 'Height of the rail above the floor in units.' },
    count: { default: 3, min: 2, max: 4, about: 'How many heavy drops drip off the rail in each loop.' },
    dropSize: { default: 1, min: 0.65, max: 1.45, about: 'Size multiplier of each hanging bead and falling drop.' },
    formTime: { default: 1.2, min: 0.75, max: 1.55, about: 'Seconds each bead swells and stretches before it lets go.' },
    sag: { default: 1, min: 0.4, max: 1.6, about: 'How far each drop stretches into a long sagging neck before letting go.' },
    pool: { default: 1, min: 0.6, max: 1.5, about: 'Size multiplier of the floor puddle beneath the rail.' },
    ripple: { default: 0.55, min: 0.32, max: 0.82, about: 'Reach of each slow impact ring spreading over the floor, in units.' },
    splash: { default: 4, min: 1, max: 8, about: 'Number of small sticky droplets flung up at each impact.' },
  },
  variants: {
    heavyTar: {
      about: 'Black tar: a short fat rail sags huge slow black drops into a broad dark pool.',
      colors: { primary: '#3b3a36', secondary: '#151412', accent: '#a69c82', core: '#efe7cf' },
      speed: 0.82,
      params: { span: 1.15, railHeight: 1.25, count: 2, dropSize: 1.4, formTime: 1.45, sag: 1.55, pool: 1.3, ripple: 0.7, splash: 2 },
    },
    lightOil: {
      about: 'Thin golden oil: many small quick golden drops and small rings over a small pool.',
      colors: { primary: '#d9a441', secondary: '#6e4713', accent: '#fff0b8', core: '#fffbe8' },
      speed: 1.22,
      params: { span: 1.2, railHeight: 0.98, count: 4, dropSize: 0.68, formTime: 0.8, sag: 0.55, pool: 0.85, ripple: 0.42, splash: 7 },
    },
    winterWorkshop: {
      about: 'Cold blue-grey grease on a frosty steel rail drips slowly into a tight puddle.',
      colors: { primary: '#4d7a99', secondary: '#162d42', accent: '#b6e4ff', core: '#f2fbff' },
      speed: 0.74,
      params: { span: 1.55, railHeight: 1.05, count: 2, dropSize: 0.95, formTime: 1.5, sag: 0.9, pool: 0.95, ripple: 0.48, splash: 3 },
    },
    shortStub: {
      about: 'A compact stub of rail sheds two fat drops and a few droplets into a small dense puddle.',
      params: { span: 1.0, railHeight: 1.3, count: 2, dropSize: 1.15, formTime: 1.0, sag: 1.2, pool: 0.72, ripple: 0.38, splash: 6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
