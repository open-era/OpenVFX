import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { curseMark } from '../../shapes/shadow-curses.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'ticks' | 'markSize' | 'pulseSize' | 'fadeTime' | 'vapor' | 'rise' | 'curl' | 'arms' | 'heat' | 'ringWidth';

const UP = Math.PI / 2;
/** One second: whole drawings in toon (15) and pixel (12), so the loop closes in stepped themes. */
const PERIOD = 1;
/** Seconds the ticking takes to die away after stop(): the pulses go on, each smaller and dimmer than the last. */
const RELEASE = 2;
/** A ring's radius as a share of its quad's half-size, so its glow is never cut into flat sides. */
const RING_AT = 0.76;
/** The mark's ring radius as a share of its quad's half-size. */
const MARK_AT = 0.68;

/** How the standing parts shrink over the release (e is 0 at the stop, 1 at the end): whole until late, gone by 0.9. */
const dying = keys([0, 1], [0.35, 0.8], [0.7, 0.35], [0.92, 0]);

/** One build for the full and the reduced-motion version; `calm` keeps the mark and its glow but no travelling ring or vapor. */
function make(fx: Fx<Params>, calm: boolean): void {
  const n = Math.max(1, Math.round(fx.p.ticks));
  const gap = PERIOD / n;
  // How long a pulse lingers, in seconds, never longer than the gap, so the next tick never meets the last one's tail.
  const tau = Math.min(fx.p.fadeTime, gap * 0.92);
  const M = fx.p.markSize;
  const P = fx.p.pulseSize;
  const heat = fx.p.heat;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const tilt = (fx.rand.next() - 0.5) * 0.7;
  // Unrecoloured, a curse is the sickly green of the meaning (`good`) and its hot highlight; given colours of its own
  // (the play or the part) each part takes its own role, so every colour of a list shows.
  const own = (part: string, role: Role): Role => (fx.recoloured(part) ? role : 'good');
  const hot: Role = fx.look.backdrop === 'light' ? 'good' : 'core';
  const markPaint = own('mark', 'primary');
  const spokePaint = own('mark', 'accent');
  const ringPaint: Role = fx.recoloured('ring') ? 'core' : hot;
  const ringPaint2 = own('ring', 'primary');
  const echoPaint = own('echo', 'secondary');
  const echoPaint2 = own('echo', 'primary');
  const glowPaint = own('glow', 'secondary');
  const glowPaint2 = own('glow', 'primary');
  const vaporPaint: readonly Role[] = fx.recoloured('vapor') ? ['accent', 'secondary'] : ['good', 'good'];

  // The mark's size, the ring that leaves it and the smaller ring it leaves behind, in units.
  const rMark = 0.34 * M;
  const rBig = 0.5 * M + 0.45 * P;
  const rEcho = 0.6 * rBig;
  const qMark = rMark / MARK_AT;
  const qRing = rBig / RING_AT;

  // Seconds since the last tick, for a layer's time u over one period.
  const since = (u: number): number => {
    const x = u * n;
    return (x - Math.floor(x + 1e-9)) * gap;
  };
  // Swells in over a breath at the tick (so the loop joins without a jump), then dies away half a fade later.
  const flash = (u: number): number => ease.smooth(clamp01(since(u) / (0.1 * tau))) * (1 - clamp01(since(u) / (0.5 * tau))) ** 2;
  // The travelling ring's age and the echo's age, each 0..1 while alive.
  const travel = (u: number): number => since(u) / (0.55 * tau);
  const echoAge = (u: number): number => (since(u) - 0.18 * tau) / (0.82 * tau);

  const dim = clamp01(0.3 + 0.35 * heat);

  // A soft pool of light under the mark, which a flat style has no paint for.
  if (soft) {
    fx.shape(glow, {
      name: 'glow', size: 1.5 * rBig, color: glowPaint, color2: glowPaint2, glow: 1,
      alpha: (u) => clamp01(heat * (0.1 + 0.34 * flash(u))), p: { radius: 1, power: 1.5 },
      close: { size: 1, alpha: (e) => 1 - ease.smooth(e) },
    });
  }

  // The mark itself: a ring with spokes and a hot dot, steady and a little dim, swelling and brightening on each tick.
  fx.shape(curseMark, {
    name: 'mark', size: (u) => qMark * (flat ? 0.84 + 0.12 * Math.min(1, heat) + 0.3 * flash(u) : 0.94 + 0.22 * flash(u)),
    rot: tilt, color: markPaint, color2: spokePaint, color3: hot, glow: 0.9,
    alpha: (u) => (flat ? 1 : clamp01(dim + 0.55 * flash(u))),
    p: {
      radius: MARK_AT, width: Math.max(0.12 * chunk * Math.sqrt(1 / M), pix ? 0.14 : 0), arms: Math.round(fx.p.arms),
      reach: 0.78, dot: 0.12 * Math.max(1, chunk * 0.7),
    },
    close: { size: dying },
  });

  if (!calm) {
    // The pulse leaving the mark: a bright ring that swells past the skin and thins away.
    const width = 0.09 * fx.p.ringWidth;
    if (flat) {
      fx.shape(solidRing, {
        name: 'ring', size: qRing, color: ringPaint, color2: ringPaint2,
        p: {
          radius: (u) => (rMark * 1.05 + (rBig - rMark * 1.05) * ease.outCubic(clamp01(travel(u)))) / qRing,
          width: (u) => (travel(u) < 1 ? (width * chunk * 1.4 * (1 - ease.in(clamp01(travel(u)))) * clamp01(travel(u) / 0.15)) / qRing : 0),
        },
        close: { size: dying },
      });
    } else {
      fx.shape(ring, {
        name: 'ring', size: qRing, color: ringPaint, color2: ringPaint2, glow: 0.9,
        alpha: (u) => (travel(u) < 1 ? 0.95 * (1 - clamp01(travel(u))) ** 1.2 * clamp01(travel(u) / 0.15) : 0),
        p: {
          radius: (u) => (rMark * 1.05 + (rBig - rMark * 1.05) * ease.outCubic(clamp01(travel(u)))) / qRing,
          width: (u) => (width * (1 - 0.7 * clamp01(travel(u)))) / qRing, bloom: 0.8,
        },
        close: { size: dying },
      });
    }

    // The smaller ring the pulse leaves behind: it draws in toward the mark and fades.
    const eWidth = 0.06 * fx.p.ringWidth;
    const eRadius = (u: number): number => (rEcho + (rBig * 0.86 - rEcho) * (1 - ease.outCubic(clamp01(echoAge(u))))) / qRing;
    if (flat) {
      fx.shape(solidRing, {
        name: 'echo', size: qRing, color: echoPaint, color2: echoPaint2,
        p: {
          radius: eRadius,
          width: (u) => (echoAge(u) > 0 && echoAge(u) < 1 ? (eWidth * chunk * 1.2 * (1 - ease.in(echoAge(u)))) / qRing : 0),
        },
        close: { size: dying },
      });
    } else {
      fx.shape(ring, {
        name: 'echo', size: qRing, color: echoPaint, color2: echoPaint2, glow: 0.7,
        alpha: (u) => (echoAge(u) > 0 && echoAge(u) < 1 ? 0.7 * (1 - clamp01(echoAge(u))) * clamp01(echoAge(u) / 0.15) : 0),
        p: { radius: eRadius, width: (eWidth * 1.2) / qRing, bloom: 0.6 },
        close: { size: dying },
      });
    }
  }

  // A faint curl of vapor lifts off the mark with each tick.
  const rise = fx.p.rise;
  const vapourSize = pix ? keys([0, 0.4], [0.3, 1], [0.8, 0.8], [1, 0]) : keys([0, 0.4], [0.3, 1], [1, 0.45]);
  for (let k = 0; k < n; k += 1) {
    fx.sprites({
      name: 'vapor', sprite: 'puff', at: k * gap, count: (calm ? fx.p.vapor * 0.5 : fx.p.vapor) * fx.intensity, emit: 0.1, life: [0.75, 1],
      from: { shape: 'disc', r: 0.45 * rMark, at: [0, 0.05] }, dir: UP, spread: 0.35, speed: [0.9 * rise, 1.5 * rise], gravity: -0.8 * rise, drag: 0.9,
      size: [0.1 * Math.sqrt(P), 0.18 * Math.sqrt(P)], sizeOver: vapourSize, alphaOver: pix ? undefined : fade(0.2, 0.6), alpha: soft ? 0.85 : 1,
      wobble: { amp: 0.16 * fx.p.curl, freq: 1.4 }, color: vaporPaint, glow: 0.5,
      close: { size: keys([0, 1], [0.35, 0]) },
    });
    fx.sound('pop', { at: k * gap, volume: 0.22, pitch: 0.6 });
  }

  fx.light({
    name: 'light', pos: [0, 0], color: fx.recoloured('light') ? 'primary' : 'good', radius: 2 + P, intensity: (u) => heat * (0.25 + 0.6 * flash(u)),
    close: { alpha: (e) => 1 - ease.smooth(e) },
  });
}

