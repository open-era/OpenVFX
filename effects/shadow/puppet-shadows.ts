import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { handPuppet, lampPool } from '../../shapes/puppet-shadows.ts';

/** The play runs 3 s: whole drawings in the stepped themes (45 at 15 a second, 36 at 12). */
const DURATION = 3;
/** How much of its quad the puppet silhouette fills at full `open`. */
const QUAD_FILL = 0.82;
/** The silhouette's wrist root inside its quad at full `open`, in quad units. */
const WRIST_X = 0.722;
const WRIST_Y = 0.18;
/** Half-height of the standing lantern at lantern 1, in units. */
const LAMP_HEIGHT = 0.82;
/** The lathe profile of a small ribbed paper lantern, radius against height 0..1. */
const LANTERN_PROFILE: readonly (readonly [number, number])[] = [
  [0, 0], [0.24, 0], [0.275, 0.045], [0.225, 0.09], [0.27, 0.15], [0.34, 0.31], [0.36, 0.47],
  [0.33, 0.63], [0.27, 0.78], [0.2, 0.87], [0.215, 0.92], [0.145, 0.96], [0.085, 0.995], [0, 1],
];
/** Where the puppet shadows fan around the lamp foot for two, three and four puppets. */
const FAN: Readonly<Record<number, readonly number[]>> = {
  2: [-0.78, Math.PI + 0.78],
  3: [-0.78, Math.PI + 0.78, -Math.PI / 2],
  4: [-0.78, Math.PI + 0.78, -Math.PI / 2, Math.PI / 2],
};

type Controls = 'pool' | 'reach' | 'puppets' | 'pulses' | 'sway' | 'rim' | 'motes' | 'lantern';

/**
 * Shared builder for the full play and the reduced-motion version. A small ribbed lantern stands at the origin and
 * throws a pool of light across the floor (`space: 'ground'`); hand-puppet shadows fan out from behind its foot
 * (`space: 'ground'`), each swelling out from the lamp and shrinking back as the hand moves toward and away from the
 * light, until the whole set swells once together and the lamp gutters out. Dust motes drift up through the
 * lamplight in a 3D slab (`from3d`). `calm` keeps the whole show but rocks the shadows less and bends their fingers
 * only a little.
 */
