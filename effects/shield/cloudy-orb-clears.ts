import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { orbGlass, orbHaze, orbPool } from '../../shapes/cloudy-orb.ts';

type Param = 'radius' | 'haze' | 'wisps' | 'swirl' | 'clearTime' | 'rind' | 'reflection' | 'glints';

const duration = 2.4;
// A unit sphere revolved around the up axis, bottom to top. `pos` lifts its centre one radius off the floor so the
// orb rests on the ground at the effect origin.
const STEPS = 10;
const SPHERE_PROFILE: readonly Vec2[] = Array.from({ length: STEPS + 1 }, (_, i) => {
  const theta = (i / STEPS) * Math.PI;
  const radius = i === 0 || i === STEPS ? 0 : Math.sin(theta);
  return [radius, -Math.cos(theta)] as Vec2;
});
const SPHERE = { kind: 'lathe' as const, profile: SPHERE_PROFILE, segments: 22 };
// The painted glass shape's rim sits at 0.9 of its quad half-size.
const EDGE = 0.9;

function make(fx: Fx<Param>, calm: boolean): void {
  const { radius, haze, wisps, swirl, clearTime, rind, reflection, glints } = fx.p as Record<Param, number>;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const R = radius * Math.sqrt(fx.intensity);
  const clearEnd = Math.min(0.96, Math.max(0.05, clearTime));
  const clearAt = duration * clearEnd;
  const endStart = 0.88;
  const endEnd = 0.992;
  const ending = (u: number): number => 1 - ease.inOut(clamp01((u - endStart) / (endEnd - endStart)));
  const cleared = (u: number): number => ease.inOut(clamp01(u / clearEnd));
  const reveal = (u: number): number => 0.42 + 0.58 * cleared(u);
  const flow = swirl * (calm ? 0.35 : 1);
  const thick = 0.62 + 0.38 * haze;
  const key = 0.66 + (fx.rand.next() - 0.5) * 0.26;
  const spin = calm ? 0.18 : 1;

  // 1. The contact mark lying on the floor beneath the orb: a soft shadow and a caustic crescent that brightens
  //    as the glass turns clear.
  fx.shape(orbPool, {
    name: 'orb', space: 'ground', dur: duration, pos: [0, 0, 0],
    size: [R * 1.1, R * 1.1],
    color: 'accent', color2: 'secondary', color3: 'primary',
    alpha: ending,
    p: { shadow: 0.6, caustic: (u: number) => 0.1 + 0.5 * cleared(u) },
    glow: soft ? 0.08 : 0.03,
  });

  // 2. The main cloud of haze inside the orb: a volumetric steam box (painted cloud fallback) whose density
  //    thins and whose middle opens out to the glass wall.
  fx.volume({
    name: 'haze', material: 'steam', fallback: orbHaze, dur: clearAt,
    pos: [0, R, 0],
    size: [R * 0.66, R * 0.66],
    thickness: 0.55,
    density: soft ? (u: number) => haze * 1.25 * (1 - ease.in(clamp01((u - 0.25) / 0.75))) : 1,
    turbulence: 0.8,
    flow: 0.42 + 0.3 * flow,
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: 1,
    glow: soft ? 0.16 : 0.02,
    p: {
      clear: (u: number) => Math.pow(clamp01((u - 0.08) / 0.92), 1.5),
      billow: 0.85,
      swirl: swirl * (calm ? 0.4 : 1),
      phase: key * 0.9,
      flat: flat ? 1 : 0,
    },
  });

  // 3. Wispy puffs around the volume cloud: soft puffs born through the interior (from3d sphere), swirling on
  //    curl flow and thinning away by clearAt. All are born at once so the orb starts fully clouded.
  fx.field({
    name: 'haze', sprite: soft ? 'glow' : 'puff', dur: clearAt,
    count: Math.max(1, Math.round(wisps * fx.intensity)),
    life: [clearAt * 0.62, clearAt * 0.96],
    from3d: { shape: 'sphere', at: [0, R, 0], r: R * 0.54 },
    speed: [R * 0.02, R * 0.1],
    drag: 1.5,
    size: [R * 0.17 * thick, R * 0.34 * thick],
    sizeOver: keys([0, 0.85], [0.45, 1.06], [1, 1.2]),
    alpha: soft ? Math.min(1, 0.3 + 0.25 * haze) : 0.85,
    alphaOver: keys([0, 1], [0.55, 0.95], [0.8, 0.68], [0.93, 0.3], [1, 0]),
    color: ['secondary', 'primary', 'core'],
    glow: soft ? 0.08 : 0.03,
    spin: [-0.8 * spin, 0.8 * spin],
    flow: { strength: R * 0.16 * flow, scale: R * 0.5, scroll: 0.6 * flow, z: R * 0.07 * flow },
  });

  // 4. Fine mist drifting through the same volume: small bright specks that give the cloud granular depth.
  fx.field({
    name: 'haze', sprite: 'mote', dur: clearAt,
    count: Math.max(1, Math.round(wisps * 1.2 * fx.intensity)),
    life: [clearAt * 0.58, clearAt * 0.94],
    from3d: { shape: 'sphere', at: [0, R, 0], r: R * 0.6 },
    speed: [R * 0.02, R * 0.12],
    drag: 1.7,
    size: [R * 0.016, R * 0.045],
    sizeOver: keys([0, 0.8], [0.45, 1.1], [1, 1.25]),
    alpha: soft ? 0.34 : 0.8,
    alphaOver: keys([0, 0.85], [0.55, 0.72], [0.82, 0.42], [0.95, 0.16], [1, 0]),
    color: ['primary', 'core', 'accent'],
    glow: soft ? 0.32 : 0.08,
    flow: { strength: R * 0.22 * flow, scale: R * 0.38, scroll: 0.8 * flow, z: R * 0.08 * flow },
  });

  // 5. Glints that sparkle through the orb as the haze opens, from3d inside the glass.
  fx.field({
    name: 'glints', sprite: 'flare', dur: duration,
    count: Math.max(1, Math.round(glints * fx.intensity)),
    emit: clearAt * 0.78,
    life: [duration * 0.14, duration * 0.24],
    from3d: { shape: 'sphere', at: [0, R, 0], r: R * 0.62 },
    speed: [R * 0.06, R * 0.34],
    drag: 1.9,
    size: [R * 0.036, R * 0.085],
    sizeOver: keys([0, 0.3], [0.22, 1.15], [0.62, 0.9], [1, 0.3]),
    alpha: soft ? 0.95 : 1,
    alphaOver: keys([0, 0], [0.18, 1], [0.6, 0.88], [0.85, 0.35], [1, 0]),
    color: ['primary', 'core', 'accent'],
    glow: soft ? 0.7 : 0.12,
    flow: { strength: R * 0.1 * flow, scale: R * 0.4, scroll: 0.5 * flow, z: R * 0.05 * flow },
  });

  // 6. The intact glass orb: a lathed sphere with a bright grazing lip, and its inner return surface.
  const milk = (u: number): number => rind * (1 - cleared(u));
  fx.mesh({
    name: 'orb', dur: duration, geometry: SPHERE, size: R, pos: [0, 0, R],
    color: 'primary', color2: 'secondary', color3: 'core',
    alpha: u => (0.075 + 0.075 * cleared(u)) * ending(u),
    rim: 3.4, emissive: 0.12,
    fallback: {
      shape: orbGlass,
      spec: {
        name: 'orb', dur: duration, size: R / EDGE, pos: [0, R],
        color: 'primary', color2: 'secondary', color3: 'core',
        alpha: ending, glow: soft ? 0.1 : 0.03,
        p: { milk, thickness: 0.055, flat: flat ? 1 : 0 },
      },
    },
  });
  fx.mesh({
    name: 'orb', dur: duration, geometry: SPHERE, size: R * 0.9, pos: [0, 0, R],
    color: 'secondary', color2: 'primary', color3: 'secondary',
    alpha: u => (0.035 + 0.04 * cleared(u)) * ending(u),
    rim: 2.2, emissive: 0.04, fallback: 'none',
  });

  // 7. Reflections fixed on the glass surface in world space: a curved skylight window upper-left and a warm
  //    counter-caustic lower-right. They sit just outside the glass, so turning the camera reveals the 3D orb.
  const point = (s: number, dist: number, span: number, turn: number, lift: number): [number, number, number] => {
    const t = (2 * s - 1) * span;
    const y = Math.sqrt(Math.max(0, dist * dist - t * t));
    const c = Math.cos(turn);
    const sn = Math.sin(turn);
    const z = Math.sqrt(Math.max(0, 1 - dist * dist));
    const r = R * lift;
    return [(t * c - y * sn) * r, R + (t * sn + y * c) * r, z * r];
  };
  const taper = (s: number): number => Math.sqrt(Math.max(0, 1 - (2 * s - 1) * (2 * s - 1)));
  const band = 0.095 * R;
  fx.ribbon({
    name: 'orb', dur: duration, segments: 26,
    path: (s, u) => point(s, 0.61, reflection * (0.42 + 0.58 * cleared(u)),
      key + (calm ? 0 : 0.06 * (1 - cleared(u))), 1.014),
    width: u => 2 * band * reveal(u) * ending(u),
    taper, color: ['accent', 'core', 'accent'],
    alpha: u => (soft ? 0.34 + 0.66 * cleared(u) : 1) * ending(u),
    glow: soft ? 0.2 : 0.05,
  });
  fx.ribbon({
    name: 'orb', dur: duration, segments: 24,
    path: (s, u) => point(s, 0.67, reflection * 0.64 * (0.42 + 0.58 * cleared(u)),
      key + Math.PI + 0.19 + (calm ? 0 : 0.05 * (1 - cleared(u))), 1.014),
    width: u => 2 * band * 0.78 * reveal(u) * ending(u),
    taper, color: ['secondary', 'primary', 'accent'],
    alpha: u => (soft ? 0.3 + 0.7 * cleared(u) : 1) * ending(u),
    glow: soft ? 0.16 : 0.04,
  });

  fx.sound('shield', { volume: 0.42 });
  fx.sound('sparkle', { at: clearAt, volume: 0.38 });
}

