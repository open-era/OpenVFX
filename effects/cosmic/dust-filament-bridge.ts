import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { planetGlobe } from '../../shapes/planet-globe.ts';

type Params = 'radius' | 'gap' | 'band' | 'planetShare' | 'dust' | 'grains' | 'thick' | 'arch' | 'twist' | 'turns';
type DustRole = 'core' | 'accent' | 'primary' | 'secondary';

/**
 * One grain of the bridging filament: where along the strand it rides, how far it strays, its size and colour, and
 * `wob`, the phase of its own once-per-cycle lead or lag along the strand.
 */
interface Grain { p: number; lat: number; rad: number; sz: number; zh: number; role: DustRole; flare: boolean; wob: number }
/** One grain of the anchor tuft where the strand lifts off a ring. */
interface Knot { end: 0 | 1; lat: number; rad: number; zh: number; sz: number; role: DustRole }
interface BridgeState { ticks: number }

const DURATION = 4;
const RELEASE = 0.6;

/**
 * Shared builder for the full and reduced-motion plays. Both draw the same planet, the same two separate dust rings
 * and the same bridging filament; reduced motion keeps the bridge almost still (it rocks gently instead of circling
 * the whole system) and lets the rings turn slowly.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, gap, band, planetShare, dust, grains, thick, arch, twist, turns } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const R = radius;
  const w = band;
  const g = gap;
  // Two separate rings with a clear dark gap between them:
  //   inner ring [rInnerIn, rInnerOut], gap [rInnerOut, rOuterIn], outer ring [rOuterIn, R].
  const rInnerIn = R - 2 * w - g;
  const rInnerOut = R - w - g;
  const rOuterIn = R - w;
  // The filament is anchored a little inside each ring so its ends merge into the dust bands.
  const rStart = rInnerOut - w * 0.42;
  const rEnd = rOuterIn + w * 0.52;
  const planetR = rInnerIn * planetShare;
  const turnCount = Math.max(1, Math.round(turns));
  const omega = TAU * turnCount / DURATION;
  const pace = calm ? 0.22 : 1;
  const phase0 = fx.rand.next() * TAU;
  const closeSize = keys([0, 1], [0.18, 1.02], [0.68, 0.14], [0.82, 0]);
  const close = { size: closeSize };
  const closeRibbon = { size: closeSize, alpha: keys([0, 1], [0.5, 1], [0.8, 0]) };

  // ---- Planet: a lit solid dome standing in the ring plane (true 3D in three.js hosts), with a flat globe
  //      fallback carrying the same shading for Canvas 2D hosts.
  fx.mesh({
    name: 'planet', geometry: 'dome', size: planetR, color: 'accent', color2: 'secondary', color3: 'core',
    rim: 0.32, emissive: 0.08, alpha: 1, close,
    fallback: {
      shape: planetGlobe,
      spec: {
        name: 'planet', size: planetR / 0.58, color: 'accent', color2: 'secondary', color3: 'core',
        glow: soft ? 0.26 : 0.1, close,
        p: { radius: 0.58, form: 1, heat: 0.12, turn: (u) => phase0 + (calm ? 0.05 : 0.22) * u, detail: 0.85, atmo: 0.45 },
      },
    },
  });

  // ---- Two separate rings of dust, lying flat in the ring plane (ground space). Grains are born on each ring's
  //      inner edge and drift outward across the band as they orbit the planet, so the inner edge stays crisp while
  //      the outer edge feathers away. The inner ring turns faster than the outer one.
  fx.field({
    name: 'innerRing', sprite: 'mote', space: 'ground',
    rate: 2400 * dust * fx.intensity, life: [0.6, 0.85],
    from: { shape: 'ring', r: rInnerIn },
    speed: [0, w * 6.5], drag: 6.5,
    depth: w * 0.5,
    orbit: [omega * 1.08 * pace, omega * 1.74 * pace],
    size: [0.024 * k, 0.058 * k],
    sizeOver: keys([0, 0.5], [0.12, 1], [0.82, 0.86], [1, 0.08]),
    alphaOver: keys([0, 0], [0.16, 1], [0.78, 0.9], [1, 0]),
    color: ['primary', 'secondary', 'accent', 'core'],
    glow: 0.72, close,
  });
  fx.field({
    name: 'outerRing', sprite: 'mote', space: 'ground',
    rate: 2100 * dust * fx.intensity, life: [0.7, 0.95],
    from: { shape: 'ring', r: rOuterIn },
    speed: [0, w * 6.0], drag: 6.0,
    depth: w * 0.5,
    orbit: [omega * 0.6 * pace, omega * 0.98 * pace],
    size: [0.022 * k, 0.056 * k],
    sizeOver: keys([0, 0.5], [0.12, 1], [0.82, 0.86], [1, 0.08]),
    alphaOver: keys([0, 0], [0.16, 1], [0.78, 0.9], [1, 0]),
    color: ['secondary', 'accent', 'primary', 'core'],
    glow: 0.68, close,
  });

  // ---- The bridging filament: a thin strand of loose dust that leaves the inner ring, arches up off the ring plane
  //      (ground space: x, y on the floor, z its height) and settles onto the outer ring across the dark gap.
  //      Its marks are placed analytically from the layer's clock, so the loop closes exactly and a seek lands on the
  //      same picture as stepping. Grains stream along the strand from the inner ring to the outer one.
  const nFil = Math.max(6, Math.round(grains * fx.intensity));
  const nSheath = soft ? Math.max(4, Math.round(nFil * 0.32)) : 0;
  const grainList: Grain[] = [];
  for (let i = 0; i < nFil; i++) {
    const pick = fx.rand.next();
    grainList.push({
      p: fx.rand.next(),
      lat: fx.rand.next() - 0.5,
      rad: fx.rand.next() - 0.5,
      sz: fx.rand.next(),
      zh: fx.rand.next() - 0.5,
      role: pick < 0.22 ? 'core' : pick < 0.5 ? 'accent' : pick < 0.75 ? 'primary' : 'secondary',
      flare: pick < 0.24, wob: 0,
    });
  }
  const sheathList: Grain[] = [];
  for (let i = 0; i < nSheath; i++) {
    sheathList.push({
      p: fx.rand.next(), lat: fx.rand.next() - 0.5, rad: fx.rand.next() - 0.5, sz: fx.rand.next(),
      zh: fx.rand.next() - 0.5, role: i % 2 === 0 ? 'primary' : 'secondary', flare: false, wob: 0,
    });
  }
  const knotList: Knot[] = [];
  for (let side = 0; side < 2; side++) {
    for (let i = 0; i < 4; i++) {
      knotList.push({
        end: side === 0 ? 0 : 1,
        lat: (fx.rand.next() - 0.5) * 2,
        rad: (fx.rand.next() - 0.5) * 2,
        zh: fx.rand.next(),
        sz: fx.rand.next(),
        role: i % 3 === 0 ? 'core' : i % 3 === 1 ? 'accent' : 'primary',
      });
    }
  }
  // The stream runs twice along the strand per cycle, and at turns 2 the strand also circles twice, so without this
  // the two halves of the cycle would draw the same grains. Each grain leads or lags its place by its own seeded,
  // once-per-cycle amount. Drawn after every other number, so no other grain, sheath or knot changes.
  for (const gr of grainList) gr.wob = fx.rand.next() * TAU;
  for (const gr of sheathList) gr.wob = fx.rand.next() * TAU;
  const bowAngle = arch * 0.26;
  const flowRate = calm ? 1 : 2;
  const jig = calm ? 0 : 0.04;
  // The strand's bright core: a fine dust ribbon curving across the gap between the two rings in the ring plane.
  fx.ribbon({
    name: 'filament', space: 'ground', segments: 40,
    path: (s, u) => {
      const ph = phase0 + (calm ? 0.5 * turnCount * Math.sin(TAU * u) : TAU * turnCount * u + 0.12 * Math.sin(2 * TAU * u));
      const mid = Math.sin(Math.PI * s);
      const ang = ph + twist * (s - 0.5) + bowAngle * mid * 0.8;
      const rad = rStart + (rEnd - rStart) * s;
      return [Math.cos(ang) * rad, Math.sin(ang) * rad];
    },
    width: (u) => thick * 1.05 * (0.9 + 0.1 * Math.sin(TAU * 2 * u)),
    taper: (s) => 0.3 + 0.7 * Math.pow(Math.sin(Math.PI * s), 0.6),
    color: ['primary', 'core', 'accent'],
    alpha: 1, glow: 0.85, close: closeRibbon,
  });

  fx.sim<BridgeState>({
    name: 'filament', space: 'ground',
    init: () => ({ ticks: 0 }),
    step(state: BridgeState) { state.ticks += 1; },
    draw(_state: BridgeState, pen, t, io) {
      const endS = io.stopped ? closeSize(Math.min(1, io.sinceStop / RELEASE)) : 1;
      if (!(endS > 0.001)) return;
      const u = (((t % DURATION) + DURATION) % DURATION) / DURATION;
      // The whole strand circles with the rings, one whole revolution per cycle (or two at turns 2); in reduced
      // motion it only rocks gently in place. Both are periodic in DURATION.
      const phi = phase0 + (calm ? 0.5 * turnCount * Math.sin(TAU * u) : TAU * turnCount * u + 0.12 * Math.sin(2 * TAU * u));
      const breath = 0.85 + 0.15 * Math.sin(TAU * (calm ? 1 : 2) * u);
      const strand = (list: Grain[], sheath: boolean) => {
        for (const gr of list) {
          let s = gr.p + flowRate * u + jig * Math.sin(TAU * u + gr.wob);
          s -= Math.floor(s);
          const edge = Math.min(1, s / 0.08, (1 - s) / 0.08);
          if (edge > 0.002) {
            const mid = Math.sin(Math.PI * s);
            const rad = rStart + (rEnd - rStart) * s + gr.rad * thick * (sheath ? 2.8 : 1.4);
            const ang = phi + twist * (s - 0.5) + bowAngle * mid * (0.55 + 0.45 * (gr.lat + 0.5)) + gr.lat * thick * (sheath ? 3.6 : 1.9) / rad;
            const x = Math.cos(ang) * rad + io.wind * 0.004 * mid;
            const y = Math.sin(ang) * rad - io.gravity * 0.06 * mid;
            const z = Math.max(0, arch * mid * (0.8 + 0.4 * gr.sz) + gr.zh * thick * (sheath ? 3.2 : 1.5) * (0.35 + 0.65 * mid));
            // Flat themes draw marks at the alpha given, so there the strand thins by size at its ends instead of fading.
            const fade = flat ? 1 : edge;
            const shrink = flat ? 0.5 + 0.5 * edge : 1;
            if (sheath) {
              pen.mark({ x, y, z, size: thick * (1.3 + 1.1 * gr.sz) * shrink * endS, sprite: 'mote', color: gr.role, alpha: 0.16 * fade, glow: 0.22 });
            } else {
              const sz = thick * (0.42 + 0.8 * gr.sz) * (0.6 + 0.4 * mid) * shrink * endS;
              pen.mark({
                x, y, z, size: gr.flare ? sz * 1.45 : sz, sprite: gr.flare ? 'flare' : 'mote',
                color: gr.role, alpha: fade, glow: gr.flare ? 1 : 0.9,
                rot: gr.flare ? gr.p * TAU : 0,
              });
            }
          }
        }
      };
      strand(grainList, false);
      strand(sheathList, true);
      // Anchor tufts: where the strand lifts off each ring the dust bunches into a small bright knot.
      for (const kn of knotList) {
        const baseS = kn.end === 0 ? 0.035 : 0.965;
        const mid = Math.sin(Math.PI * baseS);
        const rad = rStart + (rEnd - rStart) * baseS + kn.rad * thick * 1.8;
        const ang = phi + twist * (baseS - 0.5) + bowAngle * mid + kn.lat * 0.045;
        const x = Math.cos(ang) * rad;
        const y = Math.sin(ang) * rad - io.gravity * 0.06 * mid;
        const z = Math.max(0, arch * mid * 0.82 + kn.zh * thick * 2.6);
        pen.mark({
          x, y, z, size: thick * (0.5 + 0.65 * kn.sz) * breath * endS, sprite: 'mote',
          color: kn.role, alpha: flat ? 1 : 0.85, glow: 0.95,
        });
      }
    },
  });

  fx.sound('hum', { loop: true, volume: 0.16, pitch: 0.68 });
}

export default defineEffect({
  id: 'cosmic.dust-filament-bridge',
  title: 'Dust filament bridge',
  category: 'cosmic',
  use: 'Place on a planetary ring system to show a thin strand of ring dust arcing across the dark gap between the inner and outer rings.',
  find: {
    en: ['dust filament bridging planetary rings', 'dust bridge between rings', 'ring dust strand', 'filament across ring gap', 'dust spoke between rings', 'planetary ring bridge'],
    zh: ['尘埃丝桥接行星环', '连接行星环的尘丝', '环缝尘桥', '行星环尘埃桥', '尘丝连接星环'],
  },
  events: ['ambient.dust', 'portal.open'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  attack: 0,
  extent: 2.25,
  extentMax: 2.9,
  kind: 'orbit',
  objects: ['planet'],
  elemental: true,
  params: {
    radius: { default: 2, min: 1.6, max: 2.6, about: 'Outer radius of the ring system in units.' },
    gap: { default: 0.52, min: 0.28, max: 0.68, about: 'Width of the clear dark gap between the two rings.' },
    band: { default: 0.17, min: 0.12, max: 0.26, about: 'Radial thickness of each dust ring band.' },
    planetShare: { default: 0.42, min: 0.3, max: 0.55, about: 'Planet radius as a share of the inner ring edge radius.' },
    dust: { default: 1, min: 0.4, max: 1.8, about: 'Amount of dust in both rings.' },
    grains: { default: 300, min: 150, max: 480, about: 'Dust grains in the bridging filament.' },
    thick: { default: 0.065, min: 0.045, max: 0.095, about: 'Thickness of the filament and the size of its grains.' },
    arch: { default: 0.32, min: 0.12, max: 0.8, about: 'How high the filament arches off the ring plane and bows across the gap.' },
    twist: { default: 0.32, min: 0.08, max: 0.6, about: 'Azimuth swept by the filament from the inner ring to the outer ring.' },
    turns: { default: 1, min: 1, max: 2, about: 'Whole revolutions of the filament around the rings per cycle.' },
  },
  variants: {
    icyDrift: {
      about: 'A cool blue fast-turning pair of tight rings crossed by a thin slanted ice-dust thread.',
      colors: ['#cbeaff', '#3f6fb8', '#8ad9ff', '#ffffff'],
      params: { gap: 0.36, band: 0.16, thick: 0.05, arch: 0.3, twist: 0.48, turns: 2, grains: 180 },
    },
    wideBridge: {
      about: 'A broad, warm and slow system with a heavy arching dust bridge over a wide dark gap.',
      colors: ['#ffe0a8', '#b56f2f', '#ffc978', '#fff7e6'],
      params: { radius: 2.3, gap: 0.64, band: 0.24, thick: 0.09, arch: 0.72, twist: 0.55, grains: 420, dust: 1.6, turns: 1 },
    },
    tinyEmblem: {
      about: 'A small pink-violet ring emblem with a short gentle dust thread, sized for a pickup or icon.',
      colors: ['#ffd0e8', '#7e4bc4', '#ff9fd4', '#fff0fa'],
      params: { radius: 1.62, band: 0.14, gap: 0.32, planetShare: 0.48, dust: 0.75, grains: 150, thick: 0.046, arch: 0.25, twist: 0.15, turns: 1 },
      speed: 0.65,
    },
    bareBridge: {
      about: 'The two dust rings and their fast bridging filament without the planet in the middle.',
      colors: ['#d6f2ff', '#5c7fb8', '#9fe0ff', '#ffffff'],
      params: { gap: 0.54, band: 0.22, thick: 0.065, arch: 0.62, twist: 0.42, turns: 2, grains: 340, dust: 1.25 },
      parts: { planet: { off: true } },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
