import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { domeSheen, domeFlare } from '../../shapes/spiral-seed-dome-glint.ts';

type Knob = 'radius' | 'height' | 'sweep' | 'width' | 'seeds' | 'seedSize' | 'winding' | 'glint' | 'glow' | 'rise' | 'twinkle';

interface Seed {
  /** Front-face projection coordinates and the surface depth of the dome. */
  x: number; y: number; z: number;
  size: number; rate: number; tw: number;
  role: Role;
}

type SimState = { seeds: Seed[] };

function make(fx: Fx<Knob>, calm: boolean): void {
  const { radius, height, sweep, width, seeds: seedCount, seedSize, winding, glint, glow, rise, twinkle } =
    fx.p as Record<Knob, number>;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const H = height * k;
  const D = fx.duration;
  const flat = fx.look.solid > 0;
  const angle = (winding * Math.PI) / 180;
  const phase = fx.rand.range(0, TAU);

  // The dome is a solid ellipsoid cap turned around the up axis: radius R at the floor, height H at the crown.
  // Profile points run bottom to top as [radius, height] in local units of R.
  const hRat = H / R;
  const profile: [number, number][] = [];
  const steps = 8;
  for (let i = 0; i <= steps; i += 1) {
    const t = (i / steps) * (Math.PI / 2);
    profile.push([Math.cos(t), hRat * Math.sin(t)]);
  }
  const domeGeometry = { kind: 'lathe' as const, profile, segments: 28 };

  // Depth of the dome's front face at projection point (px, py): the ellipsoid x^2 + z^2 + (R*y/H)^2 = R^2.
  const faceZ = (px: number, py: number): number => {
    const v = 1 - (py / H) * (py / H) - (px / R) * (px / R);
    return R * Math.sqrt(Math.max(0, v));
  };

  // The highlight sweeps across the dome's face from one limb to the other, riding its curved surface.
  const t0 = 0.1;
  const t1 = 0.86;
  const prog = (u: number): number => {
    const x = (u - t0) / (t1 - t0);
    return x <= 0 ? 0 : x >= 1 ? 1 : x;
  };
  const highlight = (u: number): [number, number, number] => {
    const q = prog(u);
    const lam = calm ? 0.22 * Math.sin(TAU * q) : ease.inOut(q) * sweep;
    const hy = H * (rise + (calm ? 0.02 : 0.05) * Math.sin(q * Math.PI));
    const hip = Math.sqrt(Math.max(0.05, 1 - (hy / H) * (hy / H)));
    const hx = R * 0.64 * hip * Math.sin(lam);
    return [hx, hy, faceZ(hx, hy)];
  };

  // Envelopes keep every layer empty at the first and last frame.
  const domeScale = keys([0, 0], [0.03, 1], [0.86, 1], [0.93, 0.75], [0.97, 0], [1, 0]);
  const open = keys([0, 0.6], [0.04, 0.85], [0.15, 1], [0.83, 1], [0.93, 0.7], [0.97, 0], [1, 0]);
  const echoOpen = (u: number): number => open(u - 0.045);
  const seedFade = keys([0, 0.56], [0.04, 1], [0.86, 1], [0.92, 0.8], [0.96, 0], [1, 0]);

  // Spiral rows of seeds across the dome's face by the golden angle: a phyllotaxis disc mapped onto the curved
  // front of the ellipsoid, so every seed stands on the solid surface and reads as the same spiral from the front.
  const count = Math.max(1, Math.round(seedCount));
  const ax = R * 0.72;
  const ay = H * 0.35;
  const y0 = H * 0.4;
  const seedList: Seed[] = [];
  for (let i = 0; i < count; i += 1) {
    const q = Math.sqrt((i + 0.5) / count);
    const ang = i * angle + phase + fx.rand.range(-0.03, 0.03);
    const sx = ax * q * Math.cos(ang);
    const sy = y0 + ay * q * Math.sin(ang);
    seedList.push({
      x: sx, y: sy, z: faceZ(sx, sy),
      size: 0.86 + fx.rand.range(-0.12, 0.12),
      rate: fx.rand.range(0.6, 1.5),
      tw: fx.rand.range(0, TAU),
      role: i % 8 === 2 || i % 8 === 7 ? 'core' : i % 2 === 0 ? 'accent' : 'primary',
    });
  }

  // ---- 1. Contact shadow under the dome on the floor.
  fx.shape(disc, {
    name: 'shadow', space: 'ground', dur: D, pos: [0, 0],
    size: (u: number) => R * 0.9 * domeScale(u),
    color: 'dark', color2: 'dark', alpha: flat ? 1 : 0.55, glow: 0,
    p: { radius: 0.82, hole: -0.1, bloom: 0.35 },
  });

  // ---- 2. Floor light halo around the dome base, plus the highlight's reflection sliding on the floor.
  fx.shape(ring, {
    name: 'glow', space: 'ground', dur: D, pos: [0, 0],
    size: (u: number) => R * glow * 1.53 * open(u) * domeScale(u),
    color: 'accent', color2: 'primary', alpha: 1, glow: flat ? 0 : 0.55,
    p: { radius: 0.72, width: (u: number) => 0.06 + 0.04 * open(u), bloom: 0.75 },
  });
  fx.shape(domeSheen, {
    name: 'glow', space: 'ground', dur: D,
    pos: (u: number): [number, number, number] => {
      const h = highlight(u);
      const sc = domeScale(u);
      return [h[0] * 0.82 * sc, (-(R * 0.56) + h[2] * 0.22) * sc, 0.015];
    },
    size: [
      (u: number) => R * width * 1.8 * open(u) * domeScale(u) * 0.9,
      (u: number) => R * width * 1.06 * open(u) * domeScale(u) * 0.9,
    ],
    color: 'primary', color2: 'secondary', color3: 'accent', alpha: flat ? 1 : 0.5, glow: flat ? 0 : 0.45,
    p: { bend: 0.06, phase: 1.7 },
  });

  // ---- 3. The glossy spiral seed dome itself: a solid turned dome standing on the floor.
  fx.mesh({
    name: 'dome', dur: D, geometry: domeGeometry, size: (u: number) => R * domeScale(u),
    color: 'secondary', color2: 'primary', color3: 'core',
    rim: 0.72, emissive: 0.1,
    pos: [0, 0, 0], fallback: 'none',
  });

  // ---- 4. Spiral seeds fixed on the dome face, flaring to hot cores as the highlight passes them.
  fx.sim<SimState>({
    name: 'dome',
    init: () => ({ seeds: seedList }),
    step() {},
    draw(state, pen, t, io) {
      if (io.partOff('dome')) return;
      const u = Math.min(1, Math.max(0, t / D));
      const fade = seedFade(u);
      const sc = domeScale(u);
      if (fade > 0.001 && sc > 0.001) {
        const hx = highlight(u);
        const envH = open(u);
        const density = io.density;
        const chunkFix = flat ? 0.58 : 1;
        const list = state.seeds;
        for (let i = 0; i < list.length; i += 1) {
          const s = list[i]!;
          const keep = density >= 0.999 || ((i * 0.6180339887) % 1) < density;
          if (keep) {
            const dx = s.x - hx[0], dy = s.y - hx[1], dz = s.z - hx[2];
            const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) / R;
            const near = dist < 0.55 ? 1 - dist / 0.55 : 0;
            const lit = envH * near * near;
            const tw = twinkle * (0.5 + 0.5 * Math.sin(TAU * (t * s.rate + s.tw)));
            const size = seedSize * R * s.size * fade * sc * chunkFix * (1 + 0.42 * tw + 0.45 * lit);
            if (size > 0.0006) {
              const role: Role = lit > 0.4 ? 'core' : lit > 0.16 ? 'accent' : s.role;
              const alpha = flat ? 1 : Math.min(1, 0.86 + 0.14 * lit + 0.1 * tw);
              pen.mark({
                x: s.x * sc, y: s.y * sc, z: s.z * sc, size, sprite: 'mote', color: role, alpha,
                glow: flat ? 0.15 : Math.min(1, 0.3 + 0.7 * lit), rot: 0,
              });
            }
          }
        }
      }
    },
  });

  // ---- 5. The glossy sheen: a trailing echo behind the main curved highlight oval on the dome face.
  fx.shape(domeSheen, {
    name: 'sheen', dur: D,
    pos: (u: number): [number, number, number] => {
      const h = highlight(u - 0.045);
      const sc = domeScale(u);
      return [h[0] * sc, h[1] * sc, h[2] * sc];
    },
    size: [
      (u: number) => R * width * 1.0 * echoOpen(u) * domeScale(u),
      (u: number) => R * width * 0.76 * echoOpen(u) * domeScale(u),
    ],
    color: 'accent', color2: 'primary', color3: 'secondary', alpha: flat ? 1 : 0.6, glow: flat ? 0 : 0.3,
    p: { bend: 0.24, phase: 2.2 },
  });
  fx.shape(domeSheen, {
    name: 'sheen', dur: D,
    pos: (u: number): [number, number, number] => {
      const h = highlight(u);
      const sc = domeScale(u);
      return [h[0] * sc, h[1] * sc, h[2] * sc];
    },
    size: [
      (u: number) => R * width * 1.38 * open(u) * domeScale(u),
      (u: number) => R * width * 1.06 * open(u) * domeScale(u),
    ],
    color: 'core', color2: 'accent', color3: 'primary', alpha: 1, glow: flat ? 0 : 0.55,
    p: { bend: 0.2, phase: 0 },
  });

  // ---- 6. The glint star riding the highlight, flaring brightest as the sweep crosses the dome's face.
  fx.shape(domeFlare, {
    name: 'glint', dur: D,
    pos: (u: number): [number, number, number] => {
      const h = highlight(u);
      const sc = domeScale(u);
      return [(h[0] + 0.05 * R) * sc, (h[1] + 0.09 * R) * sc, (h[2] + 0.03 * R) * sc];
    },
    size: (u: number) => R * glint * 1.18 * open(u) * domeScale(u) * (0.55 + 0.45 * Math.sin(prog(u) * Math.PI)),
    rot: (u: number) => -0.24 + 0.48 * ease.inOut(prog(u)),
    color: 'core', color2: 'accent', color3: 'primary', glow: flat ? 0 : 0.88,
    p: { long: 0.66, short: 0.5, waist: 0.06, hub: 0.14, halo: 0.32 },
  });

  fx.sound('shimmer', { at: 0.1 * D, volume: 0.18 });
  fx.sound('sparkle', { at: 0.55 * D, volume: 0.15, pitch: 1.1 });
}

