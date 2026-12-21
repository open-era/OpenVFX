import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { retractingBronzeWeb, tolledBronzeBell } from '../../shapes/retracting-bronze-web.ts';

type Param = 'radius' | 'rays' | 'rings' | 'thick' | 'sag' | 'twist' | 'spread' | 'hold' | 'sparks' | 'glint' | 'swing' | 'bellSize';

const duration = 2.8;
const bellBase = 1.08;
const openUntil = 0.93;

function toll(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const turn = fx.rand.next() * Math.PI * 2;

  // Timing: the web unfurls, hangs open, then winds back into the bell before the quiet tail.
  const openEnd = Math.min(0.5, p.spread);
  const retractStart = Math.min(0.86, openEnd + p.hold);
  const reach = (u: number): number => {
    if (u <= openEnd) return calm ? ease.smooth(clamp01(u / openEnd)) : ease.outCubic(clamp01(u / openEnd));
    if (u <= retractStart) return 1;
    const t = clamp01((u - retractStart) / (openUntil - retractStart));
    return 1 - (calm ? ease.smooth(t) : ease.inCubic(t));
  };
  const spin = (u: number): number => turn + (calm ? 0.16 : 0.5) * reach(u);

  const webSize = p.radius * k;
  const beam = { rays: Math.round(p.rays), rings: Math.round(p.rings), thick: p.thick, sag: p.sag, twist: p.twist, spin, gleam: p.glint };
  const retractSec = retractStart * duration;

  // 1. A short struck star of light behind the bell as it tolls.
  fx.shape(burst, {
    name: 'flare',
    at: 0,
    dur: 0.34,
    size: (u) => 2.2 * k * (0.78 + 0.22 * ease.outCubic(u)) * (0.8 + 0.2 * clamp01(p.glint)),
    color: 'accent',
    color2: 'core',
    alpha: (u) => 1 - ease.out(u),
    glow: soft ? 0.9 : 0.15,
    p: { radius: (u) => 0.72 + 0.28 * ease.outCubic(u), spikes: 10, sharp: 2, inner: 0.16, jitter: 0.45 },
  });
  fx.light({
    name: 'flare',
    at: 0,
    dur: 0.5,
    color: 'gold',
    intensity: (u) => 1.5 * (1 - u) * (1 - u) * (0.7 + 0.3 * clamp01(p.glint)),
    radius: 2.2 * k,
  });

  // 2. The bronze web: spokes, then scalloped rings and the bright rim at the moving reach.
  fx.shape(retractingBronzeWeb, {
    name: 'web',
    dur: duration,
    size: (u) => webSize * reach(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.3 : 0,
    p: { ...beam, layer: 0 },
  });
  fx.shape(retractingBronzeWeb, {
    name: 'web',
    dur: duration,
    size: (u) => webSize * reach(u),
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.36 : 0,
    p: { ...beam, layer: 1 },
  });

  // 3. Bright beads twinkling at the strand junctions while the web stands.
  fx.shape(retractingBronzeWeb, {
    name: 'glints',
    dur: duration,
    size: (u) => webSize * reach(u),
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.75 : 0.2,
    p: { ...beam, layer: 2 },
  });

  // 4. Bronze flecks thrown from the bell that are drawn back into it as the web retracts.
  const emitAt = 0.02;
  const emitSpan = Math.min(0.45, Math.max(0.12, openEnd * 0.55 * duration));
  const lifeMax = Math.max(0.7, openUntil * duration - 0.18 - emitAt - emitSpan);
  const lifeMin = Math.max(0.42, lifeMax * 0.55);
  fx.sprites({
    name: 'motes',
    sprite: 'spark',
    at: emitAt,
    emit: emitSpan,
    count: Math.round(p.sparks * fx.intensity),
    life: [lifeMin, lifeMax],
    from: { shape: 'disc', r: 0.38 * k },
    speed: [1.15 * k, 2.25 * k],
    drag: 1.35,
    size: [0.058 * k, 0.125 * k],
    aspect: [1.3, 2.8],
    sizeOver: keys([0, 0.32], [0.34, 1], [1, 0]),
    alphaOver: keys([0, 0], [0.07, 1], [0.72, 0.85], [1, 0]),
    color: ['core', 'accent', 'secondary', 'primary'],
    glow: 0.65,
    pull: { to: [0, 0], over: (u) => ease.inCubic(clamp01((u - 0.3) / 0.7)) },
  });

  // 5. The hanging bronze bell, rocking from its crown; its clapper lags behind the swing.
  const osc = (t: number): number => Math.sin(9.2 * t) * Math.exp(-1.35 * t);
  const swingAmt = p.swing * (calm ? 0.16 : 1);
  const appear = keys([0, 0.86], [0.05, 1], [0.82, 1], [0.92, 0.78], [1, 0]);
  fx.shape(tolledBronzeBell, {
    name: 'bell',
    dur: duration,
    pos: [0, 0],
    size: (u) => bellBase * p.bellSize * k * appear(u),
    color: 'gold',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.28 : 0,
    p: {
      lean: (u) => swingAmt * 0.24 * osc(u * duration),
      clap: (u) => swingAmt * 0.3 * osc(u * duration - 0.085),
      glint: (u) => p.glint * keys([0, 0.9], [0.035, 1], [0.22, 0.35], [0.55, 0.14], [1, 0])(u),
    },
  });

  // 6. Sound: the chime on the toll, a shimmer as the web opens, a sweep as it draws back.
  fx.feel({ shake: 0.2, zoom: 0.012 });
  fx.sound('chime', { pitch: 0.9, volume: 0.8 });
  fx.sound('shimmer', { at: 0.03, pitch: 1.05, volume: 0.32 });
  fx.sound('sweep', { at: retractSec, pitch: 0.72, volume: 0.5 });
}

export default defineEffect({
  id: 'arcane.retracting-bronze-web',
  title: 'Retracting bronze web',
  category: 'arcane',
  use: 'Place on a hanging bronze bell when it tolls, to throw a web of bronze threads across the air and wind them back into the bell.',
  find: {
    en: ['bell emits retracting bronze web', 'bronze bell web retract', 'tolling bell metal web', 'bronze web shoots out and pulls back', 'bell casts a web and reels it in'],
    zh: ['铜钟吐出收缩铜网', '钟声铜网回缩', '古钟织网收回', '铜铃喷出铜丝网'],
  },
  events: ['spell.cast', 'charge.release'],
  timing: 'once',
  duration,
  extent: 2.25,
  extentMax: 3,
  kind: 'branch',
  objects: ['bell'],
  params: {
    radius: { default: 2.3, min: 1.6, max: 3, about: 'Half-span of the fully open bronze web in world units.' },
    rays: { default: 12, min: 6, max: 14, about: 'Number of radial spokes in the web.' },
    rings: { default: 5, min: 3, max: 8, about: 'Number of scalloped rings joining the spokes.' },
    thick: { default: 0.05, min: 0.028, max: 0.085, about: 'Width of the bronze strands relative to the web span.' },
    sag: { default: 0.3, min: 0, max: 0.65, about: 'How far each ring bows inward between its spokes; 0 leaves the rings circular.' },
    twist: { default: 0.12, min: 0, max: 0.7, about: 'How far the spokes curl into a spiral; 0 leaves them straight.' },
    spread: { default: 0.3, min: 0.2, max: 0.42, about: 'Share of the play the web takes to unfurl outward.' },
    hold: { default: 0.18, min: 0.08, max: 0.3, about: 'Share of the play the open web hangs before it retracts.' },
    sparks: { default: 22, min: 8, max: 40, about: 'Number of bronze flecks thrown out and drawn back.' },
    glint: { default: 1, min: 0.3, max: 1.8, about: 'Brightness of the struck flash, rim shine and beads.' },
    swing: { default: 0.6, min: 0, max: 1, about: 'How hard the bell rocks on its crown; 0 holds it still.' },
    bellSize: { default: 1, min: 0.7, max: 1.3, about: 'Size of the bronze bell relative to the web.' },
  },
  variants: {
    gilded: {
      about: 'A blazing gold sunburst web tears open fast and snaps shut with bright glints.',
      colors: ['#ffd166', '#a05a12', '#fff0a8', '#fffbe6'],
      glow: 1.4,
      speed: 1.15,
      params: { rays: 14, rings: 6, thick: 0.045, sag: 0.08, twist: 0.05, spread: 0.24, hold: 0.16, sparks: 38, glint: 1.7, swing: 0.9 },
    },
    cursed: {
      about: 'A violet cursed web of fewer, heavy strands crawls out and drags itself back slowly.',
      colors: ['#b06bff', '#2a1240', '#e0b3ff', '#f6e9ff'],
      glow: 1.1,
      speed: 0.72,
      params: { radius: 2.1, rays: 7, rings: 4, thick: 0.075, sag: 0.58, twist: 0.58, spread: 0.22, hold: 0.3, sparks: 14, glint: 0.9, swing: 0.35 },
      parts: { motes: { colors: '#e0b3ff' } },
    },
    mini: {
      about: 'A small, quick charm pops a tight little web out of a tiny bell and pulls it straight back.',
      scale: 0.62,
      speed: 1.45,
      params: { radius: 1.75, rays: 9, rings: 4, thick: 0.08, sag: 0.2, twist: 0.15, spread: 0.34, hold: 0.1, sparks: 10, glint: 1.2, swing: 0.8, bellSize: 1.15 },
    },
    massive: {
      about: 'A huge slow war-web spans the whole frame with many spokes before winding back into a great bell.',
      scale: 1.25,
      speed: 0.8,
      params: { radius: 3, rays: 14, rings: 8, thick: 0.038, sag: 0.22, twist: 0.2, spread: 0.4, hold: 0.26, sparks: 40, glint: 1.4, swing: 0.7, bellSize: 1.3 },
    },
    iron: {
      about: 'A cold iron web with thick blunt strands and sparse dull sparks hammers open and clangs shut.',
      colors: ['#aeb9c4', '#3d4652', '#e6eef5', '#ffffff'],
      glow: 0.6,
      speed: 0.92,
      params: { rays: 8, rings: 4, thick: 0.08, sag: 0.46, twist: 0, spread: 0.28, hold: 0.24, sparks: 8, glint: 0.6, swing: 1 },
      parts: { glints: { off: true } },
    },
  },
  build(fx) { toll(fx, false); },
  reduced(fx) { toll(fx, true); },
});
