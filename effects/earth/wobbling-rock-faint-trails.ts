import { clamp01, defineEffect, ease, fade, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { ROCK_SOLID, wobblingRock } from '../../shapes/wobbling-rock.ts';

type Controls = 'size' | 'lean' | 'turns' | 'settle' | 'trails' | 'trailLength' | 'trailWidth' | 'dust';

/** Whole play in seconds: the wobble dies away, the stone rests a beat, then it folds away. */
const DURATION = 2.4;
/** Radius of the rock's bottom ring in local mesh units, and of its widest belt. */
const BASE_R = 0.66;
const WIDE_R = 0.80;

/** Radius of the rock surface at a height fraction 0..1 in local mesh units, so the trails hug the stone. */
function rimRadius(h: number): number {
  if (h <= 0.36) return 0.63 + 0.13 * (h / 0.36);
  if (h <= 0.70) return 0.76 - 0.18 * ((h - 0.36) / 0.34);
  if (h <= 0.90) return 0.58 - 0.32 * ((h - 0.70) / 0.20);
  return 0.26 - 0.20 * ((h - 0.90) / 0.10);
}

/** Shared builder: the full play, and the calm version for reduced motion. */
function rockWobble(fx: Fx<Controls>, calm: boolean): void {
  const { size, lean, turns, settle, trails, trailLength, trailWidth, dust } = fx.p as Record<Controls, number>;
  const D = DURATION;
  const k = Math.sqrt(fx.intensity);
  const H = size * k;
  const nTrails = Math.max(2, Math.round(trails));
  const calmLean = calm ? 0.42 : 1;
  const calmTurns = calm ? 0.38 : 1;
  const start = fx.rand.range(0, TAU);
  const dir = fx.rand.sign();
  const bump = fx.rand.range(0, TAU);
  const pace = fx.rand.range(0.93, 1.07);
  const rest = D * settle;

  // The wobble: a stone tipped onto its rim rolls round its base on a decaying precession, its uneven
  // bottom making each circuit a little different, until it stands flat on the floor again.
  const ph = (u: number): number => clamp01(u / settle);
  const run = (p: number): number => 0.62 * p + 0.38 * p * p;
  const azimuth = (u: number): number => start + dir * TAU * turns * calmTurns * pace * run(ph(u));
  const tilt = (u: number): number => {
    const p = ph(u);
    const decay = Math.pow(1 - p, 1.25);
    const ripple = 0.86 + 0.14 * Math.cos(TAU * 3 * p + bump);
    return lean * calmLean * decay * ripple;
  };
  // Lift the foot so the low rim stays on the floor while the stone leans, and fold it away at the end.
  const lift = (u: number): number => BASE_R * H * Math.sin(tilt(u)) * 0.97;
  const vanish = (u: number): number => 1 - ease.inOut(clamp01((u - 0.87) / 0.11));

  // ---- The rock: one faceted solid standing above its origin; a flat silhouette shape is its 2D projection.
  fx.mesh({
    name: 'rock', dur: D, geometry: ROCK_SOLID, count: 1, variation: 0,
    pos: (u: number): Vec3 => [0, 0, lift(u)],
    rot: azimuth, tilt,
    size: (u: number): number => H * vanish(u),
    speed: 0, lift: 0, gravity: 0, drag: 0, spin: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.62, emissive: 0.08,
    fallback: {
      shape: wobblingRock,
      spec: {
        name: 'rock', dur: D,
        pos: (u: number): [number, number] => {
          const b = tilt(u), a = azimuth(u);
          return [0.5 * H * Math.sin(b) * Math.cos(a) * vanish(u), 0.5 * H * Math.cos(b) * vanish(u) + lift(u)];
        },
        rot: (u: number): number => -Math.atan2(Math.cos(azimuth(u)) * Math.sin(tilt(u)), Math.cos(tilt(u))),
        size: [
          (u: number): number => 0.94 * H * vanish(u),
          (u: number): number => {
            const b = tilt(u), a = azimuth(u);
            return 0.57 * H * vanish(u) * Math.hypot(Math.cos(a) * Math.sin(b), Math.cos(b));
          },
        ],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { lump: 0.5, facet: 0.6 },
      },
    },
  });

  // ---- Faint trails: faint ribbons tracing the recent path of points on the rock's flank as it wobbles.
  // Each rides the same pose, so the arcs swirl round the stone in depth and close up as the wobble dies.
  const rimPoint = (u: number, hFrac: number, psi: number, flare: number): Vec3 => {
    const b = tilt(u), a = azimuth(u);
    const cb = Math.cos(b), sb = Math.sin(b), ca = Math.cos(a), sa = Math.sin(a);
    // The older end of the trail drifts outward off the stone, so the arc reads clear of the silhouette.
    const rr = (rimRadius(hFrac) * 1.08 + 0.58 * Math.pow(flare, 1.25)) * H;
    const lx = rr * Math.cos(psi), ly = rr * Math.sin(psi), hz = hFrac * H;
    const x = cb * ca * lx - sa * ly + sb * ca * hz;
    const away = cb * sa * lx + ca * ly + sb * sa * hz;
    const up = -sb * lx + cb * hz + lift(u) + 0.02 * H;
    return [x, up, -away];
  };
  const trailBase = fx.rand.range(0, TAU);
  for (let j = 0; j < nTrails; j++) {
    const slot = nTrails > 1 ? j / (nTrails - 1) : 0.5;
    const hFrac = 0.26 + 0.60 * slot + fx.rand.range(-0.03, 0.03);
    const psi = trailBase + TAU * (j / nTrails) + fx.rand.range(-0.2, 0.2);
    const lag = trailLength * (0.82 + 0.18 * ((j + 0.5) / nTrails));
    fx.ribbon({
      name: 'trails', dur: D, segments: 22, glow: 0.32,
      alpha: (u: number): number => 0.55 * Math.min(1, (u * D) / 0.09) * Math.pow(1 - ph(u), 0.35),
      color: ['secondary', 'accent', 'primary'],
      taper: (s: number): number => Math.pow(s, 0.7),
      width: (u: number): number => {
        const grow = clamp01((u * D) / 0.12);
        const decay = Math.pow(1 - ph(u), 0.55);
        return trailWidth * k * grow * decay * vanish(u);
      },
      path: (s: number, u: number): Vec3 => {
        const t0 = Math.max(0, u - (lag * (1 - s)) / D);
        return rimPoint(t0, hFrac, psi, 1 - s);
      },
    });
  }

  // ---- Contact shadow on the floor, sliding with the base as the stone leans onto its rim.
  const shade = fx.recoloured('shadow', true) ? 'primary' : 'dark';
  const shadowW = (u: number): number => BASE_R * H * 0.88 * (1 - 0.12 * Math.sin(tilt(u))) * vanish(u);
  const shadowAt = (u: number): [number, number] => {
    const b = tilt(u), a = azimuth(u);
    const r = BASE_R * H * 0.42 * Math.cos(b) * vanish(u);
    return [r * Math.cos(a), r * Math.sin(a)];
  };
  fx.shape(disc, {
    name: 'shadow', space: 'ground', dur: D, pos: shadowAt,
    size: [shadowW, (u: number): number => shadowW(u) * (0.94 + 0.14 * Math.sin(tilt(u)))],
    color: shade, color2: shade, glow: 0, alpha: (u: number): number => 0.5 * vanish(u),
    p: { radius: 0.95, hole: -0.2, bloom: 0 },
  });

  // ---- Dust motes knocked off the base as the stone grinds round on the floor.
  fx.sprites({
    name: 'dust', sprite: 'mote', count: Math.round(dust * fx.intensity), emit: rest * 0.5,
    life: [0.42, 0.74],
    from: { shape: 'ring', r: BASE_R * H * 0.55 },
    flight: { from3d: { shape: 'sphere', at: [0, 0.06 * H, 0], r: BASE_R * H * 0.7 }, tilt: 0.3, dragZ: 1.5 },
    speed: [0.2 * H, 0.62 * H], drag: 1.7, gravity: -0.3,
    size: [0.06 * H, 0.135 * H], aspect: [0.85, 1.25], rot: [0, TAU], spin: [-1.5, 1.5],
    alphaOver: fade(0.14, 0.5), color: ['core', 'accent', 'primary'], glow: 0.32,
  });

  // ---- A quiet ripple on the floor when the stone settles flat.
  const ringAt = Math.max(0, rest - 0.04);
  const ringR = BASE_R * H * 1.68;
  fx.shape(ring, {
    name: 'ring', space: 'ground', at: ringAt, dur: Math.min(0.46, D * 0.98 - ringAt),
    pos: [0, 0], size: [ringR, ringR * 0.94],
    color: 'primary', color2: 'accent', glow: 0.22,
    p: { radius: (u: number): number => 0.52 + 0.34 * ease.outCubic(u), width: (u: number): number => 0.11 * (1 - u ** 1.5), bloom: 0.2 },
    alpha: (u: number): number => 1 - u * u,
  });

  fx.sound('tick', { volume: 0.26, pitch: 0.68 });
  fx.sound('whoosh', { volume: 0.16, pitch: 0.72 });
  fx.sound('tick', { at: ringAt, volume: 0.2, pitch: 0.55 });
  fx.signal('settled', rest);
}

export default defineEffect({
  id: 'earth.wobbling-rock-faint-trails',
  title: 'Wobbling rock with faint trails',
  category: 'earth',
  use: 'Place on the floor under a bumped boulder that rocks on its rim, turns round in fading wobbles with faint motion trails and settles flat.',
  find: {
    en: ['wobbling rock with faint trails', 'rock wobbling in place', 'stone rocks to rest with faint streaks', 'spinning stone wobble', 'boulder settling after a bump'],
    zh: ['摇晃的石头', '岩石原地晃动', '石块摇晃停下带淡淡残影', '打转晃动的石头', '石墩摇晃'],
  },
  events: ['hit.light'],
  elemental: true,
  timing: 'once',
  duration: DURATION,
  center: [0, 0.5],
  extent: 1.25,
  extentMax: 2,
  kind: 'jolt',
  objects: ['rock'],
  params: {
    size: { default: 0.8, min: 0.52, max: 1.08, about: 'Height of the rock in effect units.' },
    lean: { default: 0.58, min: 0.3, max: 0.86, about: 'Largest tilt of the rock off upright, in radians.' },
    turns: { default: 2.4, min: 1.2, max: 3.6, about: 'Circuits the leaning stone makes around its base before it rests.' },
    settle: { default: 0.74, min: 0.55, max: 0.84, about: 'Share of the play spent wobbling before the stone stands still.' },
    trails: { default: 3, min: 2, max: 5, about: 'Number of faint trails sweeping round the rock.' },
    trailLength: { default: 0.42, min: 0.2, max: 0.8, about: 'Seconds of wobble each faint trail remembers.' },
    trailWidth: { default: 0.15, min: 0.08, max: 0.24, about: 'Full width of a trail in effect units.' },
    dust: { default: 22, min: 0, max: 40, about: 'Dust motes knocked off the base while it wobbles; 0 for none.' },
  },
  variants: {
    pebble: {
      about: 'A small warm sand pebble skips through fast, shallow wobbles with short, thin trails.',
      colors: ['#d9c090', '#6e5438', '#ffe9bd', '#fff6e2'],
      speed: 1.18,
      params: { size: 0.56, lean: 0.42, turns: 3.2, settle: 0.62, trails: 3, trailLength: 0.24, trailWidth: 0.09, dust: 8 },
    },
    boulder: {
      about: 'A heavy grey boulder leans far and turns slowly, dragging thick, long trails and a lot of dust.',
      colors: ['#8f8a84', '#403c39', '#d9d0c0', '#f5efe4'],
      speed: 0.84,
      params: { size: 1.04, lean: 0.8, turns: 1.5, settle: 0.8, trails: 4, trailLength: 0.56, trailWidth: 0.2, dust: 36 },
    },
    topStone: {
      about: 'A cool blue stone spins many circuits on its rim with long spiralling trails and almost no dust.',
      colors: ['#7ea7c9', '#33506e', '#cfe6ff', '#f0f9ff'],
      params: { size: 0.78, lean: 0.66, turns: 3.55, settle: 0.7, trails: 4, trailLength: 0.62, trailWidth: 0.12, dust: 6 },
    },
    dusty: {
      about: 'A dusty ochre stone rocks gently in a cloud of grit with two broad, soft trails.',
      colors: ['#c9a06a', '#6b4a28', '#ffe0a8', '#fff4d9'],
      params: { size: 0.86, lean: 0.54, turns: 2.2, settle: 0.76, trails: 2, trailLength: 0.3, trailWidth: 0.18, dust: 40 },
    },
  },
  build: (fx) => rockWobble(fx, false),
  reduced: (fx) => rockWobble(fx, true),
});
