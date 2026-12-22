import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { lanternCage, lanternCurls, lanternHalo, lanternMist, lanternMistBlank } from '../../shapes/lantern-mist-swirl.ts';

type Param = 'radius' | 'arms' | 'twist' | 'spin' | 'density' | 'wisp' | 'radiance' | 'pulse';

// The painted lantern layers stand upright in the floor view, tilted to face a camera raised about 26 degrees:
// square on at 0 degrees like the flat drawing, turning with the scene at 45 degrees.
const CARD_FACING: Vec3 = [0, 0.4336, 0.9011];

function glow(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const soft = fx.look.edge > 0.2;
  const turns = calm ? 0 : Math.max(1, Math.round(p.spin));
  const arms = Math.max(2, Math.round(p.arms));
  const beat = calm ? 0 : p.pulse;
  const S = 1.62 * p.radius;
  const power = Math.min(1.4, Math.max(0.35, p.radiance));
  const close = { size: keys([0, 1], [0.22, 1.02], [0.74, 0], [1, 0]) };
  const lightClose = { alpha: keys([0, 1], [0.30, 1], [0.78, 0], [1, 0]) };
  const phase = fx.rand.angle();

  fx.shape(lanternHalo, {
    name: 'halo', size: S * 1.22, color: 'gold', color2: 'accent', color3: 'core',
    glow: soft ? 0.42 * power : 0, close, pos: [0, 0, -0.5],
    p: { rays: 12, power: p.radiance, pulse: beat },
  });
  fx.light({
    name: 'halo', color: 'gold', radius: 2.5 * p.radius,
    intensity: (u) => (0.42 + 0.42 * power) * (1 + 0.22 * beat * Math.sin(TAU * 2 * u + phase)),
    close: lightClose,
  });
  fx.volume({
    name: 'mist', material: 'holy', fallback: lanternMistBlank, size: S, color: 'gold', color2: 'secondary', color3: 'core',
    glow: soft ? 0.18 + 0.10 * power : 0, close, pos: [0, 0, -0.14], thickness: 0.85, density: 0.95,
    turbulence: 0.45 + 0.35 * p.wisp, flow: 0.5 + 0.25 * p.twist,
  });
  fx.shape(lanternMist, {
    name: 'mist', size: S, color: 'gold', color2: 'secondary', color3: 'core',
    glow: soft ? 0.18 + 0.10 * power : 0, close, pos: [0, 0, -0.02], facing: CARD_FACING,
    p: { arms, twist: p.twist, turns, density: p.density, wisp: p.wisp, pulse: beat },
  });
  fx.shape(lanternCurls, {
    name: 'curls', size: S, color: 'gold', color2: 'accent', color3: 'core',
    glow: soft ? 0.34 : 0, close, pos: [0, 0, 0.04], facing: CARD_FACING,
    p: { arms: arms + 1, twist: p.twist * 1.35, turns, width: 0.5, wisp: p.wisp, pulse: beat },
  });
  fx.shape(lanternCage, {
    name: 'lantern', size: S, color: 'secondary', color2: 'gold', color3: 'core',
    glow: 0, close, pos: [0, 0, 0], facing: CARD_FACING,
    p: { heat: (u) => 0.82 + beat * 0.34 * (0.5 + 0.5 * Math.sin(TAU * 2 * u + phase)) },
  });
  fx.sound('hum', { loop: true, volume: 0.10, pitch: 0.72 });
}

export default defineEffect({
  id: 'ambient.lantern-mist-swirl',
  title: 'Golden mist in a lantern',
  category: 'ambient',
  use: 'Place on a hanging lantern prop when golden mist should swirl inside its glass globe and spill a warm halo around it.',
  find: {
    en: ['golden mist swirls inside lantern', 'mist swirling in a lantern', 'golden fog inside a lamp', 'swirling lantern glow'],
    zh: ['灯笼内金色雾气旋转', '灯笼里盘旋的金雾', '金色薄雾灯笼'],
  },
  events: ['fire.burn', 'objective'],
  timing: 'loop', duration: 3, release: 0.7, attack: 0.24,
  center: [0, 0.05], extent: 1.85, extentMax: 2.45,
  kind: 'vortex', objects: ['lantern'],
  params: {
    radius: { default: 1, min: 0.72, max: 1.3, about: 'Size of the lantern and its chamber.' },
    arms: { default: 3, min: 2, max: 5, about: 'Number of spiral arms the mist winds into.' },
    twist: { default: 1.4, min: 0.5, max: 2.4, about: 'How tightly the spiral arms wind toward the middle.' },
    spin: { default: 2, min: 1, max: 4, about: 'Whole turns the mist and filaments make in one cycle.' },
    density: { default: 0.9, min: 0.45, max: 1.35, about: 'How thick and deep the swirl shadows are.' },
    wisp: { default: 0.8, min: 0.25, max: 1.35, about: 'How ragged the mist edges billow with turbulence.' },
    radiance: { default: 1, min: 0.35, max: 1.5, about: 'Strength of the halo and light spilling out of the cage.' },
    pulse: { default: 0.35, min: 0, max: 0.75, about: 'Depth of the inner light pulse; 0 for a steady glow.' },
  },
  variants: {
    frost: {
      about: 'A cool silver lantern holding pale frost mist that turns slowly.',
      colors: ['#9ce4ff', '#2f6a94', '#4fb7ff', '#eafcff'],
      params: { twist: 2, spin: 1, wisp: 0.55, radiance: 0.9, pulse: 0.2 },
      speed: 0.85,
    },
    ember: {
      about: 'A scorched lantern of fast orange ember smoke with a fierce glow.',
      colors: ['#ff8a2a', '#5a1a10', '#ff3b1e', '#fff1c4'],
      params: { spin: 4, twist: 1, density: 1.2, wisp: 1.25, radiance: 1.3, pulse: 0.65 },
      speed: 1.15,
    },
    mini: {
      about: 'A small handheld lantern with tight twin swirls and a quiet halo.',
      params: { radius: 0.78, arms: 2, twist: 2.05, radiance: 0.65, pulse: 0.25 },
      scale: 0.62,
      speed: 1.08,
    },
    spirit: {
      about: 'A haunted green lantern with broad slow wisps and a wide halo.',
      colors: ['#8dffb0', '#1d5c4a', '#3fe0a0', '#f0fff4'],
      params: { twist: 1.85, spin: 1, wisp: 1.3, radiance: 1.45, pulse: 0.5 },
      speed: 0.78,
    },
    milky: {
      about: 'A pale lantern of soft luminous wisps drifting behind cloudy milky glass.',
      colors: ['#f9edd6', '#b4c2cf', '#ffd68f', '#fffdf4'],
      params: { twist: 1.15, spin: 1, density: 0.58, wisp: 1.35, radiance: 0.8, pulse: 0.12 },
      parts: { curls: { off: true } },
      glow: 1.1,
      speed: 0.75,
    },
  },
  build(fx) { glow(fx, false); },
  reduced(fx) { glow(fx, true); },
});
