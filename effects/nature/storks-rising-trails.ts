import { defineEffect, fade, TAU } from '../../core/index.ts';
import { storkFlight } from '../../shapes/stork-flight.ts';

type Builder = Parameters<typeof defineEffect>[0]['build'];
type P = 'count' | 'radius' | 'rise' | 'tilt' | 'span' | 'trail' | 'width' | 'flap';
type Bird = {
  phase: number;
  lane: number;
  theta: number;
  wob: number;
  wobPhase: number;
  beatPhase: number;
  sizeK: number;
  rate: number;
};

const frac = (v: number) => v - Math.floor(v);
const sstep = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
/** A stork fades in at the foot of the column and out at the top, so the column loops without a pop. */
const envelope = (t: number) => sstep(0, 0.10, t) * (1 - sstep(0.85, 1, t));

function flock(fx: Parameters<Builder>[0], calm: boolean) {
  const { count, radius, rise, tilt, span, trail, width, flap } = fx.p as Record<P, number>;
  const soft = fx.look.edge > 0.2;
  const duration = fx.duration;
  const n = Math.min(11, Math.max(4, Math.round(count * Math.sqrt(fx.intensity))));
  const orbit = radius;
  const climb = rise;
  const lean = tilt;
  const drop = 0.06;
  const yBase = span * 1.1 + 0.14;

  const birds: Bird[] = [];
  for (let i = 0; i < n; i += 1) {
    birds.push({
      phase: frac((i + 0.5 + fx.rand.range(-0.2, 0.2)) / n),
      lane: fx.rand.range(0.6, 1),
      theta: fx.rand.range(-0.26, 0.26),
      wob: fx.rand.range(-1, 1),
      wobPhase: fx.rand.range(0, TAU),
      beatPhase: fx.rand.range(0, TAU),
      sizeK: fx.rand.range(0.9, 1.08),
      rate: fx.rand.range(0.86, 1.14),
    });
  }

  const close = {
    size: (v: number) => Math.max(0, 1 - v) ** 2,
    alpha: (v: number) => Math.max(0, 1 - v) ** 2,
  };
  const angleOf = (b: Bird, t: number) => b.theta + TAU * t + 0.06 * Math.sin(b.wobPhase + TAU * t);
  const pointOf = (b: Bird) => {
    const r = orbit * b.lane;
    return (t: number): [number, number, number] => {
      const ang = angleOf(b, t);
      const rr = r + 0.07 * r * b.wob * Math.sin(b.wobPhase * 1.7 + TAU * 2 * t);
      return [
        rr * Math.cos(ang),
        yBase + climb * t + lean * rr * (1 + Math.sin(ang)) + drop * Math.sin(b.wobPhase + TAU * 2 * t),
        rr * Math.sin(ang),
      ];
    };
  };
  // The calm version hangs the flock in its spiral with only a gentle sway and slow wing beat.
  const calmAngle = (b: Bird, u: number) => b.theta + TAU * b.phase + 0.09 * Math.sin(b.wobPhase + TAU * u);
  const calmPoint = (b: Bird, u: number): [number, number, number] => {
    const r = orbit * b.lane;
    const ang = calmAngle(b, u);
    return [
      r * Math.cos(ang),
      yBase + climb * 0.9 * b.phase + 0.09 * Math.sin(b.wobPhase * 1.3 + TAU * u),
      r * Math.sin(ang),
    ];
  };
  const calmEnv = (b: Bird) => sstep(0, 0.08, b.phase) * (1 - sstep(0.86, 1, b.phase));
  const taper = (s: number) => 0.14 + 0.86 * Math.pow(s, 1.2);

  // Wake ribbons swept behind every stork, carried around its spiral in three dimensions.
  for (const b of birds) {
    if (calm) {
      const env0 = calmEnv(b);
      if (env0 > 0) {
        const lagTotal = Math.min(0.3, (trail * 0.35) / duration);
        const path = (s: number, u: number): [number, number, number] =>
          calmPoint(b, frac(u - (1 - s) * lagTotal));
        fx.ribbon({
          name: 'trails', path, close, taper, segments: 12,
          width: () => width * env0 * (soft ? 2.2 : 1.34), alpha: () => (soft ? 0.24 : 1) * env0,
          color: ['secondary', 'primary', 'accent'], glow: 0.85,
        });
        fx.ribbon({
          name: 'trails', path, close, taper, segments: 12,
          width: () => width * 0.46 * env0, alpha: () => env0,
          color: ['primary', 'accent', 'core'], glow: 0.7,
        });
      }
    } else {
      const point = pointOf(b);
      const tNow = (u: number) => frac(u + b.phase);
      const lagTotal = Math.min(0.75, trail / duration);
      const path = (s: number, u: number): [number, number, number] => {
        const t = tNow(u);
        const past = t * (1 - Math.min(1, lagTotal / Math.max(t, 1e-4)) * (1 - s));
        return point(past);
      };
      const env = (u: number) => envelope(tNow(u));
      fx.ribbon({
        name: 'trails', path, close, taper, segments: 16,
        width: (u) => width * env(u) * (soft ? 2.6 : 1.45),
        alpha: (u) => (soft ? 0.28 : 1) * env(u),
        color: ['secondary', 'primary', 'accent'], glow: 0.95,
      });
      fx.ribbon({
        name: 'trails', path, close, taper, segments: 16,
        width: (u) => width * 0.52 * env(u),
        alpha: env,
        color: ['primary', 'accent', 'core'], glow: 0.78,
      });
    }
  }

  // Loose feathers and dust lifted through the whole air column.
  const high = calm ? climb * 0.9 : climb + 2 * lean * orbit;
  const wide = Math.max(1.6, orbit * 2.1);
  fx.field({
    name: 'feathers', sprite: 'mote', rate: 16 * fx.intensity, life: [1.5, 3],
    from3d: { shape: 'box', at: [0, yBase + high * 0.5, 0], w: wide, h: Math.max(1.2, high * 0.9), d: wide },
    speed: [0.05, 0.3], gravity: calm ? 0.08 : 0.22, drag: 0.4, dragZ: 0.4,
    size: [0.04, 0.085], sizeOver: (u: number) => 0.55 + 0.65 * Math.sin(Math.PI * u),
    alphaOver: fade(0.18, 0.3), spin: [-1.4, 1.4], aspect: [1, 2.4],
    color: ['core', 'primary', 'accent'], glow: 0.7,
    flow: { strength: 0.16, scale: 0.9, scroll: 0.55, z: 0.22 }, close,
  });

  // The storks themselves, each card placed in space on its own lane of the spiral.
  for (const b of birds) {
    if (calm) {
      const env0 = calmEnv(b);
      if (env0 > 0) {
        const ang0 = calmAngle(b, 0);
        fx.shape(storkFlight, {
          name: 'storks', close,
          pos: (u) => calmPoint(b, u),
          rot: (u) => 0.32 * Math.sin(b.theta + TAU * b.phase + b.wobPhase) + 0.03 * Math.sin(TAU * u + b.wobPhase),
          size: [
            () => span * b.sizeK * env0 * (0.64 + 0.36 * Math.abs(Math.sin(ang0))),
            () => span * b.sizeK * env0 * (0.66 + 0.34 * Math.abs(Math.cos(ang0))),
          ],
          color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.14,
          p: {
            flap: (u) => flap * 0.28 * env0 * Math.sin(TAU * u * b.rate + b.beatPhase),
            flex: (u) => 0.34 + 0.28 * Math.sin(TAU * u + b.beatPhase * 0.5),
            gleam: (u) => env0 * (0.5 + 0.5 * Math.sin(b.beatPhase + TAU * u)),
          },
        });
      }
    } else {
      const point = pointOf(b);
      const tNow = (u: number) => frac(u + b.phase);
      const r = orbit * b.lane;
      fx.shape(storkFlight, {
        name: 'storks', close,
        pos: (u) => point(tNow(u)),
        rot: (u) => {
          const t = tNow(u);
          const ang = angleOf(b, t);
          const dx = -r * Math.sin(ang) * TAU;
          const dy = climb + lean * r * Math.cos(ang) * TAU + drop * TAU * 2 * Math.cos(b.wobPhase + TAU * 2 * t);
          return Math.atan2(dy, dx);
        },
        size: [
          (u) => {
            const t = tNow(u);
            const k = span * b.sizeK * envelope(t);
            return k * (0.62 + 0.38 * Math.abs(Math.sin(angleOf(b, t))));
          },
          (u) => {
            const t = tNow(u);
            const k = span * b.sizeK * envelope(t);
            return k * (0.62 + 0.38 * Math.abs(Math.cos(angleOf(b, t))));
          },
        ],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.14,
        p: {
          flap: (u) => {
            const t = tNow(u);
            return flap * envelope(t) * Math.sin(TAU * 2 * t * b.rate + b.beatPhase);
          },
          flex: (u) => {
            const t = tNow(u);
            return 0.34 + 0.3 * Math.sin(TAU * t * b.rate + b.beatPhase * 0.5);
          },
          gleam: (u) => {
            const t = tNow(u);
            return envelope(t) * (0.5 + 0.5 * Math.sin(b.beatPhase + TAU * t));
          },
        },
      });
    }
  }

  fx.sound('wind', { loop: true, volume: 0.34 });
}

