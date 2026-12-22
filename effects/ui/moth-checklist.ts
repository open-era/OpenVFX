import { defineEffect, ease } from '../../core/index.ts';
import { moth } from '../../shapes/moth-icon.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
type Params = 'rows' | 'gap' | 'pace' | 'boxSize' | 'weight' | 'lettering' | 'mothSize' | 'flutter';

const D = 2.6;
const TAU = Math.PI * 2;
const SAMPLE = ['Lamp', 'Wick', 'Wing', 'Dusk', 'Hollow'] as const;

function smooth(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

/** Approximate advance of a name in cap heights, for left-aligning rows and fitting long names. */
function widthUnits(text: string): number {
  let u = 0;
  for (const ch of Array.from(text)) {
    const code = ch.codePointAt(0) ?? 0;
    if (code > 0x2e80) u += 1.0;
    else if (ch === ' ') u += 0.3;
    else if (/[0-9]/.test(ch)) u += 0.54;
    else if (/[.,:;'!|]/.test(ch)) u += 0.3;
    else u += 0.72;
  }
  return Math.max(0.4, u);
}

/** A list of names comes from the play's text, separated by | , ; or newlines; otherwise sample names. */
function listNames(label: string, count: number): string[] {
  const parts = label.split(/[|,;\n]/).map((s) => s.trim()).filter((s) => s.length > 0);
  const out: string[] = [];
  for (let i = 0; i < count; i += 1) out.push((parts.length >= 2 ? parts[i] : undefined) ?? SAMPLE[i % SAMPLE.length]!);
  return out;
}

function compose(fx: Builder, calm: boolean): void {
  const { rows, gap, pace, boxSize, weight, lettering, mothSize, flutter } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(2, Math.round(rows));
  const names = listNames(fx.label, n);
  const w = weight * k;
  const bs = boxSize * k;
  const ms = mothSize * k;
  const rowY = (i: number): number => ((n - 1) / 2 - i) * gap * k;
  const xBox = -0.95 * k;
  const xName = -0.67 * k;
  const nameMax = 1.8 * k;
  const xL = -1.26 * k;
  const drop = gap * k * 0.4;
  const sizes: number[] = [];
  const widths: number[] = [];
  const mothX: number[] = [];
  for (let i = 0; i < n; i += 1) {
    const units = widthUnits(names[i] ?? '');
    const size = Math.min(lettering * k, nameMax / units);
    sizes.push(size);
    widths.push(units * size);
    mothX.push(xName + units * size + ms * 0.95 + 0.22 * k);
  }
  const xR = Math.max(1.26 * k, ...mothX.map((x) => x + ms * 0.95 + 0.08 * k));
  const t0 = 0.16 * D;
  const run = pace * D;
  const tickAt = (i: number): number => t0 + (n > 1 ? (i / (n - 1)) * run : 0);
  const flyDur = Math.min(0.34, run / Math.max(1, n - 1));
  const exit = (u: number): number => 1 - smooth((u - 0.85) / 0.1);
  const appear = (u: number, i: number): number => smooth((u - 0.008 * i) / 0.05);
  const env = (u: number, i: number): number => appear(u, i) * exit(u);

  // Each play is ticked by a slightly different hand: seeds move the ticks and each moth's flight loop.
  const seeds = Array.from({ length: n }, (_, i) => ({
    flick: fx.rand.range(-0.09, 0.09),
    phase: fx.rand.range(0, TAU),
    loops: fx.rand.range(0.7, 1.2),
    reach: fx.rand.range(0.8, 1.1),
    beat: fx.rand.range(2.2, 3.1),
    tilt: fx.rand.range(-0.42, 0.42),
  }));

  const flyF = (i: number, u: number): number => {
    return Math.max(0, Math.min(1, (u * D - tickAt(i)) / flyDur));
  };
  const mothPoint = (i: number, u: number): [number, number] => {
    const y0 = rowY(i);
    const fx0 = mothX[i] ?? 0;
    if (calm) return [fx0, y0];
    const s = seeds[i]!;
    const f = flyF(i, u);
    if (f <= 0) return [xBox, y0];
    const e = ease.outCubic(f);
    const r = 0.2 * flutter * s.reach * k * Math.sin(Math.PI * f);
    const ang = TAU * s.loops * f + s.phase;
    const arc = 0.26 * flutter * s.reach * k * Math.sin(Math.PI * f) * (0.45 + 0.55 * (1 - e));
    return [xBox + (fx0 - xBox) * e + Math.cos(ang) * r, y0 + arc + Math.sin(ang) * r * 0.62];
  };
  const flapOf = (i: number, u: number): number => {
    const s = seeds[i]!;
    if (calm) return 0.84;
    const t = u * D;
    const since = t - tickAt(i);
    if (since < flyDur) {
      const f = Math.max(0, since) / flyDur;
      return (0.84 - 0.24 * flutter) + 0.4 * flutter * Math.cos(TAU * (1.6 + s.beat * flutter) * f + s.phase);
    }
    const settle = since - flyDur;
    return 0.84 + 0.16 * flutter * Math.cos(TAU * 2.2 * settle) * Math.exp(-4 * settle);
  };
  const mothAlpha = (i: number, u: number): number => {
    if (calm) return smooth((u * D - tickAt(i)) / 0.1) * exit(u);
    return smooth((u * D - tickAt(i)) / 0.05) * exit(u);
  };

  // All ribbons first so they share one batch: rows, underline sweeps, boxes and ticks.
  for (let i = 0; i < n; i += 1) {
    const y0 = rowY(i);
    const yLine = y0 - drop;
    fx.ribbon({
      name: 'rules', color: 'secondary', segments: 2, taper: () => 1,
      path: (s) => [xL + (xR - xL) * s, yLine],
      head: (u) => smooth((u - 0.012 * i) / 0.07), tail: 0,
      width: (u) => w * 0.5 * env(u, i), alpha: (u) => env(u, i),
    });
    const sweep = (u: number): number => {
      const t = u * D;
      if (calm) return t < tickAt(i) ? 0 : smooth((t - tickAt(i)) / 0.12);
      return smooth((t - (tickAt(i) - 0.06)) / 0.26);
    };
    fx.ribbon({
      name: 'underline', color: ['secondary', 'primary', 'accent', 'core'], segments: 10, taper: () => 1,
      path: (s) => [xL + (xR - xL) * s, yLine],
      head: sweep, tail: 0,
      width: (u) => w * 1.9 * env(u, i), alpha: (u) => env(u, i), glow: 0.35,
    });
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
    for (let side = 0; side < 4; side += 1) {
      const a = corners[side]!;
      const b = corners[(side + 1) % 4]!;
      fx.ribbon({
        name: 'boxes', color: 'secondary', segments: 2, taper: () => 1,
        path: (s) => [xBox + bs * (a[0] + (b[0] - a[0]) * s), y0 + bs * (a[1] + (b[1] - a[1]) * s)],
        head: (u) => smooth((u - 0.012 * i - 0.018 * side) / 0.05), tail: 0,
        width: (u) => w * 1.25 * env(u, i), alpha: (u) => env(u, i),
      });
    }
    const tickPts = [[-0.62, 0.02], [-0.16, -0.55], [1.05 + seeds[i]!.flick * 0.5, 0.98 + seeds[i]!.flick * 0.3]] as const;
    const ts = bs * 0.82;
    const progress = (u: number): number => {
      const t = u * D;
      if (calm) return t < tickAt(i) ? 0 : smooth((t - tickAt(i)) / 0.12);
      return smooth((t - tickAt(i)) / 0.22);
    };
    for (let seg = 0; seg < 2; seg += 1) {
      const a = tickPts[seg]!;
      const b = tickPts[seg + 1]!;
      const drawn = (u: number): number => {
        const p = progress(u);
        return Math.max(0, Math.min(1, seg === 0 ? p / 0.32 : (p - 0.32) / 0.68));
      };
      for (const outline of [true, false]) {
        fx.ribbon({
          name: 'checks', color: outline ? 'ink' : 'core', glow: outline ? 0 : 0.3, segments: 2, taper: () => 1,
          path: (s) => [xBox + ts * (a[0] + (b[0] - a[0]) * s), y0 + ts * (a[1] + (b[1] - a[1]) * s)],
          head: drawn, tail: 0,
          width: (u) => w * (outline ? 2.55 : 1.45) * smooth(drawn(u) * 5) * env(u, i),
          alpha: (u) => env(u, i),
        });
      }
    }
  }

  // The name of each row, left-aligned in its column.
  for (let i = 0; i < n; i += 1) {
    const text = names[i] ?? '';
    const size = sizes[i] ?? lettering * k;
    const width = widths[i] ?? 0;
    fx.text({
      name: 'names', text, color: 'core',
      pos: [xName + width * 0.5, rowY(i)],
      size: (u) => size * smooth((u - 0.02 - 0.01 * i) / 0.07) * exit(u),
    });
  }

  // A moth flutters in and settles beside each name as its box is ticked.
  for (let i = 0; i < n; i += 1) {
    const s = seeds[i]!;
    fx.shape(moth, {
      name: 'moths',
      pos: (u) => mothPoint(i, u),
      size: (u) => ms * (calm ? 1 : 0.55 + 0.45 * ease.outCubic(flyF(i, u))) * exit(u),
      rot: (u) => calm ? 0 : (1 - ease.outCubic(flyF(i, u))) * s.tilt * flutter,
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: (u) => mothAlpha(i, u),
      glow: 0.18,
      p: { flap: (u) => flapOf(i, u) },
    });
  }

  for (let i = 0; i < n; i += 1) {
    fx.sound('click', { at: tickAt(i), pitch: 1 + i * 0.06, volume: 0.26 });
  }
  fx.sound('chime', { at: tickAt(n - 1), pitch: 1.2, volume: 0.18 });
}

export default defineEffect({
  id: 'ui.moth-checklist',
  title: 'Moth checklist tick',
  category: 'ui',
  use: 'Play over a checklist panel while each name is ticked off and a moth icon flutters down beside it.',
  find: {
    en: ['moth icons checking off names', 'moth checklist', 'moth icon tick', 'check off names', 'checklist names ticked by moths', 'task list moth icons'],
    zh: ['飞蛾勾选名字', '飞蛾图标核对名字', '飞蛾清单打勾', '飞蛾勾选列表'],
  },
  events: ['ui.select', 'ui.confirm'],
  needs: ['text'],
  timing: 'once', duration: D, extent: 1.65, extentMax: 2.3,
  kind: 'hud', objects: ['names', 'boxes'],
  params: {
    rows: { default: 4, min: 3, max: 5, about: 'How many names are on the checklist.' },
    gap: { default: 0.6, min: 0.54, max: 0.74, about: 'Vertical spacing between rows.' },
    pace: { default: 0.5, min: 0.3, max: 0.55, about: 'Share of the play over which the rows are ticked.' },
    boxSize: { default: 0.17, min: 0.12, max: 0.22, about: 'Half-size of each checkbox.' },
    weight: { default: 0.05, min: 0.032, max: 0.075, about: 'Stroke weight of the boxes, rules and checks.' },
    lettering: { default: 0.34, min: 0.26, max: 0.42, about: 'Cap height of the names before long ones shrink to fit.' },
    mothSize: { default: 0.36, min: 0.26, max: 0.42, about: 'Half-size of each moth icon.' },
    flutter: { default: 0.75, min: 0, max: 1, about: 'How widely each moth loops and flutters before settling, 0 for a plain pop-in.' },
  },
  variants: {
    shortList: {
      about: 'A compact three-name list ticked off quickly in mint green.',
      speed: 1.15, colors: ['#2fe6a8', '#0f7f74', '#d7ffe9'],
      params: { rows: 3, gap: 0.56, pace: 0.36, lettering: 0.32, mothSize: 0.32 },
    },
    flutter: {
      about: 'Big moths loop wide and lazily before landing beside each name.',
      speed: 0.88, colors: ['#ff56c8', '#6a2bb8', '#ffe08a'],
      params: { flutter: 1, mothSize: 0.4, pace: 0.55, gap: 0.68, weight: 0.04 },
    },
    bold: {
      about: 'A heavy, large-lettered checklist with thick boxes and checks for big screens.',
      scale: 1.2, colors: ['#ffb92e', '#c2511f', '#fff6c8'],
      params: { lettering: 0.4, boxSize: 0.21, weight: 0.072, gap: 0.68, rows: 4 },
    },
    bare: {
      about: 'Just the ticks and moths, for playing over your own names and checkboxes.',
      parts: { names: { off: true }, boxes: { off: true } },
      params: { pace: 0.42 },
    },
  },
  build(fx) { compose(fx, false); },
  reduced(fx) { compose(fx, true); },
});
