import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { frostFoot } from '../../shapes/frost-tripod.ts';

type Params = 'span' | 'height' | 'climb' | 'thickness' | 'crystals' | 'crystalSize' | 'flakes' | 'glints' | 'hold';

/** Full run: the frost climbs, holds, then thaws back down the legs while the rig fades. */
const D = 2.6;
/** The flat 2D sheet draws a ground mesh foreshortened by cos(30°) (0.866); lift the wrapping frost a little to meet it. */
const YK = 0.9;
const SIDES = 8;
const TURNS = 2.3;

interface CustomSolid { kind: 'custom'; positions: number[]; indices: number[] }
interface Crystal {
  leg: number; s: number; az: number; len: number; asp: number; rot: number;
  roleIdx: number; phase: number; crown: boolean;
}
interface LegFrame { side: Vec3; up: Vec3; phase: number }

const norm = (v: Vec3): Vec3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0],
];

/** A faceted tube in ground-local coordinates (right, away, up): rings about an axis, capped at both ends. */
function tube(centers: Vec3[], radii: number[], u: Vec3, v: Vec3, sides: number): CustomSolid {
  const positions: number[] = [];
  const indices: number[] = [];
  for (const [j, c] of centers.entries()) {
    const r = radii[j]!;
    for (let i = 0; i < sides; i += 1) {
      const a = (i / sides) * TAU;
      const ca = Math.cos(a) * r, sa = Math.sin(a) * r;
      positions.push(c[0] + u[0] * ca + v[0] * sa, c[1] + u[1] * ca + v[1] * sa, c[2] + u[2] * ca + v[2] * sa);
    }
  }
  const ring = (j: number, i: number): number => j * sides + (i % sides);
  for (let j = 0; j + 1 < centers.length; j += 1) {
    for (let i = 0; i < sides; i += 1) {
      const a = ring(j, i), b = ring(j, i + 1), c = ring(j + 1, i + 1), d = ring(j + 1, i);
      indices.push(a, b, c, a, c, d);
    }
  }
  const cap = (j: number, flip: boolean): void => {
    const c = centers[j]!;
    const ci = positions.length / 3;
    positions.push(c[0], c[1], c[2]);
    for (let i = 0; i < sides; i += 1) {
      const a = ring(j, i), b = ring(j, i + 1);
      if (flip) indices.push(ci, b, a); else indices.push(ci, a, b);
    }
  };
  cap(0, true);
  cap(centers.length - 1, false);
  return { kind: 'custom', positions, indices };
}

