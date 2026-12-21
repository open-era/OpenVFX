import { defineEffect } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { hubRing } from '../../shapes/bird-trail-clock.ts';

type Builder = Parameters<typeof defineEffect>[0]['build'];
type Point = [number, number];
type Point3 = [number, number, number];
const turn = 2 * Math.PI;
const duration = 2.8;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
function smooth(v: number) {
  const t = clamp(v);
  return t * t * (3 - 2 * t);
}

function draw(fx: Parameters<Builder>[0], calm: boolean) {
  const { radius, birdSize, weight, sweep, hour, reach, beats } = fx.p as Record<'radius' | 'birdSize' | 'weight' | 'sweep' | 'hour' | 'reach' | 'beats', number>;
  const k = Math.sqrt(fx.intensity);
  const r = radius * k;
  const phase = fx.rand.range(0, turn);
  const start = Math.PI / 2 + Math.sin(phase) * 0.18;
  const travel = (u: number) => {
    const t = clamp(u / sweep);
    return calm ? 1 : 0.7 * t + 0.3 * smooth(t);
  };
  const finish = (u: number) => 1 - smooth((u - 0.76) / 0.21);
  const close = (u: number) => smooth((u - 0.93) / 0.04);
  const fold = (u: number) => smooth((u - sweep - 0.13) / 0.035);
  const scale = (u: number) => r * finish(u) * (calm ? smooth(u / 0.12) : 1);
  const radial = (a: number, length: number): Point => [Math.cos(a) * length, Math.sin(a) * length];
  const line = (u: number) => weight * k * finish(u) * smooth(u / 0.07);
  // Spatial depth: the clock stands in space as a shallow astrolabe. The inner and outer rings ripple at
  // different depths, the hour ticks tilt from rim to face, the hands stand clear in front and the birds bank.
  const ripple = (a: number) => Math.sin(2 * a + 0.5);
  const outerZ = (a: number) => 0.12 + 0.07 * ripple(a);
  const innerZ = (a: number) => 0.03 + 0.04 * ripple(a);
  const birdZ = (a: number) => 0.25 + 0.04 * ripple(a);

  // The two pens travel exactly half a turn, each starting where the other lands.
  for (let i = 0; i < 2; i++) {
    const origin = start + i * Math.PI;
    for (const inner of [false, true]) {
      fx.ribbon({
        name: 'trails', dur: duration, tail: close,
        path: (s, u): Point3 => {
          const a = origin - Math.PI * s;
          const p = radial(a, scale(u) * (inner ? 0.906 : 1));
          return [p[0], p[1], inner ? innerZ(a) : outerZ(a)];
        },
        head: travel, taper: () => 1, width: u => line(u) * (inner ? 0.56 : 1.17),
        color: inner ? 'secondary' : ['secondary', 'primary', 'accent'], glow: inner ? 0.08 : 0.28,
      });
    }
  }

  for (let j = 0; j < 12; j++) {
    const angle = Math.PI / 2 - j * turn / 12;
    const major = j % 3 === 0;
    const crossing = ((start - angle + turn) % Math.PI) / Math.PI;
    const reveal = (u: number) => calm ? smooth(u / 0.12) : smooth((travel(u) - crossing + 0.035) / 0.09 + Math.max(0, u - sweep) * 14);
    const zOuter = 0.11 + 0.04 * ripple(angle);
    const zInner = major ? 0 : 0.05;
    fx.ribbon({
      name: 'hours', dur: duration, segments: major ? 8 : 2, tail: close,
      path: (s, u): Point3 => {
        const p = radial(angle, scale(u) * (0.834 - s * (major ? 0.195 : 0.105) * reveal(u)));
        return [p[0], p[1], zOuter + (zInner - zOuter) * s];
      },
      width: u => line(u) * (major ? 1.34 : 1.02) * reveal(u),
      taper: s => major ? 0.32 + 0.92 * Math.sin(Math.PI * s) : 1,
      color: major ? 'accent' : 'primary', glow: 0.14,
    });
  }

  for (const minute of [true, false]) {
    const progress = (u: number) => smooth((u - (calm ? 0 : minute ? 0.14 : 0.22)) / (calm ? 0.15 : sweep * 0.68));
    const zHub = minute ? 0.40 : 0.30;
    const zTip = minute ? 0.32 : 0.24;
    fx.ribbon({
      name: 'hands', dur: duration, segments: 14, tail: close,
      path: (s, u): Point3 => {
        const t = progress(u);
        const angle = Math.PI / 2 - (minute ? Math.PI / 3 : hour * turn / 12) + (calm ? 0 : (1 - t) * (minute ? 2.6 : 0.62));
        const p = radial(angle, scale(u) * t * (s * (reach * (minute ? 1 : 0.7) + 0.12) - 0.12));
        return [p[0], p[1], zHub + (zTip - zHub) * s];
      },
      width: u => line(u) * progress(u) * (minute ? 1.18 : 1.65),
      taper: s => 0.25 + 0.82 * smooth(s * 5) * (1 - smooth((s - 0.75) * 4)),
      color: minute ? 'primary' : 'accent', glow: 0.19,
    });
  }
  const pin = (u: number) => scale(u) * smooth(u / 0.14);
  fx.shape(disc, { name: 'pin', dur: duration, size: u => pin(u) * 0.135, color: 'secondary', p: { radius: 0.9, hole: -0.1 }, pos: [0, 0, 0.44], facing: 'upright' });
  fx.shape(hubRing, { name: 'pin', dur: duration, size: u => pin(u) * 0.108, color: 'accent', color2: 'core', p: { radius: 0.68, width: 0.35 }, pos: [0, 0, 0.44], facing: 'upright' });

  for (let i = 0; i < 2; i++) {
    const origin = start + i * Math.PI;
    const size = (u: number) => birdSize * k * smooth((u + 0.025) / 0.1) * (1 - smooth((u - sweep - 0.025) / 0.14));
    // Local x follows the tangent; y runs out from the rim. All feathers share the same frame.
    function point(u: number, x: number, y: number, z: number): Point3 {
      const a = origin - Math.PI * travel(u);
      const d = size(u);
      const h = scale(u) + y * d;
      return [h * Math.cos(a) + x * d * Math.sin(a), h * Math.sin(a) - x * d * Math.cos(a), birdZ(a) + z * d];
    }
    const beat = (u: number) => calm ? 0.9 : 0.78 + 0.22 * Math.sin(turn * beats * u + phase + i * 1.6);
    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'birds', dur: duration, segments: 16, tail: fold,
        path: (s, u) => point(u, 0.12 + 0.18 * Math.sin(s * Math.PI) - 0.83 * s * s, side * s * beat(u), side * 0.5 * s * s * beat(u)),
        width: u => size(u) * 0.46, taper: s => (1 - s * s) * (0.78 + 0.22 * Math.sin(Math.PI * s)),
        color: side === 1 ? 'accent' : 'secondary', glow: 0,
      });
      fx.ribbon({
        name: 'birds', dur: duration, segments: 16, tail: fold,
        path: (s, u) => point(u, -0.24 - 0.71 * s, side * (0.04 + 0.26 * s * s), side * 0.22 * s * s),
        width: u => size(u) * 0.18, taper: s => 1 - s * s, color: 'primary', glow: 0,
      });
    }
    fx.ribbon({
      name: 'birds', dur: duration, segments: 16, tail: fold,
      path: (s, u) => point(u, -0.59 + 1.41 * s, 0.045 * Math.sin(s * Math.PI), 0.1 * Math.sin(s * Math.PI)),
      width: u => size(u) * 0.39,
      taper: s => Math.sin(Math.PI * s) * (1 - 0.69 * smooth((s - 0.73) / 0.1)),
      color: ['primary', 'core', 'accent'], glow: 0.08,
    });
  }
  fx.sound('chime' as Parameters<typeof fx.sound>[0], { at: duration * sweep });
}

