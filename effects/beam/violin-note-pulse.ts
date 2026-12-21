import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { fiddle, quaver } from '../../shapes/violin-note-pulse.ts';

const duration = 2.04;
const start = 0.12;
const phrase = 1.1;

export default defineEffect({
  id: 'beam.violin-note-pulse',
  title: 'Violin beam pulses with notes',
  category: 'beam',
  use: 'Place the origin on a violin bridge and aim along the attack so each bow stroke sends a note down the beam.',
  find: {
    en: ['violin beam pulses with notes', 'bowed strings shoot a musical ray', 'fiddle note volley', 'bard sonic beam', 'violin melody attack'],
    zh: ['小提琴音符脉冲光束', '拉琴发射音波', '琴弓奏出音符', '吟游诗人音乐攻击'],
  },
  events: ['attack.shoot'],
  timing: 'once', duration, elemental: true,
  extent: 3.24, extentMax: 4.32, center: [1.56, 0.21],
  kind: 'pathpulse', objects: ['violin', 'bow'],
  params: {
    count: { default: 4, min: 3, max: 5, about: 'Number of bowed notes in the phrase.' },
    reach: { default: 4.24, min: 3.4, max: 5.3, about: 'Distance the pulses travel without an explicit target.' },
    width: { default: 0.16, min: 0.09, max: 0.26, about: 'Thickness of the central string of light.' },
    flight: { default: 0.61, min: 0.46, max: 0.72, about: 'Seconds for one stroke to travel the beam.' },
    instrument: { default: 1.58, min: 1.22, max: 1.86, about: 'Half-length of the violin and scale of its bow.' },
    noteSize: { default: 0.56, min: 0.41, max: 0.7, about: 'Half-height of the musical symbols on the crests.' },
    vibration: { default: 0.28, min: 0.11, max: 0.46, about: 'Radius of the harmonics winding around the beam.' },
  },
  variants: {
    pizzicato: { about: 'A quick run of small amber notes on a fine string.', speed: 1.23, colors: ['#ffae38', '#a23825', '#ffed90'], params: { count: 5, flight: 0.46, noteSize: 0.44, width: 0.1, vibration: 0.15 } },
    legato: { about: 'Three long blue strokes overlap in a wide rolling harmony.', colors: ['#47bcff', '#4742b1', '#79ffdc'], speed: 0.82, params: { count: 3, reach: 5.1, flight: 0.72, vibration: 0.45, width: 0.19 } },
    finale: { about: 'A close, emphatic finish with big rose notes and a thick beam.', colors: ['#ff477a', '#8e2688', '#ffbf56'], params: { reach: 3.45, instrument: 1.84, width: 0.25, noteSize: 0.69, vibration: 0.34 } },
  },
  build(fx) {
    const { count, reach, width, flight, instrument, noteSize, vibration } = fx.p as Record<
      'count' | 'reach' | 'width' | 'flight' | 'instrument' | 'noteSize' | 'vibration', number>;
    const n = Math.round(count);
    const interval = phrase / (n - 1);
    const end = start + phrase + flight;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const phase = TAU * fx.rand.next();
    const angle = 0.5 + 0.14 * (fx.rand.next() - 0.5);
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const goal = (): Vec2 => fx.target ?? [reach, 0];
    const along = (s: number, offset = 0): Vec2 => {
      const [x, y] = goal();
      const d = Math.max(0.001, Math.hypot(x, y));
      return [x*s - y*offset/d, y*s + x*offset/d];
    };
    const attack = (t: number) => {
      const age = t - start;
      if (age < 0) return 0;
      const dt = age - Math.min(n - 1, Math.floor(age / interval)) * interval;
      return (calm ? 0.32 : 1) * (1 - ease.outCubic(clamp01(dt / 0.26)));
    };
    const release = start + phrase + 0.12;
    const appear = keys([0, 0.3], [0.06, 1], [(start + phrase) / duration, 1], [release / duration, 0.71], [(release + 0.12) / duration, 0]);
    const size = (u: number) => instrument * appear(u) * (1 + 0.052 * attack(u * duration));
    fx.shape(fiddle, {
      name: 'violin', size, rot: angle,
      pos: u => [-sin * size(u) * 0.36, cos * size(u) * 0.36],
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { attack: u => attack(u * duration) },
    });
    // The bow reverses at precisely the instants that the notes leave the bridge.
    for (const hair of [false, true]) {
      fx.ribbon({
        name: 'bow', segments: 10,
        path: (s, u) => {
          const stroke = Math.cos(Math.PI * clamp01((u * duration - start) / phrase) * (n - 1));
          const x = (s - 0.5) * 1.38 + (calm ? 0.04 : 0.2) * stroke;
          const y = hair ? 0 : 0.043 + 0.035 * Math.sin(Math.PI * s);
          const r = size(u);
          return [r * (x*cos - y*sin), r * (x*sin + y*cos)];
        },
        taper: s => !hair && s < 0.19 ? 2.2 : 1,
        width: u => size(u) * (hair ? 0.025 : 0.046), color: hair ? 'core' : 'secondary',
      });
    }

    const span = end - start;
    const beam = (u: number) => clamp01(u * span / 0.08) * clamp01((1-u) * span / 0.21);
    const head = (u: number) => calm ? 1 : clamp01(u * span / flight);
    const tail = (u: number) => calm ? 0 : clamp01((u * span - phrase - 0.12) / flight);
    const line = { at: start, dur: span, head, tail, taper: (s: number) => 1 - 0.26*s };
    fx.ribbon({ ...line, name: 'beam', path: s => along(s),
      width: u => width * k * beam(u) * (1.18 + 0.96 * attack(start + u * span)),
      color: ['secondary', 'primary', 'secondary'], glow: 0.37 });
    fx.ribbon({ ...line, name: 'beam', path: s => along(s),
      width: u => 0.42 * width * k * beam(u), color: 'core', glow: 0.76 });
    // Project two opposed helical strings onto the ribbon plane. Near arcs are thicker.
    for (const sign of [-1, 1]) {
      const turn = (s: number, u: number) => phase + TAU * (1.65*s - (calm ? 0.08 : 1.52)*u);
      fx.ribbon({ ...line, name: 'harmonics', segments: 48,
        path: (s, u) => along(s, sign * vibration * Math.sin(Math.PI*s) * Math.sin(turn(s, u))),
        width: u => (0.039 + width * 0.21) * k * beam(u) * (1 + 0.25 * sign * Math.cos(turn(0.5, u))),
        color: sign > 0 ? 'accent' : 'primary', glow: 0.58,
      });
    }

    for (let i = 0; i < n; i++) {
      const at = start + i * interval;
      const pitch = [0.84, 1.05, 1.26, 1.12, 1.68][i]!;
      const flip = i % 2 === 0 ? 1 : -1;
      const tilt = 0.22 * (fx.rand.next() - 0.5);
      fx.sound('sparkle', { at, pitch, volume: 0.52 });
      fx.signal('note', at);
      fx.field({
        name: 'rosin', at, sprite: 'spark', count: 19 * fx.intensity, life: [0.19, 0.39],
        from3d: { shape: 'cone', h: 0.3, r: 0.26, at: [0, 0, 0] },
        dir: Math.atan2(goal()[1], goal()[0]), tilt: 0.18 * flip,
        speed: calm ? [0.4, 1.4] : [1.6, 4.6], drag: 3.2, dragZ: 2, gravity: 1.1,
        size: [0.034, 0.073], sizeOver: u => 1-u*u, aspect: [1.2, 2.6],
        color: ['core', 'accent', 'primary'], glow: 0.76,
      });
      fx.shape(disc, { name: 'bridgeLight', at, dur: 0.25, size: u => (0.2 + width) * k * (1.55 - 0.65*u),
        color: 'accent', color2: 'core', glow: 0.84, p: { hole: -0.1, radius: u => 0.51*(1-u), bloom: u => 1-u } });
      const travel = (u: number) => calm ? 0.26 + 0.56 * i / (n - 1) : u;
      const crest = keys([0, 0], [0.13, 1], [0.75, 0.94], [1, 0]);
      const radius = (u: number) => 1.6 * (0.35 + width) * crest(u) * k;
      fx.shape(ring, {
        name: 'pulses', at, dur: flight, pos: u => along(travel(u)),
        size: [u => 0.62*radius(u), radius], rot: () => Math.atan2(goal()[1], goal()[0]),
        color: 'accent', color2: 'secondary', glow: 0.44, p: { radius: 0.4625, width: 0.2, bloom: 0.5 },
      });
      fx.shape(quaver, {
        name: 'notes', at, dur: flight,
        pos: u => along(travel(u), flip * (0.39 + 0.55*noteSize + 0.16*(pitch-1)) * (calm ? 1 : Math.sin(Math.PI*u)**0.62)),
        size: u => noteSize * crest(u) * (0.82 + 0.18*k),
        rot: u => tilt + (calm ? 0 : flip * 0.18 * Math.cos(Math.PI*u)),
        color: 'accent', color2: 'core', color3: 'primary', glow: 0.26,
      });
    }
  },
});
