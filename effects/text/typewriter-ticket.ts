import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Curve, Fx, Vec3 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { ticketFace } from '../../shapes/ticket-typewriter.ts';
import { typewriterCaret } from '../../shapes/typewriter.ts';

type Control = 'angle' | 'hover' | 'stub' | 'curl' | 'rate' | 'hold' | 'textSize' | 'hop' | 'caret' | 'flecks';

const DURATION = 2.6;
const W = 1.42;
const H = 0.6;
const CH = 0.14;
const SLAB_DEPTH = 0.09;
const SLAB_BEVEL = 0.026;
const SLAB_Z = -0.05;
const FACE_Z = 0.006;
const INK_Z = 0.016;
const PAD = 0.78;
const OPEN = 0.2;
const TYPE_START = 0.26;
const EXIT = 0.55;
const POP = 0.14;
const HOP_TIME = 0.17;
const PUNCT = '.,!?;:\u2014\u2013-';

/** Relative horizontal advance of one glyph for clean typewriter rhythm. */
function charAdvance(ch: string, tight: boolean): number {
  const s = tight ? 0.86 : 1;
  if (ch === ' ') return 0.4 * s;
  if (ch.charCodeAt(0) > 255) return 1.05 * s;
  if ("ilI!.,:;'|1".includes(ch)) return 0.45 * s;
  if ('WM@%#'.includes(ch)) return 0.84 * s;
  return 0.66 * s;
}

/** Outline of the flat ticket body: chamfered left corners and a straight tear edge where the stub curls. */
function ticketOutline(bodyRight: number): [number, number][] {
  return [[-W, -H + CH], [-W + CH, -H], [bodyRight, -H], [bodyRight, H], [-W + CH, H], [-W, H - CH]];
}

