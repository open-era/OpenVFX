import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec, Vec2, Vec3 } from '../../core/index.ts';
import { dewBead, landRipple, sunGlint } from '../../shapes/sunlit-grass-roll.ts';

type Knobs = 'span' | 'beadSize' | 'rollTime' | 'blades' | 'dew' | 'motes' | 'gleam' | 'trailWidth' | 'splash';

/** Whole play, in seconds. */
const DUR = 3;
/** Main grass blade arching from its base on the left up to a drooping tip on the right. */
const BLADE_P0: Vec2 = [-0.44, 0];
const BLADE_P1: Vec2 = [-0.56, 0.96];
const BLADE_P2: Vec2 = [0.02, 2];
const BLADE_P3: Vec2 = [0.88, 0.8];
/** Where along the blade the bead starts to slip. */
const ROLL_START = 0.66;
/** The blade stands a little behind the effect origin so the bead rides in front of it in depth. */
const AWAY = 0.1;
const BEAD_Z = 0.01;
const TRAIL_Z = -0.02;
const FALL_DX = 0.14;
/** Fixed dew beads on the main blade: position along it, side, offset in half-widths, size share, glint phase. */
const DEW_ANCHORS: readonly (readonly [number, number, number, number, number])[] = [
  [0.15, 1, 0.62, 0.76, 0.12],
  [0.34, -1, 0.58, 0.96, 0.56],
  [0.53, 1, 0.68, 0.84, 0.78],
  [0.25, -1, 0.52, 0.62, 0.34],
];

function smooth(t: number): number {
  const s = clamp01(t);
  return s * s * (3 - 2 * s);
}

function bladePoint(t: number): Vec2 {
  const u = 1 - t;
  const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return [
    a * BLADE_P0[0] + b * BLADE_P1[0] + c * BLADE_P2[0] + d * BLADE_P3[0],
    a * BLADE_P0[1] + b * BLADE_P1[1] + c * BLADE_P2[1] + d * BLADE_P3[1],
  ];
}

function bladeTangent(t: number): Vec2 {
  const u = 1 - t;
  const dx = 3 * u * u * (BLADE_P1[0] - BLADE_P0[0]) + 6 * u * t * (BLADE_P2[0] - BLADE_P1[0]) + 3 * t * t * (BLADE_P3[0] - BLADE_P2[0]);
  const dy = 3 * u * u * (BLADE_P1[1] - BLADE_P0[1]) + 6 * u * t * (BLADE_P2[1] - BLADE_P1[1]) + 3 * t * t * (BLADE_P3[1] - BLADE_P2[1]);
  const len = Math.hypot(dx, dy) || 1;
  return [dx / len, dy / len];
}

function bladeWidth(t: number): number {
  return 0.105 * Math.pow(Math.max(0, 1 - t), 0.62) * (0.72 + 0.42 * Math.min(1, t * 4));
}

/** Side outline of the blade in local coordinates (base centre at the origin), x squeezed for a straighter young blade. */
function bladeOutline(squeeze: number): [number, number][] {
  const out: [number, number][] = [];
  const w0 = bladeWidth(0) * squeeze;
  const shift = (p: Vec2): [number, number] => [(p[0] - BLADE_P0[0]) * squeeze, p[1]];
  out.push([-w0, 0]);
  const nSide = 11;
  for (let i = 0; i <= nSide; i++) {
    const t = 0.05 + (0.94 - 0.05) * (i / nSide);
    const p = bladePoint(t);
    const [tx, ty] = bladeTangent(t);
    const w = bladeWidth(t);
    out.push(shift([p[0] - ty * w, p[1] + tx * w]));
  }
  out.push(shift(bladePoint(1)));
  for (let i = nSide; i >= 0; i--) {
    const t = 0.05 + (0.94 - 0.05) * (i / nSide);
    const p = bladePoint(t);
    const [tx, ty] = bladeTangent(t);
    const w = bladeWidth(t);
    out.push(shift([p[0] + ty * w, p[1] - tx * w]));
  }
  out.push([w0, 0]);
  return out;
}

