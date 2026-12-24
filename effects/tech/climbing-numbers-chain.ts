import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

type Param =
  | 'height'
  | 'winding'
  | 'turns'
  | 'links'
  | 'numbers'
  | 'gap'
  | 'numSize'
  | 'climbTime'
  | 'sparks'
  | 'ringSize';

const DURATION = 2.4;
const LEAD = 0.2;
const TAIL_PAD = 0.12;
const WIND_FRACTION = 0.78;
const MAX_TEXT_WIDTH = 1.12;

/** Advance of one character in cap-height units, used to fit a long label beside the chain. */
function charUnits(ch: string): number {
  const c = ch.codePointAt(0) ?? 0;
  if (c > 0x2e7f) return 1;
  if (c >= 48 && c <= 57) return 0.58;
  if (ch === '+' || ch === '-') return 0.5;
  if (ch === ',' || ch === '.' || ch === ' ') return 0.28;
  return 0.6;
}

function widthUnits(text: string): number {
  let units = 0;
  for (const ch of Array.from(text)) units += charUnits(ch);
  return units;
}

/**
 * The numerals that climb: counting up to the play's number (a plain number or a signed/comma label keeps its
 * prefix and suffix), or the label itself when it is a word rather than a number.
 */
function climbTexts(label: string, count: number): string[] {
  const raw = label.trim();
  const texts: string[] = [];
  if (raw === '') {
    for (let i = 0; i < count; i += 1) texts.push(String(i + 1));
    return texts;
  }
  const match = /^(\D*)(\d+)(\D*)$/.exec(raw);
  if (match) {
    const prefix = match[1] ?? '';
    const suffix = match[3] ?? '';
    const parsed = Number(match[2]);
    const target = Number.isFinite(parsed) ? Math.max(0, Math.min(parsed, 9_999_999_999)) : count;
    const start = Math.max(0, target - (count - 1));
    for (let i = 0; i < count; i += 1) texts.push(`${prefix}${Math.min(target, start + i)}${suffix}`);
    return texts;
  }
  for (let i = 0; i < count; i += 1) texts.push(raw);
  return texts;
}

