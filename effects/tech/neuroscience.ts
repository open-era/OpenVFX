import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Vec2, Vec3 } from '../../core/index.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';

/** Seconds the whole play takes, and when the fibre starts to carry the spike. */
const TOTAL = 3;
const START = 0.2;
/** Length of the layers that run the whole play (after START). */
const SPAN = TOTAL - START;
/** Seconds the spike needs for the fibre at speed 1. */
const TRAVEL = 1.6;

export default defineEffect({
  id: 'tech.neuroscience',
  title: 'Nerve spike',
  category: 'tech',
  kind: 'pathpulse',
  objects: [],
  use: 'A nerve signal for science scenes, skill trees, hacking or magic wiring: play it with the cell body on the left and the fibre running right, and let it end by itself.',
  find: {
    en: ['nerve spike', 'neuron firing', 'action potential', 'axon signal', 'nerve impulse', 'brain signal', 'synapse', 'refractory period', 'neural pulse', 'signal along a wire'],
    zh: ['神经脉冲', '神经元放电', '动作电位', '轴突', '神经信号', '大脑信号', '不应期'],
  },
  events: ['charge.release', 'ui.confirm'],
  timing: 'once',
  duration: TOTAL,
  extent: 3.9,
  extentMax: 6.4,
  source: 'neuroscience/spike-relay',
  params: {
    spikeSpeed: { default: 1, min: 0.7, max: 2, about: 'How fast the spike runs the fibre: 0.7 a slow crawl, 2 a quick flicker.' },
    fiberWidth: { default: 0.16, min: 0.08, max: 0.4, about: 'Thickness of the nerve fibre in units; the spike is drawn wider than it.' },
    refractoryGap: { default: 1, min: 0.4, max: 2.2, about: 'Length in units of the dark stretch behind the spike, where the membrane is spent and no second spike can enter.' },
    reach: { default: 5, min: 3, max: 7, about: 'Length of the fibre from the cell body to its far end, in units.' },
    curl: { default: 0.6, min: 0, max: 1.5, about: 'How much the fibre wanders from a straight line; 0 for a straight fibre.' },
    somaSize: { default: 0.5, min: 0.3, max: 1.0, about: 'Size of the cell body at the start of the fibre.' },
    dendrites: { default: 7, min: 3, max: 12, about: 'Branches reaching from the cell body. Rounded to a whole number.' },
    spikeSize: { default: 1, min: 0.5, max: 1.6, about: 'Size of the bright head of the spike and the length of its tail.' },
    beads: { default: 6, min: 0, max: 14, about: 'Small nodes along the fibre; 0 for none.' },
    sparks: { default: 14, min: 0, max: 30, about: 'Sparks thrown off where the spike leaves the cell and where it arrives; 0 for none.' },
  },
  variants: {
    venom: {
      about: 'A toxic signal: a thick green fibre, a slow spike and a long dead stretch behind it.',
      colors: ['#7bd32a', '#1f5a14', '#d4ff4a', '#f2ffd0'], params: { fiberWidth: 0.34, spikeSpeed: 0.75, refractoryGap: 2.1, curl: 1.1 },
    },
    flash: {
      about: 'A fast bright electric flicker down a thin fibre, with a short dead stretch.',
      colors: ['#3cc8ff', '#1a4fd0', '#a8f0ff', '#ffffff'], params: { spikeSpeed: 2, fiberWidth: 0.09, refractoryGap: 0.45, spikeSize: 1.4, sparks: 26 },
    },
    tangle: {
      about: 'A crowded cell: a big body with many branches and a fibre that winds about.',
      params: { somaSize: 1.0, dendrites: 12, curl: 1.5, beads: 12 },
    },
    tubePulse: {
      about: 'A cyan pulse glides along a violet tube and fades at the far end.',
      colors: ['#295ee0', '#382785', '#00c7f5', '#41fffc'],
      params: { fiberWidth: 0.4, reach: 5.6, curl: 1.15, spikeSpeed: 0.72, spikeSize: 1, beads: 0, sparks: 0 },
      parts: {
        soma: { off: true }, refractory: { off: true },
        fiber: { size: 1.6, colors: ['#6743d4', '#382584', '#8a60f4'] },
        spike: { size: 0.85 },
      },
    },
    dormant: {
      about: 'A weak, sleepy signal: a faint small spike on a plain straight fibre with no sparks or nodes.',
      colors: ['#8a7fb8', '#3a3566', '#b8c4ff', '#e8ecff'], params: { spikeSize: 0.55, curl: 0, sparks: 0, beads: 0, spikeSpeed: 0.7 }, parts: { glow: { off: true } },
    },
  },
  build(fx) {
    const L = fx.p.reach;
    const n = fx.intensity;
    const flat = fx.look.solid > 0;
    const T = TRAVEL / fx.p.spikeSpeed;
    const sz = fx.p.spikeSize;
    const w = fx.p.fiberWidth;
    const R = fx.p.somaSize;
    // The fibre starts beside the cell body and ends at the far side.
    const x0 = -L / 2 + 0.2;
    const somaX = x0 - 0.15 - 0.55 * R;
    // Where the fibre is at s (0 at the cell body, 1 at the far end), bowing in depth as well as height.
    const zTwist = (fx.rand.next() - 0.5) * 0.6;
    const at = (s: number): Vec2 => [x0 + (L - 0.2) * s, 0.5 * fx.p.curl * Math.sin(s * 5.2 + 0.6) * Math.sin(s * Math.PI * 0.9) * (0.3 + 0.7 * s)];
    const zAt = (s: number): number => 0.95 * fx.p.curl * Math.sin(s * Math.PI) * Math.sin(s * 3.8 + 0.5 + zTwist);
    const at3 = (s: number): Vec3 => {
      const [x, y] = at(s);
      return [x, y, zAt(s)];
    };
    const fibreLength = L - 0.2;
    // The spike's place along the fibre at seconds t into the play, 0 before it leaves and 1 once it has arrived.
    const run = (t: number): number => Math.max(0, Math.min(1, (t - 0.1) / T));
    const t0 = (u: number): number => u * SPAN;
    const tail = (0.5 * sz + 0.4) / fibreLength;
    const lag = tail * T;
    const gap = fx.p.refractoryGap / fibreLength;
    const arrive = START + 0.1 + T;
    // Everything on the fibre gets thin and gone before the play ends.
    const closeUp = (u: number): number => 1 - ease.in(Math.max(0, Math.min(1, (u - 0.86) / 0.14)));

    // The cell body: upright dendrites turning in perspective around the glowing round nucleus.
    const spikes = Math.round(fx.p.dendrites);
    const seedSpin = (fx.rand.next() - 0.5) * 0.25;
    const somaScale = (u: number): number => closeUp(u) * ease.out(Math.min(1, u / 0.05));
    fx.shape(burst, {
      name: 'soma', pos: [somaX, 0, 0], facing: 'upright', rot: seedSpin, size: (u) => 1.9 * R * somaScale(u), color: 'secondary', color2: 'primary', glow: 0.3,
      alpha: 1, p: { radius: 0.92, spikes, sharp: 2.2, inner: 0.35, jitter: 0.45 },
    });
    fx.shape(disc, {
      name: 'soma', pos: [somaX, 0, 0], size: (u) => 0.95 * R * somaScale(u), color: 'primary', color2: 'accent', glow: 0.5,
      p: { radius: 0.8, hole: -1 },
    });

    // The fibre draws itself out of the cell body, stays, then thins away.
    fx.ribbon({
      name: 'fiber', at: START, dur: SPAN, path: (s) => at3(s), head: (u) => ease.out(Math.min(1, u / 0.06)), tail: 0,
      width: (u) => w * closeUp(u), color: ['secondary', 'primary', 'accent'], alpha: fade(0.02, 0.1), glow: 0.8, segments: 40,
    });

    // The dead stretch: the membrane right behind the spike is spent, darkest next to it, mending toward the cell.
    fx.ribbon({
      name: 'refractory', at: START, dur: SPAN,
      path: (s) => at3(s),
      head: (u) => run(t0(u) - lag * 0.8), tail: (u) => run(t0(u) - lag - gap * T),
      width: (u) => w * 1.9 * closeUp(u), color: fx.recoloured('refractory') ? ['secondary', 'secondary'] : ['secondary', 'dark'], alpha: 0.85, glow: 0, segments: 40,
    });

    // The spike: a bright comet, then its hot head riding the fibre. Both are ribbons and shapes, so a wind never
    // blows them off the fibre.
    fx.ribbon({
      name: 'spike', at: START, dur: SPAN, path: (s) => at3(s),
      head: (u) => run(t0(u)), tail: (u) => run(t0(u) - lag),
      width: (u) => w * 2.2 * Math.sqrt(sz) * closeUp(u), color: ['secondary', 'primary', 'core'], alpha: fade(0.01, 0.1), glow: 1, segments: 40,
    });
    fx.shape(disc, {
      name: 'spike', at: START, dur: SPAN, pos: (u) => at3(run(t0(u))),
      size: (u) => {
        const t = t0(u) + START;
        return 0.42 * sz * (1 - ease.in(Math.max(0, Math.min(1, (t - arrive) / 0.25))));
      },
      color: 'accent', color2: 'core', glow: 1, p: { radius: 0.55, hole: -1, bloom: 0.5 },
    });
    if (!flat) {
      fx.shape(glow, {
        name: 'glow', at: START, dur: SPAN, pos: (u) => at3(run(t0(u))), size: (u) => 1.0 * sz * closeUp(u), color: 'accent', color2: 'core', glow: 1,
        alpha: (u) => 0.55 * (1 - ease.in(Math.max(0, Math.min(1, (t0(u) + START - arrive) / 0.3)))), p: { power: 1.7 },
      });
    }

    // Small nodes spaced along the fibre, lifted to its 3D depth in spatial views.
    if (fx.p.beads > 0) {
      fx.sprites({
        name: 'beads', sprite: 'mote', at: START + 0.1, count: fx.p.beads, emit: 0, life: [SPAN - 0.5, SPAN - 0.5],
        from: { shape: 'line', from: at(0.08), to: at(0.98) }, speed: 0, size: [0.07, 0.07],
        depthOffset: (p) => zAt(Math.max(0, Math.min(1, (p.x - x0) / fibreLength))),
        sizeOver: keys([0, 0], [0.04, 1], [0.84, 1], [1, 0]), color: 'accent', glow: 0.6,
      });
    }

    // Where the spike leaves the cell and where it lands, fanned out in depth in spatial views.
    const spark = (when: number, from: Vec2, count: number, name: string): void => {
      if (fx.p.sparks <= 0) return;
      fx.sprites({
        name: 'sparks', sprite: 'spark', at: when, count: Math.max(1, Math.round(count * n)), emit: 0.04, life: [0.25, 0.5],
        from: { shape: 'disc', r: 0.1, at: from }, speed: [1.2, 3.2], drag: 3, gravity: 1.2,
        depthOffset: (p) => (p.r[3] - 0.5) * 1.5 * Math.min(1, p.u * 1.4),
        size: [0.04, 0.08], aspect: [1.5, 3], sizeOver: keys([0, 1], [0.6, 1], [1, 0]), color: ['accent', 'core', 'primary'], glow: 1,
      });
      void name;
    };
    spark(START + 0.08, at(0), fx.p.sparks * 0.4, 'launch');
    spark(arrive, at(1), fx.p.sparks, 'landing');

    fx.light({ name: 'glow', at: START, dur: SPAN, pos: (() => at(0.5))(), color: 'primary', intensity: (u) => 0.5 * closeUp(u), radius: 0.6 * L });

    fx.sound('zap', { at: START + 0.05, volume: 0.3 });
    fx.sound('pop', { at: arrive, volume: 0.3 });
  },
});
