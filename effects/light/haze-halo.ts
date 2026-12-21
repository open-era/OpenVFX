import { defineEffect } from '../../core/index.ts';
import { eclipseBand, eclipseMist } from '../../shapes/haze-halo.ts';

type Fx = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function breathe(fx: Fx, calm: boolean) {
  const { radius, beats, depth, width, bloom, curl, grain, density, drift } = fx.p as Record<'radius' | 'beats' | 'depth' | 'width' | 'bloom' | 'curl' | 'grain' | 'density' | 'drift', number>;
  const scale = Math.sqrt(fx.intensity) * radius;
  const tau = Math.PI * 2;
  const start = fx.rand.range(0, tau);
  const phase = (u: number) => start + (calm ? 0.09 * Math.sin(tau * u) : tau * u);
  const pulse = (u: number) => {
    const breath = 0.5 - 0.5 * Math.cos(tau * u * (calm ? 1 : Math.round(beats)));
    return calm ? 0.4 + 0.2 * breath : breath * breath;
  };
  const radiusOver = (u: number) => 1 + depth * (pulse(u) - 0.4);
  const size = (u: number) => scale * radiusOver(u) / 0.6;
  const close = { size: (u: number) => Math.pow(Math.max(0, 1 - u * 1.5), 1.6) };
  const p = { phase, pulse, width, bloom, curl };

  fx.shape(eclipseMist, {
    name: 'haze', size: 2.38 * scale, color: 'secondary', color2: 'accent', color3: 'primary',
    glow: 0, close, p: { phase, pulse, texture: grain, density, drift, reach: u => radiusOver(u) / 2.38 },
  });
  fx.shape(eclipseBand, {
    name: 'aureole', size, color: 'secondary', color2: 'accent', glow: 0.48, close, p: { ...p, layer: 0 },
  });
  fx.shape(eclipseBand, {
    name: 'halo', size, color: 'primary', color2: 'accent', color3: 'core', glow: 0.16, close, p: { ...p, layer: 1 },
  });
  fx.shape(eclipseBand, {
    name: 'crests', size, color: 'accent', color2: 'primary', glow: 0.34, close, p: { ...p, layer: 2 },
  });
  fx.sound('hum' as Parameters<typeof fx.sound>[0], { loop: true, volume: 0.22, pitch: 0.72 });
}

export default defineEffect({
  id: 'light.haze-halo',
  title: 'Pulsing halo in dark haze',
  category: 'light',
  use: 'Centre the halo on a departure portal while it charges, then stop it as the traveller disappears.',
  find: {
    en: ['pulsing halo in dark haze', 'breathing light ring', 'eclipse glow', 'dark mist', 'smoky nimbus'],
    zh: ['暗雾中的脉动光环', '呼吸光圈', '日蚀光晕', '烟雾环'],
  },
  events: ['teleport.out'],
  timing: 'loop', duration: 4, release: 0.64,
  extent: 2.38, extentMax: 3.34, elemental: true,
  kind: 'glow', objects: [],
  params: {
    radius: { default: 1, min: 0.65, max: 1.4, about: 'Resting radius of the halo and its surrounding cloud in units.' },
    beats: { default: 3, min: 1, max: 5, about: 'Number of pulses in each four-second cycle, rounded to a whole beat.' },
    depth: { default: 0.32, min: 0.08, max: 0.5, about: 'Fraction of the radius the halo travels from trough to crest.' },
    width: { default: 0.075, min: 0.042, max: 0.13, about: 'Thickness of the bright filament relative to its frame.' },
    bloom: { default: 0.22, min: 0.1, max: 0.35, about: 'Spread of the softer band of light behind the filament.' },
    curl: { default: 0.065, min: 0.018, max: 0.12, about: 'How far the two curling crests peel away from the circle.' },
    grain: { default: 3.6, min: 1.6, max: 6, about: 'Number of smoke folds across half of the cloud.' },
    density: { default: 1.15, min: 0.6, max: 1.55, about: 'Thickness of the shadow bank behind the ring.' },
    drift: { default: 0.74, min: 0.15, max: 1.4, about: 'Distance travelled by each fold of mist during a turn.' },
  },
  variants: {
    bloodMoon: {
      about: 'A thick red rim heaves slowly in dense smoke before an ominous encounter.',
      colors: ['#fa5131', '#731342', '#ffab45'], params: { beats: 2, depth: 0.48, density: 1.5, width: 0.12 },
    },
    frostVeil: {
      about: 'A fine blue circle glimmers in restless pale vapour around an icy relic.',
      colors: ['#8af9ff', '#395dbb', '#cca1ff'], params: { grain: 5.8, width: 0.046, density: 0.7, beats: 5, drift: 1.3 },
    },
    stillEclipse: {
      about: 'A broad golden corona takes a single slow breath without the travelling crests.',
      colors: ['#ffcf52', '#b66029', '#fff3ae'], parts: { crests: { off: true } },
      params: { bloom: 0.34, beats: 1, depth: 0.14, grain: 1.8, drift: 0.22 },
    },
    lunarBands: {
      about: 'Two concentric bands of silver and ice-blue light pulse around the moon.',
      colors: ['#e1f2ff', '#79b7ff', '#aedaff'], glow: 1,
      parts: { haze: { off: true }, crests: { off: true }, halo: { size: 0.84 }, aureole: { size: 1.15 } },
      params: { radius: 1.14, beats: 2, depth: 0.26, width: 0.082, bloom: 0.115 },
    },
    dimBluePulse: {
      about: 'A faint blue glow breathes gently with no smoke or bright ring, for a dim pulse on a magic hat.',
      colors: ['#3d63ff', '#131f4d', '#a8c0ff'], glow: 0.6, intensity: 0.6,
      parts: { crests: { off: true }, haze: { off: true }, halo: { off: true } },
      params: { beats: 2, depth: 0.22, width: 0.06, bloom: 0.24, curl: 0.02, grain: 2, density: 0.62, drift: 0.3 },
    },
  },
  build(fx) { breathe(fx, false); },
  reduced(fx) { breathe(fx, true); },
});
