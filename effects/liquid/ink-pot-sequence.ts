import { clamp01, defineEffect, ease, keys, TAU, type Fx } from '../../core/index.ts';
import { inkPot, inkSpark, inkWell } from '../../shapes/ink-pot.ts';

type Param = 'count' | 'spacing' | 'size' | 'fill' | 'sweep' | 'change' | 'swirl' | 'ripple' | 'drops' | 'sparkle';

const DURATION = 3;
// Each pot turns one colour step a second: three steps a loop, so its palette cycle closes on the seam.
const STEP = DURATION / 3;
const RIPPLE = 0.5;

function paint(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const n = Math.max(1, Math.round(p.count));
  const s = p.size * (calm ? 0.97 : 1);
  const y0 = 0.74 * s - 0.62;
  const mouthY = y0 + 0.34 * s;
  const unit = Math.min(1.3, Math.sqrt(fx.intensity));
  const swirl = calm ? 0 : p.swirl;
  const change = calm ? Math.max(p.change, 0.46) : p.change;
  const drops = calm ? 0 : Math.round(p.drops * fx.intensity);
  const sweepSpan = p.sweep * STEP;
  const closeSize = keys([0, 1], [0.08, 1.03], [0.55, 0], [1, 0]);
  const sparkCurve = keys([0, 0], [0.055, 0.55], [0.13, 1], [0.34, 0], [1, 0]);

  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * p.spacing;
    // When this pot next turns: evenly spread across `sweep` of a colour beat.
    const t0 = (i / n) * sweepSpan;
    const twist = fx.rand.range(0, TAU);
    const rot0 = fx.rand.range(-0.8, 0.8);

    const phaseAt = (u: number): number => {
      const t = u * DURATION;
      const phi = (t - t0) / STEP;
      const fl = Math.floor(phi);
      const frac = phi - fl;
      const k = ease.inOut(clamp01(frac / change));
      const h = fl + k;
      return ((h % 3) + 3) % 3;
    };
    const churnAt = (u: number): number => {
      const t = u * DURATION;
      const phi = (t - t0) / STEP;
      const frac = phi - Math.floor(phi);
      const k = ease.inOut(clamp01(frac / change));
      return Math.sin(Math.PI * k);
    };
    const waves = (u: number): [number, number] => {
      const t = u * DURATION;
      const local = ((t - t0) % STEP + STEP) % STEP;
      const w1 = clamp01(local / RIPPLE);
      const later = local - 0.11;
      return [w1, later < 0 ? -1 : clamp01(later / RIPPLE)];
    };
    const wave1At = (u: number): number => waves(u)[0];
    const wave2At = (u: number): number => waves(u)[1];

    fx.shape(inkPot, {
      name: 'pots',
      pos: [x, y0],
      size: s,
      close: { size: closeSize },
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      glow: 0,
      p: { glint: churnAt },
    });

    fx.shape(inkWell, {
      name: 'ink',
      pos: [x, y0],
      size: s,
      close: { size: closeSize },
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0.22,
      p: { phase: phaseAt, churn: churnAt, fill: p.fill, swirl, twist, wave: wave1At, wave2: wave2At, ripple: p.ripple },
    });

    fx.shape(inkSpark, {
      name: 'glints',
      at: t0 + 0.02,
      dur: STEP,
      pos: [x, y0 + 0.74 * s],
      size: (u: number) => 0.68 * s * p.sparkle * unit * sparkCurve(u),
      rot: calm ? 0 : keys([0, rot0 - 0.35], [1, rot0 + 0.35]),
      close: { size: keys([0, 1], [0.65, 0], [1, 0]) },
      color: 'accent',
      color2: 'core',
      glow: 0.55,
    });

    if (drops > 0) {
      fx.sprites({
        name: 'droplets',
        at: t0,
        dur: STEP,
        sprite: 'mote',
        count: drops,
        life: [0.26, 0.42],
        from: { shape: 'disc', at: [x, mouthY], r: 0.26 * p.fill * s },
        dir: Math.PI / 2,
        spread: 1.45,
        speed: [0.8 * unit, 1.9 * unit],
        gravity: 8,
        drag: 1.1,
        size: [0.04 * unit, 0.085 * unit],
        aspect: [1.1, 1.9],
        rot: 'velocity',
        color: ['core', 'primary', 'secondary'],
        alphaOver: keys([0, 1], [0.5, 1], [0.88, 0], [1, 0]),
        glow: 0.3,
        close: { size: keys([0, 1], [0.65, 0], [1, 0]) },
      });
    }
  }

  fx.sound('sparkle', { loop: true, volume: 0.12 });
}

