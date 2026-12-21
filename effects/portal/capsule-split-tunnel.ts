import { defineEffect, fade, keys, lerp, ramp, TAU, type Fx } from '../../core/index.ts';
import { capsuleStream, tunnelBore } from '../../shapes/capsule-tunnel.ts';

type Params = 'radius' | 'capsules' | 'capsuleSize' | 'split' | 'flow' | 'ribs' | 'bore' | 'streaks';

// Two seconds is a whole number of drawings in the stepped themes (30 at 15 a second, 24 at 12), so the loop never stutters.
const PERIOD = 2;
const RELEASE = 0.6;
// The shut: the tunnel and everything in it shrink to nothing across the release.
const SHRINK = keys([0, 1], [0.45, 0.88], [1, 0]);

/** Both builds share this: `calm` is the reduced-motion version, where the tunnel holds still and the motes drift. */
function build(fx: Fx<Params>, calm: boolean): void {
  const { radius: R, capsules, capsuleSize, split, flow, ribs, bore, streaks } = fx.p;
  // Whole tunnel lengths per loop, so the stream closes on itself at every period boundary.
  const turns = calm ? 0 : Math.max(1, Math.round(flow));
  const count = Math.max(1, Math.min(8, Math.round(capsules * (0.65 + 0.35 * Math.min(2, fx.intensity)))));
  const ribCount = Math.max(2, Math.round(ribs));
  const close = { size: SHRINK };
  const ribClose = { size: keys([0, 1], [0.35, 0]), alpha: keys([0, 1], [0.35, 0]) };
  const zBack = -R * 0.56;
  const zFront = R * 0.14;
  const ringR = (zNorm: number): number => R * bore * Math.pow(0.9 / bore, zNorm);
  const ringTwist = fx.rand.range(0, TAU);

  // Deep recessed tunnel back wall and glowing far exit.
  fx.shape(tunnelBore, {
    name: 'tunnel', pos: [0, 0, zBack], facing: 'upright', size: R, close,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.22,
    p: { ribs: ribCount, flow: turns, bore },
  });
  // Telescoping 3D rib rings travelling continuously from the deep far exit out to the mouth rim.
  for (let i = 0; i < ribCount; i++) {
    const offset = i / ribCount;
    fx.ribbon({
      name: 'tunnel',
      segments: 24,
      path: (s, u) => {
        const zNorm = (offset + (turns * u) / ribCount) % 1;
        const rr = ringR(zNorm);
        const a = s * TAU + ringTwist;
        return [Math.cos(a) * rr, Math.sin(a) * rr, lerp(zBack, zFront, zNorm)];
      },
      width: (u) => {
        const zNorm = (offset + (turns * u) / ribCount) % 1;
        const env = Math.min(1, zNorm / 0.08) * Math.min(1, (1 - zNorm) / 0.08);
        return R * (0.018 + 0.022 * zNorm) * env;
      },
      taper: () => 1,
      color: ['secondary', 'accent', 'primary'],
      alpha: 0.78,
      glow: 0.65,
      close: ribClose,
    });
  }
  // Crisp glowing mouth bezel ring framing the front end of the 3D tunnel shaft.
  fx.ribbon({
    name: 'tunnel',
    segments: 28,
    path: (s) => {
      const a = s * TAU + ringTwist;
      const rr = R * 0.9;
      return [Math.cos(a) * rr, Math.sin(a) * rr, zFront];
    },
    width: R * 0.024,
    taper: () => 1,
    color: ['primary', 'accent', 'primary'],
    alpha: 0.85,
    glow: 0.72,
    close: ribClose,
  });

  // Split capsules placed into four real Z-depth bands rushing from the far exit out through the mouth.
  const bands = 4;
  for (let b = 0; b < bands; b++) {
    const sMin = b / bands;
    const sMax = (b + 1) / bands;
    const bz = lerp(zBack + R * 0.06, zFront - R * 0.04, (b + 0.5) / bands);
    fx.shape(capsuleStream, {
      name: 'capsules', pos: [0, 0, bz], facing: 'upright', size: R, close,
      color: 'core', color2: 'primary', color3: 'accent', glow: 0.7,
      p: { count, size: capsuleSize, split, flow: turns, bore, calm: calm ? 1 : 0, sMin, sMax },
    });
  }
  // Motes of light spilling out of the far exit between the capsules. Their longest life (1 s) divides the 2 s period.
  fx.sprites({
    name: 'streaks', sprite: 'spark', rate: streaks * fx.intensity, life: [0.5, 1],
    from: { shape: 'ring', r: R * 0.16 },
    speed: calm ? [R * 0.08, R * 0.2] : [R * 0.5, R * 1.1], drag: 1.2,
    size: [R * 0.015, R * 0.032], sizeOver: ramp(0.7, 1.2), aspect: [2.2, 4],
    alphaOver: fade(0.14, 0.5), rot: 'velocity', color: ['core', 'accent', 'primary'], glow: 0.8,
    depthOffset: (p) => lerp(zBack, zFront + R * 0.28, p.u),
    close: { size: keys([0, 1], [0.35, 0]) },
  });

  fx.sound('portal', { loop: true, volume: 0.32 });
}

