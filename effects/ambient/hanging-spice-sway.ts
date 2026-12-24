import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec, Role, Vec2, Vec3 } from '../../core/index.ts';
import { spiceGlow, spiceHaze, spiceShadow } from '../../shapes/ambient-hanging-spice-sway.ts';

type Params = 'span' | 'height' | 'drop' | 'sway' | 'wave' | 'spices' | 'haze' | 'hazeSpan' | 'drift' | 'motes';

/** Four seconds: a whole number of drawings at 15 fps (60) and 12 fps (48), and a multiple of the motes' longest life. */
const DURATION = 4;
const RELEASE = 1;
/** Half-width of one rack post and the thickness of the top rail, in effect units. */
const POST = 0.075;
const RAIL = 0.15;
/** Depth of the timber rack: the hanging strings are strung across the rail's depth so the scene has real thickness. */
const RACK_D = 0.3;

/** The four hanging spice stations: x fraction of the rack's half-span, depth toward the viewer, and the spice kind. */
const STATIONS = [
  { fx: -0.68, z: 0.11, kind: 'cinnamon' },
  { fx: -0.23, z: -0.13, kind: 'star' },
  { fx: 0.21, z: 0.07, kind: 'bay' },
  { fx: 0.66, z: -0.11, kind: 'cardamom' },
] as const;

/** Rolled cinnamon quill: a slightly uneven bark cylinder hanging from its top at z = 0 down to -0.60. */
const CINNAMON_PROFILE: readonly Vec2[] = [[0.055, -0.60], [0.080, -0.48], [0.070, -0.18], [0.058, 0]];
/** Cardamom pod: a pointed oval hanging from its top tip at z = 0 down to -0.30. */
const POD_PROFILE: readonly Vec2[] = [[0, -0.30], [0.040, -0.24], [0.068, -0.14], [0.062, -0.04], [0, 0]];

