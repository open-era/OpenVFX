import { defineEffect, keys } from '../../core/index.ts';
import { cinchLine, cinchPost } from '../../shapes/rope-cinch.ts';

export default defineEffect({
  id: 'ambient.rope-cinch',
  title: 'Coiled rope tightening around a post',
  category: 'ambient',
  use: 'Centre on the binding point when a mooring line pulls taut or a rope trap locks around a stake.',
  find: {
    en: ['coiled rope tightening around post', 'cinch rope around a stake', 'mooring line pulled taut', 'tighten a lashing', 'rope binding a pole'],
    zh: ['绳索绕柱收紧', '缆绳拉紧', '绳圈勒紧木桩', '系紧绳结'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: 1.6,
  extent: 1.8,
  center: [0, 1.48],
  extentMax: 1.8,
  kind: 'cord',
  objects: ['post'],
  params: {
    turns: { default: 3, min: 2, max: 5, about: 'Number of full rope passes across the front of the post.' },
    radius: { default: 0.27, min: 0.2, max: 0.34, about: 'Post radius as a fraction of the framing half-width.' },
    thickness: { default: 0.054, min: 0.039, max: 0.064, about: 'Half-width of the rope and its bound tips.' },
    slack: { default: 0.31, min: 0.17, max: 0.39, about: 'Extra radius of the loose coils before the tug.' },
    draw: { default: 0.48, min: 0.32, max: 0.62, about: 'Fraction of the play spent drawing the turns tight.' },
    lay: { default: 0.106, min: 0.07, max: 0.17, about: 'Distance between twists in the braided cord.' },
    height: { default: 0.74, min: 0.6, max: 0.83, about: 'Half-length of the visible timber below its cut face.' },
  },
  variants: {
    dockside: {
      about: 'A thick flax hawser settles slowly over a weathered dock piling.',
      colors: ['#e8ae59', '#72432d', '#fff1a8'], parts: { post: { colors: ['#865635', '#462c2a', '#d7a365'] } },
      params: { turns: 4, thickness: 0.063, radius: 0.32, draw: 0.6, lay: 0.14 },
    },
    snare: {
      about: 'Two loose loops snap shut quickly around a slim stake for a trap trigger.',
      speed: 1.32, params: { turns: 2, radius: 0.2, slack: 0.39, draw: 0.33, height: 0.62 },
      colors: ['#eb5947', '#60254e', '#ffe985'],
    },
    fineLashing: {
      about: 'Five close turns of fine blue line bind a tall spar.',
      params: { turns: 5, thickness: 0.04, lay: 0.075, slack: 0.2, height: 0.82 },
      colors: ['#63dbca', '#244267', '#d5f4ff'],
    },
  },
  build(fx) { drawCinch(fx, false); },
  reduced(fx) { drawCinch(fx, true); },
});

function drawCinch(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { radius, slack, draw, height, thickness, lay, turns: turnsP } = fx.p as Record<'radius' | 'slack' | 'draw' | 'height' | 'thickness' | 'lay' | 'turns', number>;
  const turns = Math.round(turnsP);
  const k = Math.sqrt(fx.intensity);
  const finish = 0.085 + draw;
  const yaw = fx.rand.range(-0.12, 0.12);
  // Keep the lowest hanging turn on the timber even with a short stake.
  const clearance = height - 0.32*(radius+0.78*thickness+slack) - thickness;
  const spacing = Math.min(0.085, Math.max(0.012, 2*clearance/(turns-1) - 2.06*thickness));
  const size = keys([0, 0], [0.055, 1.46*k], [0.11, 1.8*k], [0.755, 1.8*k], [0.815, 1.62*k], [0.9, 0.46*k], [0.955, 0]);
  const meshSize = (u: number) => (u > 0.86 ? 0 : size(u));
  // Lift the stake so its bottom rests cleanly on the floor plane (y = 0) in 3D hosts.
  const lift = (height + radius / 3.8 + 0.01) * 1.8;
  const pull = (u: number) => {
    const t = Math.min(1, Math.max(0, (u-0.085)/draw));
    const eased = t*t*(3-2*t);
    return calm ? 0.68+0.32*eased : eased;
  };
  const rCoil = (u: number) => radius + 0.78 * thickness + slack * (1 - pull(u));
  const pitchAt = (u: number) => 2.06 * thickness + (1 - pull(u)) * spacing;
  const coil = (face: number, facing: 'camera' | 'upright') => fx.shape(cinchLine, {
    name: face === 2 ? 'tails' : 'coils', dur: 1.6, size, glow: 0,
    pos: [0, lift, 0],
    facing,
    color: 'primary', color2: 'secondary', color3: 'core',
    p: {
      face, turns, thick: thickness, lay, pull,
      radius: rCoil,
      pitch: pitchAt,
      reach: (u: number) => 0.9-Math.min(0.16,0.84-radius-slack-thickness)*(1-pull(u)),
    },
  });
  coil(0, 'camera');
  // Continuous 3D braided helical strands wrap around the piling; placed before the post so 2D keeps the wood clean.
  for (let strand = 0; strand < 2; strand++) {
    const sign = strand === 0 ? 1 : -1;
    fx.ribbon({
      name: 'coils', dur: 1.6, segments: turns * 15,
      path: (s, u) => {
        const a = Math.PI * 2 * (0.5 - s * turns) + yaw;
        const sc = size(u);
        const twist = s * turns * Math.PI * 6 + strand * Math.PI;
        const r = (rCoil(u) + thickness * (0.04 + 0.1 * Math.cos(twist))) * sc;
        const y = lift + (0.5 - s) * Math.max(0.3, turns - 0.55) * pitchAt(u) * sc + sign * thickness * 0.1 * Math.sin(twist) * sc;
        return [r * Math.cos(a), y, r * Math.sin(a)];
      },
      width: (u) => thickness * (strand === 0 ? 1.55 : 0.95) * size(u),
      alpha: keys([0, 0], [0.055, 1], [0.76, 1], [0.94, 0]),
      taper: (s) => 0.8 + 0.2 * Math.sin(s * Math.PI),
      color: strand === 0 ? ['secondary', 'primary', 'core'] : ['primary', 'core', 'secondary'],
      glow: 0,
    });
  }
  // Solid turned wooden stake gives the piling cylindrical mass beneath the grain card without peeking past it in 2D.
  fx.mesh({
    name: 'post', dur: 1.6, pos: [0, 0, lift], size: meshSize,
    geometry: {
      kind: 'lathe',
      profile: [[0, -height * 0.98], [radius * 0.96, -height * 0.98], [radius * 0.96, height * 0.98], [radius * 0.88, height * 1.0], [0, height * 1.0]],
      segments: 19,
    },
    color: 'secondary', color2: 'accent', color3: 'core',
    rim: 0.42, emissive: fx.look.solid > 0 ? 0 : 0.14, fallback: 'none',
  });
  fx.shape(cinchPost, {
    name: 'post', dur: 1.6, pos: [0, lift, 0], facing: 'camera', size, glow: 0, color: 'secondary', color2: 'accent', color3: 'core',
    p: { radius, height },
  });
  coil(2, 'upright');
  coil(1, 'camera');
  fx.sound('whoosh', { at: 1.6*(finish-0.2) });
  fx.sound('hit', { at: 1.6*finish });
  fx.signal('taut', 1.6*finish);
}