export default defineEffect({
  id: 'nature.storks-rising-trails',
  title: 'Storks rising on a thermal',
  category: 'nature',
  use: 'Place in open sky over a field or marsh to raise a slow spiral of soaring storks, each drawing a long wake through the air.',
  find: {
    en: ['storks circling upward leaving trails', 'stork flock rising on a thermal', 'long-necked birds circling in the sky', 'cranes soaring in a spiral', 'migrating storks climbing'],
    zh: ['鹳鸟盘旋上升留下轨迹', '鸟群乘热气盘旋上升', '长颈鸟群高空盘旋', '候鸟上升气流'],
  },
  events: ['spawn'],
  timing: 'loop',
  duration: 6,
  release: 0.9,
  extent: 3.65,
  extentMax: 5,
  center: [0, 3.55],
  kind: 'flock',
  objects: [],
  params: {
    count: { default: 6, min: 4, max: 10, about: 'Number of storks climbing through the thermal.' },
    radius: { default: 1.75, min: 1.35, max: 2.2, about: 'Radius of the circling thermal column in units.' },
    rise: { default: 3, min: 2.1, max: 3.8, about: 'Height the flock climbs during one loop, in units.' },
    tilt: { default: 0.55, min: 0.38, max: 0.72, about: 'How far the circle tips toward the viewer: low is a sparse line, high a deep ellipse.' },
    span: { default: 0.84, min: 0.66, max: 0.98, about: 'Half-size of each stork: its wingspan and length.' },
    trail: { default: 1.9, min: 0.7, max: 2.6, about: 'Seconds of flight traced by each wake ribbon.' },
    width: { default: 0.24, min: 0.13, max: 0.34, about: 'Width of the bright wake core and its soft halo.' },
    flap: { default: 0.42, min: 0.1, max: 0.85, about: 'Strength of the slow wingbeats; low is a still glide.' },
  },
  variants: {
    soaring: {
      about: 'A few pale storks glide slowly up a wide, shallow thermal with long thin wakes.',
      colors: ['#f4efe2', '#b9a88e', '#d8693c'],
      speed: 0.72,
      params: { count: 5, radius: 2.05, rise: 2.6, tilt: 0.42, trail: 2.5, width: 0.16, flap: 0.14, span: 0.94 },
    },
    flurry: {
      about: 'A busy flock beats hard up a narrow column, leaving short bright dashes behind it.',
      speed: 1.3,
      params: { count: 10, radius: 1.5, rise: 3.65, tilt: 0.66, trail: 1, width: 0.28, flap: 0.8, span: 0.72 },
    },
    dusk: {
      about: 'Amber and rose light turns the flock into glowing shapes with broad warm wakes at sunset.',
      colors: ['#ffb066', '#8a3d60', '#fff0c8'],
      speed: 0.85,
      glow: 1.45,
      params: { trail: 2.35, width: 0.29, rise: 3.15, tilt: 0.62 },
    },
    kettle: {
      about: 'A dense kettle of storks wheels low and tight over the marsh before climbing on.',
      speed: 0.9,
      params: { count: 9, radius: 1.6, rise: 2.4, tilt: 0.5, trail: 2.1, width: 0.18, flap: 0.32, span: 0.7 },
    },
  },
  build(fx) { flock(fx, false); },
  reduced(fx) { flock(fx, true); },
});