function paint(fx: Fx<Controls>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const motion = calm ? 0.28 : 1;

  // Seeded choices made once per play: the fan's turn, the lamp pattern, each shadow's phase, rock and finger flex.
  const turn = fx.rand.range(-0.2, 0.2);
  const poolTurn = fx.rand.angle();
  const waveJitter = [fx.rand.range(-0.09, 0.09), fx.rand.range(-0.09, 0.09), fx.rand.range(-0.09, 0.09), fx.rand.range(-0.09, 0.09)];
  const rockPhase = [fx.rand.angle(), fx.rand.angle(), fx.rand.angle(), fx.rand.angle()];
  const flexPhase = [fx.rand.angle(), fx.rand.angle(), fx.rand.angle(), fx.rand.angle()];

  const count = Math.max(2, Math.min(4, Math.round(p.puppets)));
  const fan = FAN[count] ?? FAN[2]!;
  const poolR = p.pool * k;
  const reach = p.reach * k;
  const lanternH = LAMP_HEIGHT * p.lantern * k;
  // The wrist of each shadow sits just outside the lantern foot, so the arm seems to come out from behind the lamp.
  const wristGap = 0.16 * lanternH + 0.07 * k;

  // ---- 1. The pool of lamplight lying on the floor: it catches, flickers, holds, then gutters out.
  const poolOpen = keys(
    [0, 0], [0.025, 0.52], [0.045, 0.2], [0.07, 0.8], [0.09, 0.52], [0.12, 1],
    [0.86, 1], [0.915, 0.74], [0.95, 0.38], [0.978, 0],
  );
  fx.shape(lampPool, {
    name: 'pool', space: 'ground', pos: [0, 0], size: poolR, alpha: (u: number) => clamp01(poolOpen(u) * 6),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.55 : 0.3,
    p: {
      open: poolOpen,
      radius: 0.9,
      rays: 0.22 + 0.24 * p.sway,
      turn: (u: number) => poolTurn + (calm ? 0.15 : 1) * u * 0.9,
      halo: 1,
    },
  });

  // ---- 2. The hand-puppet shadows fanning out from the lamp foot. Each swells and shrinks in projection.
  const appear = (u: number) => ease.smooth(clamp01((u - 0.015) / 0.085));
  const vanish = (u: number) => 1 - ease.smooth(clamp01((u - 0.95) / 0.03));
  const gate = (u: number) => appear(u) * vanish(u);
  const showS = (u: number) => clamp01((u - 0.05) / 0.81);
  const mainFade = (u: number) => 1 - ease.smooth(clamp01((u - 0.8) / 0.07));
  // Once together at the end: every shadow swells out as the lamp flares, then shrinks away with it.
  const finale = (u: number) => {
    const x = (u - 0.8) / 0.185;
    if (x <= 0 || x >= 1) return 0;
    return Math.pow(Math.sin(Math.PI * x), 0.85);
  };
  const phaseOf = (i: number) => (i % 2 === 0 ? 0 : Math.PI) + (waveJitter[i] ?? 0);
  const openOf = (i: number) => (u: number) => {
    const wave = 0.5 - 0.5 * Math.cos(TAU * p.pulses * showS(u) + phaseOf(i));
    const main = (0.17 + 0.83 * wave) * gate(u) * mainFade(u);
    return Math.max(main, finale(u));
  };
  const bodyRole: Role = fx.recoloured('shadow') ? 'primary' : 'dark';

  for (let i = 0; i < count; i += 1) {
    const baseAngle = (fan[i] ?? 0) + turn;
    const rock = rockPhase[i] ?? 0;
    const flex0 = flexPhase[i] ?? 0;
    const open = openOf(i);
    const angle = (u: number) => baseAngle + p.sway * motion * 0.13 * Math.sin(TAU * 0.8 * u + rock) * gate(u);
    const flex = (u: number) => p.sway * motion * 0.75 * Math.sin(TAU * (1.15 + 0.18 * i) * u + flex0 + 0.6) * gate(u);
    fx.shape(handPuppet, {
      name: 'shadow', space: 'ground',
      pos: (u: number) => {
        const o = open(u);
        const th = angle(u);
        const c = Math.cos(th);
        const s = Math.sin(th);
        const radial = wristGap + WRIST_X * o * reach;
        const tang = WRIST_Y * o * reach;
        return [c * radial - s * tang, s * radial + c * tang];
      },
      rot: angle,
      size: reach, alpha: (u: number) => clamp01(open(u) * 6),
      color: bodyRole, color2: 'secondary', color3: 'accent', glow: 0,
      p: { open, flex, rim: p.rim, halo: 1, shade: 0.55 },
    });
  }

  // ---- 3. The little standing lantern that throws the light: a solid lathe body on the floor. It swells up as the
  // lamp catches and shrinks away when the lamp gutters out, so nothing is left at the end.
  const lanternSize = keys(
    [0, 0], [0.03, 0.86], [0.05, 0.55], [0.12, 1], [0.86, 1], [0.935, 0.55], [0.97, 0.18], [0.988, 0],
  );
  fx.mesh({
    name: 'lantern',
    geometry: { kind: 'lathe', profile: LANTERN_PROFILE, segments: 14 },
    size: (u: number) => lanternH * lanternSize(u), pos: [0, 0, 0],
    color: 'primary', color2: 'secondary', color3: 'core',
    rim: 0.6, emissive: 0.34, fallback: 'none',
  });

  // ---- 4. Dust motes drifting up through the lamplight in a slab in space.
  if (p.motes >= 1) {
    const span = 1.45 * poolR;
    fx.field({
      name: 'motes', sprite: 'mote', at: 0.12, emit: 1.55,
      count: Math.round(p.motes * fx.intensity), life: [0.65, 1.05],
      from3d: { shape: 'box', at: [0, 0.55 * k, 0], w: span, h: 0.9 * k, d: span },
      dir: Math.PI / 2, spread: 1.15, tilt: 0.32, speed: [0.03, 0.17],
      gravity: -0.22, gravityZ: 0.03, drag: 0.7, dragZ: 0.7,
      flow: { strength: 0.05, scale: 0.55, scroll: 0.5, z: 0.04 },
      size: [0.05 * k, 0.105 * k],
      sizeOver: keys([0, 0.25], [0.18, 1], [0.68, 0.72], [1, 0]),
      alphaOver: keys([0, 0], [0.16, 0.95], [0.62, 0.68], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: soft ? 0.85 : 0.25,
    });
  }

  fx.sound('hum', { at: 0.02, volume: 0.3, pitch: 0.86 });
  fx.sound('pop', { at: 0.9 * DURATION, volume: 0.3, pitch: 1.24 });
}

export default defineEffect({
  id: 'shadow.puppet-shadows',
  title: 'Puppet shadows',
  category: 'shadow',
  use: 'Place on the floor where a little lamp throws hand-puppet shadows that swell and shrink in projection.',
  find: {
    en: ['puppet shadows grow and shrink', 'hand puppet shadow swells', 'growing hand shadow', 'shrinking puppet shadow', 'shadow play sizes'],
    zh: ['手影变大变小', '皮影影子伸缩', '手影放大缩小', '傀儡影子变大', '手影戏'],
  },
  events: ['spawn', 'level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 1.85,
  extentMax: 2.25,
  kind: 'shadow',
  objects: ['lantern'],
  params: {
    pool: { default: 1.78, min: 1.35, max: 2.15, about: 'Radius of the pool of lamplight on the floor, in world units.' },
    reach: { default: 0.92, min: 0.7, max: 1.05, about: 'How far a hand-puppet shadow reaches from the lamp at its largest projection.' },
    puppets: { default: 2, min: 2, max: 4, about: 'How many hand-puppet shadows fan out around the lamp.' },
    pulses: { default: 2, min: 1, max: 3, about: 'How many times each shadow swells and shrinks before the final swell.' },
    sway: { default: 0.5, min: 0, max: 1, about: 'How far the shadows rock side to side and curl their finger ears; 0 for straight, still shapes.' },
    rim: { default: 0.022, min: 0.01, max: 0.042, about: 'Width of the lit rim along each shadow\'s outline, in quad units.' },
    motes: { default: 16, min: 0, max: 36, about: 'How many dust motes drift up through the lamplight; 0 for none.' },
    lantern: { default: 1, min: 0.72, max: 1.28, about: 'Size of the little standing lantern that throws the light, as a share of its usual height.' },
  },
  variants: {
    lampShow: {
      about: 'A warm amber lamp with four small lively puppets circling close in a tight pool.',
      colors: ['#ffd07a', '#b8562a', '#fff1c4'],
      params: { puppets: 4, pool: 1.55, reach: 0.78, sway: 0.8, pulses: 2, motes: 12 },
    },
    bigTop: {
      about: 'A huge slow show where two long shadows stretch almost across the whole pool.',
      colors: ['#ff9d4d', '#a32a45', '#ffe4a8'],
      params: { pulses: 1, reach: 1.05, pool: 2.15, puppets: 2, sway: 0.9, lantern: 1.12 }, speed: 0.85,
    },
    mini: {
      about: 'A small quick pair that pops three times before vanishing, for a light touch on a small screen.',
      colors: ['#7ee8ff', '#3d5cff', '#e8fbff'],
      scale: 0.72, speed: 1.45,
      params: { puppets: 2, pulses: 3, reach: 0.7, motes: 6, lantern: 0.8 },
    },
    moonlit: {
      about: 'Cool blue moonglow with tall calm shadows and only a few motes hanging in the air.',
      colors: ['#a9c8ff', '#3f4fb8', '#eef6ff'],
      params: { pulses: 1, sway: 0.18, motes: 5, lantern: 0.85, pool: 1.95 }, glow: 0.5,
    },
    porch: {
      about: 'A low still lantern with two quiet shadows and no dust in the air.',
      colors: ['#ffbe6a', '#7a3a1c', '#ffe8b8'],
      params: { sway: 0, motes: 0, pulses: 1, lantern: 0.72, reach: 0.82 }, parts: { motes: { off: true } },
    },
  },
  build(fx) {
    paint(fx, false);
  },
  reduced(fx) {
    paint(fx, true);
  },
});
