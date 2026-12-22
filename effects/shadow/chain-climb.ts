import { defineEffect } from '../../core/index.ts';
import { shadowChain } from '../../shapes/shadow-chain.ts';

function climb(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { links, length, gauge, curl, climbTime, shell, sway, plume } = fx.p as Record<'links' | 'length' | 'gauge' | 'curl' | 'climbTime' | 'shell' | 'sway' | 'plume', number>;
  const phase = calm ? 0.3 : 0;
  const k = Math.sqrt(fx.intensity);
  const smooth = (x: number) => {
    const t = Math.min(1, Math.max(0, x));
    return t * t * (3 - 2 * t);
  };
  const size = (u: number) => length * k * smooth(u / 0.105) * smooth((0.98 - u) / 0.19);
  const p = {
    count: Math.round(links), gauge, curl, shell, plume, phase,
    sway: sway * (calm ? 0.16 : 1),
    drift: (u: number) => u * (calm ? 0.45 : 1.85),
    front: (u: number) => {
      const progress = smooth((u - 0.045) / climbTime);
      return calm ? -0.31 + 0.69 * progress : -1.04 + 2.29 * progress;
    },
  };
  const pose = { dur: 2.1, size, rot: -0.23, glow: 0, facing: 'upright' as const };
  // Give the forged links, creeping dark tide and curling wisps real 3D thickness while staying aligned in 2D.
  for (const z of [-0.09, -0.03, 0.03, 0.09]) {
    fx.shape(shadowChain, {
      ...pose, name: 'links', pos: [0, 0, z],
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...p, layer: 0 },
    });
  }
  for (const z of [-0.12, -0.07, -0.02, 0.03, 0.08, 0.13]) {
    fx.shape(shadowChain, {
      ...pose, name: 'shadow', pos: [0, 0, z],
      color: 'secondary', color2: 'accent', color3: 'primary',
      p: { ...p, layer: 1 },
    });
  }
  for (const z of [-0.15, 0, 0.15]) {
    fx.shape(shadowChain, {
      ...pose, name: 'wisps', pos: [0, 0, z],
      color: 'accent', color2: 'primary', color3: 'core',
      p: { ...p, layer: 2 },
    });
  }
  fx.sound('hit', { at: 0.12, pitch: 0.63, volume: 0.48 });
  fx.sound('hit', { at: 0.1 + climbTime * 1.56, pitch: 1.32, volume: 0.26 });
}

export default defineEffect({
  id: 'shadow.chain-climb',
  title: 'Shadow climbing a chain',
  category: 'shadow',
  use: 'Centre on a cursed binding as a dark tide climbs from the lowest iron link to the top.',
  find: {
    en: ['dark shadow climbing metal chain', 'creeping chain curse', 'black smoke on iron links', 'shadow binding'],
    zh: ['黑影沿金属链上爬', '暗影锁链', '铁链诅咒', '锁链黑烟'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 2.1, extent: 2.45, extentMax: 3.2,
  kind: 'creep', objects: ['links'],
  params: {
    links: { default: 7, min: 5, max: 9, about: 'Number of alternating broad and edge-on links.' },
    length: { default: 2.4, min: 1.65, max: 3.15, about: 'Half-length of the hanging chain in world units.' },
    gauge: { default: 0.145, min: 0.1, max: 0.19, about: 'Thickness of the forged metal around each opening.' },
    curl: { default: 0.16, min: 0.06, max: 0.29, about: 'How far the hooked tendrils reach out to either side.' },
    climbTime: { default: 0.79, min: 0.56, max: 0.93, about: 'Fraction of the play spent climbing the links.' },
    sway: { default: 0.084, min: 0.015, max: 0.17, about: 'Sideways bow of the hanging chain.' },
    plume: { default: 0.185, min: 0.115, max: 0.255, about: 'Width of the shadow at its leading edge.' },
    shell: { default: 0, min: 0, max: 1, about: 'Size of the beetle armour on broad links, 0 for none.' },
  },
  variants: {
    lightCoil: {
      about: 'A coil of turquoise light winds around the steel links as it climbs.',
      colors: ['#86eaff', '#0ac7ef', '#72fff5', '#ffffff'],
      params: { links: 7, gauge: 0.15, curl: 0.085, climbTime: 0.76, sway: 0.025, plume: 0.15 },
      parts: {
        links: { colors: ['#647088', '#222c47', '#c3d8ed'] },
        shadow: { blend: 'add', brightness: 1.55 },
        wisps: { blend: 'add' },
      },
    },
    rustGleam: {
      about: 'A golden reflection slips down a chain of rusted iron links.',
      colors: ['#ffc561', '#ffa742', '#fff1aa', '#fffff5'],
      params: { links: 9, gauge: 0.18, curl: 0.06, climbTime: 0.8, sway: 0.018, plume: 0.115 },
      parts: {
        links: { colors: ['#ac5324', '#542718', '#e18945'], rotation: 3.14159 },
        shadow: { blend: 'add', brightness: 2, rotation: 3.14159 },
        wisps: { off: true },
      },
    },
    beetles: {
      about: 'Use interlocking bronze beetles with emerald wing cases for a scarab binding.',
      colors: ['#31d9a9', '#bc7627', '#fee073', '#fff3b6'],
      params: { links: 5, shell: 1, gauge: 0.17, sway: 0.035, curl: 0.08, plume: 0.115 },
      parts: { shadow: { off: true } },
    },
    shackles: {
      about: 'Heavy, short silver shackles take a slow wave of violet shadow for a prison curse.',
      colors: ['#a5bcd9', '#464b86', '#cc71ff', '#edfaff'],
      params: { links: 5, gauge: 0.19, length: 1.85, climbTime: 0.91, plume: 0.25 }, speed: 0.78,
    },
    cinder: {
      about: 'A quick ember front races along fine copper links for a burning snare.',
      colors: ['#f28937', '#9d2a32', '#ffcf46', '#fff2cf'],
      params: { links: 9, curl: 0.26, gauge: 0.11, climbTime: 0.59, sway: 0.155 }, speed: 1.3,
    },
  },
  build(fx) { climb(fx, false); },
  reduced(fx) { climb(fx, true); },
});
