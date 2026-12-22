import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { causticFringes, glassRim, syrupSwirl } from '../../shapes/syrup-refracted-stripes.ts';

type Param = 'radius' | 'twist' | 'refract' | 'depth' | 'stripes' | 'flow' | 'threads' | 'drops' | 'shine';

// Glass bowl profile (radius, height) in bowl radii, bottom to top: a turned foot and a wide shallow cup.
const BOWL: readonly (readonly [number, number])[] = [
  [0, 0], [0.46, 0], [0.52, 0.05], [0.60, 0.12], [0.83, 0.36], [1.00, 0.60], [1.03, 0.70], [1.00, 0.72],
];

/** Shared builder for the full-motion play and the calm reduced-motion one (`calm` = true). */
function buildSyrup(fx: Fx<Param>, calm: boolean): void {
  const { radius, twist, refract, depth, stripes, flow, threads, drops, shine } = fx.p;
  const R = radius * Math.sqrt(fx.intensity);
  const H = 0.72 * R; // glass rim height
  const SH = H + 0.02 * R; // swirl surface just above the bowl's cap
  const Rs = 0.89 * R; // half-size of the swirl quad
  const soft = fx.look.edge > 0.2;
  const n = Math.max(3, Math.round(stripes));
  const m = Math.max(2, Math.round(threads));
  const turns = calm ? 0 : Math.max(1, Math.round(flow * 2));
  const span = 0.9 + 1.5 * twist; // radians the stripe arms wind from rim to core
  const a0 = fx.rand.next() * TAU;
  const a0t = fx.rand.next() * TAU;
  const phase = fx.rand.next();
  const shrink = keys([0, 1], [0.30, 1], [0.82, 0], [1, 0]);
  const fadeClose = keys([0, 1], [0.5, 1], [0.84, 0], [1, 0]);
  const spinAt = (u: number): number => turns * TAU * u;
  const wobble = (rr: number, spin: number): number => refract * 0.42 * Math.sin(rr * 6.5 - spin * 2 + phase * TAU);

  // 1. The glass bowl (object): a turned solid resting on the floor; flat hosts draw the painted top-down rim ring.
  fx.mesh({
    name: 'bowl', geometry: { kind: 'lathe', profile: BOWL, segments: 16 }, size: R,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.45 + 0.2 * shine, emissive: 0.04 + 0.05 * shine,
    close: { size: shrink },
    fallback: {
      shape: glassRim,
      spec: {
        name: 'bowl', space: 'ground', pos: [0, 0, 0.01], size: R, color: 'accent', color2: 'core', color3: 'primary',
        glow: soft ? 0.34 : 0.04, close: { size: shrink },
      },
    },
  });

  // 2. Refracted caustic fringes on the floor around the bowl: the only contact mark.
  fx.shape(causticFringes, {
    name: 'caustics', space: 'ground', pos: [0, 0, 0.012], size: 1.42 * R,
    color: 'accent', color2: 'primary', color3: 'core', glow: soft ? 0.3 : 0.05,
    close: { size: shrink },
    p: { turn: turns, bands: Math.max(4, n + 2), bend: refract, width: 0.19, inner: 0.70, phase, wave: 5.5 },
  });

  // 3. The syrup surface: a horizontal disc with refracted stripes bent into the vortex funnel.
  fx.shape(syrupSwirl, {
    name: 'syrup', space: 'ground', pos: [0, 0, SH], size: Rs,
    color: 'primary', color2: 'secondary', color3: 'core', glow: soft ? 0.12 : 0.04,
    close: { size: shrink },
    p: { turn: turns, span, refract, bands: n, funnel: 0.34, depth, gloss: shine, phase, offset: a0 },
  });

  // 4. Bold refracted stripe bands: 3D ribbons lying on the surface, every one centred on a shader stripe and
  //    spiralling down into the funnel mouth.
  for (let i = 0; i < n; i += 1) {
    const ai = a0 + (i * TAU) / n;
    const wScale = fx.rand.range(0.82, 1.18);
    fx.ribbon({
      name: 'stripes', space: 'ground', segments: 18,
      width: 0.125 * R * wScale, color: ['secondary', 'accent', 'core'], glow: 0.4,
      taper: (s: number): number => Math.sin(Math.PI * Math.min(1, 0.06 + 0.94 * s)) ** 0.45,
      close: { size: shrink, alpha: fadeClose },
      path: (s: number, u: number): Vec3 => {
        const spin = spinAt(u);
        const rr = 0.9 - 0.8 * s;
        const r = rr * Rs;
        const ang = ai + spin + span * Math.pow(s, 1.45) + wobble(rr, spin);
        const lift = 0.02 + 0.01 * (1 - s) + 0.006 * Math.sin(TAU * (1.4 * s + 2 * u));
        return [Math.cos(ang) * r, Math.sin(ang) * r, SH + R * lift];
      },
    });
  }

  // 5. Syrup threads sinking in thin strands from above the rim into the centre, without bending the stripes.
  const spanT = 0.55 + 0.65 * twist;
  for (let j = 0; j < m; j += 1) {
    const aj = a0t + (j * TAU) / m + fx.rand.range(-0.16, 0.16);
    const wScale = fx.rand.range(0.8, 1.2);
    fx.ribbon({
      name: 'threads', space: 'ground', segments: 14,
      width: 0.055 * R * wScale, color: ['primary', 'accent', 'core'], glow: 0.4,
      taper: (s: number): number => Math.sin(Math.PI * Math.min(1, Math.max(0, s * 0.94 + 0.03))) ** 0.45,
      close: { size: shrink, alpha: fadeClose },
      path: (s: number, u: number): Vec3 => {
        const spin = spinAt(u);
        const rr = 0.93 - 0.82 * Math.pow(s, 0.85);
        const r = rr * Rs;
        const sway = 0.14 * (0.4 + refract) * Math.sin(TAU * (1.25 * s - u));
        const ang = aj + spin + spanT * s + sway;
        const lift = 0.035 + 0.11 * Math.pow(1 - s, 1.3) + 0.008 * Math.sin(TAU * (2 * s - 2 * u));
        return [Math.cos(ang) * r, Math.sin(ang) * r, SH + R * lift];
      },
    });
  }

  // 6. Droplets lifted from the syrup: born above the surface, turned round the vortex and pulled into it.
  fx.field({
    name: 'drops', space: 'ground', sprite: 'mote', rate: Math.max(4, drops * fx.intensity * 0.9), life: [0.5, 1.0],
    from3d: { shape: 'box', w: 1.5 * Rs, h: 1.5 * Rs, d: 0.22 * R, at: [0, 0, SH + 0.14 * R] },
    speed: [0.02 * R, 0.18 * R], drag: 1.4, dragZ: 1.4,
    orbit: [calm ? 0.8 : 2.4 * flow, calm ? 1.1 : 4.6 * flow],
    pull: { to: [0, 0], over: (u: number): number => u * u * 0.8 },
    gravityZ: -0.35 * R,
    size: [0.04 * R, 0.095 * R],
    sizeOver: keys([0, 0.18], [0, 1], [0.78, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [0.72, 1], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.7, close: { size: shrink },
  });

  fx.sound('water', { loop: true, volume: 0.22, pitch: 0.78 });
  fx.sound('bubble', { loop: true, volume: 0.1, pitch: 0.7 });
}

export default defineEffect({
  id: 'liquid.syrup-refracted-stripes',
  title: 'Refracted stripes in swirling syrup',
  category: 'liquid',
  use: 'Place on a glass bowl or vat of thick syrup to show refracted stripes bending into a vortex while syrup threads sink through the centre.',
  find: {
    en: ['refracted stripes in swirling syrup', 'striped vortex in thick syrup', 'glass bowl of swirling syrup', 'syrup vortex refraction', 'amber stripes bending in syrup'],
    zh: ['旋涡糖浆中的折射条纹', '玻璃碗中的糖浆旋涡', '糖浆漩涡折射光带', '浓稠糖浆条纹', '糖浆中沉下的细丝'],
  },
  events: ['debuff.slow'],
  timing: 'loop',
  duration: 2,
  attack: 0,
  release: 0.6,
  extent: 1.95,
  extentMax: 2.5,
  kind: 'vortex',
  objects: ['bowl'],
  elemental: true,
  params: {
    radius: { default: 1.35, min: 1.05, max: 1.7, about: 'Half-width of the glass bowl and swirl in effect units.' },
    twist: { default: 1, min: 0.35, max: 1.75, about: 'How far the stripe arms wind round the vortex from rim to core.' },
    refract: { default: 1, min: 0.35, max: 1.9, about: 'Strength of the refraction wobble bending the stripes and floor fringes.' },
    depth: { default: 0.7, min: 0.3, max: 1.15, about: 'How deep and dark the central funnel well reads.' },
    stripes: { default: 6, min: 3, max: 7, about: 'Number of refracted stripe bands winding into the funnel.' },
    flow: { default: 1, min: 0.25, max: 2, about: 'Whole swirl turns the stripes and threads make each cycle.' },
    threads: { default: 3, min: 2, max: 4, about: 'Number of syrup threads sinking into the centre.' },
    drops: { default: 36, min: 12, max: 84, about: 'Droplets per second lifted and drawn into the swirl.' },
    shine: { default: 1, min: 0.3, max: 1.7, about: 'Gloss of the syrup surface, stripes and glass rim.' },
  },
  variants: {
    deepVortex: {
      about: 'A deep, fast amber vortex pulls seven bright stripes and four threads into a dark well.',
      colors: ['#ffab3d', '#6b2410', '#ffe26b', '#fff7dc'],
      params: { depth: 1.1, flow: 1.75, stripes: 7, twist: 1.5, threads: 4, refract: 1.35 },
    },
    slowAmber: {
      about: 'A slow, heavy pour turns four broad stripes lazily into a shallow funnel with few droplets.',
      colors: ['#e8a04a', '#5a3117', '#ffd9a0', '#fff3dd'], speed: 0.65,
      params: { flow: 0.5, stripes: 4, twist: 0.6, refract: 0.65, depth: 0.45, drops: 18 },
    },
    bareSyrup: {
      about: 'The striped swirl and sinking threads alone, for a game that draws its own glass bowl.',
      objects: false, params: { twist: 1.3, shine: 1.35, stripes: 7, threads: 4 },
    },
  },
  build: (fx) => buildSyrup(fx, false),
  reduced: (fx) => buildSyrup(fx, true),
});