/** Eight-pointed star anise outline, flat in the local right/up plane. */
function starOutline(): Vec2[] {
  const out: Vec2[] = [];
  for (let k = 0; k < 16; k += 1) {
    const a = Math.PI / 2 + (k * Math.PI) / 8;
    const r = k % 2 === 0 ? 0.125 : 0.045;
    out.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return out;
}

/** Dried bay leaf outline: a long pointed blade hanging from its stem at z = 0 down to -0.55. */
const LEAF_OUTLINE: readonly Vec2[] = [
  [0, 0.005], [0.035, -0.045], [0.062, -0.14], [0.075, -0.24], [0.068, -0.33], [0.045, -0.42], [0.022, -0.49], [0, -0.55],
  [-0.022, -0.49], [-0.045, -0.42], [-0.068, -0.33], [-0.075, -0.24], [-0.062, -0.14], [-0.035, -0.045],
];

const CINNAMON: MeshSpec['geometry'] = { kind: 'lathe', profile: CINNAMON_PROFILE, segments: 8 };
const POD: MeshSpec['geometry'] = { kind: 'lathe', profile: POD_PROFILE, segments: 6 };
const STAR: MeshSpec['geometry'] = { kind: 'extrude', outline: starOutline(), depth: 0.06, bevel: 0.014 };
const LEAF: MeshSpec['geometry'] = { kind: 'extrude', outline: LEAF_OUTLINE, depth: 0.022, bevel: 0.004 };

/** The timber drying frame: two posts standing on the floor and a top rail, cut from one inverted-U slab. */
function rackSolid(span: number, height: number): MeshSpec['geometry'] {
  const s = span;
  const h = height;
  const p = POST;
  const t = RAIL;
  return {
    kind: 'extrude', depth: RACK_D, bevel: 0.025,
    outline: [
      [-s - p, 0], [-s - p, h], [s + p, h], [s + p, 0],
      [s - p, 0], [s - p, h - t], [-s + p, h - t], [-s + p, 0],
    ],
  };
}

/** Twisted twine string hanging from its pivot at z = 0 down to -length, slightly tapering. */
function cordSolid(length: number): MeshSpec['geometry'] {
  const l = Math.max(0.12, length);
  return {
    kind: 'extrude', depth: 0.03, bevel: 0.008,
    outline: [[-0.036, 0], [0.036, 0], [0.025, -l], [-0.025, -l]],
  };
}

/**
 * Shared builder for the play and its calm reduced-motion version. Everything hangs in three dimensions:
 * an extruded timber rack standing on the floor, four twine cords and their spice bunches swinging as
 * pendulums around the rail, warm haze volumes around and in front of them, and spice dust drifting in space.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const S = p.span;
  const H = p.height;
  const drop = p.drop;
  const calmK = calm ? 0.16 : 1;
  const sway = p.sway * calmK;
  const drift = p.drift * (calm ? 0.35 : 1);
  const pieces = Math.max(2, Math.round(p.spices));
  const haze = p.haze;
  const hazeSpan = p.hazeSpan;

  // Every play gets its own phases, amplitudes and bunch lengths from the seed, so the loop still closes.
  const basePhase = fx.rand.angle();
  const seed = fx.rand.next();
  const glowPhase = basePhase + 2.4;
  const stations = STATIONS.map((st, i) => ({
    fx: st.fx,
    z: st.z,
    kind: st.kind,
    len: drop * (0.9 + 0.2 * fx.rand.next()),
    amp: 0.86 + 0.28 * fx.rand.next(),
    phase: basePhase + i * p.wave + fx.rand.range(-0.16, 0.16),
    second: fx.rand.range(0, TAU),
    spin: fx.rand.range(-0.32, 0.32),
    spinAmp: fx.rand.range(0.06, 0.2),
    spinPhase: fx.rand.range(0, TAU),
    scale: fx.rand.range(0.9, 1.1),
  }));

  const pivotY = H - RAIL * 0.5;
  // Angular swing of string i at loop age u, in radians: a long pendulum wave plus a smaller second harmonic.
  const swingAt = (i: number, u: number): number => {
    const st = stations[i]!;
    return sway * st.amp * (Math.sin(TAU * u + st.phase) + 0.32 * Math.sin(2 * TAU * u + st.second));
  };
  const pivotLocal = (i: number): Vec3 => {
    const st = stations[i]!;
    return [st.fx * S, -st.z, pivotY];
  };
  // World position of a string's hanging end, then mapped into the ground mesh's [right, away, height] axes.
  const attachLocal = (i: number, u: number): Vec3 => {
    const st = stations[i]!;
    const th = swingAt(i, u);
    return [st.fx * S + st.len * Math.sin(th), -st.z, pivotY - st.len * Math.cos(th)];
  };

  // The whole effect shrinks shut over the release so nothing is left behind in flat themes.
  const closeOut = { size: keys([0, 1], [0.42, 0]) };
  const closeMotes = { size: keys([0, 1], [0.3, 0]) };

  // ---- 1. The warm haze bank filling space behind and around the rack (volume with its ordinary haze fallback).
  const hazeY = 0.56 * H;
  const hazeHalf = 0.56 * H;
  const breathe = (u: number, phase: number, travel: number): number => travel * Math.sin(TAU * u + phase);
  fx.volume({
    name: 'haze', material: 'steam', fallback: spiceHaze, dur: DURATION,
    color: 'secondary', color2: 'primary', color3: 'accent',
    pos: (u): Vec3 => [breathe(u, basePhase, drift * 0.11), hazeY, 0],
    size: [hazeSpan, hazeHalf],
    thickness: 0.46,
    density: flat ? 1 : 0.55 + 0.5 * haze,
    turbulence: 0.55 + 0.15 * haze,
    flow: 0.12 + 0.1 * drift,
    glow: soft ? 0.12 : 0,
    alpha: soft ? 0.9 : 1,
    p: { density: haze, billow: 0.9, scroll: 1, phase: basePhase / TAU, seed },
    close: closeOut,
  });

  // ---- 2. Warm bloom of light glowing through the haze behind the hanging spices.
  fx.shape(spiceGlow, {
    name: 'warmth', dur: DURATION,
    pos: (u): Vec3 => [breathe(u, glowPhase, drift * 0.07), hazeY, -0.42],
    size: [hazeSpan, hazeHalf * 0.95],
    color: 'accent', color2: 'primary', color3: 'core',
    alpha: soft ? 0.44 : 1, glow: soft ? 0.5 : 0.2,
    p: { pulse: 1, phase: glowPhase / TAU },
    close: closeOut,
  });

  // ---- 3. Contact shadow cast on the floor under the rack.
  fx.shape(spiceShadow, {
    name: 'rack', space: 'ground', dur: DURATION, pos: [0, 0, 0.008],
    size: [S + 0.2, 0.25],
    color: 'secondary', color2: 'primary',
    alpha: soft ? 0.55 : 1, glow: 0,
    p: { spread: 0.88, dapple: 0.5 },
    close: closeOut,
  });

  // ---- 4. The timber drying rack standing on the floor.
  fx.mesh({
    name: 'rack', geometry: rackSolid(S, H), size: 1, count: 1, variation: 0, pos: [0, 0, 0],
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.45, emissive: 0.1, fallback: 'none', close: closeOut,
  });

  // ---- 5. Twine strings hanging from the rail, each swinging in a vertical plane as a pendulum.
  for (let i = 0; i < stations.length; i += 1) {
    const st = stations[i]!;
    const pivot = pivotLocal(i);
    fx.mesh({
      name: 'cords', geometry: cordSolid(st.len), size: 1, count: 1, variation: 0,
      pos: pivot,
      tilt: (u: number) => -swingAt(i, u),
      rot: 0,
      color: 'accent', color2: 'secondary', color3: 'core',
      rim: 0.28, emissive: 0.1, fallback: 'none', close: closeOut,
    });
  }

  // ---- 6. The solid spice bunches tied to the string ends, each a small cluster of lathe or extruded pieces.
  for (let i = 0; i < stations.length; i += 1) {
    const st = stations[i]!;
    const pos = (u: number): Vec3 => attachLocal(i, u);
    const tilt = (u: number): number => -swingAt(i, u);
    const rot = (u: number): number => st.spin + st.spinAmp * Math.sin(TAU * u + st.spinPhase);
    if (st.kind === 'cinnamon') {
      fx.mesh({
        name: 'spices', geometry: CINNAMON, size: 1.12 * st.scale, count: pieces, radius: 0.058, variation: 0.16,
        pos, tilt, rot, color: 'primary', color2: 'secondary', color3: 'accent',
        rim: 0.5, emissive: 0.12, fallback: 'none', close: closeOut,
      });
    } else if (st.kind === 'star') {
      fx.mesh({
        name: 'spices', geometry: STAR, size: 1.2 * st.scale, count: pieces, radius: 0.088, variation: 0.24,
        pos, tilt, rot, color: 'accent', color2: 'primary', color3: 'core',
        rim: 0.55, emissive: 0.16, fallback: 'none', close: closeOut,
      });
    } else if (st.kind === 'bay') {
      fx.mesh({
        name: 'spices', geometry: LEAF, size: 1.12 * st.scale, count: pieces, radius: 0.036, variation: 0.34,
        pos, tilt, rot, color: 'secondary', color2: 'primary', color3: 'accent',
        rim: 0.4, emissive: 0.08, fallback: 'none', close: closeOut,
      });
    } else {
      fx.mesh({
        name: 'spices', geometry: POD, size: 1.2 * st.scale, count: pieces, radius: 0.052, variation: 0.26,
        pos, tilt, rot, color: 'primary', color2: 'accent', color3: 'core',
        rim: 0.5, emissive: 0.14, fallback: 'none', close: closeOut,
      });
    }
  }

  // ---- 7. Thinner foreground wisps crossing the upper hanging spices, giving the haze real front-to-back depth.
  fx.volume({
    name: 'haze', material: 'steam', fallback: spiceHaze, dur: DURATION,
    color: 'secondary', color2: 'primary', color3: 'accent',
    pos: (u): Vec3 => [breathe(u, basePhase + 2.1, drift * 0.14) + breathe(u, basePhase, drift * 0.05), 0.74 * H, 0.36],
    size: [hazeSpan * 0.72, hazeHalf * 0.46],
    thickness: 0.5,
    density: flat ? 1 : 0.32 + 0.28 * haze,
    turbulence: 0.7,
    flow: 0.16 + 0.12 * drift,
    glow: soft ? 0.08 : 0,
    alpha: soft ? 0.72 : 1,
    p: { density: haze * 0.8, billow: 1.15, scroll: 1, phase: (basePhase + 2.1) / TAU, seed: seed * 0.7 + 0.13 },
    close: closeOut,
  });

  // ---- 8. Loose spice dust drifting in three dimensions through the rack and haze (field from a 3D box).
  const moteCount = Math.max(2, Math.round(p.motes * fx.intensity * (calm ? 0.55 : 1)));
  const moteColor: readonly Role[] = ['core', 'accent', 'primary'];
  fx.field({
    name: 'motes', sprite: 'mote', dur: DURATION,
    rate: moteCount, life: [1, 2],
    from3d: { shape: 'box', at: [0, 0.54 * H, 0], w: hazeSpan * 1.75, h: H * 0.8, d: 1.05 },
    speed: [0.01, 0.07], drag: 0.8, gravity: -0.03,
    flow: { strength: 0.09 + 0.05 * drift, scale: 0.65, scroll: 0.55, z: 0.05 },
    size: [0.022, 0.06], sizeOver: keys([0, 0.6], [0.12, 1], [0.75, 0.85], [1, 0.3]),
    alphaOver: fade(0.2, 0.4), color: moteColor, glow: 0.6,
    close: closeMotes,
  });

  // A gentle breeze through the drying shed, looping with the play.
  fx.sound('wind', { loop: true, volume: 0.24, pitch: 0.82 });
}

export default defineEffect({
  id: 'ambient.hanging-spice-sway',
  title: 'Hanging spice sway in warm haze',
  category: 'ambient',
  use: 'Hang a timber drying rack of spice bunches over a market stall or kitchen wall so they sway in a breeze through a drifting warm haze.',
  find: {
    en: ['hanging spice haze sway', 'hanging spices in warm haze', 'dried spice garland swaying', 'spice strings in a gentle breeze', 'market stall spice rack haze'],
    zh: ['悬挂香料串在暖雾中摇曳', '干香料串随风轻摆', '香料晾架薄雾飘动', '市集香料挂串'],
  },
  events: ['ambient.dust', 'weather.fog'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  extent: 1.85,
  extentMax: 2.4,
  center: [0, 1.15],
  kind: 'fog',
  objects: ['rack', 'cords', 'spices'],
  params: {
    span: { default: 1.42, min: 1.12, max: 1.68, about: 'Half the width of the hanging rack between its posts.' },
    height: { default: 2.42, min: 2.1, max: 2.75, about: 'Height of the rack rail above the floor.' },
    drop: { default: 0.74, min: 0.48, max: 0.98, about: 'How far each spice bunch hangs below the rail on its twine.' },
    sway: { default: 0.22, min: 0.06, max: 0.4, about: 'Swing arc of the hanging bunches to either side, in radians.' },
    wave: { default: 1.05, min: 0.2, max: 2.4, about: 'Phase lag in radians between neighbouring strings, so the breeze ripples along the rack.' },
    spices: { default: 3, min: 2, max: 4, about: 'How many pieces are tied into each spice bunch (a whole number).' },
    haze: { default: 0.85, min: 0.35, max: 1.35, about: 'Thickness of the warm spice haze filling the air.' },
    hazeSpan: { default: 1.65, min: 1.35, max: 2.15, about: 'Half the width of the drifting haze bank around the rack.' },
    drift: { default: 1, min: 0.4, max: 1.6, about: 'How far and how fast the haze bank and dust drift and curl.' },
    motes: { default: 24, min: 10, max: 44, about: 'Spice dust motes born every second.' },
  },
  variants: {
    saffron: {
      about: 'Deep saffron and marigold market colours with a slow, heavy haze drifting through the spice buns.',
      colors: ['#f2a51d', '#a33a12', '#ffe07a', '#fff6d8'],
      params: { drift: 1.35, sway: 0.28, haze: 1.1, wave: 1.5 },
    },
    quiet: {
      about: 'A still, breathless market stall where the bunches barely move and the haze hangs almost motionless.',
      params: { sway: 0.07, drift: 0.45, wave: 0.35, haze: 0.7, motes: 14 },
    },
    mini: {
      about: 'A small short drying rack for a kitchen wall with fewer, smaller spice buns.',
      scale: 0.68,
      params: { span: 1.14, height: 2.12, drop: 0.5, spices: 2, hazeSpan: 1.35, motes: 12 },
    },
    breezy: {
      about: 'A brisk open-window breeze swings the bunches wide in waves and scatters the dust.',
      params: { sway: 0.37, wave: 2.15, drift: 1.55, motes: 42, drop: 0.86 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
