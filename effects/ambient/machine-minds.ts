import { bump, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import { netNodes, netSparks, netWires } from '../../shapes/ambient-network.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';

// Seconds in all. The spark leaves at LAUNCH, crosses in `travel` seconds and the network cools and fades after.
const DURATION = 3.6;
const LAUNCH = 0.4;
// Half the width of the network, in units: the output node sits here, on the right.
const HALF = 2.7;
// Half-size of the quad every part is drawn in; the three network shapes share it so they stay in step.
const QUAD: readonly [number, number] = [3.5, 2.2];

export default defineEffect({
  id: 'ambient.machine-minds',
  title: 'Machine minds',
  category: 'ambient',
  use: 'An AI or machine mind at work: a pixel is fed into a network, a spark runs its layers and the output flashes green. Centre it where the network should hang.',
  find: {
    en: ['neural network', 'machine mind', 'AI thinking', 'ai', 'artificial intelligence', 'nodes and wires', 'signal through layers', 'inference', 'brain circuit', 'deep learning', 'data flow', 'computing'],
    zh: ['神经网络', '人工智能', '机器思考', '节点连线', '信号传播', '深度学习', '数据流'],
  },
  events: ['ui.confirm', 'ui.ready', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 3.6,
  params: {
    layers: { default: 3, min: 2, max: 6, about: 'Hidden layers between the input pixel and the output node. Rounded to a whole number.' },
    rows: { default: 4, min: 2, max: 7, about: 'Nodes in each hidden layer. Rounded to a whole number.' },
    sparkSpeed: { default: 1, min: 0.6, max: 2.2, about: 'How fast the spark crosses the network: 0.6 is a slow crossing of two seconds, 2.2 a flick.' },
    afterglow: { default: 1, min: 0.3, max: 3, about: 'How long nodes and wires keep glowing after the spark has passed: 0.3 snaps dark, 3 leaves a trail of light.' },
    nodeSize: { default: 1, min: 0.5, max: 1.7, about: 'Size of the nodes and the sparks.' },
    wireWidth: { default: 1, min: 0.5, max: 2.5, about: 'Thickness of the wires: 0.5 hairlines, 2.5 cables.' },
    scatter: { default: 0.3, min: 0, max: 1, about: 'How far nodes stray from a tidy grid; 0 for a perfect grid, 1 for a loose cloud.' },
    variety: { default: 0.5, min: 0, max: 1, about: 'How unevenly the nodes fire: 0 lights every node fully, 1 gives each its own strength.' },
    shower: { default: 14, min: 0, max: 40, about: 'Sparks thrown out when the output node flashes; 0 for none.' },
    flash: { default: 1, min: 0.6, max: 1.6, about: 'Size of the flash at the output node.' },
  },
  variants: {
    deep: {
      about: 'A deep network: many layers of tightly packed nodes with a quick spark and a long afterglow.',
      params: { layers: 6, rows: 6, sparkSpeed: 1.5, afterglow: 2, nodeSize: 0.7 },
    },
    tiny: {
      about: 'A tiny two-layer net: a few big nodes and a slow, clear spark, for a small gadget.',
      params: { layers: 2, rows: 3, sparkSpeed: 0.8, nodeSize: 1.5, wireWidth: 1.5, shower: 6 },
    },
    glitch: {
      about: 'A glitching mind: a loose cloud of nodes lit unevenly in red and gold, with a fast, jittery spark and no shower.',
      colors: ['#ff3b3b', '#ffb02e', '#fff2c4'], params: { scatter: 1, variety: 1, sparkSpeed: 2, afterglow: 0.4, shower: 0 },
    },
    cold: {
      about: 'A calm cold mind: a tidy grid of ice-blue nodes that glow long after the spark and flash softly at the end.',
      colors: ['#58b8ff', '#2a5bd7', '#c9f0ff'], params: { scatter: 0, variety: 0, afterglow: 2.6, sparkSpeed: 0.7, flash: 0.8, shower: 4 },
    },
  },
  build(fx) {
    const layers = Math.round(fx.p.layers);
    const cols = layers + 2;
    const rows = Math.round(fx.p.rows);
    const travel = 1.2 / fx.p.sparkSpeed;
    const arrive = LAUNCH + travel;
    // The front, in columns: -1 .. 0 before the launch, then one column per travel / (cols - 1) seconds. It keeps
    // counting after it reaches the output, so nodes go on cooling at the same rate.
    const front = (u: number): number => ((u * DURATION - LAUNCH) / travel) * (cols - 1);
    // Cooling per column behind the front, as the glow lasts 0.8 / afterglow columns.
    const decay = 0.8 / fx.p.afterglow;
    // The input pixel charges before the launch, then hands over to the front.
    const charge = (u: number): number => {
      const t = u * DURATION;
      if (t < LAUNCH) return ease.outCubic(Math.max(0, (t - 0.05) / (LAUNCH - 0.05)));
      return Math.max(0, 1 - (t - LAUNCH) * 8);
    };
    // The network comes up in a moment and goes out by size or thickness in flat themes, by light in soft ones.
    const fadeStart = Math.min(arrive + 0.5 + 0.3 * fx.p.afterglow, DURATION - 0.75);
    const shown = keys([0, 0], [0.2 / DURATION, 1], [fadeStart / DURATION, 1], [(DURATION - 0.2) / DURATION, 0]);
    const chunk = Math.sqrt(fx.look.chunk);
    const soft = fx.look.edge > 0.2;
    const s = fx.p.nodeSize;
    const net = {
      cols, rows, decay, jit: fx.p.scatter, var: fx.p.variety, half: HALF, gap: 0.5,
      node: 0.16 * s * chunk, wire: fx.look.theme.pixel > 0 ? 0.04 * fx.p.wireWidth ** 2 : Math.max(0.03 * fx.p.wireWidth * (soft ? 1 : chunk), soft ? 0 : 0.06), front,
    };

    // Multi-plane 3D holographic network: deeper shadow mesh behind the main wires, raised nodes and forward sparks.
    fx.shape(netWires, {
      name: 'wires', pos: [0, 0, -0.82], facing: 'upright', size: QUAD,
      color: 'secondary', color2: 'secondary', color3: 'primary', glow: 0.4,
      alpha: soft ? u => shown(u) * 0.45 : shown, p: { ...net, charge },
    });
    fx.shape(netNodes, {
      name: 'nodes', pos: [0, 0, -0.62], facing: 'upright', size: QUAD,
      color: 'secondary', color2: 'secondary', color3: 'primary', glow: 0.4,
      alpha: soft ? u => shown(u) * 0.5 : shown, p: { ...net, charge },
    });
    fx.shape(netWires, {
      name: 'wires', pos: [0, 0, -0.26], facing: 'upright', size: QUAD,
      color: 'accent', color2: 'secondary', color3: 'primary', glow: 0.8, alpha: shown,
      p: { ...net, charge },
    });
    fx.shape(netNodes, {
      name: 'nodes', pos: [0, 0, 0.06], facing: 'upright', size: QUAD,
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0.8, alpha: shown,
      p: { ...net, charge },
    });
    // One bright dot on every wire the front is crossing, hovering forward of the nodes.
    fx.shape(netSparks, {
      name: 'sparks', at: LAUNCH, dur: travel + 0.05, pos: [0, 0, 0.26], facing: 'upright', size: QUAD,
      color: 'core', color2: 'accent', color3: 'primary', glow: 1,
      p: { ...net, front: (u: number): number => (u * (travel + 0.05) / travel) * (cols - 1), charge: 0, head: 0.12 * s * chunk },
    });

    // The output node flashes green (the colour a game gives the play, if it gives one).
    const F = fx.p.flash;
    const out: readonly [number, number] = [HALF, 0];
    fx.shape(glow, {
      name: 'output', at: arrive, dur: 0.7, pos: [HALF, 0, 0.12], size: ramp(0.7 * F, 1.2 * F, ease.outCubic), color: 'good', color2: 'core',
      alpha: keys([0, 0], [0.12, 0.8], [1, 0]), glow: 1, p: { power: 1.5 },
    });
    fx.shape(ring, {
      name: 'output', at: arrive, dur: 0.5, pos: [HALF, 0, 0.18], facing: 'upright', size: 0.8 * F, color: 'good', color2: 'core', alpha: fall(0.3, ease.out), glow: 0.8,
      p: { radius: ramp(0.2, 0.95, ease.outCubic), width: ramp(0.18, 0.03, ease.out) },
    });
    fx.shape(burst, {
      name: 'output', at: arrive, dur: 0.3, pos: [HALF, 0, 0.24], size: ramp(0.3 * F, 0.55 * F, ease.outExpo), rot: fx.rand.angle(), color: 'good', color2: 'core',
      alpha: fall(0.4), glow: 0.9, p: { spikes: 8, sharp: 1.8, inner: ramp(0.4, 0.12), jitter: 0.4 },
    });

    // A 3D shower of sparks bursting off the output node.
    fx.sprites({
      name: 'shower', sprite: 'spark', at: arrive, count: fx.p.shower * fx.intensity, emit: 0.05, life: [0.3, 0.6],
      from: { shape: 'disc', r: 0.1, at: out }, depthOffset: p => 0.12 + (p.r[3] - 0.5) * 1.4,
      speed: [1, 2.6], drag: 3.5, size: [0.05, 0.09], aspect: [2, 3.5],
      sizeOver: fall(0.4), alphaOver: fall(0.4), color: ['good', 'core', 'good'], glow: 1,
    });
    fx.light({ name: 'output', at: arrive, dur: 0.7, pos: out, color: 'good', radius: 3.5, intensity: bump(0.2) });

    fx.sound('zap', { volume: 0.3, at: LAUNCH });
    fx.sound('sparkle', { at: arrive, volume: 0.8 });
  },
});
