import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { candleStick, candleWick, waxPool } from '../../shapes/shadow-candle.ts';

type Params = 'tilt' | 'swing' | 'viscosity' | 'spacing' | 'wave' | 'smoke' | 'curl' | 'strand' | 'ember' | 'drips';

const DURATION = 4;
/** Half-size of the shape's quad in units. The stick stands 1.9 of its uv high, the cup opens at uv 0.28. */
const S = 1.2;
/** Where the quad's centre is: the stick's middle, so its foot (uv -0.93) rests on y = 0. */
const PIVOT = 0.93 * S;
/** The wick's tip in the quad, in uv. */
const TIP_X = 0.05;
const TIP_Y = 0.6;
const RIM_Y = 0.28;
const UP = Math.PI / 2;

/** Both versions share this builder. `calm` is the reduced-motion one: the stick holds nearly still. */
function make(fx: Fx<Params>, calm: boolean): void {
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // The rocking: a damped swing. A thicker wax (viscosity) takes the energy out quicker, so it settles sooner.
  const k = 2.2 * fx.p.viscosity;
  const w = TAU * fx.p.swing;
  const lean = ((calm ? 0.35 : 1) * fx.p.tilt * Math.PI) / 180;
  const slide = Math.min(1.3, Math.max(0.25, fx.p.tilt / 14));
  const rock = (t: number): number => lean * Math.exp(-k * t) * Math.cos(w * t);
  // The wax runs a little behind the stick, as a liquid does, and rings on after the stick has stopped.
  const slosh = (t: number): number => slide * Math.exp(-k * t) * Math.cos(w * t - 1.2);
  const ripple = (t: number): number => fx.p.wave * Math.exp(-0.45 * k * t);
  const at = (u: number): number => u * DURATION;

  // Where the wick's tip is while the stick leans, so the ember rides on it.
  const tip = (t: number): [number, number] => {
    const a = rock(t);
    const x = TIP_X * S;
    const y = TIP_Y * S;
    return [x * Math.cos(a) - y * Math.sin(a), PIVOT + x * Math.sin(a) + y * Math.cos(a)];
  };
  const [tipX, tipY] = tip(DURATION);

  // The smoke starts when the stick has all but stopped: sooner with thick wax, later with thin.
  const smokeAt = Math.min(1.9, Math.max(0.8, 2.5 / k));
  const smokeDur = DURATION - smokeAt - 0.1;
  const H = fx.p.smoke;

  // The whole candlestick is there from the first moment and shrinks or fades away at the end, solid in flat themes.
  const body = keys([0, 1], [0.84, 1], [0.96, 0]);

  const quad = { size: S, pos: [0, PIVOT] as const, rot: (u: number): number => rock(at(u)), alpha: body };

  fx.shape(candleStick, { ...quad, name: 'holder', color: 'primary', color2: 'core', color3: 'accent', p: { shine: 1 } });
  fx.shape(waxPool, {
    ...quad, name: 'wax', color: 'secondary', color2: 'core', color3: 'accent',
    p: {
      slosh: (u) => slosh(at(u)),
      amp: (u) => ripple(at(u)),
      freq: (pix ? 0.35 : 1) / fx.p.spacing,
      phase: (u) => 2.2 * at(u),
      warm: fx.p.ember > 0 ? 1 : 0.4,
    },
  });
  fx.shape(candleWick, { ...quad, name: 'wick', color: 'ink', color2: 'accent', color3: 'core', p: { hot: fx.p.ember > 0 ? 1 : 0 } });

  // The ember at the wick's tip: it glows while the stick rocks, flares as the strand leaves and dies with it.
  if (fx.p.ember > 0) {
    const e = fx.p.ember;
    const glowEnd = Math.min(DURATION - 0.2, smokeAt + 1.1);
    fx.shape(disc, {
      name: 'ember', dur: glowEnd, pos: (u) => tip(u * glowEnd), size: (u) => (0.2 + 0.1 * Math.sin(u * 21)) * e * (1 - 0.4 * u),
      color: 'accent', color2: 'core', glow: 1,
      alpha: soft ? keys([0, 0.8], [0.7, 0.9], [1, 0]) : 1,
      p: { radius: 0.5, bloom: 1.2 },
    });
    fx.light({ name: 'light', dur: glowEnd, pos: [tipX, tipY], color: 'accent', intensity: keys([0, 0.35], [0.7, 0.55], [1, 0]), radius: 2.6 });
  }

  // The strand: one thin line that climbs from the tip, sways more as it rises, and lets go at its tail.
  const reach = H;
  const thick = keys([0, 0], [0.12, 1], [0.75, 0.9], [1, 0]);
  const sway = fx.p.curl * 0.3 * reach;
  fx.ribbon({
    name: 'smoke', at: smokeAt, dur: smokeDur,
    path: (s, u) => [
      tipX + sway * Math.pow(s, 1.4) * Math.sin(8 * s - 6 * u + 0.6),
      tipY + reach * s * (0.75 + 0.25 * s),
    ],
    head: ramp(0, 1, ease.out), tail: keys([0, 0], [0.5, 0], [1, 1]),
    width: (u: number): number => 0.075 * fx.p.strand * thick(u),
    color: ['core', 'core', 'core'], alpha: soft ? 0.85 : 1, glow: 0.4, segments: 40,
  });

  // A few wisps that peel off the strand and drift on the air (they take the game's wind).
  fx.sprites({
    name: 'wisps', sprite: 'puff', at: smokeAt + 0.25, count: Math.max(1, Math.round(5 * n)), emit: smokeDur * 0.5, life: [1.0, 1.6],
    from: { shape: 'point', at: [tipX, tipY + 0.1] }, dir: UP, spread: 0.5, speed: [0.25, 0.55], gravity: -0.5, drag: 0.5,
    size: [0.07, 0.12], sizeOver: pix || flat ? keys([0, 0.6], [0.3, 1], [1, 0]) : keys([0, 0.5], [0.4, 1], [1, 0.8]),
    alphaOver: pix || flat ? undefined : fade(0.2, 0.6), wobble: { amp: 0.06, freq: 1 },
    color: 'core', alpha: soft ? 0.6 : 1, glow: 0.4,
  });

  // Wax thrown off the rim by the first swings. They fall under the game's gravity.
  const drips = Math.round(fx.p.drips);
  if (drips > 0 && !calm) {
    fx.sprites({
      name: 'drips', sprite: 'mote', at: 0.05, count: Math.max(1, Math.round(drips * n)), emit: 0.45, life: [0.5, 0.85],
      from: { shape: 'line', from: [-0.5 * S, PIVOT + RIM_Y * S], to: [0.5 * S, PIVOT + RIM_Y * S] }, dir: UP, spread: 1.6, speed: [0.8, 2.0], gravity: 7,
      size: [0.05, 0.09], sizeOver: keys([0, 1], [0.7, 0.9], [1, 0]), color: ['secondary', 'core'], glow: 0.3,
    });
  }

  fx.sound('pop', { pitch: 0.6, volume: 0.45 });
  fx.sound('rise', { at: smokeAt, volume: 0.22, pitch: 0.8 });
}

