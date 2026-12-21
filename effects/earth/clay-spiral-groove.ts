import { clamp01, defineEffect, ease, fade, fall } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { clayBurnisher, claySpiralGroove, claySpiralPad } from '../../shapes/clay-spiral-groove.ts';

const DURATION = 2.4;
const APPEAR = 0.16;
const PRESS_START = 0.22;
const SHRINK_START = 1.8;
const SHRINK_END = 2.32;
const TAU = Math.PI * 2;
const R_IN = 0.085;
const R_OUT = 0.72;

type Params =
  | 'radius'
  | 'turns'
  | 'width'
  | 'depth'
  | 'lip'
  | 'pressTime'
  | 'settle'
  | 'wobble'
  | 'crumbs'
  | 'dust'
  | 'grain'
  | 'thickness';

const unit = (x: number) => clamp01(x);
const smooth = (x: number) => {
  const v = unit(x);
  return v * v * (3 - 2 * v);
};

/** Shared builder for full motion and the calm reduced-motion version. */
function make(fx: Fx, calm: boolean): void {
  const { radius, turns, width, depth, lip, pressTime, settle, wobble, crumbs, dust, grain, thickness } = fx.p as Record<Params, number>;
  const S = radius * Math.sqrt(fx.intensity);
  const salt = fx.rand.next();
  const pressEnd = PRESS_START + pressTime;
  const crumbStart = Math.max(0.2, pressEnd - 0.25);
  const crumbDur = Math.min(0.66, DURATION - crumbStart - 0.2);
  const t = (u: number) => u * DURATION;

  const grow = (u: number) => ease.outCubic(unit(t(u) / APPEAR)) * (1 - smooth((t(u) - SHRINK_START) / (SHRINK_END - SHRINK_START)));
  const progress = (u: number) => ease.smooth(unit((t(u) - PRESS_START) / pressTime));
  const settleCurve = (u: number) => settle * ease.smooth(unit((t(u) - pressEnd) / 0.35));
  const lift = (u: number) => smooth(unit((t(u) - pressEnd) / 0.2));

  // The pressed spiral centreline in the clay shape's own uv frame.
  const spiralR = (th: number) => {
    const s = turns > 0 ? th / (turns * TAU) : 0;
    const base = R_IN + (R_OUT - R_IN) * unit(s);
    return base + wobble * 0.012 * (0.55 * Math.sin(th * 2 + salt * 5) + 0.45 * Math.sin(th * 5 - salt * 2.2));
  };
  const headAt = (u: number): [number, number] => {
    const prog = progress(u);
    const th = prog * turns * TAU;
    const r = spiralR(th);
    const qx = r * Math.cos(th);
    const qy = r * Math.sin(th);
    const g = grow(u) * S;
    return [(qx + 0.06 * qy) * g, (qy - 0.02) * g];
  };

  // 1. The clay pat itself.
  fx.shape(claySpiralPad, {
    name: 'clay', space: 'ground', dur: DURATION,
    size: (u) => S * grow(u),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { thick: thickness, grain, salt },
  });

  // 2. The spiral groove and its squeezed-up lip, pressed in from the centre outward.
  fx.shape(claySpiralGroove, {
    name: 'groove', space: 'ground', dur: DURATION,
    size: (u) => S * grow(u),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { turns, width, depth, lip, progress, settle: settleCurve, wobble, grain, salt },
  });

  // 3. The ball burnisher rides the head of the groove and lifts away once the spiral reaches the rim.
  const toolIn = (u: number) => ease.outCubic(unit((t(u) - (PRESS_START - 0.17)) / 0.17));
  const toolAmt = (u: number) => toolIn(u) * (1 - lift(u));
  fx.shape(clayBurnisher, {
    name: 'burnisher', space: 'ground', dur: DURATION,
    pos: (u) => {
      const [x, y] = headAt(u);
      return [x + 0.045 * S * lift(u), y + 0.04 * S * lift(u)];
    },
    size: (u) => S * 0.25 * toolAmt(u) * grow(u),
    color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
    p: {
      press: (u) => 1 - 0.55 * lift(u),
      angle: (u) => 0.85 + 0.15 * Math.sin(progress(u) * turns * TAU - 0.4),
      salt,
    },
  });

  // 4. Clay crumbs squeezed out of the groove lip as the loop finishes; they fly, turn and settle back.
  fx.mesh({
    name: 'crumbs', geometry: 'chunks', at: crumbStart, dur: crumbDur,
    count: Math.max(1, Math.round(crumbs * fx.intensity)),
    pos: [0, 0, 0.02 * S],
    radius: (u) => (0.5 + 0.08 * ease.outCubic(u)) * S,
    size: (u) => 0.085 * S * (1 - 0.15 * u),
    speed: (calm ? 0.2 : 0.45) * S,
    lift: (calm ? 0.45 : 1.25) * S,
    gravity: 8,
    drag: 0.7,
    spin: calm ? 1.2 : 7.5,
    variation: 0.5,
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: (u) => 1 - ease.smooth(unit((u - 0.58) / 0.42)),
    rim: 0.5, emissive: 0.12,
    fallback: 'none',
  });

  // 5. Dry clay dust lifted off the surface in a shallow volume while the groove is pressed.
  const dustEmit = pressTime * 0.82;
  fx.field({
    name: 'dust', space: 'ground', at: PRESS_START + 0.03, dur: dustEmit + 0.72,
    count: Math.max(1, Math.round(dust * fx.intensity)),
    emit: dustEmit,
    life: [0.3, 0.66],
    sprite: 'mote',
    from3d: { shape: 'box', w: 1.18 * S, h: 1.18 * S, d: 0.06 * S, at: [0, 0, 0.03 * S] },
    from: { shape: 'disc', r: 0.58 * S },
    speed: [(calm ? 0.06 : 0.1) * S, (calm ? 0.22 : 0.36) * S],
    drag: 1.1,
    gravityZ: calm ? 0.16 : 0.34,
    size: [0.048 * S, 0.092 * S],
    sizeOver: fall(0.2),
    color: ['core', 'primary', 'secondary'],
    alphaOver: fade(0.14, 0.5),
    glow: 0.14,
  });

  fx.sound('hit', { at: PRESS_START, pitch: 0.72, volume: 0.42 });
  fx.sound('sweep', { at: PRESS_START + 0.05, pitch: 0.62, volume: 0.22 });
}