/** A tapered, faceted tripod leg from its foot to the crown, already placed in world axes. */
function legSolid(foot: Vec3, apex: Vec3, rFoot: number, rTop: number): CustomSolid {
  const d = norm([apex[0] - foot[0], apex[1] - foot[1], apex[2] - foot[2]]);
  const ref: Vec3 = Math.abs(d[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const u = norm(cross(d, ref));
  const v = cross(d, u);
  const at = (t: number): Vec3 => [foot[0] + (apex[0] - foot[0]) * t, foot[1] + (apex[1] - foot[1]) * t, foot[2] + (apex[2] - foot[2]) * t];
  return tube([at(0), at(0.06), at(0.55), at(1)], [rFoot * 1.32, rFoot * 1.18, (rFoot + rTop) * 0.5, rTop], u, v, SIDES);
}

/** A small lashing collar that joins the three legs at the crown. */
function hubSolid(h: number, r: number): CustomSolid {
  return tube(
    [[0, 0, h - 0.085], [0, 0, h - 0.025], [0, 0, h + 0.035], [0, 0, h + 0.085]],
    [r * 0.86, r * 1.08, r * 0.92, r * 0.42], [1, 0, 0], [0, 1, 0], SIDES,
  );
}

/** Shared builder for the full and reduced-motion versions so the two cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { span, height, climb, thickness, crystals, crystalSize, flakes, glints, hold } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const R = span * k;
  const H = height * k;
  const soft = fx.look.edge > 0.2;
  const seedTurn = fx.rand.range(-0.14, 0.14);

  // Three feet on the ground: one leg toward the viewer, two behind left and right.
  const baseRot = Math.PI / 2 + seedTurn;
  const FEET: [number, number][] = [-1, 0, 1].map((j) => {
    const phi = baseRot + j * (TAU / 3);
    return [R * Math.cos(phi), R * Math.sin(phi)] as [number, number];
  });
  // Frost climbs on a centred, slightly foreshortened copy of each leg so it meets the 2D silhouette too.
  const legPoint = (i: number, s: number): Vec3 => {
    const f = FEET[i]!;
    return [f[0] * (1 - s), YK * H * s, f[1] * (1 - s)];
  };
  const FRAMES: LegFrame[] = FEET.map((f) => {
    const axis = norm([-f[0], YK * H, -f[1]]);
    const side = norm([-f[1], 0, f[0]]);
    return { side, up: cross(axis, side), phase: fx.rand.range(0, TAU) };
  });
  const wrapR = k * (0.042 + 0.36 * thickness);
  const helix = (i: number, s: number, phase: number, turns: number, rad: number): Vec3 => {
    const fr = FRAMES[i]!;
    const c = legPoint(i, s);
    const ang = phase + s * turns * TAU;
    const rr = wrapR * rad * (1 - 0.38 * s);
    const ca = Math.cos(ang) * rr, sa = Math.sin(ang) * rr;
    return [c[0] + fr.side[0] * ca + fr.up[0] * sa, c[1] + fr.side[1] * ca + fr.up[1] * sa, c[2] + fr.side[2] * ca + fr.up[2] * sa];
  };

  // The climbing front: starts at the feet in turn, reaches the crown, holds, then thaws back to the feet.
  const lags = [fx.rand.range(0, 0.04) * climb, fx.rand.range(0.03, 0.07) * climb, fx.rand.range(0.06, 0.1) * climb];
  const maxLag = Math.max(lags[0]!, lags[1]!, lags[2]!);
  const thawStart = Math.min(climb + maxLag + hold, D - 0.6);
  const thawDur = D - thawStart;
  const frontK = (i: number, t: number): number => {
    const up = ease.smooth(clamp01((t - lags[i]!) / climb));
    const down = 1 - ease.smooth(clamp01((t - thawStart) / thawDur));
    return up * down;
  };
  const frontAll = (t: number): number => ease.smooth(clamp01(t / climb)) * (1 - ease.smooth(clamp01((t - thawStart) / thawDur)));
  const rigScale = (t: number): number => 1 - ease.inCubic(clamp01((t - (D - 0.34)) / 0.27));

  // ---- 1. The tripod itself: three splayed faceted legs and a lashing collar at the crown.
  for (let i = 0; i < 3; i += 1) {
    const f = FEET[i]!;
    fx.mesh({
      name: 'tripod', geometry: legSolid([f[0], -f[1], 0], [0, 0, H], 0.055 * k, 0.033 * k),
      size: (u: number) => rigScale(u * D), variation: 0,
      color: 'secondary', color2: 'primary', color3: 'accent',
      rim: 0.55, emissive: soft ? 0.1 : 0.04, fallback: 'none',
    });
  }
  fx.mesh({
    name: 'tripod', geometry: hubSolid(H, 0.085 * k),
    size: (u: number) => rigScale(u * D), variation: 0,
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.72, emissive: soft ? 0.12 : 0.05, fallback: 'none',
  });

  // ---- 2. Rime bands spiralling up each leg, bright at the fresh climbing front and deep at the foot.
  const ribbonW = k * thickness * 1.8;
  for (let i = 0; i < 3; i += 1) {
    const phase = FRAMES[i]!.phase;
    fx.ribbon({
      name: 'rime', dur: D, segments: 22,
      path: (s: number) => helix(i, s, phase, TURNS, 1),
      head: (u: number) => clamp01(frontK(i, u * D)),
      width: (u: number) => ribbonW * (0.62 + 0.38 * Math.min(1, frontK(i, u * D) * 3)),
      taper: (q: number) => 0.55 + 0.45 * Math.sin(Math.PI * clamp01(q * 0.95 + 0.025)),
      color: ['secondary', 'primary', 'accent', 'core'],
      alpha: 1, glow: soft ? 0.5 : 0.08,
    });
    // A second, tighter strand in the opposite sense thickens the crust into a continuous rime coat.
    fx.ribbon({
      name: 'rime', dur: D, segments: 20,
      path: (s: number) => helix(i, s, phase + 2.1, -TURNS * 0.78, 0.82),
      head: (u: number) => clamp01(frontK(i, u * D)),
      width: (u: number) => ribbonW * 0.72 * (0.55 + 0.45 * Math.min(1, frontK(i, u * D) * 3)),
      taper: (q: number) => 0.5 + 0.5 * Math.sin(Math.PI * clamp01(q * 0.94 + 0.03)),
      color: ['secondary', 'primary', 'core'],
      alpha: 1, glow: soft ? 0.42 : 0.06,
    });
  }

  // ---- 3. Frost crystal clusters bursting out along each leg as the front passes, with bright tips.
  const roleList: readonly Role[] = ['primary', 'core', 'accent', 'secondary'];
  fx.sim<{ list: Crystal[] }>({
    name: 'crystals', facing: 'upright',
    init(rng) {
      const perLeg = Math.max(2, Math.round(crystals * fx.intensity));
      const list: Crystal[] = [];
      for (let i = 0; i < 3; i += 1) {
        for (let j = 0; j < perLeg; j += 1) {
          const s = 0.035 + ((j + rng.range(0.22, 0.78)) / perLeg) * 0.9;
          const pick = rng.next();
          list.push({
            leg: i, s, az: rng.range(0, TAU), len: rng.range(0.55, 1.05), asp: rng.range(1.8, 2.9),
            rot: rng.range(0, TAU), roleIdx: pick < 0.32 ? 0 : pick < 0.54 ? 1 : pick < 0.84 ? 2 : 3,
            phase: rng.range(0, TAU), crown: j >= perLeg - 2,
          });
        }
      }
      return { list };
    },
    step() { /* the crystals stay rooted to the legs; only the climbing front gives them size */ },
    draw({ list }, pen, t, io) {
      const n = Math.round(list.length * io.density);
      const fronts = [frontK(0, t), frontK(1, t), frontK(2, t)];
      for (let idx = 0; idx < n; idx += 1) {
        const c = list[idx]!;
        const fr = fronts[c.leg]!;
        const raw = (fr - c.s * 0.86) / 0.14;
        if (raw > 0) {
          const g = ease.outCubic(clamp01(raw));
          const base = legPoint(c.leg, c.s);
          const fr2 = FRAMES[c.leg]!;
          const f = FEET[c.leg]!;
          const ca = Math.cos(c.az), sa = Math.sin(c.az);
          const ox = R > 0.001 ? f[0] / R : 0, oz = R > 0.001 ? f[1] / R : 0;
          const lift = c.crown ? 0.85 : 0.42;
          const dir = norm([
            fr2.side[0] * ca + fr2.up[0] * sa + ox * 0.55,
            fr2.side[1] * ca + fr2.up[1] * sa + lift,
            fr2.side[2] * ca + fr2.up[2] * sa + oz * 0.55,
          ]);
          const half = crystalSize * k * 0.62 * c.len * g;
          const legR = k * (0.055 - 0.022 * c.s);
          const reach = legR + half * c.asp * 0.6;
          const sway = calm ? 0 : 0.18 * Math.sin(t * 4.4 + c.phase) * g;
          pen.mark({
            x: base[0] + dir[0] * reach, y: base[1] + dir[1] * reach, z: base[2] + dir[2] * reach,
            size: half, sprite: 'shard', color: roleList[c.roleIdx]!, aspect: c.asp, rot: c.rot + sway,
            alpha: 1, glow: soft ? 0.5 : 0.1,
          });
          if (g > 0.55) {
            const tip = reach + half * c.asp * 0.7;
            pen.mark({
              x: base[0] + dir[0] * tip, y: base[1] + dir[1] * tip, z: base[2] + dir[2] * tip,
              size: half * 0.55, sprite: 'flare', color: c.roleIdx >= 2 ? 'accent' : 'core',
              rot: c.rot + sway, alpha: 1, glow: soft ? 0.8 : 0.16,
            });
          }
        }
      }
    },
  });

  // ---- 4. Contact frost spreading on the floor under the feet.
  fx.shape(frostFoot, {
    name: 'groundFrost', space: 'ground', dur: D, pos: [0, 0],
    size: (u: number) => R * 0.86 * frontAll(u * D),
    color: 'primary', color2: 'secondary', color3: 'core',
    glow: soft ? 0.22 : 0.03, p: { arms: 7, spread: 0.9 },
  });

  // ---- 5. Loose ice motes drifting off the frosted legs in space.
  fx.field({
    name: 'motes', sprite: 'mote', at: 0.06, count: Math.round(flakes * fx.intensity), emit: climb * 0.9,
    life: [0.5, 0.95],
    from: { shape: 'disc', at: [0, YK * H * 0.5], r: R * 0.78 },
    from3d: { shape: 'sphere', at: [0, YK * H * 0.5, 0], r: R * 0.78 },
    speed: [0.22 * k, 0.78 * k], gravity: -0.32 * k, drag: 1.5,
    size: [0.04 * k, 0.08 * k], sizeOver: keys([0, 0.15], [0.2, 1], [0.7, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.14, 0.95], [0.62, 0.85], [1, 0]),
    color: ['core', 'primary', 'secondary'], glow: soft ? 0.75 : 0.14,
    flow: { strength: 0.2, scale: 0.6, scroll: 0.9, z: 0.12 },
  });

  // ---- 6. Cold sparkles twinkling around the legs while the front climbs.
  fx.sprites({
    name: 'glints', sprite: 'flare', at: 0.06, count: Math.round(glints * fx.intensity), emit: climb * 0.88,
    life: [0.24, 0.55],
    from: { shape: 'disc', at: [0, YK * H * 0.55], r: R * 0.86 },
    flight: { from3d: { shape: 'sphere', at: [0, YK * H * 0.55, 0], r: R * 0.86 } },
    speed: [0.05 * k, 0.3 * k], drag: 2.3,
    size: [0.05 * k, 0.11 * k], sizeOver: keys([0, 0], [0.22, 1], [0.68, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.16, 1], [0.62, 0.9], [1, 0]),
    rot: [0, Math.PI], spin: calm ? [0, 0] : [-1.5, 1.5],
    color: ['core', 'accent', 'primary'], glow: soft ? 0.95 : 0.16,
  });

  fx.sound('charge', { pitch: 1.1, volume: 0.45 });
  fx.sound('sparkle', { at: climb * 0.95, pitch: 1.18, volume: 0.5 });
}