export default defineEffect({
  id: 'portal.capsule-split-tunnel',
  title: 'Glowing capsules splitting in a tunnel',
  category: 'portal',
  use: 'Play at the mouth of a tunnel or warp shaft while glowing capsules race down it and part into halves.',
  find: {
    en: ['glowing capsules splitting in tunnels', 'split capsules in a tunnel', 'capsule pod tunnel stream', 'glowing pods parting in a tunnel', 'splitting capsule corridor'],
    zh: ['发光胶囊在隧道中分裂', '隧道里裂开的光囊', '发光胶囊飞行隧道'],
  },
  events: ['portal.open'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.6,
  extentMax: 3.4,
  kind: 'pathpulse',
  objects: ['tunnel'],
  params: {
    radius: { default: 2.6, min: 1.8, max: 3.4, about: 'Half-size of the tunnel mouth in world units.' },
    capsules: { default: 4, min: 2, max: 8, about: 'Capsules travelling down the tunnel at once.' },
    capsuleSize: { default: 1, min: 0.6, max: 1.4, about: 'Size of each capsule relative to the tunnel.' },
    split: { default: 0.8, min: 0, max: 1.2, about: 'How far the capsule halves part; 0 keeps them closed.' },
    flow: { default: 1, min: 1, max: 3, about: 'Whole tunnel lengths the stream travels per loop.' },
    ribs: { default: 5, min: 2, max: 8, about: 'Ribs spaced along the tunnel walls.' },
    bore: { default: 0.17, min: 0.09, max: 0.28, about: 'Radius of the glowing far exit as a share of the tunnel.' },
    streaks: { default: 16, min: 6, max: 36, about: 'Motes of light flying out of the tunnel per second.' },
  },
  variants: {
    swarm: {
      about: 'A dense stream of small capsules fills a fast, busy tunnel with many motes.',
      params: { capsules: 8, capsuleSize: 0.72, flow: 2, split: 0.65, streaks: 26 },
    },
    wideMouth: {
      about: 'A broad glowing exit opens at the end of a short ribbed tunnel behind big capsules.',
      params: { bore: 0.28, ribs: 3, capsuleSize: 1.3, split: 1.05, flow: 1 },
    },
    ember: {
      about: 'Warm orange capsules part along a slow deep tunnel with closely spaced ribs.',
      colors: ['#ff8a3c', '#8a2430', '#ffd166'],
      params: { flow: 1, ribs: 7, split: 1.15, capsuleSize: 1.1, bore: 0.14 },
    },
    cryo: {
      about: 'Cold blue capsules drift through a narrow icy tunnel in slow pulses.',
      colors: ['#7fe6ff', '#2d55c8', '#d9fbff'],
      params: { capsules: 3, capsuleSize: 0.9, bore: 0.12, ribs: 6, split: 0.7, streaks: 10 },
    },
  },
  build: (fx) => build(fx, false),
  reduced: (fx) => build(fx, true),
});
