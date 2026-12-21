import { clamp01, defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { scoreDialPlate, scoreSettleBurst, scoreSettleRing, scoreTickDial } from '../../shapes/score-tick-dial.ts';

type Params =
  | 'ticks'
  | 'radius'
  | 'numberSize'
  | 'slowdown'
  | 'tickLength'
  | 'weight'
  | 'sparks'
  | 'span'
  | 'flare';

const DURATION = 3;
const LEAD = 0.14;
const SETTLE = 0.62;
const DEFAULT_TARGET = 1000;
const TICK_PULSE = 0.34;
const DIAL_CLOSE = 0.26;

/** Approximate text width in units of the text size, for fitting a label inside the dial. */
const charUnits = (text: string): number => {
  let units = 0;
  for (const ch of Array.from(text)) {
    const code = ch.codePointAt(0) ?? 0;
    if (code > 0x2e80) units += 0.7;
    else if (ch === ' ') units += 0.2;
    else if (ch === ',' || ch === '.' || ch === ':') units += 0.22;
    else units += 0.39;
  }
  return Math.max(0.2, units);
};

function compose(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const solid = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const radiusU = p.radius * k;
  const n = Math.max(2, Math.round(p.ticks));
  const ratio = Math.max(1.001, p.slowdown);

  // The value shown at each tick: the label's own digits climb toward their total in shrinking steps.
  const raw = fx.label.trim();
  const match = /^(\D*)(\d+)(\D*)$/.exec(raw);
  let prefix = '';
  let suffix = '';
  let target: number | null = null;
  if (raw === '') {
    target = DEFAULT_TARGET;
  } else if (match) {
    const parsed = Number(match[2]);
    if (Number.isFinite(parsed) && parsed > 0) {
      prefix = match[1] ?? '';
      suffix = match[3] ?? '';
      target = Math.min(parsed, 9_999_999_999);
    }
  }
  const q = 1 / ratio;
  const qn = q ** n;
  const texts: string[] = [];
  let maxUnits = 0;
  for (let i = 0; i < n; i += 1) {
    let text: string;
    if (target !== null) {
      const frac = (1 - q ** (i + 1)) / (1 - qn);
      const value = i === n - 1 ? target : Math.min(target, Math.round(target * frac));
      text = `${prefix}${value}${suffix}`;
    } else {
      text = raw;
    }
    texts.push(text);
    maxUnits = Math.max(maxUnits, charUnits(text));
  }

  // Tick times: every pause is `slowdown` times the one before, and the final tick lands with a settle window.
  const lastTick = DURATION - SETTLE;
  const runSpan = lastTick - LEAD;
  const gaps = n - 1;
  const geom = gaps > 0 ? (ratio ** gaps - 1) / (ratio - 1) : 1;
  const firstGap = runSpan / geom;
  const times: number[] = [];
  let clock = LEAD;
  for (let i = 0; i < n; i += 1) {
    times.push(clock);
    if (i < gaps) clock += firstGap * ratio ** i;
  }
  const snap = Math.max(0.012, Math.min(0.05, firstGap * 0.7));

  const litCurve = (u: number): number => {
    const t = u * DURATION;
    let lit = 0;
    for (let i = 0; i < n; i += 1) lit += clamp01((t - (times[i] ?? 0)) / snap);
    return lit;
  };
  const heatCurve = (u: number): number => {
    const t = u * DURATION;
    let heat = 0;
    for (let i = 0; i < n; i += 1) {
      const since = t - (times[i] ?? 0);
      if (since >= 0 && since < TICK_PULSE) {
        const v = 1 - since / TICK_PULSE;
        heat = Math.max(heat, v * v);
      }
    }
    return heat;
  };

  const halfSpan = Math.PI * p.span;
  const tickStep = n > 1 ? (2 * halfSpan) / (n - 1) : 0;
  const tickMid = radiusU * (0.9 - p.tickLength * 0.5);
  const tickAngle = (i: number): number => Math.PI / 2 + halfSpan - i * tickStep;

  // The dial: an open arc of ticks that light one at a time and close into the final tick.
  const dialClose = (u: number): number => {
    const t = u * DURATION;
    if (t <= DURATION - DIAL_CLOSE) return 1;
    return 1 - ease.in(clamp01((t - (DURATION - DIAL_CLOSE)) / DIAL_CLOSE));
  };
  const plateR = (0.795 - p.tickLength) / 0.78;
  fx.shape(scoreDialPlate, {
    name: 'plate',
    dur: DURATION,
    size: (u: number): number => radiusU * 0.78 * dialClose(u),
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.18 : 0,
    p: { radius: plateR, rim: 0.075, solid: solid ? 1 : 0 },
  });
  fx.shape(scoreTickDial, {
    name: 'ticks',
    dur: DURATION,
    size: (u: number): number => radiusU * dialClose(u),
    color: 'accent',
    color2: 'secondary',
    color3: 'primary',
    glow: soft ? 0.55 : 0,
    p: {
      ticks: n,
      lit: litCurve,
      hot: (u: number): number => heatCurve(u) * (calm ? 0.55 : 1),
      span: p.span,
      len: p.tickLength,
      weight: p.weight,
      solid: solid ? 1 : 0,
    },
  });

  // Settling starburst behind the final number, and a ring that leaves the dial clean.
  const settleAt = times[n - 1] ?? lastTick;
  const flareSize = radiusU * 0.78 * p.flare;
  fx.shape(scoreSettleBurst, {
    name: 'flare',
    at: settleAt - 0.02,
    dur: 0.6,
    size: (u: number): number => {
      const grow = ease.outCubic(clamp01(u / 0.32));
      const close = 1 - ease.in(clamp01((u - 0.42) / 0.58));
      return flareSize * (0.25 + 0.75 * grow) * close * (calm ? 0.8 : 1);
    },
    rot: fx.rand.range(-0.18, 0.18),
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    alpha: solid ? 1 : keys([0, 0.15], [0.25, 1], [0.55, 0.9], [0.85, 0], [1, 0]),
    glow: soft ? 0.85 : 0.2,
    p: { spikes: 9, sharp: 2.1, inner: 0.24, jitter: 0.22 },
  });

  // Score digits: each step appears on its tick with a small pop, then closes before the next one.
  const freeHalf = radiusU * (0.706 - p.tickLength);
  const availW = Math.max(0.3 * k, 2 * freeHalf);
  const cap = Math.min(p.numberSize * k, availW / maxUnits);
  const popLevel = calm ? 0.5 : 1;
  for (let i = 0; i < n; i += 1) {
    const at = times[i] ?? 0;
    const end = i < n - 1 ? (times[i + 1] ?? DURATION) : DURATION;
    const dur = Math.max(0.04, end - at);
    const isLast = i === n - 1;
    const popT = Math.min(0.15, dur * 0.6);
    const closeT = isLast ? 0.24 : Math.min(0.085, dur * 0.4);
    const sizeCurve = (u: number): number => {
      const tt = u * dur;
      const pop = 1 + 0.26 * popLevel * (1 - ease.outCubic(clamp01(tt / popT)));
      const close = 1 - ease.in(clamp01((tt - (dur - closeT)) / closeT));
      return cap * pop * close;
    };
    const alphaCurve = solid
      ? 1
      : (u: number): number => 1 - clamp01((u * dur - (dur - closeT)) / closeT);
    const color: Role = isLast ? 'core' : 'primary';
    fx.text({
      name: 'digits',
      text: texts[i] ?? '',
      at,
      dur,
      pos: [0, 0],
      size: sizeCurve,
      color,
      alpha: alphaCurve,
    });
  }

  // Motes thrown outward from each tick as it fires; the final tick throws a little extra.
  for (let i = 0; i < n; i += 1) {
    const at = times[i] ?? 0;
    const a = tickAngle(i);
    const isLast = i === n - 1;
    const base = Math.max(1, Math.round(p.sparks * (isLast ? 1.5 : 1)));
    fx.sprites({
      name: 'sparks',
      at,
      sprite: 'mote',
      from: { shape: 'point', at: [Math.cos(a) * tickMid, Math.sin(a) * tickMid] },
      count: Math.ceil(base * fx.intensity),
      life: calm ? [0.35, 0.6] : [0.24, 0.46],
      dir: a,
      spread: calm ? 0.32 : 0.62,
      speed: calm ? [0.35, 0.9] : [1.1, 2.7],
      gravity: 1.8,
      drag: 4.8,
      size: [0.06, 0.105],
      aspect: [1, 1.5],
      sizeOver: keys([0, 1], [0.3, 0.85], [1, 0]),
      alphaOver: keys([0, 0.85], [0.35, 0.8], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.9 : 0.25,
    });
  }

  // A ring that leaves the dial clean once the final tick has lit it.
  fx.shape(scoreSettleRing, {
    name: 'ring',
    at: settleAt,
    dur: 0.58,
    size: (u: number): number =>
      radiusU * 1.1 * (1 - ease.in(clamp01((u - 0.86) / 0.14))),
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    alpha: solid ? 1 : keys([0, 0.2], [0.3, 1], [0.65, 0.8], [0.9, 0], [1, 0]),
    glow: soft ? 0.85 : 0.2,
    p: {
      radius: ramp(0.44, 0.84, ease.outCubic),
      width: keys([0, 0.02], [0.12, 0.085], [0.5, 0.06], [0.85, 0.022], [1, 0]),
      bloom: 1,
    },
  });

  if (!calm) fx.feel({ at: settleAt, shake: 0.14, zoom: 0.03 });
  for (let i = 0; i < n; i += 1) {
    const f = n > 1 ? i / (n - 1) : 0;
    const at = times[i] ?? 0;
    fx.sound('tick', { at, pitch: 0.92 + 0.22 * f, volume: 0.4 + 0.14 * f });
    fx.signal('count', at);
  }
  fx.sound('chime', { at: settleAt, pitch: 1.04, volume: 0.5 });
  fx.signal('settled', settleAt);
}

export default defineEffect({
  id: 'ui.settling-score-ticks',
  title: 'Score counter with slowing ticks',
  category: 'ui',
  use: 'Place on a HUD score counter when a run ends or a bonus lands, so the tally ticks upward while each pause between ticks grows longer, settling on the final number; pass text for a custom score.',
  find: {
    en: [
      'score ticks gradually slow down',
      'slowing score counter',
      'score count up settling',
      'tally ticks slow down',
      'decelerating score ticker',
      'score counter easing out',
    ],
    zh: ['分数跳动逐渐变慢', '计分数字减速停下', '得分累加放缓', '结算分数滚动', '计分板数字跳动'],
  },
  events: ['score.gain', 'combo'],
  needs: ['text'],
  timing: 'once',
  duration: DURATION,
  extent: 2.45,
  extentMax: 3,
  kind: 'hud',
  objects: ['ticks', 'plate'],
  params: {
    ticks: {
      default: 9, min: 4, max: 10,
      about: 'Number of tick marks on the dial and steps the score takes to the final value.',
    },
    radius: {
      default: 2.1, min: 1.6, max: 2.35,
      about: 'Half-size of the tick dial in effect units.',
    },
    numberSize: {
      default: 1.45, min: 0.8, max: 2,
      about: 'Glyph size of the score digits; long labels are fitted inside the dial.',
    },
    slowdown: {
      default: 1.3, min: 1.12, max: 1.38,
      about: 'How much longer each pause between ticks is than the one before; larger settles harder.',
    },
    tickLength: {
      default: 0.22, min: 0.15, max: 0.3,
      about: 'Length of each tick mark as a share of the dial.',
    },
    weight: {
      default: 0.034, min: 0.026, max: 0.046,
      about: 'Half-thickness of each tick mark as a share of the dial.',
    },
    sparks: {
      default: 7, min: 2, max: 14,
      about: 'Motes thrown out from each tick when it fires.',
    },
    span: {
      default: 0.76, min: 0.5, max: 0.92,
      about: 'How much of a full circle the tick arc spans.',
    },
    flare: {
      default: 1, min: 0.5, max: 1.6,
      about: 'Size of the settling starburst on the final tick.',
    },
  },
  variants: {
    slowSettle: {
      about: 'A wide slow counter takes ten ticks to settle, with sparse motes and a long last pause.',
      params: { ticks: 10, slowdown: 1.38, radius: 2.22, sparks: 4 },
      speed: 0.86,
    },
    snapCount: {
      about: 'A compact quick count with fewer ticks, bold short ticks and bright icy motes.',
      params: { ticks: 6, slowdown: 1.2, radius: 1.68, numberSize: 1.35, sparks: 11, tickLength: 0.2, weight: 0.044, flare: 0.75 },
      colors: ['#59f0ff', '#3a48a8', '#fff27a', '#e9ffff'],
    },
    jackpot: {
      about: 'A full-size gold celebration counter with a broad arc, a huge settle flare and a shower of motes.',
      params: { ticks: 10, radius: 2.28, numberSize: 1.9, slowdown: 1.34, tickLength: 0.28, weight: 0.042, sparks: 14, span: 0.9, flare: 1.6 },
      colors: ['#ffd447', '#a85b12', '#fff6b0', '#fffbe6'],
      speed: 1.1,
    },
    quiet: {
      about: 'A quiet restrained counter with thin pale ticks, no motes or starburst and a small closing ring.',
      params: { ticks: 5, radius: 1.6, numberSize: 1.05, slowdown: 1.24, tickLength: 0.18, weight: 0.027, sparks: 2, flare: 0.5 },
      parts: { sparks: { off: true }, flare: { off: true } },
      colors: ['#bfe9ff', '#39506b', '#8fffe0', '#f4ffff'],
    },
  },
  build(fx) { compose(fx, false); },
  reduced(fx) { compose(fx, true); },
});