export default defineEffect({
  id: 'ice.frost-climbing-tripod',
  title: 'Frost climbing up tripod legs',
  category: 'ice',
  use: 'Place on a tripod stand when frost creeps up its three splayed legs from the feet to the crown.',
  find: {
    en: ['frost climbing up tripod legs', 'ice creeping up a tripod stand', 'rime on three splayed legs', 'freezing tripod frame', 'frosted camera stand', 'cold climb up supports'],
    zh: ['冰霜爬上三脚架', '三脚架结霜', '冰霜沿三条腿向上蔓延', '三脚架上冻', '支架结冰'],
  },
  events: ['spell.cast'],
  timing: 'once', duration: D, elemental: true,
  center: [0, 0.82], extent: 1.1, extentMax: 1.45,
  kind: 'growth', objects: ['tripod'],
  params: {
    span: { default: 0.62, min: 0.44, max: 0.82, about: 'Distance from the centre to each foot on the ground.' },
    height: { default: 1.42, min: 1.08, max: 1.78, about: 'Height of the tripod crown above the floor.' },
    climb: { default: 1.15, min: 0.75, max: 1.35, about: 'Seconds for the frost front to climb from the feet to the crown.' },
    thickness: { default: 0.075, min: 0.045, max: 0.12, about: 'Width of the rime band wrapping each leg.' },
    crystals: { default: 12, min: 4, max: 16, about: 'Frost crystal clusters along each leg.' },
    crystalSize: { default: 0.12, min: 0.07, max: 0.18, about: 'Length of the frost crystals sticking off the legs.' },
    flakes: { default: 28, min: 10, max: 48, about: 'Loose ice motes drifting off the frosted legs.' },
    glints: { default: 14, min: 6, max: 26, about: 'Cold sparkles twinkling as the front climbs.' },
    hold: { default: 0.5, min: 0.2, max: 0.6, about: 'Seconds the fully frosted tripod lingers before it thaws.' },
  },
  variants: {
    deepWinter: {
      about: 'Thick glacial blue rime races up the legs and packs heavy ice ridges onto them.',
      colors: ['#7fd4ff', '#1b3d72', '#c8f2ff', '#ffffff'],
      params: { climb: 0.85, thickness: 0.115, crystals: 15, crystalSize: 0.15, hold: 0.5, glints: 18 },
    },
    hoarfrost: {
      about: 'A delicate white hoarfrost creeps slowly upward with thin bands and many drifting flakes.',
      colors: ['#eef7ff', '#8aa7cc', '#ffffff', '#dff3ff'],
      params: { climb: 1.32, thickness: 0.048, crystals: 5, crystalSize: 0.075, flakes: 46, glints: 24, hold: 0.55 },
      speed: 0.9,
    },
    iceNeedles: {
      about: 'Long sharp teal ice needles shoot up the legs and vanish quickly in a quick-freeze trap.',
      colors: ['#5df0d8', '#164e5c', '#d6fff7', '#ffffff'],
      params: { climb: 0.9, thickness: 0.06, crystals: 16, crystalSize: 0.17, flakes: 12, glints: 9, hold: 0.35 },
      speed: 1.15,
    },
    blackIce: {
      about: 'A dark glassy black-ice glaze coats the stand with sparse bright crystals and a long chill.',
      colors: ['#9fd9ff', '#0f1c33', '#6b8cff', '#dff6ff'],
      params: { climb: 1.0, thickness: 0.085, crystals: 13, crystalSize: 0.14, flakes: 16, hold: 0.6 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
