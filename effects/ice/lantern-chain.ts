import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';
import { floeLantern, iceLampLinks, iceLantern, lanternAura } from '../../shapes/ice-lantern-chain.ts';

const cycle = 3;
const close = { size: keys([0, 1], [0.16, 0.98], [0.64, 0]) };

function lightRow(fx: Fx, calm: boolean) {
  const { count, spacing, radius, sag, crystals, pulse, spread, beats } = fx.p as Record<'count' | 'spacing' | 'radius' | 'sag' | 'crystals' | 'pulse' | 'spread' | 'beats', number>;
  const n = Math.round(count);
  const k = Math.sqrt(fx.intensity);
  const pitch = spacing * k;
  const lamp = radius * k;
  const start = fx.rand.range(0, TAU);
  const y = -0.68 * k + 0.72 * lamp;
  const yaw = -0.38;
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const facing: readonly [number, number, number] = [sy, 0, cy];
  fx.shape(iceLampLinks, {
    name: 'chain', dur: cycle, facing, pos: [0, y + lamp * 0.83, 0], size: [pitch * (n - 1 + 0.32) / 2, 0.78 * k],
    color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
    close: { size: keys([0, 1], [0.28, 0]) },
    p: { spans: n - 1, sag, heat: u => calm ? 0.73 : 0.65 + 0.35 * Math.cos(TAU * Math.round(beats) * u + start) },
  });
  for (let i = 0; i < n; i++) {
    const along = (i - (n - 1) / 2) * pitch;
    const x = along * cy;
    const z = -along * sy;
    const phase = start - i * TAU / n;
    const skew = fx.rand.range(-0.14, 0.14);
    const wave = (u: number) => 0.5 + 0.5 * Math.cos(TAU * Math.round(beats) * u + phase);
    const heat = (u: number) => calm ? 0.73 : 1 - pulse * (1 - wave(u) ** 2);
    fx.shape(floeLantern, {
      name: 'ice', dur: cycle, facing: 'upright', pos: [x, -0.68 * k, z], size: [pitch * 0.54, k * 1.06],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0, close,
      p: { heat, height: u => crystals * (0.46 + 0.62 * heat(u)), skew },
    });
    fx.shape(lanternAura, {
      name: 'rays', dur: cycle, pos: [x, y - lamp * 0.1, z],
      size: u => lamp * spread * (0.81 + 0.27 * heat(u)), color: 'accent', color2: 'core',
      glow: 0.78, p: { heat }, close: { size: keys([0, 1], [0.41, 0]) },
    });
    fx.shape(iceLantern, {
      name: 'lanterns', dur: cycle, facing: 'upright', pos: [x, y, z], size: lamp,
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0, close,
      p: { heat, lean: u => calm ? 0 : 0.17 * Math.sin(3 * TAU * u + phase) },
    });
  }
  fx.sound('sparkle', { volume: 0.28, pitch: 0.92 });
}

export default defineEffect({
  id: 'ice.lantern-chain',
  title: 'Lantern chain on ice',
  category: 'ice',
  use: 'Place at the middle of a frozen crossing to send light along linked lanterns and through the ice beneath them.',
  find: {
    en: ['glowing lantern chain on ice', 'linked winter lamps', 'frozen path lanterns', 'lights on ice floes'],
    zh: ['冰面发光灯笼串', '冰晶提灯链', '冰上灯火', '冰灯小径'],
  },
  events: ['weather.snow', 'debuff.freeze'],
  timing: 'loop', duration: cycle, release: 0.56,
  extent: 2.75, extentMax: 5.25,
  kind: 'lamprow', objects: ['chain', 'ice', 'lanterns'],
  elemental: true,
  params: {
    count: { default: 3, min: 2, max: 5, about: 'Number of linked lanterns along the crossing.' },
    spacing: { default: 1.68, min: 1.48, max: 1.98, about: 'Distance between the centres of neighbouring floes.' },
    radius: { default: 0.92, min: 0.69, max: 1.06, about: 'Half size of each lamp including its handle and foot.' },
    sag: { default: 0.48, min: 0.16, max: 0.77, about: 'How deeply each chain dips between its handles.' },
    crystals: { default: 0.73, min: 0.36, max: 0.93, about: 'Height of the crystal points cupping each lamp.' },
    pulse: { default: 0.72, min: 0.24, max: 1, about: 'Contrast between passing light and resting ice.' },
    spread: { default: 1.26, min: 1, max: 1.57, about: 'Reach of the light and glints around each lantern.' },
    beats: { default: 1, min: 1, max: 3, about: 'Number of light sweeps in one three-second cycle.' },
  },
  variants: {
    bluePulse: {
      about: 'Blue ice pulses up around the lanterns to mark a magical frozen trail.',
      colors: { primary: '#269bff', secondary: '#133e9a', accent: '#61eaff', core: '#e2ffff' },
      params: { crystals: 0.93, pulse: 1, beats: 2, radius: 0.78, spread: 1.48 },
    },
    festival: {
      about: 'Five small rose lamps with low chains line a long winter market stall.',
      colors: ['#75dbdf', '#483569', '#ff586e', '#fff3bd'],
      params: { count: 5, radius: 0.74, sag: 0.73, crystals: 0.42, spacing: 1.51 },
    },
    sentries: {
      about: 'Two tall amber lamps flank a narrow entrance with a taut chain.',
      colors: ['#79c6f3', '#264371', '#ff953b', '#fff3bc'],
      params: { count: 2, radius: 1.06, sag: 0.17, spacing: 1.9, pulse: 0.38 }, speed: 0.68,
    },
    iceMirror: {
      about: 'Broken lantern light flickers in the ice below each floe like a reflection trapped under the surface.',
      colors: { primary: '#5ac8f5', secondary: '#123e6b', accent: '#ff9a2e', core: '#ffe9b0' },
      params: { pulse: 0.95, beats: 2, spread: 1.12, crystals: 0.66 },
      parts: {
        rays: { offset: [0, -1.68], rotation: Math.PI, stretch: [1, 1.1], size: 1.02, speed: 2.4, brightness: 1.25, opacity: 0.95, glow: 1.4 },
      },
    },
  },
  build(fx) { lightRow(fx, false); },
  reduced(fx) { lightRow(fx, true); },
});