export default defineEffect({
  id: 'shield.cloudy-orb-clears',
  title: 'Cloudy glass orb clears',
  category: 'shield',
  use: 'Place on a pedestal or at the centre of a ward as a hazed glass orb clears from within to bright, intact glass.',
  find: {
    en: ['cloudy glass sphere turning clear', 'haze clearing inside a glass orb', 'clouded crystal ball clears', 'glass orb turns clear'],
    zh: ['浑浊玻璃球变清澈', '玻璃球内雾气消散', '水晶球由浑浊变清晰', '玻璃罩雾气散去'],
  },
  events: ['spell.cast', 'debuff.clear'],
  timing: 'once', duration, extent: 1.55, extentMax: 2.2, center: [0, 0.42],
  kind: 'fog', objects: ['orb'],
  params: {
    radius: { default: 0.95, min: 0.62, max: 1.25, about: 'Radius of the glass orb in units.' },
    haze: { default: 1, min: 0.4, max: 1.5, about: 'How thick and cloudy the haze starts inside the orb.' },
    wisps: { default: 26, min: 10, max: 48, about: 'Puffs of haze and mist swirling inside the orb.' },
    swirl: { default: 0.9, min: 0.25, max: 1.6, about: 'How quickly the haze curls as it clears.' },
    clearTime: { default: 0.68, min: 0.4, max: 0.78, about: 'Fraction of the effect by which the haze has cleared.' },
    rind: { default: 0.55, min: 0, max: 1, about: 'Milky film on the inner wall; 0 for clear glass from the start.' },
    reflection: { default: 0.38, min: 0.18, max: 0.5, about: 'Span of the curved skylight reflected in the glass.' },
    glints: { default: 14, min: 8, max: 28, about: 'Glints that sparkle inside the orb as it turns clear.' },
  },
  variants: {
    frosted: {
      about: 'A pale frosty orb under a thick milky rind that slowly clears to a cool gleam.',
      colors: ['#bfe6ff', '#6c92c8', '#ffffff'],
      params: { haze: 1.3, rind: 0.95, swirl: 0.55, clearTime: 0.64, reflection: 0.32 },
    },
    smoke: {
      about: 'A dark soot-clouded orb that slowly thins its haze to clear glass.',
      colors: ['#b08a5c', '#4a3a2c', '#ffe6b8'],
      params: { haze: 1.45, swirl: 1.45, clearTime: 0.74, glints: 8, rind: 0.8 },
    },
    snap: {
      about: 'A small bright orb whose haze clears in a snap with a shower of glints.',
      colors: ['#9dffd6', '#2fbf9a', '#fffbe0'],
      params: { radius: 0.7, clearTime: 0.42, glints: 28, swirl: 1.55, reflection: 0.42 },
      speed: 1.25,
    },
    crystal: {
      about: 'A large pristine globe with almost no haze and broad reflections.',
      params: { radius: 1.18, haze: 0.45, rind: 0, reflection: 0.46, glints: 22, clearTime: 0.5 },
      speed: 0.9,
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