function make(fx: Fx<Control>, calm: boolean): void {
  const { angle, hover, stub, curl, rate, hold, textSize, hop, caret, flecks } = fx.p;
  const flat = fx.look.solid > 0;

  // Seeded per-play choices: lean, sway phases, paper grain and the printed serial bars.
  const phase = fx.rand.range(0, TAU);
  const phase2 = fx.rand.range(0, TAU);
  const phase3 = fx.rand.range(0, TAU);
  const lean = angle + fx.rand.range(-0.045, 0.045);
  const grain = fx.rand.next();

  // Ticket proportions: the stub takes `stub` of the length; its curling band starts at bodyRight.
  const Ls = 2 * W * stub;
  const Wb = W - Ls;
  const pw = (W + Wb) / 2;
  const u0 = (Wb - W) / 2;
  const FACE: Vec3 = [0, 0, 1];

  // Typed line: fit the text inside the printed frame and the tear line.
  const rawText = fx.label.trim().length > 0 ? fx.label.trim() : 'ADMIT';
  const chars = Array.from(rawText);
  const count = chars.length;
  const nonSpace = chars.filter((c) => c !== ' ').length;
  const perGlyph = nonSpace <= 8;
  const adv = chars.map((c) => charAdvance(c, nonSpace > 8));
  const units = adv.reduce((s, n) => s + n, 0);
  const avail = 2 * pw - 0.3;
  const cap = Math.min(textSize, avail / Math.max(units, 0.5));
  const textW = units * cap;
  const textLeft = u0 - textW / 2;
  const lineY = 0;
  const charLeft: number[] = [];
  let pen = textLeft;
  for (let i = 0; i < count; i += 1) {
    charLeft.push(pen);
    pen += (adv[i] ?? 0.66) * cap;
  }

  // Typewriter schedule, fitted so the hold and the peel fit inside the duration.
  const step = 1 / rate;
  const rawStarts: number[] = [];
  let acc = 0;
  for (let i = 0; i < count; i += 1) {
    rawStarts.push(acc);
    acc += step + (PUNCT.includes(chars[i] ?? '') ? step * 1.15 : 0);
  }
  const rawSpan = Math.max(step, acc);
  const availSpan = Math.max(0.35, DURATION - TYPE_START - hold - EXIT - 0.05);
  const fitT = rawSpan > availSpan ? availSpan / rawSpan : 1;
  const starts = rawStarts.map((t) => TYPE_START + t * fitT);
  const typeSpan = Math.max(0.2, rawSpan * fitT);
  const typeEnd = TYPE_START + typeSpan;
  const exitStart = Math.min(DURATION - 0.06, typeEnd + hold);
  const exitSpan = Math.max(0.3, DURATION - 0.02 - exitStart);

  const typed = (t: number): number => clamp01((t - TYPE_START) / typeSpan);
  const app = (t: number): number => ease.outCubic(clamp01(t / OPEN));
  const ex = (t: number): number => clamp01((t - exitStart) / exitSpan);
  const sc = (t: number): number => app(t) * (1 - ease.smooth(ex(t)));
  const sway = calm ? 0.35 : 1;
  const roll = (t: number): number =>
    lean + 0.03 * sway * Math.sin((TAU * t) / 1.3 + phase) * (0.4 + 0.6 * typed(t));
  const centre = (t: number): Vec3 => {
    const bob = 0.04 * sway * Math.sin((TAU * t) / 1.35 + phase + 0.9) * (0.35 + 0.65 * typed(t));
    const drop = 0.16 * (1 - app(t));
    const lift = 0.16 * ease.smooth(ex(t));
    const drift = 0.025 * sway * Math.sin((TAU * t) / 1.7 + phase2);
    return [0, hover + bob + drop + lift, drift];
  };
  // Ticket-body coordinates (u across, v up, off toward the viewer), turned by the lean in the picture plane.
  const point = (uLocal: number, vLocal: number, off: number, t: number): Vec3 => {
    const b = roll(t);
    const cb = Math.cos(b);
    const sb = Math.sin(b);
    const c = centre(t);
    return [c[0] + uLocal * cb + vLocal * sb, c[1] - uLocal * sb + vLocal * cb, c[2] + off];
  };

  const over = (at: number, fn: (t: number) => number): Curve => {
    const dur = Math.max(1e-3, DURATION - at);
    return (u: number) => fn(at + u * dur);
  };
  const pOver = (at: number, fn: (t: number) => Vec3): ((u: number) => Vec3) => {
    const dur = Math.max(1e-3, DURATION - at);
    return (u: number) => fn(at + u * dur);
  };

  // ---- 1. Contact shadow on the floor under the hovering ticket (`shadow`).
  fx.shape(disc, {
    name: 'shadow', space: 'ground', pos: [0, 0],
    size: [over(0, (t) => 1.16 * sc(t)), over(0, (t) => 0.48 * sc(t))],
    color: 'dark', color2: 'dark', alpha: 0.38, glow: 0,
    p: { radius: 0.86, hole: -0.1, bloom: 0.7 },
  });

  // ---- 2. Solid ticket body: a beveled extruded paper slab standing in space (`ticket`).
  fx.mesh({
    name: 'ticket', geometry: { kind: 'extrude', outline: ticketOutline(Wb), depth: SLAB_DEPTH, bevel: SLAB_BEVEL },
    size: over(0, (t) => sc(t)),
    pos: pOver(0, (t) => {
      const p = point(0, 0, SLAB_Z * sc(t), t);
      return [p[0], -p[2], p[1]];
    }),
    tilt: over(0, (t) => roll(t)),
    color: 'primary', color2: 'secondary', color3: 'accent',
    emissive: 0.12, rim: 0.4,
    fallback: 'none',
  });

  // ---- 3. The curling stub: a spatial paper band rolling up and toward the viewer (`ticket`).
  const curlAt = (t: number): number => {
    const prog = ease.smooth(typed(t));
    const flut = calm ? 0 : 0.07 * Math.sin(TAU * t * 1.65 + phase3) * (0.25 + 0.75 * prog);
    return Math.max(0.04, curl * (0.06 + 0.94 * prog + 0.14 * ease.smooth(ex(t))) + flut);
  };
  const bulgeAt = (t: number): number => sc(t) * (0.1 + 0.36 * ease.smooth(typed(t)));
  const ribPath = (s: number, u: number): [number, number, number] => {
    const t = u * DURATION;
    const scale = sc(t);
    const th = curlAt(t);
    const len = Ls * scale;
    const along = th > 1e-3 ? (len / th) * Math.sin(th * s) : len * s;
    const rise = th > 1e-3 ? (len / th) * (1 - Math.cos(th * s)) : 0;
    const off = FACE_Z * scale + bulgeAt(t) * Math.pow(s, 1.7);
    const p = point(Wb * scale + along, rise, off, t);
    return [p[0], p[1], p[2]];
  };
  fx.ribbon({
    name: 'ticket', segments: 34,
    path: ribPath,
    width: over(0, (t) => 2 * H * sc(t)),
    // Rounded tab end on the stub.
    taper: (s: number) => (s <= 0.84 ? 1 : Math.sqrt(Math.max(0, 1 - ((s - 0.84) / 0.16) ** 2))),
    alpha: over(0, (t) => 1 - ease.smooth(clamp01(ex(t) / 0.8))),
    color: ['secondary', 'secondary', 'primary', 'accent', 'accent', 'core'],
    glow: 0,
  });

  // ---- 4. Printed face of the ticket: border, star stamp, perforation, serial bars and rule (`print`).
  fx.shape(ticketFace, {
    name: 'print',
    pos: pOver(0, (t) => {
      const scale = sc(t);
      return point(u0 * scale, 0, FACE_Z * scale, t);
    }),
    facing: FACE,
    rot: over(0, (t) => -roll(t)),
    size: [over(0, (t) => (pw / PAD) * sc(t)), over(0, (t) => (H / PAD) * sc(t))],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0,
    p: {
      span: pw, height: H, chamfer: CH, grain, pad: PAD,
      reveal: over(0, (t) => ease.outCubic(clamp01(t / OPEN))),
      rule: lineY - 0.25,
    },
  });

  // ---- 5. Typed letters on the ticket face, struck in one by one (`letters`).
  const hopAmp = hop * (calm ? 0.35 : 1);
  const popK = (age: number): number => 0.6 + 0.4 * ease.outBack(clamp01(age / POP));
  const hopY = (age: number): number => hopAmp * 0.115 * Math.sin(clamp01(age / HOP_TIME) * Math.PI);
  const glyphAt = (i: number): void => {
    const ch = chars[i] ?? '';
    if (ch === ' ') return;
    const at = starts[i] ?? TYPE_START;
    const dur = DURATION - at;
    const cxLocal = (charLeft[i] ?? 0) + 0.5 * (adv[i] ?? 0.66) * cap;
    fx.text({
      name: 'letters', text: ch, at, dur, color: 'core',
      facing: FACE,
      size: over(at, (t) => cap * sc(t) * popK(t - at)),
      pos: pOver(at, (t) => {
        const scale = sc(t);
        return point(cxLocal * scale, (lineY + hopY(t - at)) * scale, INK_Z * scale, t);
      }),
      rot: over(at, (t) => -roll(t)),
    });
  };
  if (perGlyph) {
    for (let i = 0; i < count; i += 1) glyphAt(i);
  } else {
    // Long labels roll the printed prefix so the draw-item budget holds: one prefix is visible at a time.
    const ink = chars.map((c, i) => ((c === ' ' ? -1 : i))).filter((i) => i >= 0);
    for (let k = 0; k < ink.length; k += 1) {
      const i = ink[k] ?? 0;
      const shown = chars.slice(0, i + 1).join('').replace(/\s+$/u, '');
      const startAt = starts[i] ?? TYPE_START;
      const endAt = k + 1 < ink.length ? (starts[ink[k + 1] ?? 0] ?? DURATION) : DURATION;
      let wUnits = 0;
      for (const c of Array.from(shown)) wUnits += charAdvance(c, true);
      const cxLocal = textLeft + 0.5 * wUnits * cap;
      fx.text({
        name: 'letters', text: shown, at: startAt, dur: Math.max(0.04, endAt - startAt), color: 'core',
        facing: FACE,
        size: over(startAt, (t) => cap * sc(t) * popK(t - startAt)),
        pos: pOver(startAt, (t) => {
          const scale = sc(t);
          return point(cxLocal * scale, (lineY + hopY(t - startAt)) * scale, INK_Z * scale, t);
        }),
        rot: over(startAt, (t) => -roll(t)),
      });
    }
  }

  // ---- 6. Blinking carriage caret riding after the last struck letter (`caret`).
  const caretAt = TYPE_START * 0.88;
  const cw = 0.048 * caret;
  const chh = cap * 0.64 * caret;
  const cursorX = (t: number): number => {
    let acc2 = 0;
    for (let i = 0; i < count; i += 1) if (t >= (starts[i] ?? TYPE_START)) acc2 += adv[i] ?? 0;
    return textLeft + acc2 * cap;
  };
  const caretLit = (t: number): number => {
    if (t < caretAt) return 0;
    if (t < typeEnd) return 1;
    const ph = (t - typeEnd) / 0.3;
    return ph - Math.floor(ph) < 0.58 ? 1 : 0;
  };
  fx.shape(typewriterCaret, {
    name: 'caret', at: caretAt, dur: DURATION - caretAt,
    facing: FACE,
    pos: pOver(caretAt, (t) => {
      const scale = sc(t);
      return point((cursorX(t) + cw * 0.75) * scale, lineY * scale, INK_Z * scale, t);
    }),
    rot: over(caretAt, (t) => -roll(t)),
    size: [over(caretAt, (t) => cw * sc(t)), over(caretAt, (t) => chh * sc(t))],
    color: 'core', color2: 'accent', color3: 'primary',
    glow: 0,
    p: { lit: over(caretAt, caretLit), shrink: 1, solid: flat ? 1 : 0 },
  });

  // ---- 7. Ink flecks struck off the typed line, falling under real gravity in 3D (`flecks`).
  const tRef = Math.min(DURATION, typeEnd);
  const cText = point(u0, lineY, INK_Z, tRef);
  const boxW = Math.max(0.5, textW);
  const boxH = Math.max(0.22, cap * 0.85);
  fx.field({
    name: 'flecks', sprite: 'mote', at: TYPE_START, emit: typeSpan,
    count: Math.max(4, Math.round(flecks * fx.intensity * (calm ? 0.6 : 1))),
    life: [0.3, 0.55],
    from: { shape: 'box', w: boxW, h: boxH, at: [cText[0], cText[1]] },
    from3d: { shape: 'box', w: boxW, h: boxH, d: 0.42, at: [cText[0], cText[1], cText[2]] },
    dir: Math.PI / 2, spread: 1.55,
    speed: calm ? [0.25, 0.6] : [0.5, 1.15],
    gravity: 3.4, drag: 0.7, tilt: 0.12,
    size: calm ? [0.026, 0.046] : [0.032, 0.06],
    sizeOver: keys([0, 0.85], [0.18, 1], [1, 0]),
    alphaOver: keys([0, 0.3], [0.16, 1], [0.68, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: 0.4,
  });

  // Sounds: the stock slides out, keys tick, the line lands, the paper peels away.
  fx.sound('sweep', { at: 0.02, volume: 0.16, pitch: 1.35 });
  for (let i = 0; i < count; i += 1) {
    if ((chars[i] ?? ' ') !== ' ') {
      fx.sound('tick', { at: starts[i] ?? TYPE_START, volume: 0.13, pitch: 1.18 + 0.05 * (i % 3) });
    }
  }
  fx.sound('pop', { at: typeEnd, volume: 0.26, pitch: 1.32 });
  fx.sound('whoosh', { at: exitStart, volume: 0.2, pitch: 1.25 });
}

export default defineEffect({
  id: 'text.typewriter-ticket',
  title: 'Typewriter text on a curling ticket',
  category: 'text',
  use: 'Play where a prize, admission or claim slip is issued: a solid paper ticket pops up over the floor, a typewriter strikes its line on the face, and the stub curls forward and peels away.',
  find: {
    en: ['typewriter text on curling ticket', 'typed ticket curling up', 'ticket with typewriter lettering', 'curling admission stub', 'claim ticket being typed'],
    zh: ['打字机文字在卷曲票上', '卷曲票据打字', '票根逐字打印', '卷边纸票文字', '机票打印卷起'],
  },
  events: ['ui.confirm', 'pickup.item'],
  needs: ['text'],
  kind: 'peel', objects: ['ticket', 'print'],
  timing: 'once', duration: DURATION,
  extent: 1.68, center: [0, 0.9],
  params: {
    angle: { default: 0.04, min: -0.32, max: 0.36, about: 'Turn of the whole ticket in the picture plane, in radians.' },
    hover: { default: 1.02, min: 0.82, max: 1.22, about: 'Height of the ticket centre above the floor it hovers over.' },
    stub: { default: 0.31, min: 0.2, max: 0.42, about: 'Share of the ticket length taken by the curling tear-off stub.' },
    curl: { default: 2.7, min: 1.4, max: 3.6, about: 'How far the stub rolls up by the end, in radians.' },
    rate: { default: 6.5, min: 4, max: 14, about: 'Letters struck per second.' },
    hold: { default: 0.5, min: 0.2, max: 0.85, about: 'Seconds the finished line holds before the ticket peels away.' },
    textSize: { default: 0.36, min: 0.2, max: 0.42, about: 'Cap height of the typed letters, fitted inside the printed frame.' },
    hop: { default: 1, min: 0, max: 2.2, about: 'Bounce of each letter as it lands; 0 for flat typing.' },
    caret: { default: 1, min: 0.35, max: 1.7, about: 'Size of the blinking carriage caret block.' },
    flecks: { default: 14, min: 4, max: 30, about: 'Ink flecks kicked off the typed line.' },
  },
  variants: {
    raffle: {
      about: 'A bright amber raffle ticket snaps in fast with popping letters and a tightly rolled stub.',
      colors: ['#ffcb4f', '#a33c24', '#fff0bd', '#f07a34'],
      speed: 1.18,
      params: { rate: 12, curl: 3.3, stub: 0.27, textSize: 0.4, hop: 1.6, hold: 0.42 },
    },
    matinee: {
      about: 'A wide rose theatre stub types slowly and rolls shut lazily while hovering high.',
      colors: ['#ff90ae', '#7d2f5d', '#ffe1b0', '#ffd0a4'],
      speed: 0.8,
      params: { rate: 4.4, stub: 0.4, curl: 1.9, textSize: 0.42, hold: 0.72, angle: -0.07, hover: 1.12 },
    },
    ledger: {
      about: 'A narrow pale ledger slip with crisp small type is hammered out fast and only gently curled.',
      colors: ['#bfe3ff', '#26476b', '#eefaff', '#6fc9ff'],
      speed: 1.06,
      params: { rate: 11, stub: 0.22, curl: 2.15, textSize: 0.32, hop: 0.25, flecks: 8, angle: 0.1 },
    },
    parlor: {
      about: 'A deep crimson parlor stub rolls up hard and slow with big bouncy letters and no ink flecks.',
      colors: ['#ff5b6a', '#4d1028', '#ffe0a8', '#ffc65e'],
      parts: { flecks: { off: true } },
      speed: 0.92,
      params: { curl: 3.45, rate: 5.2, hop: 2, textSize: 0.38, caret: 1.4, hold: 0.62 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