/** Shared builder for the full play and the calm reduced-motion version. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { height, winding, turns, links, numbers, gap, numSize, climbTime, sparks, ringSize } =
    fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const D = DURATION;

  const H = height * k;
  const rad = winding * k;
  const windSpan = D * WIND_FRACTION;
  const phase = fx.rand.range(0, TAU);
  const twist = calm ? 0 : 0.55;
  const sway = calm ? 0.35 : 1;
  const linkCount = Math.max(1, Math.round(links));
  const numCount = Math.max(1, Math.round(numbers));

  const texts = climbTexts(fx.label, numCount);
  const maxUnits = Math.max(0.6, ...texts.map(widthUnits));
  const capTarget = numSize * k;
  const cap = Math.min(capTarget, (MAX_TEXT_WIDTH * k) / maxUnits);

  // ---- 1. The winding chain: a glowing 3D helix spine rooted at the floor that winds up its length, then closes. ----
  const footX = rad;
  const footY = 0.04 * k;
  const chainAngle = (s: number, u: number): number => s * turns * TAU + phase * s + twist * u * s;
  const chainPoint = (s: number, u: number): [number, number, number] => {
    const a = chainAngle(s, u);
    return [rad * Math.cos(a), footY + s * H, rad * Math.sin(a)];
  };
  const headAt = (u: number): number => 0.03 + 0.97 * ease.inOut(clamp01((u * D - 0.04) / windSpan));
  const chainW = 0.12 * k;
  const growIn = (u: number): number => 0.3 + 0.7 * ease.outCubic(clamp01(u / 0.12));
  const closeOut = (u: number): number => 1 - ease.in(clamp01((u - 0.82) / 0.16));
  fx.ribbon({
    name: 'chain',
    dur: D,
    segments: calm ? 72 : 100,
    path: chainPoint,
    tail: 0,
    head: headAt,
    width: (u: number): number => chainW * growIn(u) * closeOut(u),
    taper: (s: number): number => 0.85 + 0.15 * Math.sin(Math.PI * s),
    color: ['secondary', 'primary', 'accent', 'core'],
    alpha: keys([0, 1], [0.82, 1], [0.95, 0], [1, 0]),
    glow: soft ? 0.55 : 0,
  });

  // ---- 1b. Link ovals threaded along the same 3D helix, following the winding head as it climbs. ----
  const linkTints: readonly Role[] = ['primary', 'accent', 'primary', 'secondary'];
  const linkAspect = 1.5;
  fx.sim({
    name: 'chain',
    init: (): Record<string, never> => ({}),
    step: (): void => {},
    draw: (_state, pen, t: number): void => {
      const u = clamp01(t / D);
      const close = closeOut(u);
      if (close <= 0.002) return;
      const head = headAt(u);
      const grow = growIn(u);
      const ang = turns * TAU + phase + twist * u;
      const span = Math.hypot(rad * ang, H) / linkCount;
      const half = Math.min(0.14 * k, span * 0.32);
      for (let j = 0; j < linkCount; j += 1) {
        const s = (j + 0.5) / linkCount;
        if (s <= head) {
          const reveal = clamp01((head - s) * linkCount * 1.6);
          const pop = 0.3 + 0.7 * ease.outCubic(reveal);
          const a = chainAngle(s, u);
          const x = rad * Math.cos(a);
          const y = footY + s * H;
          const z = rad * Math.sin(a);
          const rot = Math.atan2(H, -rad * Math.sin(a) * ang);
          pen.mark({
            x,
            y,
            z,
            size: half * grow * close * pop,
            sprite: soft ? 'ring' : 'disc',
            aspect: linkAspect,
            rot,
            color: linkTints[j % linkTints.length]!,
            alpha: 1,
            glow: soft ? 0.35 : 0,
          });
        }
      }
    },
  });

  // ---- 2. Contact ring on the floor under the chain's foot, widening as the chain winds up. ----
  const ringQuad = (ringSize * k) / 0.72;
  const ringBand = (0.07 * k) / ringQuad;
  const ringGrow = (u: number): number => 0.55 + 0.45 * ease.outCubic(clamp01(u / 0.42));
  const ringClose = (u: number): number => 1 - ease.in(clamp01((u - 0.8) / 0.2));
  fx.shape(ring, {
    name: 'groundRing',
    space: 'ground',
    pos: [footX, 0],
    size: (u: number): number => ringQuad * ringGrow(u) * ringClose(u),
    color: 'primary',
    color2: 'secondary',
    glow: soft ? 0.55 : 0,
    alpha: soft ? keys([0, 0], [0.08, 1], [0.68, 0.85], [1, 0]) : 1,
    p: { radius: 0.72, width: (u: number): number => ringBand * (1 - 0.35 * u), bloom: 0.8 },
  });

  // ---- 3. Climbing numerals beside the chain, in depth: each rises from the floor to the top in turn. ----
  const tints: readonly Role[] = ['primary', 'accent', 'core', 'primary', 'accent'];
  const tilts: number[] = [];
  for (let i = 0; i < numCount; i += 1) tilts.push(fx.rand.range(-0.06, 0.06));
  const numY0 = 0.34 * k;
  const numY1 = Math.max(numY0 + 0.4, H - 0.1 * k);
  const lastEnd = D - TAIL_PAD;
  const step = numCount > 1 ? Math.max(0.02, (lastEnd - LEAD - climbTime) / (numCount - 1)) : 0;
  const prog = (u: number): number => (calm ? ease.smooth(u) : ease.inOut(u));
  const appear = (u: number): number => (u < 0.12 ? 0.35 + 0.65 * ease.outBack(clamp01(u / 0.12)) : 1);
  const leave = (u: number): number => 1 - ease.in(clamp01((u - 0.8) / 0.2));
  for (let i = 0; i < numCount; i += 1) {
    const at0 = LEAD + i * step;
    fx.text({
      name: 'numbers',
      text: texts[i]!,
      at: at0,
      dur: climbTime,
      pos: (u: number): [number, number, number] => {
        const p = prog(u);
        const x = gap * k + 0.085 * k * sway * Math.sin(p * 2.1 + phase * 0.6 + i * 0.85);
        const y = numY0 + (numY1 - numY0) * p + 0.022 * k * sway * Math.sin(p * TAU * 0.9 + i * 0.7);
        const z = 0.14 * k + 0.32 * k * Math.sin(p * 2.6 + phase * 0.4 + i * 1.15 + 0.8);
        return [x, y, z];
      },
      facing: 'camera',
      size: (u: number): number => cap * appear(u) * leave(u),
      color: tints[i % tints.length]!,
      alpha: soft ? keys([0, 0], [0.1, 1], [0.82, 1], [1, 0]) : 1,
      rot: calm ? 0 : tilts[i]!,
    });
  }

  // ---- 4. Buoyant sparks born through the corridor of the chain and numerals in three dimensions. ----
  const sx0 = -rad - 0.12 * k;
  const sx1 = gap * k + 0.48 * k;
  const boxW = Math.max(0.2, sx1 - sx0);
  const boxH = H * 0.9;
  const boxD = 0.72 * k;
  const lifeLo = 0.5;
  const lifeHi = 1.0;
  const emitT = Math.max(0.2, Math.min(D - 0.16 - lifeHi, D * 0.5));
  fx.field({
    name: 'sparks',
    sprite: 'spark',
    count: Math.max(1, Math.round(sparks * fx.intensity)),
    emit: emitT,
    life: [lifeLo, lifeHi],
    from3d: { shape: 'box', w: boxW, h: boxH, d: boxD, at: [(sx0 + sx1) / 2, 0.06 * k + boxH / 2, 0.08 * k] },
    dir: Math.PI / 2,
    spread: 0.95,
    tilt: 0.22,
    speed: [0.05 * k, 0.26 * k],
    gravity: -0.42,
    gravityZ: 0.07,
    drag: 0.75,
    dragZ: 0.9,
    size: [0.044 * k, 0.09 * k],
    sizeOver: keys([0, 0.7], [0.3, 1], [1, 0.5]),
    aspect: [1.2, 2.4],
    rot: 'velocity',
    color: ['core', 'accent', 'primary'],
    alphaOver: keys([0, 0], [0.12, 1], [0.55, 0.82], [1, 0]),
    glow: 0.9,
  });

  // ---- Sounds: chain winding up, a tick per numeral, a chime as the climb tops out. ----
  fx.sound('rise', { at: 0.03, pitch: 0.9, volume: 0.24 });
  for (let i = 0; i < numCount; i += 1) {
    fx.sound('tick', { at: LEAD + i * step, pitch: 0.92 + 0.12 * i, volume: 0.18 });
  }
  fx.sound('chime', {
    at: Math.min(D - 0.06, LEAD + (numCount - 1) * step + climbTime * 0.85),
    pitch: 1.03,
    volume: 0.16,
  });
}

export default defineEffect({
  id: 'tech.climbing-numbers-chain',
  title: 'Climbing numbers beside a winding chain',
  category: 'tech',
  use: 'Place beside a score, hoist or tally point to show numbers climbing upward while a glowing chain winds up beside them.',
  find: {
    en: [
      'numbers climbing beside winding chain',
      'climbing tally',
      'counter climbing beside chain',
      'ascending numbers on winding chain',
      'score numbers climbing a chain',
      'winding chain with rising digits',
    ],
    zh: ['数字沿着链条向上攀升', '数字攀登与缠绕链条', '计数上升链', '数字爬升链条', '增长数字链条'],
  },
  events: ['score.gain', 'combo'],
  timing: 'once',
  duration: DURATION,
  extent: 1.62,
  extentMax: 2.02,
  center: [0.42, 0.82],
  kind: 'cord',
  objects: [],
  needs: ['text'],
  params: {
    height: { default: 2.05, min: 1.55, max: 2.6, about: 'Height the chain climbs and the numerals travel up.' },
    winding: { default: 0.36, min: 0.2, max: 0.52, about: 'Radius of the chain coil as it winds upward.' },
    turns: { default: 1.75, min: 1, max: 2.75, about: 'Number of turns the chain winds on its climb.' },
    links: { default: 16, min: 8, max: 28, about: 'Link ovals threaded along the winding chain.' },
    numbers: { default: 5, min: 3, max: 9, about: 'How many numerals climb beside the chain.' },
    gap: { default: 0.86, min: 0.68, max: 1.05, about: 'Distance of the numeral column to the right of the chain axis.' },
    numSize: { default: 0.44, min: 0.3, max: 0.54, about: 'Cap height of the climbing numerals.' },
    climbTime: { default: 0.95, min: 0.7, max: 1.25, about: 'Seconds one numeral takes to climb the full column.' },
    sparks: { default: 30, min: 6, max: 44, about: 'Buoyant sparks shed through the chain and numeral corridor.' },
    ringSize: { default: 0.62, min: 0.4, max: 0.85, about: 'Radius of the floor contact ring under the chain foot.' },
  },
  variants: {
    quickTally: {
      about: 'A fast compact tally: a short tight coil with three small bright numerals and a quick spark pulse.',
      colors: ['#7cf7ff', '#1a4f66', '#ffd166', '#ffffff'],
      speed: 1.2,
      params: { height: 1.65, winding: 0.28, turns: 1.2, links: 11, numbers: 3, gap: 0.78, numSize: 0.3, climbTime: 0.72, sparks: 10, ringSize: 0.5 },
    },
    tallSpiral: {
      about: 'A tall slow ornamental spiral winding two and a half turns beside a full column of large golden numbers.',
      colors: ['#ffd166', '#7a4a12', '#ff9f1c', '#fff6d8'],
      speed: 0.9,
      params: { height: 2.55, winding: 0.5, turns: 2.5, links: 26, numbers: 9, gap: 1, numSize: 0.46, climbTime: 1.15, sparks: 40, ringSize: 0.82 },
    },
    bareChain: {
      about: 'Only the bare steel chain and its climbing numerals with a few drifting sparks and no floor ring, for a quiet readout.',
      colors: ['#b7c9d6', '#2d4458', '#e8f1f8'],
      parts: { groundRing: { off: true } },
      params: { height: 2, winding: 0.34, turns: 1.6, links: 15, numbers: 5, gap: 0.84, numSize: 0.34, climbTime: 0.9, sparks: 6, ringSize: 0.55 },
    },
    crimsonRush: {
      about: 'A fast crimson flood of sparks and large numerals racing up a tall loosened chain.',
      colors: ['#ff3b30', '#6b0f1a', '#ffb37a', '#ffe9d6'],
      speed: 1.15,
      params: { height: 2.3, winding: 0.44, turns: 1.9, links: 19, numbers: 8, gap: 0.94, numSize: 0.4, climbTime: 0.85, sparks: 38, ringSize: 0.72 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