export default defineEffect({
  id: 'nature.bird-trail-clock', title: 'Bird trails drawing a clock', category: 'nature',
  use: 'Play at the centre of a time spell or countdown as two swallows trace a clock face with their flight paths.',
  find: {
    en: ['bird trails drawing clock', 'swallows tracing clock face', 'birds painting time', 'avian clock spell', 'winged time dial'],
    zh: ['飞鸟轨迹画时钟', '双燕绕出钟面', '飞鸟时光魔法', '燕子画钟表'],
  },
  events: ['spell.cast'], timing: 'once', duration, extent: 2.22, extentMax: 2.88,
  kind: 'rings', objects: ['birds'],
  params: {
    radius: { default: 1.56, min: 1.18, max: 2.04, about: 'Radius of the flight path and clock face.' },
    birdSize: { default: 0.51, min: 0.32, max: 0.68, about: 'Half span of each swallow with its wings extended.' },
    weight: { default: 0.088, min: 0.061, max: 0.12, about: 'Thickness of the trails, hands and hour marks.' },
    sweep: { default: 0.58, min: 0.4, max: 0.69, about: 'Fraction of the play spent tracing the dial.' },
    hour: { default: 10, min: 4, max: 11, about: 'Hour where the short hand settles.' },
    reach: { default: 0.7, min: 0.52, max: 0.78, about: 'Length of the minute hand relative to the dial radius.' },
    beats: { default: 9, min: 4, max: 13, about: 'Wing beats per play while the birds are drawing.' },
  },
  variants: {
    sundial: { about: 'Broad amber strokes form a small afternoon dial for a daylight spell.', colors: ['#ffad32', '#c04833', '#ffe594'], params: { radius: 1.32, hour: 4, weight: 0.116 } },
    moonrise: { about: 'A slow pair of silver swallows traces a fine violet clock at eleven.', colors: ['#a7caff', '#8167e6', '#f0afff'], params: { sweep: 0.68, hour: 11, weight: 0.065, birdSize: 0.62, beats: 5 } },
    quickTime: { about: 'Small mint birds mark a wide dial in a hurry for a speed bonus.', colors: ['#52ffca', '#288cbb', '#e6ff82'], speed: 1.35, params: { sweep: 0.42, radius: 1.88, birdSize: 0.38, hour: 7 } },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
