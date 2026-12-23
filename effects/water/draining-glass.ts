import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

/** Local heights follow the drawing's vertical coordinates: its centre line sits at this height. */
const MID = 0.86;
type P2 = [number, number];

function smooth01(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** A tumbler turned around the up axis: foot, heel, gently flaring wall, rolled lip and flat mouth. */
function tumblerProfile(side: (y: number) => number): P2[] {
  const heel = side(-0.74);
  return [
    [0, 0.02 - MID], [0.90 * heel, 0.02 - MID], [heel, 0.10 - MID], [side(-0.62), 0.24 - MID],
    [side(-0.2), 0.66 - MID], [side(0.25), 1.11 - MID], [side(0.62), 1.48 - MID],
    [side(0.78), 1.63 - MID], [0.86 * side(0.78), 1.69 - MID], [0, 1.69 - MID],
  ];
}

/** A soap bubble's round profile: a ball resting on the base line. */
function sphereProfile(radius: number, centre: number): P2[] {
  const pts: P2[] = [];
  for (let i = 0; i <= 8; i += 1) {
    const a = -Math.PI / 2 + (Math.PI * i) / 8;
    pts.push([Math.max(0, Math.cos(a)) * radius, centre + Math.sin(a) * radius]);
  }
  return pts;
}

/** One stacked slice of the drink: a short tapered solid between local heights h0 and h1. */
function drinkSlice(inner: (y: number) => number, h0: number, h1: number, foot: number): P2[] {
  const y0 = h0 - MID;
  const y1 = h1 - MID;
  const r0 = inner(y0) * foot;
  const r1 = inner(y1);
  const eps = 0.012;
  return [[0, y0], [r0, y0], [r0, y0 + eps], [r1, y1 - eps], [r1, y1], [0, y1]];
}

export default defineEffect({
  id: 'water.draining-glass',
  category: 'water', title: 'Bubbles in a draining glass',
  use: 'Centre on a drink or reservoir as it empties, with bubbles climbing against the falling waterline.',
  find: {
    en: ['rising bubbles draining down glass', 'fizzy drink draining', 'falling water level', 'emptying tumbler', 'liquid running down glass'],
    zh: ['玻璃杯水位下降', '气泡上升', '汽水排空', '水珠沿杯壁滑落'],
  },
  events: ['water.splash'], elemental: true, kind: 'bubbles', objects: ['glass'],
  timing: 'once', duration: 3.2, extent: 2.1, extentMax: 2.6,
  params: {
    size: { default: 2.1, min: 1.45, max: 2.6, about: 'Half size of the glass and its contents.' },
    breadth: { default: 0.56, min: 0.41, max: 0.74, about: 'Half width of the mouth relative to the glass height.' },
    fill: { default: 0.91, min: 0.54, max: 0.96, about: 'Fraction of the glass full before the drain opens.' },
    drainTime: { default: 0.74, min: 0.5, max: 0.8, about: 'Share of the play spent draining the liquid.' },
    ripple: { default: 0.032, min: 0.008, max: 0.064, about: 'Height of the wave on the sinking surface.' },
    columns: { default: 4, min: 3, max: 7, about: 'Number of rising trails of air.' },
    radius: { default: 0.08, min: 0.038, max: 0.098, about: 'Radius of the largest bubbles in the drink.' },
    rise: { default: 2.6, min: 1.2, max: 4.3, about: 'Distance the bubbles climb during the play in glass radii.' },
    runoff: { default: 0.22, min: 0.1, max: 0.42, about: 'Length of the trails left by sliding beads.' },
    roundness: { default: 0, min: 0, max: 1, about: 'Curvature of the wet surface, from straight walls to a spherical film.' },
  },
  variants: {
    rainbowFilm: {
      about: 'Bands of rainbow colour slide down the curved skin of a single soap bubble.',
      colors: ['#28edeb', '#944aff', '#ff537e', '#ffe78a'],
      params: { roundness: 1, ripple: 0.06, drainTime: 0.8, runoff: 0.32 },
      parts: { glass: { off: true }, bubbles: { off: true } },
    },
    sparklingCider: {
      about: 'A broad glass of golden cider empties amid a rush of fine fizz.',
      colors: ['#ffa637', '#ad3725', '#ffe369', '#fff9cf'],
      params: { breadth: 0.72, columns: 7, radius: 0.045, drainTime: 0.55, rise: 4.2 },
    },
    tonic: {
      about: 'Large slow bubbles climb through a narrow glass of emerald tonic.',
      colors: ['#3eeabb', '#13587c', '#baff64', '#e9fff8'],
      params: { breadth: 0.43, columns: 3, radius: 0.095, rise: 1.45, fill: 0.74, runoff: 0.4 },
    },
    layeredRise: {
      about: 'A layered drink climbs from the bottom of a tall glass, its coloured bands rising one after another to fill the cup.',
      colors: ['#ff3b5c', '#ffb03a', '#fff066', '#fff9e0'],
      reverse: true,
      params: { breadth: 0.62, fill: 0.96, drainTime: 0.8, ripple: 0.012, columns: 3, radius: 0.04, rise: 1.2, runoff: 0.1 },
      parts: { bubbles: { off: true }, film: { off: true } },
    },
  },
  build(fx) {
    const { size, breadth, fill, drainTime, ripple, columns, radius, rise, runoff, roundness } = fx.p as Record<
      'size' | 'breadth' | 'fill' | 'drainTime' | 'ripple' | 'columns' | 'radius' | 'rise' | 'runoff' | 'roundness', number>;
    const calm = fx.reduced;
    const seed = fx.rand.next();
    const scale = size * Math.sqrt(fx.intensity);
    const frame = (u: number) => {
      const t = Math.max(0, Math.min(1, u / 0.09, (0.985 - u) / 0.15));
      return scale * t * t * (3 - 2 * t);
    };
    const drain = (u: number) => {
      const t = Math.max(0, Math.min(1, (u - 0.075) / drainTime));
      return t * (1 + (1 - t) * (t - 0.5));
    };
    // All layers share the wet boundary, so the last bubbles break exactly at the moving surface.
    const level = (u: number) => fill * (1 - drain(u));
    const surface = (u: number) => 1.62 * level(u);
    const time = (u: number) => u * (calm ? 0.24 : 1);
    const rippleAmp = ripple * (calm ? 0.16 : 1);
    const b = breadth;
    // Curvature of the wet skin: straight-walled tumbler at 0, the round film of a soap bubble at 1.
    const curve = 0.34 * roundness + 0.66 * smooth01(0.85, 1, roundness);
    const bowl = curve > 0.6;
    const sideAt = (y: number): number => {
      const w = b * (0.9 + 0.125 * y);
      const round = Math.sqrt(Math.max(0.001, 0.81 - y * y));
      return w * (1 - curve) + round * curve;
    };
    const innerAt = (y: number): number => 0.88 * sideAt(y);
    const base = { dur: fx.duration };
    const fade = (u: number): number => 0.92 * clamp01(u / 0.05) * clamp01((0.985 - u) / 0.12);
    // Flat themes (toon, pixel) have no see-through paint: solids there are drawn opaque instead of ghosting.
    const flat = fx.look.solid > 0;

    // ---- the vessel: a turned glass centred on the play origin, translucent so the drink shows through it
    fx.mesh({
      ...base, name: 'glass',
      geometry: bowl
        ? { kind: 'lathe', profile: sphereProfile(0.90, 0.90 - MID), segments: 16 }
        : { kind: 'lathe', profile: tumblerProfile(sideAt), segments: 16 },
      size: frame, color: 'primary', color2: 'secondary', color3: 'core',
      alpha: flat ? 1 : 0.3, rim: 0.85, emissive: 0.34, fallback: 'none',
    });

    // ---- the drink: stacked turned slices, the top ones fading as the level falls past them
    if (bowl) {
      fx.mesh({
        ...base, name: 'liquid',
        geometry: { kind: 'lathe', profile: sphereProfile(0.84, 0.88 - MID), segments: 16 },
        size: frame, color: 'primary', color2: 'accent', color3: 'secondary',
        alpha: flat ? 1 : 0.4, rim: 0.5, emissive: 0.42, fallback: 'none',
      });
    } else {
      const bottom = 0.12;
      const top = 1.58;
      const slices = 8;
      const dh = (top - bottom) / slices;
      for (let i = 0; i < slices; i += 1) {
        const h0 = bottom + i * dh;
        const h1 = h0 + dh;
        fx.mesh({
          ...base, name: 'liquid',
          geometry: { kind: 'lathe', profile: drinkSlice(innerAt, h0, h1, i === 0 ? 0.84 : 0.985), segments: 12 },
          size: frame, color: 'secondary', color2: 'primary', color3: 'accent',
          alpha: (u: number) => (flat ? (surface(u) >= h0 + dh * 0.5 ? 1 : 0) : clamp01((surface(u) - h0) / dh)),
          rim: 0.04, emissive: 0.26, fallback: 'none',
        });
      }
      // The glowing surface of the drink, lying flat on the waterline.
      const surfR = (u: number): number =>
        0.94 * sideAt(Math.min(0.78, Math.max(-0.74, surface(u) - MID))) * frame(u);
      fx.shape(disc, {
        ...base, name: 'liquid', facing: 'floor',
        pos: (u: number): Vec3 => [0, (surface(u) - MID) * frame(u), 0],
        size: [surfR, (u: number) => 0.55 * surfR(u)],
        color: 'accent', color2: 'primary', color3: 'core',
        alpha: 0.85, glow: 0.55, p: { radius: 0.72, hole: -0.1, bloom: 0.12 },
      });
    }

    // ---- the rising air: rings climbing inside the drink, on the front and back of the round glass
    const Rmid = innerAt(0) * scale;
    const climb = 0.55 + 0.45 * (rise / 2.6);
    fx.sprites({
      ...base, name: 'bubbles', sprite: 'ring',
      count: Math.round(Math.min(52, columns * 6) * fx.intensity * (calm ? 0.55 : 1)),
      emit: drainTime * fx.duration * 0.35,
      from: { shape: 'box', w: 1.15 * Rmid, h: 0, at: [0, (0.16 - MID) * scale] },
      dir: Math.PI / 2, spread: 0.15,
      speed: [0.66 * climb * scale, 1.24 * climb * scale],
      gravity: -0.9, drag: 1.4,
      life: [0.42, 0.86],
      size: [radius * scale * 0.5, radius * scale * 1.05],
      sizeOver: keys([0, 0.25], [0.14, 1], [0.7, 1.05], [1, 0.85]),
      alphaOver: keys([0, 0], [0.12, 1], [0.72, 0.92], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: 0.62,
      depthOffset: (p) => {
        const side = p.r[3] < 0.5 ? -1 : 1;
        return side * Math.sqrt(Math.max(0, Rmid * Rmid - p.x * p.x)) * (0.55 + 0.45 * p.u);
      },
    });

    // ---- the film: the bright meniscus ring riding the waterline, and beads sliding down the glass
    if (bowl) {
      for (let i = 0; i < 3; i += 1) {
        const phase = i / 3;
        fx.ribbon({
          ...base, name: 'film', segments: 30, width: (u) => 0.1 * frame(u), taper: () => 1,
          alpha: fade, glow: 0.72,
          path: (s: number, u: number): Vec3 => {
            const th = s * TAU;
            const slip = (((u * (0.95 + 0.28 * i) + phase) % 1) + 1) % 1;
            const h = 1.68 - 1.54 * slip;
            const body = 0.84 * 0.84 - (h - 0.88) * (h - 0.88);
            const r = Math.sqrt(Math.max(0.002, body)) + 0.045 + 0.025 * Math.sin(4 * th + time(u) * 5 + i * 2.1 + seed * 6.28);
            return [r * Math.cos(th) * frame(u), (h - MID) * frame(u), r * Math.sin(th) * frame(u)];
          },
          color: i === 0
            ? ['accent', 'primary', 'secondary']
            : i === 1 ? ['primary', 'accent', 'core'] : ['secondary', 'accent', 'primary'],
        });
      }
    } else {
      // The rolled lip's bright ring, around the mouth of the glass.
      const lipR = 1.06 * sideAt(0.78);
      fx.ribbon({
        ...base, name: 'glass', segments: 30, width: (u) => 0.05 * frame(u), taper: () => 1,
        alpha: fade, glow: 0.78,
        color: ['secondary', 'primary', 'core', 'primary', 'secondary'],
        path: (s: number, u: number): Vec3 => {
          const th = s * TAU;
          return [lipR * Math.cos(th) * frame(u), (1.65 - MID) * frame(u), lipR * Math.sin(th) * frame(u)];
        },
      });
      fx.ribbon({
        ...base, name: 'film', segments: 36, width: (u) => 0.06 * frame(u), taper: () => 1,
        alpha: fade, glow: 0.75,
        color: ['secondary', 'primary', 'core', 'primary', 'secondary'],
        path: (s: number, u: number): Vec3 => {
          const th = s * TAU;
          const h = surface(u);
          const r0 = 0.9 * sideAt(h - MID);
          const x = Math.cos(th) * r0;
          const t = time(u);
          const wave = rippleAmp * (Math.sin(6.5 * x + 18 * t + TAU * seed) + 0.45 * Math.sin(13 * x - 29 * t));
          const hh = h + wave + 0.04 * Math.cos(th) * Math.cos(th);
          const r = 0.9 * sideAt(hh - MID);
          return [r * Math.cos(th) * frame(u), (hh - MID) * frame(u), r * Math.sin(th) * frame(u)];
        },
      });
      const start = fx.duration * 0.085;
      fx.sprites({
        name: 'film', sprite: 'streak', at: start, dur: fx.duration - start,
        count: Math.round(columns * 2.2 * fx.intensity * (calm ? 0.5 : 1)),
        emit: fx.duration * 0.3,
        from: { shape: 'box', w: 1.65 * b * scale * 0.72, h: 0, at: [0, (1.44 - MID) * scale] },
        dir: -Math.PI / 2, spread: 0.12,
        speed: [0.04 * scale, 0.16 * scale],
        gravity: 1.9, drag: 1.6,
        life: [0.7, 1.4],
        size: [0.018 * scale, 0.038 * scale],
        aspect: [2 + runoff * 6, 3.2 + runoff * 10],
        rot: 'velocity',
        alphaOver: keys([0, 0], [0.06, 1], [0.72, 0.95], [1, 0]),
        color: ['core', 'accent', 'accent'],
        glow: 0.6,
        depthOffset: (p) => {
          const yuv = Math.min(0.78, Math.max(-0.74, p.y / scale));
          const rr = 0.93 * sideAt(yuv) * scale;
          const side = p.r[3] < 0.32 ? -1 : 1;
          return side * Math.sqrt(Math.max(0, rr * rr - p.x * p.x));
        },
      });
    }

    fx.sound('splash', { at: 0.24, volume: 0.23, pitch: 1.28 });
    fx.sound('pop', { at: fx.duration * (0.075 + drainTime * 0.68), volume: 0.18, pitch: 1.55 });
  },
});