export default defineEffect({
  id: 'light.spiral-seed-dome-glint',
  title: 'Glossy spiral seed dome highlight',
  category: 'light',
  use: 'Centre this on a glossy spiral seed dome resting on the floor as a bright sheen sweeps across its curved face, kindling the spiral seed rows and the floor around it.',
  find: {
    en: ['glossy spiral seed dome highlight', 'spiral seed dome sheen', 'glint sweeping over a seed dome', 'glossy dome with spiral seeds', 'seed pod dome highlight', 'golden spiral seed dome glint'],
    zh: ['螺旋种子穹顶高光', '光泽种子穹顶', '穹顶螺旋种子反光', '种子穹顶扫光', '球果状种子穹顶闪光'],
  },
  events: ['pickup.item'],
  timing: 'once',
  duration: 2.1,
  extent: 1.45,
  center: [0, 0.05],
  extentMax: 2.5,
  kind: 'sweep',
  objects: ['dome'],
  params: {
    radius: { default: 1.0, min: 0.7, max: 1.35, about: 'Radius of the glossy seed dome in units.' },
    height: { default: 0.78, min: 0.5, max: 1.0, about: 'Height of the dome crown above the floor in units.' },
    sweep: { default: 1.08, min: 0.55, max: 1.38, about: 'Half-angle in radians the highlight sweeps across the dome face.' },
    width: { default: 0.4, min: 0.24, max: 0.6, about: 'Half-width of the glossy sheen as a share of the dome radius.' },
    seeds: { default: 84, min: 40, max: 144, about: 'Number of seeds in the spiral rows.' },
    seedSize: { default: 0.09, min: 0.05, max: 0.115, about: 'Radius of each seed mark as a share of the dome radius.' },
    winding: { default: 137.5, min: 112, max: 162, about: 'Angle in degrees between neighbouring seeds, setting the spiral rows.' },
    glint: { default: 0.62, min: 0.32, max: 0.85, about: 'Reach of the glint star riding the highlight, as a share of the dome radius.' },
    glow: { default: 1.0, min: 0.5, max: 1.4, about: 'Reach of the floor light halo around the dome base in dome radii.' },
    rise: { default: 0.44, min: 0.16, max: 0.62, about: 'Height of the highlight track on the dome, from 0 at the base to 1 at the crown.' },
    twinkle: { default: 0.5, min: 0, max: 1, about: 'How much the seeds twinkle in place; 0 for steady seeds.' },
  },
  variants: {
    dewy: {
      about: 'A cool pale dome packed with small seeds under a wide, slow sheen.',
      colors: ['#7fe3ff', '#173b63', '#c9f7ff', '#ffffff'],
      params: { width: 0.54, seeds: 110, seedSize: 0.058, sweep: 0.95, twinkle: 0.7 },
      speed: 0.9,
    },
    amber: {
      about: 'A warm amber dome with a tight bright sweep and a large glint star.',
      colors: ['#ffb347', '#6b2f1c', '#ffd978', '#fff6d8'],
      params: { glint: 0.82, width: 0.3, sweep: 1.22, seeds: 74 },
      speed: 1.15,
    },
    bareGleam: {
      about: 'Only the sweeping sheen, glint star and floor light, for laying over a seed dome the game draws itself.',
      parts: { dome: { off: true }, shadow: { off: true } },
      params: { glint: 0.72, sweep: 1.24, width: 0.48 },
    },
    slowDeep: {
      about: 'A bigger flatter dome crossed slowly by a broad sheen and a tall glint.',
      params: { radius: 1.2, height: 0.62, width: 0.46, glint: 0.78, sweep: 1.26, rise: 0.5 },
      speed: 0.76,
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