export default defineEffect({
  id: 'shadow.liminal',
  title: 'Carried candle',
  category: 'shadow',
  kind: 'jolt',
  objects: ['holder', 'wax', 'wick'],
  use: 'A haunting beat: a candlestick someone has just set down rocks to a stop, its wax still sloshing, and a thread of smoke climbs from the wick. Play it on a table, shelf or floor where someone unseen has just been.',
  find: {
    en: ['carried candle', 'candlestick', 'candle smoke', 'wax ripple', 'haunting', 'ghost presence', 'someone was here', 'quiet mystery', 'extinguished candle', 'spooky candle'],
    zh: ['烛台', '蜡烛', '烛烟', '蜡油涟漪', '闹鬼', '幽灵', '刚刚有人来过', '诡异气氛'],
  },
  events: ['enemy.lost', 'item.drop'],
  timing: 'once',
  duration: DURATION,
  extent: 1.65,
  center: [0, 1.6],
  // At smoke 2.2 the strand climbs from the wick (1.8) to about 4.1.
  extentMax: 2.55,
  params: {
    tilt: { default: 12, min: 3, max: 26, about: 'How far the candlestick is leaning at the start, in degrees; it rocks back from there.' },
    swing: { default: 1.2, min: 0.7, max: 2, about: 'How fast it rocks, in swings a second.' },
    viscosity: { default: 1, min: 0.5, max: 2, about: 'How thick the wax is: thin wax keeps rocking and sloshing longer, thick wax settles at once and the smoke comes sooner.' },
    spacing: { default: 0.4, min: 0.22, max: 0.8, about: 'Distance between the rings spreading over the wax, as a share of the pool: small is many fine rings.' },
    wave: { default: 1, min: 0.4, max: 1.8, about: 'How strong the rings on the wax are; they flatten out as the stick stills.' },
    smoke: { default: 1.3, min: 0.6, max: 2.2, about: 'How high the strand of smoke climbs, in units.' },
    curl: { default: 1, min: 0, max: 2.5, about: 'How much the strand sways as it climbs; 0 for a dead straight thread.' },
    strand: { default: 1, min: 0.5, max: 2.2, about: 'How thick the strand of smoke is.' },
    ember: { default: 1, min: 0, max: 2, about: 'Size of the dying glow on the wick; 0 for none, with no glow and no light.' },
    drips: { default: 3, min: 0, max: 10, about: 'Drops of wax flicked off the rim by the first swings; 0 for none. Rounded to a whole number.' },
  },
  variants: {
    moonlit: {
      about: 'A cold blue candle with a tall, slow-curling thread of smoke and no ember, for a moonlit room.',
      colors: ['#8fb8ff', '#4a5fd6', '#e6f2ff'], params: { smoke: 2, curl: 1.8, ember: 0, drips: 1 }, speed: 0.85,
    },
    cursed: {
      about: 'A sickly green candle with thin, restless wax that throws many drops and keeps rocking.',
      colors: ['#79ff4f', '#2e9a2a', '#d7ffa8'], params: { viscosity: 0.55, tilt: 22, drips: 9, wave: 1.6, strand: 1.6 },
    },
    still: {
      about: 'A heavy brass stick on thick wax that settles at once: a short straight thread of smoke and almost no sloshing.',
      params: { tilt: 4, viscosity: 2, curl: 0.2, smoke: 0.8, drips: 0, wave: 0.5 },
    },
    spirit: {
      about: 'The brass stick is gone and only the pool of wax, the ember and a thick, high strand of smoke are left, as if the candle were not there.',
      parts: { holder: { off: true } }, params: { smoke: 2, curl: 1.6, strand: 2.2, ember: 1.6 },
    },
    puddle: {
      about: 'A melted stub wick stands in a wide, slowly spreading pool of warm amber wax on the paper, with no candlestick.',
      colors: ['#e09a44', '#c06a1c', '#ffa63a', '#fff0c4'],
      params: { tilt: 3, swing: 0.9, viscosity: 0.55, spacing: 0.28, wave: 1.7, smoke: 1.3, curl: 1.2, drips: 0 },
      parts: {
        holder: { off: true },
        wax: { offset: [0, -1.45], stretch: [1.85, 1.18] },
        wick: { offset: [0, -1.18], colors: { ink: '#8a5a28', core: '#ffefc0' } },
        ember: { offset: [0, -1.18] },
        light: { offset: [0, -1.18] },
        smoke: { offset: [0, -1.18] },
        wisps: { offset: [0, -1.18] },
      },
    },
  },
  source: 'liminal/the-carried-candle',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