export default defineEffect({
  id: 'liquid.ink-pot-sequence',
  title: 'Ink pots changing colour in sequence',
  category: 'liquid',
  use: 'Line the row along an alchemy shelf or workbench to show a row of ink pots changing colour one pot after another.',
  find: {
    en: ['ink pots changing color sequentially', 'ink pots changing hue in turn', 'row of ink wells cycling colour', 'alchemy ink jars colour wave', 'pots hue shift sequence'],
    zh: ['墨罐依次变色', '墨水瓶逐个换色', '染料罐颜色依次变化', '墨罐颜色波浪'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: DURATION,
  release: 0.55,
  extent: 2.85,
  extentMax: 3.55,
  kind: 'wave',
  objects: ['pots'],
  params: {
    count: { default: 4, min: 2, max: 4, about: 'Number of ink pots in the row.' },
    spacing: { default: 1.34, min: 1.12, max: 1.72, about: 'Distance between the centres of neighbouring pots.' },
    size: { default: 0.8, min: 0.64, max: 0.96, about: 'Size of each ink pot.' },
    fill: { default: 0.86, min: 0.42, max: 1, about: 'How full each pot is, as a share of its mouth.' },
    sweep: { default: 1, min: 0.35, max: 1, about: 'Share of each colour beat the wave takes to cross the row.' },
    change: { default: 0.38, min: 0.16, max: 0.66, about: 'Seconds each ink pool takes to turn to its next colour.' },
    swirl: { default: 0.75, min: 0, max: 1, about: 'Strength of the swirl and sheen in the ink as it turns, 0 for still ink.' },
    ripple: { default: 0.92, min: 0.45, max: 1, about: 'Reach of the ripple rings across the ink pool.' },
    drops: { default: 4, min: 0, max: 8, about: 'Ink droplets flung up at each colour change, 0 for none.' },
    sparkle: { default: 1, min: 0.5, max: 1.35, about: 'Size of the glint that pops above each pot as it turns.' },
  },
  variants: {
    rapid: {
      about: 'Fast, churning colour changes with a splash of ink at every pot.',
      params: { sweep: 0.42, change: 0.17, swirl: 1, drops: 8, ripple: 1, sparkle: 1.2, fill: 0.95 },
    },
    calm: {
      about: 'Slow, gentle colour turns with still ink and no droplets, for a quiet shelf.',
      speed: 0.8,
      params: { sweep: 0.85, change: 0.64, swirl: 0.1, drops: 0, fill: 0.55, ripple: 0.55, sparkle: 0.65 },
    },
    jade: {
      about: 'Three big, full jade-green ink pots with a broad ripple and extra droplets.',
      colors: ['#19d98a', '#0b7d62', '#b7f26b'],
      params: { count: 3, spacing: 1.66, size: 0.94, fill: 1, ripple: 1, drops: 6, sweep: 0.78 },
    },
    indigo: {
      about: 'Four small indigo pots that turn quickly in a tight, glinting row.',
      colors: ['#6a86ff', '#2c1fa8', '#c77bff'],
      params: { count: 4, spacing: 1.16, size: 0.68, fill: 0.72, sweep: 0.9, change: 0.24, swirl: 0.85, drops: 2 },
    },
  },
  build(fx) { paint(fx, false); },
  reduced(fx) { paint(fx, true); },
});
