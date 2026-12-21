import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { claspedPalms, prayerLight } from '../../shapes/clasped-hands-glow.ts';

type Param = 'size' | 'width' | 'beats' | 'radius' | 'count' | 'glint' | 'depth';

function prayer(fx: Fx<Param>, calm: boolean) {
  const { size, width, beats, radius, count, glint, depth } = fx.p;
  const k = Math.sqrt(fx.intensity) * size;
  const phase = fx.rand.range(-0.19, 0.19);
  const cycles = Math.round(beats);
  const hold = (u: number) => ease.smooth(clamp01(u / 0.13)) * ease.smooth(clamp01((0.96 - u) / 0.17));
  const pulse = (u: number) => {
    const t = (u - 0.14) / 0.65;
    const wave = 0.5 + 0.5 * Math.cos(TAU * (cycles - 1) * t);
    return calm ? 0.58 + 0.12 * wave : 1 - depth * (1 - wave * wave);
  };
  const echo = (u: number) => pulse(u - 0.036);
  const soft = fx.look.edge > 0.2;
  const dur = 3;
  fx.shape(prayerLight, {
    name: 'halo', dur, color: 'accent', color2: 'primary', color3: 'core', glow: soft ? 0.55 : 0,
    size: u => k * hold(u) * radius * (0.72 + 0.28 * echo(u)),
    p: { beat: echo },
  });
  fx.shape(prayerLight, {
    name: 'rays', dur, color: 'primary', color2: 'core',
    size: u => k * hold(u) * radius * (0.74 + 0.26 * pulse(u)),
    p: { layer: 1, beat: pulse, count: 2 * Math.round(count / 2), phase },
  });
  fx.shape(claspedPalms, {
    name: 'hands', dur, color: 'primary', color2: 'secondary', color3: 'core',
    size: u => k * hold(u), p: { width, beat: pulse },
  });
  fx.shape(prayerLight, {
    name: 'heart', dur, color: 'accent', color2: 'core', glow: soft ? 0.42 : 0,
    size: u => k * hold(u) * glint * (0.39 + 0.61 * pulse(u)),
    p: { layer: 2 },
  });
  for (let i = 0; i < cycles; i++) {
    fx.sound('chime' as Parameters<typeof fx.sound>[0], { at: dur * (0.14 + 0.65 * i / (cycles - 1)), volume: 0.22, pitch: i % 2 ? 1.25 : 1 });
  }
}

export default defineEffect({
  id: 'light.clasped-hands-glow',
  title: 'Pale glow between clasped hands',
  category: 'light',
  use: 'Centre on the joined palms of a praying character for a blessing that pulses in time with soft chimes.',
  find: {
    en: ['clasped hands rhythmic pale glow', 'praying hands pulse', 'light between pressed palms', 'prayer blessing', 'folded hands heartbeat'],
    zh: ['双手合十微光律动', '合掌祈祷', '掌间脉动光芒', '祝福圣光'],
  },
  events: ['spell.cast'],
  timing: 'once', duration: 3, extent: 1.92, extentMax: 2.62,
  kind: 'glow', objects: ['hands'],
  params: {
    size: { default: 1.4, min: 1, max: 1.62, about: 'Half-size of the joined hands and their surrounding light.' },
    width: { default: 0.89, min: 0.7, max: 1.1, about: 'Breadth of the palms and the distance between the wrists.' },
    beats: { default: 3, min: 2, max: 5, about: 'Number of light pulses and chimes during the prayer.' },
    radius: { default: 1.36, min: 1.08, max: 1.6, about: 'Reach of the halo and rays relative to the hands.' },
    count: { default: 16, min: 8, max: 28, about: 'Number of rays around the fingers, rounded to pairs.' },
    glint: { default: 0.44, min: 0.23, max: 0.67, about: 'Length of the pale star where the two palms meet.' },
    depth: { default: 0.86, min: 0.34, max: 1, about: 'How far the light recedes between beats.' },
  },
  variants: {
    vigil: {
      about: 'Two soft blue breaths with a small star for a quiet vigil.',
      colors: ['#9dcafa', '#425596', '#86aeef', '#f2ffff'],
      params: { beats: 2, glint: 0.26, depth: 0.48 }, parts: { rays: { off: true } }, speed: 0.78,
    },
    benediction: {
      about: 'A golden sunburst with many slender rays for a formal blessing.',
      colors: ['#ffc360', '#a24b42', '#ffe3a4', '#fffbe5'],
      params: { radius: 1.58, count: 26, glint: 0.6, width: 0.79 },
    },
    urgent: {
      about: 'A compact violet prayer with five emphatic beats for a last chance heal.',
      colors: ['#c692ff', '#6742ae', '#ff9ecd', '#fff3ff'],
      params: { size: 1.09, radius: 1.19, count: 10, beats: 5, depth: 1 },
    },
    warmth: {
      about: 'Bold orange rays and glowing amber palms radiate steady heat for warming a chrysalis.',
      colors: ['#ff5f1f', '#7a2310', '#ffb347', '#fff0bd'],
      params: { beats: 4, radius: 1.6, count: 14, glint: 0.5, depth: 0.46 },
      glow: 1.6,
      parts: { rays: { size: 1.15 } },
    },
  },
  build(fx) { prayer(fx, false); },
  reduced(fx) { prayer(fx, true); },
});
