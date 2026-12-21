import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { shimmerTunnel, tunnelWarp } from '../../shapes/shimmer-air-tunnel.ts';

const TAU = Math.PI * 2;

// Closing curves over the release: everything shrinks to nothing so flat themes leave no ghost.
const closeSize = keys([0, 1], [0.5, 1], [0.86, 0], [1, 0]);
const closeParticle = keys([0, 1], [0.18, 1], [0.62, 0], [1, 0]);
const moteFade = keys([0, 0], [0.14, 1], [0.72, 1], [1, 0]);

type Params = 'radius' | 'rings' | 'twist' | 'wobble' | 'flow' | 'motes' | 'mouth';

/** Shared builder for the full play and the calm reduced-motion version. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, rings, twist, wobble, flow, motes, mouth } = fx.p;
  const R = radius;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const ringCount = Math.max(2, Math.round(rings));
  const cyc = Math.max(1, Math.round(flow));
  const wob = wobble * (calm ? 0.5 : 1);
  const quad = R * 1.08;
  const phase = fx.rand.next() * TAU;

  // 1. Scene warp: the tunnel air bends the game's picture, drawn before all other layers. On hosts without a
  //    scene image it draws nothing and the drawn tunnel below carries the moment.
  fx.post(tunnelWarp, {
    name: 'tunnel', anchored: true, fallback: 'none',
    p: {
      radius: quad, rings: ringCount, twist, wobble: wob, strength: 0.085 * (calm ? 0.45 : 1),
      cycles: cyc, turn: phase,
    },
  });

  // 2. The drawn tunnel: shimmering wobbling rings receding to the mouth.
  fx.shape(shimmerTunnel, {
    name: 'tunnel', size: quad, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.55,
    close: { size: closeSize },
    p: { rings: ringCount, twist, wobble: wob, cycles: cyc, mouth, turn: phase },
  });

  // 3. Shimmering air waves rippling out of the mouth.
  const rippleTab = flat ? 2 : 3;
  for (let i = 0; i < rippleTab; i++) {
    const off = i / rippleTab;
    fx.shape(ring, {
      name: 'ripples', size: quad * 0.98, color: i % 2 ? 'accent' : 'core', color2: 'primary', glow: 0.8,
      close: { size: closeSize },
      p: {
        radius: u => 0.1 + 0.78 * ((u + off) % 1),
        width: u => 0.04 + 0.12 * Math.pow(Math.sin(Math.PI * ((u + off) % 1)), 0.8),
      },
    });
  }

  // 4. The hot mouth at the vanishing point.
  fx.shape(disc, {
    name: 'core', size: quad * mouth * 0.64, color: 'primary', color2: 'core', glow: 0.6,
    close: { size: closeSize },
    p: { radius: u => 0.8 + 0.06 * Math.cos(TAU * 2 * u), hole: -0.12 },
  });

  // 5. Shimmering motes streaming out along the tunnel walls.
  fx.sprites({
    name: 'motes', sprite: 'mote', rate: motes * fx.intensity,
    life: [0.5, 1], from: { shape: 'disc', r: 0.3 * R },
    speed: [0.42 * R, 0.74 * R], drag: 0.5,
    size: [0.05 * (0.75 + 0.25 * k), 0.1 * (0.75 + 0.25 * k)],
    sizeOver: keys([0, 0], [0.18, 1], [1, 0]),
    alphaOver: moteFade, color: ['accent', 'primary', 'core'], glow: 0.9,
    close: { size: closeParticle },
  });

  fx.sound('shimmer', { loop: true, volume: 0.45 });
}

export default defineEffect({
  id: 'ambient.shimmer-air-tunnel',
  title: 'Shimmering air tunnel',
  category: 'ambient',
  use: 'Place over an opening or across a screen to hang a shimmering tunnel of wavering air and heat-like distortion.',
  find: {
    en: ['shimmering air distortion tunnel', 'shimmering tunnel', 'heat distortion tunnel', 'wavy air tunnel', 'rippling air corridor', 'mirage tunnel'],
    zh: ['闪烁空气扭曲隧道', '热浪隧道', '空气折射隧道', '摇曳的空气隧道'],
  },
  events: ['ambient.dust', 'weather.fog'],
  timing: 'loop', duration: 2, release: 0.5,
  extent: 1.95, extentMax: 2.65,
  kind: 'shimmer', objects: [], needs: ['scene-image'],
  params: {
    radius: { default: 1.7, min: 1.15, max: 2.35, about: 'Half-size of the tunnel mouth in units.' },
    rings: { default: 8, min: 4, max: 14, about: 'Number of shimmering rings receding to the vanishing point.' },
    twist: { default: 0.55, min: 0, max: 1.4, about: 'How far the tunnel ribs spiral; 0 for straight ribs.' },
    wobble: { default: 0.55, min: 0.15, max: 1, about: 'How strongly the air shimmers and bends the tunnel walls.' },
    flow: { default: 2, min: 1, max: 4, about: 'Whole pulses of rings travelling outward per period.' },
    motes: { default: 32, min: 6, max: 48, about: 'Shimmering motes streaming out along the tunnel each second.' },
    mouth: { default: 0.3, min: 0.14, max: 0.5, about: 'Size of the bright mouth at the vanishing point.' },
  },
  variants: {
    mirage: { about: 'A hot desert mirage tunnel with thick wobbling rings and a few slow motes.',
      colors: ['#ff8a3d', '#b42d1e', '#ffd27a', '#fff3d6'], params: { wobble: 0.9, twist: 0.2, flow: 1, motes: 10, rings: 6 } },
    rush: { about: 'A fast, wide, tightly twisted tunnel rushing past with many bright motes.',
      params: { radius: 2.2, rings: 13, twist: 1.25, flow: 4, motes: 44, mouth: 0.24 } },
    stillAir: { about: 'A calm, faint haze tunnel with gentle rings and no outer ripples.',
      params: { flow: 1, wobble: 0.25, motes: 6, rings: 5 }, parts: { ripples: { off: true } } },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
