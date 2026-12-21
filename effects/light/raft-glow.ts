import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { raftGlow, raftUpright } from '../../shapes/raft-glow.ts';

type Controls =
  | 'span' | 'beam' | 'mast' | 'thickness' | 'halo' | 'pulse' | 'traceSpeed'
  | 'wobble' | 'pool' | 'motes' | 'rise';

/** One shared builder for the full and reduced-motion plays. */
function buildRaft(fx: Fx<Controls>, calm: boolean): void {
  const { span, beam, mast, thickness, halo, pulse, traceSpeed, wobble, pool, motes, rise } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const phase = fx.rand.next() * TAU;
  const sweepStart = fx.rand.next() * TAU;
  const waveOff = fx.rand.next();

  const sp = span * k;
  const bm = beam * k;
  const mh = mast * k;
  const th = thickness * k;
  const hl = halo * k;
  const pl = pool * k;

  // One square-in-height quad for all three passes, with room around the deck for the halo and the pool.
  const margin = Math.max(hl * 1.35, pl * 1.08, 0.1) + 0.04;
  const qw = sp + margin;
  const qh = bm + margin;
  const lenQ = sp / qh;
  const depQ = bm / qh;
  const thickQ = th * 0.5 / qh;
  const haloQ = hl / qh;
  const poolQ = pl / qh;
  const wobQ = wobble * 0.55;
  const laps = Math.max(1, Math.round(traceSpeed));

  const waveT = (u: number): number => {
    const t = (u + waveOff) % 1;
    return t < 0 ? t + 1 : t;
  };
  const gain = (u: number): number => 1 + pulse * (calm ? 0.22 : 0.52) * Math.sin(TAU * u + phase);
  const sweep = (u: number): number => (calm ? sweepStart : sweepStart + TAU * laps * u);
  // The glow collapses inward over the release, in every theme.
  const closeSize = keys([0, 1], [0.34, 0.97], [0.72, 0.42], [0.9, 0], [1, 0]);
  const deck = { len: lenQ, dep: depQ, wob: wobQ, thick: thickQ, haloR: haloQ, gain, sweep, pool: poolQ, motion: calm ? 0 : 1 };

  // 1. Warm pool of reflected light on the water around the raft.
  fx.shape(raftGlow, {
    name: 'waterGlow', space: 'ground', size: [qw, qh],
    color: 'primary', color2: 'accent', color3: 'core',
    glow: soft ? 0.42 : 0,
    p: {
      ...deck, pass: 2,
      waveR: (u: number) => 0.02 + 0.62 * poolQ * waveT(u),
      waveW: 0.026,
      waveA: (u: number) => Math.sin(Math.PI * waveT(u)) * (calm ? 0.6 : 1),
    },
    close: { size: closeSize },
  });

  // 2. The dark raft deck lying on the water: five lashed logs darkened to a silhouette.
  fx.shape(raftGlow, {
    name: 'raft', space: 'ground', size: [qw, qh],
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: soft ? 0.1 : 0,
    p: { ...deck, pass: 0 },
    close: { size: closeSize },
  });

  // 3. Upright solids standing on the deck in space: a mooring post, a short bollard and a lashed crate.
  const up = {
    name: 'raft', color: 'secondary' as const, color2: 'secondary' as const, color3: 'accent' as const,
    rim: 0.95, emissive: soft ? 0.2 : 0.08, count: 1, variation: 0, close: { size: closeSize },
  };
  const standIn = (round: number, halfW: number, halfH: number, at: [number, number]) => ({
    shape: raftUpright,
    spec: {
      pos: at, size: [halfW, halfH] as [number, number],
      color: 'secondary' as const, color2: 'secondary' as const, color3: 'accent' as const,
      glow: soft ? 0.5 : 0, p: { round, thick: 0.055, haloR: 0.12, gain }, close: { size: closeSize },
    },
  });

  const mastX = -0.38 * sp;
  fx.mesh({ ...up, geometry: 'column', pos: [mastX, 0, 0], size: mh,
    fallback: standIn(0.85, 0.333 * mh, 0.532 * mh, [mastX, 0.5 * mh]) });

  const bollardX = 0.5 * sp;
  const bollardH = 0.46 * mh;
  const bollardAway = 0.08 * bm;
  fx.mesh({ ...up, geometry: 'column', pos: [bollardX, bollardAway, 0], size: bollardH,
    fallback: standIn(0.9, 0.333 * bollardH, 0.532 * bollardH, [bollardX, 0.5 * bollardH]) });

  const cargoX = 0.06 * sp;
  const cargoR = 0.32 * bm;
  const cargoAway = -0.16 * bm;
  fx.mesh({ ...up, geometry: 'dome', pos: [cargoX, cargoAway, 0], size: cargoR,
    fallback: standIn(0.92, 0.394 * cargoR, 0.138 * cargoR, [cargoX, 0.13 * cargoR]) });

  // 4. The sustained soft glow tracing the raft's edges, drawn over the deck.
  fx.shape(raftGlow, {
    name: 'outline', space: 'ground', size: [qw, qh],
    color: 'accent', color2: 'core', color3: 'primary',
    glow: soft ? 0.42 : 0.08,
    p: { ...deck, pass: 1 },
    close: { size: closeSize },
  });

  // 5. Warm light cast around the raft for hosts that have scene lighting.
  fx.light({
    name: 'outline', pos: [0, 0.42 * k], color: 'accent', radius: 2.5 * k,
    intensity: (u: number) => (0.3 + 0.26 * pulse * Math.sin(TAU * u + phase)) * (calm ? 0.8 : 1),
    close: { alpha: keys([0, 1], [0.65, 0]) },
  });

  // 6. Slow warm motes lifting off the raft and drifting above the water in space.
  fx.field({
    name: 'motes', sprite: 'mote',
    rate: Math.max(1, motes) * fx.intensity * (calm ? 0.6 : 1),
    life: [0.75, 1.5],
    from3d: { shape: 'box', at: [0, 0.42 * k, 0], w: sp * 1.7, h: 0.45 * k, d: bm * 1.5 },
    from: { shape: 'box', at: [0, 0.55 * k], w: sp * 1.7, h: 1.0 * k },
    dir: Math.PI / 2, spread: 0.95, tilt: 0.28,
    speed: [0.08 * rise, 0.3 * rise],
    gravity: -0.22 * rise, gravityZ: 0.02, drag: 0.5, dragZ: 0.5,
    size: [0.05 * k, 0.088 * k],
    sizeOver: keys([0, 0.22], [0.22, 1], [0.68, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.14, 1], [0.72, 0.8], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.85,
    flow: { strength: 0.14, scale: 0.5, scroll: 0.8, z: 0.06 },
  });

  fx.sound('hum', { loop: true, volume: 0.16, pitch: 0.76 });
  fx.sound('shimmer', { when: 'stop', volume: 0.2, pitch: 0.88 });
}

export default defineEffect({
  id: 'light.raft-glow',
  title: 'Sunset raft outline glow',
  category: 'light',
  use: 'Place at the waterline of a raft resting idle in a lake or harbour at dusk so its dark silhouette carries a soft, slowly breathing glow along its edges.',
  find: {
    en: ['idle raft outline glowing softly', 'sunset raft silhouette glow', 'glowing raft rim light', 'soft outline on a floating raft', 'quiet raft drifting at dusk'],
    zh: ['夕阳木筏轮廓泛着柔光', '木筏剪影边缘发光', '静态木筏柔光描边', '黄昏木筏微光'],
  },
  events: ['ambient.fireflies', 'weather.fog'],
  timing: 'loop', duration: 3, release: 0.68,
  extent: 1.97, extentMax: 2.7, center: [0, 0.15],
  kind: 'rim', objects: ['raft'], elemental: true,
  params: {
    span: { default: 1.3, min: 0.95, max: 1.7, about: 'Half the length of the raft deck in units.' },
    beam: { default: 0.68, min: 0.52, max: 0.86, about: 'Half the depth of the raft deck in units.' },
    mast: { default: 1.18, min: 0.8, max: 1.55, about: 'Height of the mooring post standing on the deck.' },
    thickness: { default: 0.075, min: 0.048, max: 0.115, about: 'Thickness of the glowing rim tracing the raft edges.' },
    halo: { default: 0.2, min: 0.12, max: 0.36, about: 'Reach of the soft glow around the rim.' },
    pulse: { default: 0.38, min: 0, max: 0.85, about: 'Depth of the slow breath in the light; 0 holds it steady.' },
    traceSpeed: { default: 1, min: 1, max: 3, about: 'Whole laps the bright glint travels round the rim in one breath, 1 to 3.' },
    wobble: { default: 0.5, min: 0, max: 1, about: 'Irregularity of the log ends along the deck; 0 for a tidy outline.' },
    pool: { default: 0.56, min: 0.3, max: 0.82, about: 'Reach of the warm reflection on the water around the raft.' },
    motes: { default: 10, min: 3, max: 24, about: 'Warm motes lifting off the raft each second.' },
    rise: { default: 0.85, min: 0.3, max: 1.5, about: 'How quickly the motes lift and drift upward.' },
  },
  variants: {
    emberDusk: {
      about: 'A heavier amber ember rim breathes deeply around a slow raft at dusk.',
      colors: ['#ff8a3c', '#5a2036', '#ffd479', '#fff3d6'],
      speed: 0.85,
      params: { thickness: 0.102, halo: 0.36, pulse: 0.66, traceSpeed: 1, motes: 16, rise: 1.1 },
    },
    moonTide: {
      about: 'A pale cool-blue outline holds a thin rim with sparse moonlit motes.',
      colors: ['#9fd8ff', '#1d2f5e', '#cdeeff', '#ffffff'],
      speed: 1.08,
      params: { thickness: 0.054, halo: 0.2, pulse: 0.22, traceSpeed: 2, motes: 5, rise: 0.5, pool: 0.42 },
    },
    tallMast: {
      about: 'A compact barge carries a tall mast while a quick glint chases round its rim.',
      colors: ['#ffb347', '#7a2c1e', '#ffe6a0', '#fff7e4'],
      params: { span: 1.02, beam: 0.56, mast: 1.5, thickness: 0.09, traceSpeed: 3, halo: 0.3, motes: 12 },
    },
    wideBarge: {
      about: 'A broad low timber barge sits under a wide violet halo with slow ripples.',
      colors: ['#c08cff', '#35235c', '#f0d5ff', '#fff3ff'],
      params: { span: 1.58, beam: 0.82, mast: 0.86, thickness: 0.068, halo: 0.34, pulse: 0.52, traceSpeed: 1, motes: 7, pool: 0.74 },
    },
  },
  build(fx) {
    buildRaft(fx, false);
  },
  reduced(fx) {
    buildRaft(fx, true);
  },
});
