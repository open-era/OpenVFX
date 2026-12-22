import { bump, defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ruffleTier } from '../../shapes/ambient-iberian.ts';

type Params = 'tierCount' | 'ruffleSpeed' | 'liftHeight' | 'spread' | 'waveGap' | 'waveCount' | 'sparkle';

/** One loop: a whole number of steps at both 15 fps (toon) and 12 fps (pixel), so stepped themes repeat exactly. */
const PERIOD = 3;
/** Seconds the skirt takes to settle once the dancer stops: the last wave finishes and the tiers hang still. */
const RELEASE = 0.6;
/** Share of one cycle a tier's own lift pulse takes before it has fully settled. */
const PULSE = 0.4;
/** How steep the gap between tiers grows as waveGap rises, as a share of one cycle per tier. */
const GAP_SCALE = 0.11;

function clampR(x: number, lo: number, hi: number): number {
  return x < lo ? lo : x > hi ? hi : x;
}

/** One tier's lift, 0 to 1, at cycle fraction `c` (0..1, repeating): a quick rise, a hold, a soft fall. */
function pulseAt(c: number): number {
  const local = c / PULSE;
  if (local > 1) return 0;
  return bump(0.3)(local);
}

function build(fx: Fx<Params>, calm: boolean): void {
  const tiers = Math.max(1, Math.round(fx.p.tierCount));
  const cycles = Math.max(1, Math.round(fx.p.ruffleSpeed));
  const spread = fx.p.spread;
  const waves = Math.round(fx.p.waveCount);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;

  // Live spin from the game (handle.set('turn', n)): how hard the dancer is turning right now flares the ruffles
  // further and lifts them higher; held, reduced motion keeps a gentle middling flare instead of chasing it.
  const turn = (): number => (calm ? 0.7 : clampR(fx.input('turn', 1), 0.3, 2.2));

  const gap = 0.4 * spread;
  const minR = 0.32 * spread;
  const maxR = 1.0 * spread;
  const topY = -0.22;
  // How flat each tier's ellipse is, height against width: a ruffled hem seen face-on, not a circle.
  const VSQUASH = 0.34;

  for (let i = 0; i < tiers; i += 1) {
    const t = tiers > 1 ? i / (tiers - 1) : 0;
    const radius = minR + (maxR - minR) * t;
    const baseY = topY - gap * i;
    const stagger = i * GAP_SCALE * (0.4 + 0.6 * fx.p.waveGap);
    const pulse = (u: number): number => {
      if (calm) return 0.35;
      const c = ((u * cycles - stagger) % 1 + 1) % 1;
      return pulseAt(c);
    };
    const lift = (u: number): number => fx.p.liftHeight * turn() * pulse(u);
    // The ring sits at a constant fraction of its own quad (QUAD gives the wave and width room to grow without
    // reaching the quad's edge); the quad itself grows physically with the tier's radius and its lift.
    const QUAD = 1.45;
    // Each tier is a hoop round the waist: tilted back toward horizontal so the ruffles circle the dancer in depth.
    fx.shape(ruffleTier, {
      name: 'tiers', facing: [0, 0.8, 0.6],
      pos: (u) => [0, baseY + 0.16 * lift(u), 0],
      size: [
        (u) => radius * QUAD * (1 + 0.16 * lift(u)),
        (u) => radius * QUAD * VSQUASH * (1 + 0.16 * lift(u)),
      ],
      color: i % 2 === 0 ? 'primary' : 'secondary',
      color2: i % 2 === 0 ? 'secondary' : 'primary',
      color3: 'accent',
      glow: soft ? 0.35 : 0.12,
      alpha: (u) => (soft ? 0.85 + 0.15 * pulse(u) : 1),
      p: {
        radius: 1 / QUAD,
        width: (u) => (0.055 + 0.025 * lift(u)) * chunk,
        waves, amp: (u) => 0.08 + 0.05 * lift(u), phase: i * 0.6,
        crest: (u) => 0.35 + 0.5 * pulse(u),
      },
      close: { size: keys([0, 1], [1, 0.6]), alpha: keys([0, 1], [1, 0]) },
    });
  }

  // Glinting motes drifting out from the hem, catching the light as the tiers flare.
  if (fx.p.sparkle > 0) {
    fx.sprites({
      name: 'sparkle', sprite: 'flare', rate: fx.p.sparkle * n, life: [0.5, 1], from: { shape: 'ring', r: maxR * 0.95, at: [0, topY - gap * (tiers - 1)] },
      dir: Math.PI / 2, spread: 2.4, speed: [0.1, 0.4], gravity: -0.15, drag: 0.7, size: [0.03, 0.06],
      depthOffset: p => (p.r[3] - 0.5) * 1.3 * maxR,
      sizeOver: bump(0.3), alphaOver: fade(0.15, 0.5), spin: calm ? 0 : [-2, 2], color: ['core', 'accent'], glow: 1,
      close: { size: keys([0, 1], [0.4, 0]) },
    });
  }

  fx.sound('sweep', { loop: true, volume: 0.5 });
}