const BLADE_SOLID: MeshSpec['geometry'] = { kind: 'extrude', outline: bladeOutline(1), depth: 0.05, bevel: 0.006 };
const TUFT_SOLID: MeshSpec['geometry'] = { kind: 'extrude', outline: bladeOutline(0.62), depth: 0.042, bevel: 0.005 };

type DropState = {
  x: number; y: number; z: number; angle: number; spin: number; stretch: number; radius: number;
};

function growBlade(u: number): number {
  return smooth(u / 0.1) * smooth((0.95 - u) / 0.15);
}

function sunlitScene(calm: boolean) {
  return function build(fx: Fx) {
    const { span, beadSize, rollTime, blades, dew, motes, gleam, trailWidth, splash } = fx.p as Record<Knobs, number>;
    const k = span;
    const rollDur = calm ? 1.35 + 0.22 * rollTime : rollTime;
    const fallDur = calm ? 0.46 : 0.36;
    const rollAt = calm ? 0.12 : 0.14;
    const detachAt = rollAt + rollDur;
    const landAt = detachAt + fallDur;
    const rollEnd = landAt + 0.06;
    const trailDur = rollDur + fallDur + 0.42;
    const tip = bladePoint(1);
    const [tipTx, tipTy] = bladeTangent(1);
    const tipAngle = Math.atan2(tipTy, tipTx);
    const landX = tip[0] + FALL_DX;
    const landZ = BEAD_Z + 0.05;
    const restR = beadSize * 1.06;
    const phaseShift = fx.rand.range(0, 1);
    const tuftTurn = fx.rand.range(0, TAU);

    const progress = (s: number): number => {
      const x = clamp01(s);
      return calm ? smooth(x) : 0.10 * x + 0.9 * Math.pow(x, 1.9);
    };
    const headAt = (t: number): number => {
      if (t <= rollAt) return 0;
      if (t >= detachAt) return 1;
      return progress((t - rollAt) / rollDur);
    };
    const stateAt = (rawT: number): DropState => {
      const t = Math.max(0, rawT);
      const grow = smooth(t / (calm ? 0.14 : rollAt));
      if (t <= rollAt) {
        const startTan = bladeTangent(ROLL_START);
        return {
          x: bladePoint(ROLL_START)[0], y: bladePoint(ROLL_START)[1], z: BEAD_Z,
          angle: Math.atan2(startTan[1], startTan[0]), spin: 0, stretch: 1, radius: restR * 0.74 * grow,
        };
      }
      if (t <= detachAt) {
        const s = (t - rollAt) / rollDur;
        const pr = progress(s);
        const tt = ROLL_START + (1 - ROLL_START) * pr;
        const p = bladePoint(tt);
        const [tx, ty] = bladeTangent(tt);
        const speed = Math.min(1, 0.25 + 1.05 * Math.pow(clamp01(s), 1.2));
        return {
          x: p[0], y: p[1], z: BEAD_Z, angle: Math.atan2(ty, tx),
          spin: calm ? pr * 2.2 : pr * 9.0,
          stretch: 1 + (calm ? 0.02 : 0.10) * speed,
          radius: beadSize * (0.74 + 0.32 * pr) * grow,
        };
      }
      const raw = clamp01((t - detachAt) / fallDur);
      const q = calm ? smooth(raw) : raw;
      const drop = calm ? q : 0.25 * q + 0.75 * q * q;
      const shrink = t <= landAt ? 1 : Math.max(0, 1 - (t - landAt) / 0.06);
      return {
        x: tip[0] + FALL_DX * drop,
        y: tip[1] - (tip[1] - restR) * drop,
        z: BEAD_Z + 0.05 * drop,
        angle: tipAngle + (-Math.PI / 2 - tipAngle) * smooth(raw),
        spin: (calm ? 2.2 : 9.0) + q * (calm ? 1.0 : 3.5),
        stretch: 1 + (calm ? 0.04 : 0.24) * (calm ? raw : q),
        radius: restR * grow * shrink,
      };
    };

    // ---- Grass blades: the main arching blade and a tuft of shorter, straighter blades fanned around it.
    fx.mesh({
      name: 'grass', geometry: BLADE_SOLID,
      pos: [BLADE_P0[0] * k, AWAY, 0] as Vec3,
      size: (u: number) => k * growBlade(u),
      color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.55, emissive: 0.08, variation: 0,
      fallback: 'none',
    });
    fx.mesh({
      name: 'grass', geometry: TUFT_SOLID,
      pos: [-0.06 * k, AWAY + 0.22, 0] as Vec3,
      radius: 0.24 * k,
      size: (u: number) => k * 0.72 * growBlade(u),
      rot: tuftTurn, variation: 0.34,
      count: Math.max(2, Math.min(6, Math.round(blades * fx.intensity))),
      color: 'secondary', color2: 'primary', color3: 'accent',
      rim: 0.78, emissive: 0.06,
      fallback: 'none',
    });

    // ---- Fixed dew beads resting on the blade, winking as the sunlight crosses them.
    const dewN = Math.max(1, Math.min(DEW_ANCHORS.length, Math.round(dew * fx.intensity)));
    for (let i = 0; i < dewN; i++) {
      const [t, side, offset, weight, phase] = DEW_ANCHORS[i]!;
      const p = bladePoint(t);
      const [tx, ty] = bladeTangent(t);
      const w = bladeWidth(t);
      const dx = p[0] - ty * side * offset * w;
      const dy = p[1] + tx * side * offset * w;
      const r = beadSize * weight * k * fx.rand.range(0.92, 1.06);
      const ph = (phase + phaseShift) % 1;
      const life = (u: number): number => smooth(u / 0.11) * smooth((0.95 - u) / 0.17);
      fx.shape(dewBead, {
        name: 'beads',
        pos: [dx * k, dy * k, BEAD_Z + 0.004 * i] as Vec3,
        size: (u: number) => r * life(u),
        color: 'accent', color2: 'accent', color3: 'core', glow: 0.35,
        p: {
          gleam: (u: number) => gleam * (0.34 + 0.66 * Math.pow(0.5 + 0.5 * Math.cos(TAU * (2.1 * u + ph)), 2.6)),
          roll: 0, stretch: 1,
        },
      });
    }

    // ---- The sunlit bead that rolls down the blade, drops off the tip and lands on the ground.
    const dropPos = (t: number): Vec3 => {
      const st = stateAt(t);
      return [st.x * k, st.y * k, st.z];
    };
    fx.shape(dewBead, {
      name: 'roll',
      dur: rollEnd,
      pos: (u: number) => dropPos(u * rollEnd),
      rot: (u: number) => stateAt(u * rollEnd).angle,
      size: (u: number) => stateAt(u * rollEnd).radius * k,
      color: 'accent', color2: 'accent', color3: 'core', glow: 0.5,
      p: {
        roll: (u: number) => stateAt(u * rollEnd).spin,
        stretch: (u: number) => stateAt(u * rollEnd).stretch,
        gleam: (u: number) => gleam * (0.72 + 0.28 * Math.sin(TAU * (1.7 * u + 0.2 + phaseShift))),
      },
    });

    // ---- Wet glistening streak the bead polishes down the blade, drying after it leaves.
    fx.ribbon({
      name: 'trail', at: rollAt, dur: trailDur, segments: 22,
      path: (s: number, u: number): Vec3 => {
        const t = rollAt + u * trailDur;
        const pr = headAt(t);
        const tt = ROLL_START + (1 - ROLL_START) * pr * s;
        const p = bladePoint(tt);
        return [p[0] * k, p[1] * k, TRAIL_Z];
      },
      width: (u: number): number => {
        const t = rollAt + u * trailDur;
        const pr = headAt(t);
        const dry = smooth((detachAt + 0.44 - t) / 0.4);
        const wet = 2 * beadSize * trailWidth * k * (0.62 + 0.38 * pr);
        return wet * dry * smooth((t - rollAt) / 0.2);
      },
      taper: (s: number) => 0.45 + 0.55 * Math.pow(s, 0.8),
      color: ['accent', 'accent', 'core'], glow: 0.32,
    });

    // ---- Sun glints flashing on the rolling bead as it catches the light.
    const peaks: [number, number][] = [
      [rollAt + 0.32 * rollDur, 0.26],
      [detachAt - 0.03, 0.24],
      [landAt + 0.02, 0.22],
    ];
    const pulseAt = (t: number): number => {
      let out = 0;
      for (const [tp, w] of peaks) {
        const f = Math.max(0, 1 - Math.abs(t - tp) / w);
        out = Math.max(out, f * f);
      }
      return out;
    };
    const revealAt = (t: number): number => smooth((t - rollAt) / 0.22) * smooth((landAt + 0.5 - t) / 0.32);
    fx.shape(sunGlint, {
      name: 'sparkle',
      pos: (u: number): Vec3 => {
        const st = stateAt(u * DUR);
        return [st.x * k - 0.2 * beadSize * k, st.y * k + 0.26 * beadSize * k, st.z + 0.02];
      },
      size: (u: number) => {
        const t = u * DUR;
        return beadSize * k * 2.4 * gleam * revealAt(t) * (0.4 + 0.6 * pulseAt(t));
      },
      rot: (u: number) => 0.18 + 0.25 * phaseShift + 0.55 * u,
      color: 'core', color2: 'accent', color3: 'primary', glow: 0.85,
      p: { width: 0.22, tilt: (u: number) => 0.25 + 0.7 * u },
    });

    // ---- Sunlit motes drifting through the air around the grass.
    fx.field({
      name: 'sparkle', sprite: 'mote', at: 0.05, emit: 1.25,
      count: Math.max(4, Math.round(motes * fx.intensity)),
      life: [0.85, 1.5],
      from3d: { shape: 'box', at: [0.1 * k, 0.72 * k, 0.02], w: 1.4 * k, h: 1.2 * k, d: 0.5 * k },
      from: { shape: 'box', at: [0.1 * k, 0.72 * k], w: 1.4 * k, h: 1.2 * k },
      speed: [0.02 * k, 0.14 * k], gravity: -0.06, drag: 0.8, dragZ: 0.9,
      flow: { strength: 0.07 * k, scale: 0.45, scroll: 0.6, z: 0.1 * k },
      size: [0.026 * k, 0.055 * k],
      sizeOver: keys([0, 0.2], [0.18, 1], [0.7, 0.85], [1, 0]),
      alphaOver: keys([0, 0], [0.12, 1], [0.72, 0.8], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: 0.85,
    });

    // ---- The landing splash: a spreading ring on the floor and a small crown of thrown droplets.
    fx.shape(landRipple, {
      name: 'splash', space: 'ground', at: landAt, dur: 0.58,
      pos: [landX * k, 0],
      size: (u: number) => k * (0.26 + 0.3 * ease.outCubic(u)),
      color: 'accent', color2: 'primary', color3: 'core', glow: 0.28,
      alpha: (u: number) => Math.min(1, u / 0.1) * Math.pow(1 - u, 1.5),
      p: { spread: (u: number) => ease.outCubic(u), width: (u: number) => 0.15 * (1 - 0.9 * u), crown: 1 },
    });
    fx.field({
      name: 'splash', sprite: 'mote', at: landAt, emit: 0.05,
      count: Math.max(1, Math.round(splash * fx.intensity)),
      life: [0.3, 0.46],
      from3d: { shape: 'sphere', at: [landX * k, restR * k * 0.6, landZ], r: 0.05 * k },
      from: { shape: 'disc', at: [landX * k, restR * k * 0.6], r: 0.05 * k },
      dir: Math.PI / 2, spread: 1.05, tilt: 0.28,
      speed: [(calm ? 0.28 : 0.55) * k, (calm ? 0.75 : 1.2) * k],
      gravity: 3.8, drag: 0.6, dragZ: 0.6,
      size: [0.03 * k, 0.058 * k],
      sizeOver: keys([0, 0.4], [0.18, 1], [0.75, 0.7], [1, 0]),
      alphaOver: keys([0, 0], [0.1, 1], [0.7, 0.85], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: 0.5,
    });

    fx.sound('sparkle', { at: rollAt + 0.34 * rollDur, volume: 0.09, pitch: 1.6 });
    fx.sound('drip', { at: landAt, volume: 0.24, pitch: 1.22 });
  };
}

export default defineEffect({
  id: 'nature.sunlit-grass-roll',
  title: 'Sunlit droplet rolling down grass',
  category: 'nature',
  use: 'Place at a tuft of grass in morning sunlight when a dew bead rolls down a blade, catches the light and drops to the ground.',
  find: {
    en: ['sunlit droplet rolling down grass', 'dew bead rolling down a grass blade', 'morning dew on grass', 'sunlit water drop on blade', 'glistening dew roll'],
    zh: ['阳光下露珠滚下草叶', '草叶上的水珠滚动', '晨光中的草叶露珠', '草叶上的露珠滑落', '阳光下的露水'],
  },
  events: ['water.splash'],
  timing: 'once', duration: DUR,
  center: [0.25, 0.72], extent: 1.3, extentMax: 1.91,
  kind: 'drops', objects: ['grass'],
  params: {
    span: { default: 1, min: 0.78, max: 1.22, about: 'Scale of the grass blade and the rolling path.' },
    beadSize: { default: 0.11, min: 0.08, max: 0.15, about: 'Radius of the rolling bead in effect units.' },
    rollTime: { default: 1.5, min: 0.85, max: 1.85, about: 'Seconds the bead takes to roll down the blade.' },
    blades: { default: 3, min: 2, max: 6, about: 'Number of shorter blades fanning around the main blade.' },
    dew: { default: 3, min: 1, max: 4, about: 'How many fixed dew beads rest on the blade.' },
    motes: { default: 44, min: 12, max: 90, about: 'Sunlit motes drifting in the air around the grass.' },
    gleam: { default: 1, min: 0.55, max: 1.55, about: 'Strength and size of the sun glints and bead highlights.' },
    trailWidth: { default: 0.8, min: 0.25, max: 0.95, about: 'Width of the wet streak left on the blade, relative to the bead.' },
    splash: { default: 12, min: 4, max: 18, about: 'Droplets thrown up when the bead lands on the ground.' },
  },
  variants: {
    heavyDrop: {
      about: 'A single heavy drop rolls slowly down a short broad blade under strong sun.',
      params: { span: 0.92, beadSize: 0.14, rollTime: 1.7, blades: 2, dew: 2, gleam: 1.35, trailWidth: 0.88, motes: 36, splash: 14 },
    },
    meadowDew: {
      about: 'A green meadow tuft glints with golden dew as one bright drop rolls down its main blade.',
      colors: ['#6fb548', '#2f6b2c', '#ffd76a'],
      params: { blades: 4, dew: 4, gleam: 1.15, trailWidth: 0.65 },
    },
    morningMist: {
      about: 'Cool blue dew beads glint on a fine quick tuft as a small drop slips down.',
      colors: ['#7fd6ff', '#2c5fa8', '#d9f4ff'],
      params: { span: 1.08, beadSize: 0.082, rollTime: 1.05, blades: 5, dew: 4, motes: 72, gleam: 1.1, trailWidth: 0.42, splash: 8 },
    },
    goldenHour: {
      about: 'Warm amber evening light flashes across a tall blade and a slow heavy bead.',
      colors: ['#ffb347', '#7a3a12', '#ffe9a8'],
      params: { span: 1.12, beadSize: 0.12, rollTime: 1.75, blades: 4, dew: 3, motes: 58, gleam: 1.4, trailWidth: 0.78, splash: 12 },
    },
    quickDew: {
      about: 'A small bright bead streaks down a narrow tuft with only a few drifting motes.',
      params: { span: 0.85, beadSize: 0.083, rollTime: 0.9, blades: 4, dew: 2, motes: 24, trailWidth: 0.35, splash: 6 },
    },
  },
  build: sunlitScene(false),
  reduced: sunlitScene(true),
});