export default defineEffect({
  id: 'shadow.curses',
  title: 'Curse ticks',
  category: 'shadow',
  kind: 'glow',
  objects: [],
  use: 'A character is cursed or poisoned and takes damage in ticks. Play it on the afflicted skin and stop it when the curse wears off.',
  find: {
    en: ['curse', 'hex', 'poison ticks', 'damage over time', 'debuff mark', 'green mark', 'toxic pulse', 'dot'],
    zh: ['诅咒', '持续伤害', '中毒', '减益标记', '毒印'],
  },
  events: ['debuff.curse', 'debuff.poison'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 1.6,
  extentMax: 3.6,
  center: [0, 0.3],
  source: 'curses/green-ink-ticks',
  params: {
    ticks: { default: 1, min: 1, max: 3, about: 'Pulses each second, as a whole number so the loop has no jump.' },
    markSize: { default: 1, min: 0.6, max: 2, about: 'Size of the mark on the skin.' },
    pulseSize: { default: 1, min: 0.6, max: 2, about: 'How far each pulse ring and its vapor reach from the mark.' },
    fadeTime: { default: 0.55, min: 0.2, max: 0.9, about: 'Seconds each pulse takes to fade; a fast ticking shortens it to fit between ticks.' },
    vapor: { default: 5, min: 0, max: 8, about: 'Puffs of vapor lifted by each tick; 0 for none.' },
    rise: { default: 1, min: 0.5, max: 2, about: 'How high the vapor climbs.' },
    curl: { default: 1, min: 0.3, max: 2.5, about: 'How much the vapor curls from side to side.' },
    arms: { default: 3, min: 2, max: 6, about: 'Spokes inside the mark, as a whole number.' },
    heat: { default: 1, min: 0.3, max: 1.6, about: 'How brightly the mark glows between ticks, and its pool of light.' },
    ringWidth: { default: 1, min: 0.5, max: 2, about: 'Thickness of the pulse ring and the ring it leaves behind.' },
  },
  variants: {
    toxic: {
      about: 'A sickly poison: yellow-green ticks with plenty of vapor and a three-spoke mark.',
      colors: ['#a6e22e', '#5fbf1f', '#e8ff6a', '#f4ffb0'], params: { vapor: 8, curl: 1.8, heat: 1.3 },
    },
    hex: {
      about: 'A violet hex: a bigger mark with six spokes, ticking quicker, with little vapor.',
      colors: ['#9b4dff', '#5b1fc4', '#ff7be5', '#f2e0ff'], params: { markSize: 1.5, arms: 6, ticks: 2, vapor: 1 },
    },
    mini: {
      about: 'A small afflicted mark: a tiny dim sigil with no vapor, for crowds of enemies.',
      scale: 0.7, params: { markSize: 0.7, pulseSize: 0.7, vapor: 0, heat: 0.6 }, parts: { echo: { off: true } },
    },
    slow: {
      about: 'A lingering curse: slow ticking, rings that take long to fade and vapor rising high.',
      speed: 0.7, params: { fadeTime: 0.9, rise: 1.6, ringWidth: 1.5 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