export default defineEffect<Params>({
  id: 'ambient.iberian',
  title: 'Flamenco ruffle wave',
  category: 'ambient',
  kind: 'strips',
  objects: ['tiers'],
  use: 'A flourish round a dancer as they turn: the dress\'s ruffled tiers flare outward from the waist in a cascading wave. Play it at the waist and stop it when the dance ends.',
  find: {
    en: ['flamenco', 'dress ruffle', 'skirt flare', 'dance flourish', 'ruffle wave', 'fiesta', 'spin flourish', 'twirl effect'],
    zh: ['弗拉门戈', '裙摆', '褶边', '舞蹈特效', '旋转裙摆', '节日'],
  },
  events: ['buff.speed'],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.7,
  center: [0, -1.2],
  // At spread, liftHeight and tierCount all at their largest together, the lowest tier flares widest and furthest down.
  extentMax: 5.1,
  params: {
    tierCount: { default: 5, min: 3, max: 8, about: 'Ruffled tiers in the skirt, waist to hem. Rounded to a whole number.' },
    ruffleSpeed: { default: 1, min: 1, max: 3, about: 'How many waves cascade down the tiers in one loop; higher cascades quicker. Rounded to a whole number.' },
    liftHeight: { default: 1, min: 0.4, max: 2, about: 'How high and wide each tier flares as its wave passes; the game\'s live turn speed (handle.set("turn", n)) also scales this.' },
    spread: { default: 1, min: 0.6, max: 1.6, about: 'How wide the skirt flares overall, waist to hem.' },
    waveGap: { default: 1, min: 0.3, max: 2, about: 'How far behind the tier above it each tier lifts; 0.3 nearly together, 2 a slow cascading ripple.' },
    waveCount: { default: 6, min: 3, max: 10, about: 'Ruffled scallops round each tier\'s edge. Rounded to a whole number.' },
    sparkle: { default: 10, min: 0, max: 30, about: 'Glinting motes drifting off the hem per second; 0 for none.' },
  },
  variants: {
    festive: {
      about: 'A fiesta in full swing: more tiers, a quicker cascade and plenty of sparkle.',
      params: { tierCount: 8, ruffleSpeed: 3, sparkle: 26, liftHeight: 1.4 },
    },
    elegant: {
      about: 'A slow, graceful turn: a gentle cascade, little sparkle and a softer flare.',
      params: { ruffleSpeed: 1, waveGap: 1.6, sparkle: 3, liftHeight: 0.6 },
    },
    abanico: {
      about: 'A wide, sweeping fan of a skirt: a broad spread held at a slow, stately cascade.',
      params: { spread: 1.6, waveGap: 1.4, tierCount: 6 },
    },
    gitana: {
      about: 'Classic flamenco red and gold, with a bright golden crest on every ruffle.',
      colors: ['#d81e3f', '#7a0e22', '#ffd24a'],
    },
    mini: {
      about: 'A small flourish for a distant or minor dancer.',
      scale: 1, glow: 1.8, params: { tierCount: 4, sparkle: 4 },
    },
    paperWave: {
      about: 'Pale ruled-paper tiers with blue and red margin-line edges rippling slowly down in a soft wave.',
      colors: ['#f6f1dc', '#9ec3e6', '#e0525e'],
      glow: 0.3, params: { tierCount: 7, ruffleSpeed: 1, waveGap: 1.8, liftHeight: 0.8, waveCount: 4, sparkle: 0 },
    },
  },
  source: 'iberian/ruffle-wave',
  build(fx) {
    build(fx, false);
  },
  // The idea is the cascading motion itself: held calm, the tiers keep a gentle, steady mid-flare instead of
  // chasing a wave, so the skirt still reads as flamenco without the fast ripple.
  reduced(fx) {
    build(fx, true);
  },
});
