import { TAU, clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { exhibitLabel } from '../../shapes/exhibit-label.ts';

type Controls = 'gap' | 'card' | 'lettering' | 'arc' | 'swirl' | 'twist' | 'flight' | 'stagger' | 'echoes';

const DURATION = 2.6;
const LAUNCH = 0.14;
const EXIT = 0.4;
const EXIT_AT = DURATION - EXIT;
const LABEL_Y = -0.15;
const CARD_RATIO = 0.66;
const WORD_SHARE = 0.84;
const TITLE_SHARE = 0.10;
const MAX_TEXT = 12;

const LETTER_ROLES: readonly Role[] = ['accent', 'primary', 'core'];
const ECHO_ROLES: readonly Role[] = ['primary', 'accent', 'core', 'accent'];

function smooth(t: number) {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

function advance(c: string) {
  if (/\s/.test(c)) return 0.5;
  if (/[Iil1.,:!|']/.test(c)) return 0.58;
  if (/[MW@%]|[^ -~]/.test(c)) return 1.19;
  if (/[a-z0-9]/.test(c)) return 0.78;
  return 0.92;
}

interface Glyph {
  ch: string;
  x: number;
  role: Role;
}

interface Flight {
  ch: string;
  role: Role;
  start: number;
  end: number;
  angle: number;
  radius: number;
  spin: number;
}

interface Stray {
  ch: string;
  role: Role;
  start: number;
  end: number;
  bx: number;
  by: number;
  angle: number;
  radius: number;
  spin: number;
  rel: number;
}

function swarm(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { gap, card, lettering, arc, swirl, twist, flight, stagger, echoes } =
      fx.p as Record<Controls, number>;
    const k = Math.sqrt(fx.intensity);
    const motion = calm ? 0.24 : 1;
    const cardH = card * CARD_RATIO;
    const innerW = card * WORD_SHARE;
    const titleY = LABEL_Y + TITLE_SHARE * cardH;

    // Lay out the title word letter by letter; long numbers and wide scripts shrink to fit one label.
    const chars = Array.from(fx.label.trim() || 'EXHIBIT');
    const cells = chars.map(advance);
    const units = cells.reduce((sum, w) => sum + w, 0) || 1;
    const cap = Math.min(lettering, innerW / units, 0.55 * cardH);
    const wordW = cap * units;
    const glyphs: Glyph[] = [];
    let cursor = -wordW / 2;
    chars.forEach((ch, i) => {
      const w = cap * (cells[i] ?? 0.78);
      const x = cursor + w / 2;
      cursor += w;
      if (!/\s/.test(ch)) {
        glyphs.push({ ch, x, role: LETTER_ROLES[glyphs.length % LETTER_ROLES.length] ?? 'primary' });
      }
    });
    const count = Math.max(1, glyphs.length);

    const flightMax = Math.max(0.5, flight * (calm ? 0.78 : 1));
    const step = Math.max(0.2, stagger * (calm ? 0.25 : 1));
    const exitOut = (t: number) => 1 - smooth((t - EXIT_AT) / EXIT);

    const flights: Flight[] = glyphs.map((g, i) => {
      const frac = clamp01((i + fx.rand.range(0, 0.85)) / (count + 0.85));
      const start = LAUNCH + step * frac;
      const span = Math.max(0.35, flightMax * fx.rand.range(0.86, 1.08));
      const end = Math.min(EXIT_AT - 0.05, start + span);
      const angle = TAU * ((i + 0.5) / count) + fx.rand.range(-0.4, 0.4);
      const radius = swirl * motion * fx.rand.range(0.48, 1.05);
      const spin = (i % 2 === 0 ? 1 : -1) * fx.rand.range(0.55, 1.15) * (0.5 + 0.55 * twist) * motion;
      return { ch: g.ch, role: g.role, start, end, angle, radius, spin };
    });
    const lastArrival = flights.reduce((m, f) => Math.max(m, f.end), LAUNCH + 0.5);
    const baseX = new Map<Flight, number>();
    flights.forEach((f, i) => baseX.set(f, glyphs[i]?.x ?? 0));

    const strays: Stray[] = Array.from(
      { length: calm ? 0 : Math.max(0, Math.min(Math.round(echoes), MAX_TEXT - count)) },
      (_, j) => {
        const src = glyphs[Math.min(count - 1, Math.floor(fx.rand.next() * count))] ?? glyphs[0];
        const rel = fx.rand.range(0.66, 0.94);
        const span = Math.max(0.35, flightMax * fx.rand.range(0.62, 0.92));
        const latest = Math.max(LAUNCH, EXIT_AT - 0.12 - span);
        const start = Math.min(latest, LAUNCH + step * 0.15 + fx.rand.range(0, step + flightMax * 0.42));
        const end = Math.min(EXIT_AT - 0.08, start + span);
        const bx = fx.rand.range(-0.5, 0.5) * (wordW * 0.5 + 0.35);
        const by = fx.rand.range(-0.35, 0.35) * (cap * 0.9 + 0.25);
        const angle = fx.rand.range(0, TAU);
        const radius = swirl * motion * fx.rand.range(0.55, 1.05);
        const spin = (j % 2 === 0 ? 1 : -1) * fx.rand.range(1.0, 2.3) * (0.4 + 0.6 * twist) * motion;
        const role = ECHO_ROLES[j % ECHO_ROLES.length] ?? 'accent';
        return { ch: src?.ch ?? 'A', role, start, end, bx, by, angle, radius, spin, rel };
      },
    );

    const progress = (start: number, end: number) => (u: number) =>
      ease.inOut(clamp01((u * DURATION - start) / Math.max(0.2, end - start)));
    const flightPos = (f: Flight) => {
      const base = baseX.get(f) ?? 0;
      const prog = progress(f.start, f.end);
      return (u: number): [number, number] => {
        const p = prog(u);
        const e = exitOut(u * DURATION);
        const env = Math.pow(Math.sin(Math.PI * p), 1.1);
        const a = f.angle + TAU * twist * motion * p;
        return [
          -gap / 2 + gap * p + (base + f.radius * env * Math.cos(a)) * e,
          LABEL_Y + (titleY - LABEL_Y) * e + (arc * motion * Math.sin(Math.PI * p) + f.radius * env * Math.sin(a) * 0.82) * e,
        ];
      };
    };
    const flightSize = (f: Flight) => {
      const prog = progress(f.start, f.end);
      return (u: number) => {
        const p = prog(u);
        return cap * (1 + 0.18 * Math.sin(Math.PI * p)) * exitOut(u * DURATION);
      };
    };
    const flightRot = (f: Flight) => {
      const prog = progress(f.start, f.end);
      return (u: number) => f.spin * Math.sin(Math.PI * prog(u));
    };
    const strayPos = (e: Stray) => {
      const prog = progress(e.start, e.end);
      return (u: number): [number, number] => {
        const p = prog(u);
        const edge = Math.sin(Math.PI * p);
        const env = Math.pow(edge, 0.9);
        const a = e.angle + TAU * twist * motion * 1.15 * p;
        return [
          -gap / 2 + gap * p + e.bx * edge + e.radius * env * Math.cos(a),
          titleY + arc * motion * edge + e.by * edge + e.radius * env * Math.sin(a) * 0.8,
        ];
      };
    };
    const straySize = (e: Stray) => {
      const prog = progress(e.start, e.end);
      return (u: number) => {
        const p = prog(u);
        return cap * e.rel * Math.pow(Math.sin(Math.PI * p), 0.55) * exitOut(u * DURATION);
      };
    };
    const strayRot = (e: Stray) => {
      const prog = progress(e.start, e.end);
      return (u: number) => e.spin * prog(u);
    };

    const uq = Math.max(0.01, cardH / 1.6);
    const reachX = gap / 2 + card / 2 + 0.23 * uq;
    const labelT0 = [LAUNCH - 0.06, Math.max(LAUNCH, Math.min(lastArrival - 0.04, EXIT_AT - 0.52))] as const;

    // 1. A softly glowing stream that runs between the two placards, behind them and the letters.
    const headEnd = LAUNCH + Math.max(0.45, step + flightMax * 0.58);
    const tailStart = LAUNCH + Math.max(0.28, flightMax * 0.32);
    const tailEnd = EXIT_AT - 0.12;
    const sway = fx.rand.range(0, TAU);
    const wave = 0.11 * (calm ? 0.35 : 1);
    fx.ribbon({
      name: 'wake', dur: DURATION, segments: 36,
      path: (s, u) => {
        const lift = Math.sin(Math.PI * s);
        const bob = wave * lift * Math.sin(s * Math.PI * 2.5 + sway + u * Math.PI * 0.6 * motion);
        return [-gap / 2 + gap * s, titleY + arc * motion * 0.85 * lift + bob - 0.04];
      },
      head: (u) => smooth((u * DURATION - LAUNCH) / Math.max(0.2, headEnd - LAUNCH)),
      tail: (u) => smooth((u * DURATION - tailStart) / Math.max(0.2, tailEnd - tailStart)),
      width: (u) => 0.34 * k * (calm ? 0.7 : 1) * Math.pow(Math.sin(Math.PI * clamp01((u * DURATION) / tailEnd)), 0.65),
      taper: (s) => Math.pow(Math.sin(Math.PI * clamp01(s)), 0.6),
      color: ['secondary', 'primary', 'accent', 'core', 'accent', 'secondary'],
      glow: 0.5,
    });

    // 2. The two exhibit placards in one quad, with a gloss sheen when the title lifts off and when it lands.
    // On exit the quad shrinks about the right label while the left placard slides into it.
    const gleamAt = (t0: number) => (u: number) =>
      Math.pow(Math.sin(Math.PI * clamp01((u * DURATION - t0) / 0.52)), 0.75) * (calm ? 0.6 : 1);
    const sheenAt = (t0: number) => (u: number) => clamp01((u * DURATION - t0) / 0.52);
    const exitE = (u: number) => exitOut(u * DURATION);
    fx.shape(exhibitLabel, {
      name: 'labels', dur: DURATION,
      pos: (u: number) => [(gap / 2) * (1 - exitE(u)), LABEL_Y],
      size: [u => reachX * exitE(u), u => uq * exitE(u)],
      color: 'primary', color2: 'accent', color3: 'secondary',
      p: {
        gap, cardW: card, cardH,
        sheenL: sheenAt(labelT0[0]), gleamL: gleamAt(labelT0[0]),
        sheenR: sheenAt(labelT0[1]), gleamR: gleamAt(labelT0[1]),
      },
    });

    // 3. The word's own letters lift from the left placard, swirl across as a flock and settle on the right.
    flights.forEach((f) => {
      fx.text({
        name: 'letters', text: f.ch, dur: DURATION,
        pos: flightPos(f), size: flightSize(f), rot: flightRot(f), color: f.role,
      });
    });

    // 4. Loose stray letters that ride the same cloud and shrink out at its edges so the swarm reads dense.
    strays.forEach((e) => {
      fx.text({
        name: 'letters', text: e.ch, dur: DURATION,
        pos: strayPos(e), size: straySize(e), rot: strayRot(e), color: e.role,
      });
    });

    // 5. Dust motes shed by the swarm along the corridor.
    const trailCount = Math.max(0, Math.round((calm ? 8 : 26) * fx.intensity));
    fx.sprites({
      name: 'sparks', sprite: 'mote',
      at: LAUNCH + 0.06,
      emit: Math.max(0.3, step + flightMax * (calm ? 0.45 : 0.6)),
      count: trailCount,
      from: {
        shape: 'box',
        w: Math.max(0.4, (gap - card) * 0.82 + 0.3),
        h: Math.max(0.2, 0.34 + 0.4 * cap + arc * motion * 0.4),
        at: [0, titleY + arc * motion * 0.5],
      },
      speed: [0.25 * k, 0.9 * k], drag: 2.4, gravity: 0.4,
      life: [0.3, 0.62],
      size: [0.055 * k, 0.105 * k],
      sizeOver: keys([0, 0], [0.22, 1], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: 0.85,
    });

    // 6. A brief glint shower as the completed title settles on the far placard.
    const settleAt = Math.max(LAUNCH + 0.5, Math.min(EXIT_AT - 0.35, lastArrival - 0.03));
    const glintCount = Math.max(0, Math.round((calm ? 6 : 16) * fx.intensity));
    fx.sprites({
      name: 'sparks', sprite: 'spark',
      at: settleAt,
      count: glintCount,
      from: { shape: 'box', w: Math.max(0.5, wordW * 0.9), h: Math.max(0.2, cap * 0.75), at: [gap / 2, titleY] },
      speed: [0.6 * k, 1.8 * k], drag: 3.2, gravity: 1.4,
      life: [0.24, 0.4],
      size: [0.065 * k, 0.115 * k],
      sizeOver: keys([0, 0], [0.2, 1], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: 1,
    });

    fx.sound('whoosh', { at: LAUNCH, volume: 0.42, pitch: 1.15 });
    fx.sound('sparkle', { at: settleAt, volume: 0.48, pitch: 1.08 });
  };
}

export default defineEffect({
  id: 'text.letter-swarm-labels',
  category: 'text',
  title: 'Letters swarming between exhibit labels',
  use: 'Place midway between two exhibit placards and pass a short title as text to have its letters lift off the first label as a swirling swarm and re-form on the second.',
  find: {
    en: ['letters swarm between exhibit labels', 'letter swarm between two labels', 'letters travel between placards', 'title migrates between signs', 'swarming letters museum labels'],
    zh: ['字母群在两个展签间飞舞', '字母从展签飞向另一展签', '展签之间迁徙的字母', '博物馆标签字母成群移动'],
  },
  events: ['ui.confirm'],
  needs: ['text'],
  timing: 'once',
  duration: DURATION,
  extent: 3.1,
  extentMax: 3.9,
  kind: 'glyph',
  objects: ['labels'],
  params: {
    gap: { default: 3.9, min: 3.0, max: 4.8, about: 'Distance between the centres of the two exhibit labels.' },
    card: { default: 1.9, min: 1.55, max: 2.45, about: 'Width of each exhibit label; its height follows its width.' },
    lettering: { default: 0.66, min: 0.44, max: 0.78, about: 'Cap height of the title letters before a long title shrinks to fit its label.' },
    arc: { default: 0.6, min: 0.0, max: 1.0, about: 'How high the swarm bows above the labels at mid-flight.' },
    swirl: { default: 0.95, min: 0.3, max: 1.3, about: 'Radius of the swirling cloud the letters orbit inside mid-flight.' },
    twist: { default: 0.75, min: 0.2, max: 1.3, about: 'Turns the swarm makes around its centre while crossing the gap.' },
    flight: { default: 1.0, min: 0.7, max: 1.15, about: 'Seconds each letter takes to cross from one label to the other.' },
    stagger: { default: 0.36, min: 0.0, max: 0.5, about: 'Seconds between the first and the last letter leaving the first label.' },
    echoes: { default: 8, min: 0, max: 9, about: 'Loose echo letters riding the swarm; 0 leaves only the title letters.' },
  },
  variants: {
    compact: {
      about: 'A tight pair of small placards where the letters make a short, low hop with only a few strays.',
      params: { gap: 3.05, card: 1.6, lettering: 0.5, swirl: 0.4, arc: 0.2, twist: 0.3, stagger: 0.2, echoes: 2 },
    },
    flurry: {
      about: 'A wide icy-blue blizzard of loose letters whipping fast across a larger gap.',
      colors: ['#7fe7ff', '#2b47d8', '#effcff'],
      params: { gap: 4.5, card: 2.3, swirl: 1.15, arc: 0.85, twist: 1.2, flight: 0.82, stagger: 0.46, echoes: 8 },
    },
    heirloom: {
      about: 'A slow golden procession rowing its heavy letters over a high arc with a long hold on the far label.',
      speed: 0.82,
      colors: ['#ffc95c', '#9a4a1c', '#fff3c0'],
      params: { arc: 0.82, swirl: 0.68, twist: 0.9, flight: 1.12, stagger: 0.28, lettering: 0.72, echoes: 6 },
    },
  },
  build: swarm(false),
  reduced: swarm(true),
});
