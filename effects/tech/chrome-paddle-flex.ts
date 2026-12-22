import { defineEffect, keys } from '../../core/index.ts';
import { paddlePair } from '../../shapes/chrome-paddle-flex.ts';

function stroke(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { length, gap, thickness, swing, flex, snap, bloom } = fx.p as Record<'length' | 'gap' | 'thickness' | 'swing' | 'flex' | 'snap' | 'bloom', number>;
  const size = keys([0, 0], [0.09, 0.96], [0.15, 1], [0.72, 1], [0.83, 0.82], [0.95, 0]);
  const throwAngle = keys([0, -0.31], [snap - 0.11, -0.42], [snap, swing], [snap + 0.1, swing*0.72],
    [snap + 0.17, swing*0.82], [0.68, -0.36], [0.76, -0.28], [1, -0.31]);
  const bend = keys([0, 0], [snap - 0.1, 0.32], [snap - 0.036, 1], [snap + 0.04, -0.95],
    [snap + 0.14, 0.33], [0.56, 0], [0.65, -0.6], [0.74, 0.24], [0.85, 0]);
  const charge = keys([0, 0.12], [snap - 0.12, 0.34], [snap, 1], [snap + 0.22, 0.45], [0.7, 0.7], [1, 0]);
  const k = Math.sqrt(fx.intensity);
  const motion = {
    span: length, gap, gauge: thickness, bloom,
    turn: (u: number) => calm ? 0.12 + throwAngle(u)*0.16 : throwAngle(u),
    bow: (u: number) => flex * (calm ? 0.28 : 1) * bend(u),
    sweep: (u: number) => calm ? 0.45 + 0.2*u : (u - snap)*2.15 + 0.57,
    charge: (u: number) => calm ? 0.55 : charge(u),
  };
  const scale = (u: number) => 2.2 * k * size(u);
  const face = { size: scale, facing: 'upright' as const };
  fx.shape(paddlePair, { ...face, name: 'halo', pos: (u) => [0, 0, -0.1 * scale(u)], color: 'accent', color2: 'primary', glow: 0.85, p: { ...motion, layer: 0 } });
  // Stack seven tight upright chrome slices back-to-front so both flexing flippers read as solid machined slabs.
  for (const z of [-0.08, -0.06, -0.04, -0.02, 0, 0.02, 0.04]) {
    fx.shape(paddlePair, { ...face, name: 'paddles', pos: (u) => [0, 0, z * scale(u)], color: 'primary', color2: 'secondary', color3: 'core', glow: 0, p: { ...motion, layer: 1 } });
  }
  fx.shape(paddlePair, { ...face, name: 'edgeLights', pos: (u) => [0, 0, -0.088 * scale(u)], color: 'secondary', color2: 'core', glow: 0.08, p: { ...motion, layer: 2 } });
  fx.shape(paddlePair, { ...face, name: 'edgeLights', pos: (u) => [0, 0, 0.048 * scale(u)], color: 'secondary', color2: 'core', glow: 0.48, p: { ...motion, layer: 2 } });
  fx.sound('hit', { at: snap, volume: 0.46, pitch: 1.35 });
}

export default defineEffect({
  id: 'tech.chrome-paddle-flex',
  title: 'Chrome paddle flex',
  category: 'tech',
  use: 'Place between two pinball flippers to make their chrome faces bow, snap upward and rebound under a travelling glow.',
  find: {
    en: ['chrome paddles flexing with glow', 'glowing pinball flippers', 'springy metal paddle pair', 'arcade bat rebound', 'polished flipper swing'],
    zh: ['镀铬拨板弯曲发光', '弹球台双挡板', '金属弹板回弹', '发光弹球拍'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1, extent: 2.2, extentMax: 2.2,
  kind: 'deform', objects: ['paddles'],
  params: {
    length: { default: 0.51, min: 0.37, max: 0.54, about: 'Distance from each pivot to its striking tip as a share of the board half-width.' },
    gap: { default: 0.145, min: 0.115, max: 0.18, about: 'Half the distance between the tip centres at rest on a level stroke.' },
    thickness: { default: 0.145, min: 0.1, max: 0.165, about: 'Radius of the broad end of each tapered paddle.' },
    swing: { default: 0.66, min: 0.32, max: 1.05, about: 'Highest angle of the stroke in radians above horizontal.' },
    flex: { default: 0.082, min: 0.025, max: 0.12, about: 'Depth of the bow in the middle of each sprung bat.' },
    snap: { default: 0.31, min: 0.24, max: 0.38, about: 'Time in seconds when the tips reach the top of the stroke.' },
    bloom: { default: 0.094, min: 0.04, max: 0.14, about: 'Spread of the luminous field beyond the metal.' },
  },
  variants: {
    heavyweight: { about: 'Broad brass paddles swing slowly through a shallow arc.', colors: ['#edac50', '#642612', '#ff8324', '#fff6d3'], speed: 0.78, params: { thickness: 0.165, swing: 0.38, flex: 0.034 } },
    overdrive: { about: 'A hot pink pair whips high with an exaggerated spring and wide halo.', colors: ['#fc5ea8', '#642495', '#ff3481', '#ffedff'], params: { flex: 0.115, swing: 1, snap: 0.25, bloom: 0.14 } },
    pocket: { about: 'Short, slim paddles flick quickly on a miniature table.', scale: 0.74, speed: 1.3, params: { length: 0.4, thickness: 0.105, gap: 0.12, bloom: 0.055 } },
  },
  build(fx) { stroke(fx, false); },
  reduced(fx) { stroke(fx, true); },
});