export default defineEffect({
  id: 'earth.clay-spiral-groove',
  title: 'Spiral groove pressed into clay',
  category: 'earth',
  use: 'Play over a pat of soft clay when a burnisher presses a spiral groove from its centre to the rim, squeezing up a raised lip and scattering crumbs.',
  find: {
    en: ['spiral groove pressed into clay', 'spiral impression in soft clay', 'potter spiral incised in clay', 'burnisher pressing a spiral recess', 'clay seal spiral groove'],
    zh: ['黏土上压出螺旋凹槽', '陶泥螺旋压痕', '在软陶上压出螺旋纹', '螺旋印章压入黏土'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: DURATION,
  extent: 1.92,
  extentMax: 2.36,
  kind: 'trace',
  objects: ['clay', 'burnisher'],
  params: {
    radius: { default: 1.8, min: 1.4, max: 2.2, about: 'Half-size of the clay pat and the pressed spiral in units.' },
    turns: { default: 2.1, min: 1.3, max: 2.5, about: 'Number of turns the spiral groove takes from its centre to the rim.' },
    width: { default: 0.105, min: 0.05, max: 0.115, about: 'Width of the pressed channel as a share of the pat half-size.' },
    depth: { default: 0.85, min: 0.45, max: 1, about: 'Depth of the groove and strength of its shadowed walls.' },
    lip: { default: 0.72, min: 0.2, max: 1.1, about: 'Height and breadth of the ridge of clay squeezed up beside the groove.' },
    pressTime: { default: 1.05, min: 0.62, max: 1.35, about: 'Seconds the burnisher takes to press the whole spiral.' },
    settle: { default: 0.45, min: 0, max: 1, about: 'How much the raised lips relax after the tool lifts; 0 leaves them at full height.' },
    wobble: { default: 0.5, min: 0, max: 1, about: 'How uneven the hand-pressed line wanders; 0 for a true circle-hugging spiral.' },
    crumbs: { default: 9, min: 3, max: 16, about: 'Number of clay crumbs squeezed up and thrown off the groove.' },
    dust: { default: 90, min: 30, max: 240, about: 'Number of dry clay dust motes lifted off the surface.' },
    grain: { default: 1, min: 0.2, max: 1.7, about: 'Roughness and pores of the clay surface.' },
    thickness: { default: 0.085, min: 0.03, max: 0.16, about: 'Height of the visible side wall of the clay pat, in pat half-sizes.' },
  },
  variants: {
    terracotta: {
      about: 'A broad deep spiral pressed into warm red potting clay with tall squeezed lips and plenty of crumbs.',
      colors: ['#c56843', '#612f25', '#ffc080', '#fff1cd'],
      params: { turns: 2.0, width: 0.11, depth: 0.95, lip: 0.92, crumbs: 12, dust: 125, grain: 1.15 },
    },
    porcelain: {
      about: 'A fine many-turn spiral incised in smooth pale porcelain with a low soft lip and hardly any crumbs.',
      colors: ['#bbd4dd', '#4d6b80', '#f3fbff'],
      params: { turns: 2.5, width: 0.055, depth: 0.55, lip: 0.32, wobble: 0.12, settle: 0.2, grain: 0.25, crumbs: 4, dust: 45, thickness: 0.05 },
      speed: 1.12,
    },
    deepSeal: {
      about: 'A heavy short spiral pressed fast and deep like a seal recess with a tall ridge and a shower of crumbs.',
      colors: ['#b57f55', '#3d2518', '#ffd39a', '#fff3dc'],
      params: { turns: 1.35, width: 0.115, depth: 1, lip: 1.05, pressTime: 0.78, settle: 0.75, crumbs: 15, dust: 170 },
      scale: 0.94,
    },
    bareGroove: {
      about: 'The pressed groove and its raised lip alone, for a clay surface the game already draws.',
      scale: 0.9,
      params: { width: 0.095, lip: 0.85, depth: 0.9, settle: 0.3 },
      parts: { clay: { off: true }, burnisher: { off: true } },
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
