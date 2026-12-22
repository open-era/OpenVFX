import { defineEffect, keys } from '../../core/index.ts';
import { swingingStem, swingingPetals, swingingHeart, swingingEcho } from '../../shapes/swinging-flower.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function flower(fx: Builder, calm: boolean) {
  const p = fx.p;
  const tau = 2 * Math.PI;
  const size = 2.3 * Math.sqrt(fx.intensity);
  const close = { size: keys([0, 1], [.18, 1.035], [.74, 0], [1, 0]) };
  const swing = (u: number) => p.swing! * (calm ? .12 : 1) * Math.sin(tau*u);
  const beats = Math.round(p.pulses!);
  const count = Math.round(p.petals!);
  const silver = fx.recoloured('rings') ? 0 : .94;
  const flowers = Math.round(p.flowers!);
  const phaseBias = fx.rand.range(-0.08, 0.08);
  const swingHeight = (u: number) => .31 - .28*swing(u)**2;
  for (let j = 0; j < 2; j++) {
    const wave = (u: number) => .5+.5*Math.cos(tau*beats*u - .95 - j*.52 + phaseBias);
    fx.shape(swingingEcho, {
      name: 'rings', size, close, pos: [0, 0, -0.22 - j * 0.2], facing: 'upright',
      color: 'core', color2: 'secondary', color3: 'core', glow: .08,
      p: { bend: swing, height: swingHeight, silver, phase: u => .42*Math.sin(tau*u)+j*.97+phaseBias,
        radius: u => p.radius!+.105+j*.238+p.reach!*(calm ? .45+.08*wave(u) : wave(u)),
        width: u => p.width!*(j ? .67 : 1)*(.65+.49*wave(u)) },
    });
  }
  for (let i = flowers-1; i >= 0; i--) {
    const side = i === 0 ? 0 : i === 1 ? -1 : 1;
    const scale = side ? .56 : 1;
    const zBloom = side === 0 ? 0.06 : side === -1 ? -0.1 : -0.26;
    const bend = (u: number) => side*.94 + swing(u)*scale;
    const height = (u: number) => swingHeight(u) - (side ? .67 + side*.1 : 0);
    const beat = (u: number) => .5 + (calm ? .14 : .5)*Math.cos(tau*u*beats + side*1.6 + phaseBias);
    const radius = (u: number) => scale*p.radius!*(.91+.12*beat(u));
    const anchor = { bend, height };
    fx.shape(swingingStem, {
      name: 'stem', size, close, pos: [0, 0, zBloom], facing: 'upright',
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { ...anchor, width: side ? .041 : .045, leaf: p.leaf!*scale },
    });
    fx.shape(swingingPetals, {
      name: 'petals', size, close, pos: [0, 0, zBloom + 0.05], facing: 'upright',
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: { ...anchor, radius, count, beat, turn: u => 1.43-.81*swing(u)+side*.35 },
    });
    fx.shape(swingingHeart, {
      name: 'heart', size, close, pos: [0, 0, zBloom + 0.12], facing: 'upright',
      color: 'core', color2: 'primary', color3: 'core', glow: .12,
      p: { ...anchor, beat, radius: u => radius(u)*(.24+.126*beat(u)) },
    });
  }
  fx.sound('chime' as Parameters<typeof fx.sound>[0], { volume: .19 });
}

export default defineEffect({
  id: 'ambient.swinging-flower',
  title: 'Swinging flower with silver rings',
  category: 'ambient',
  use: 'Place the flower at the center of a magical garden marker to send silver ripples from its swaying bloom.',
  find: {
    en: ['swinging flower pulsing silver rings', 'swaying blossom', 'silver flower ripples', 'pulsing garden bloom'],
    zh: ['摇摆的花朵', '脉动银环', '花心光波', '摇曳的魔法花'],
  },
  events: ['ambient.fireflies'],
  kind: 'rings',
  objects: ['stem', 'petals', 'heart'],
  timing: 'loop', duration: 3, release: .65,
  extent: 2.3, extentMax: 2.3,
  params: {
    swing: { default: .5, min: .12, max: .64, about: 'Sideways reach of the swinging flower head.' },
    petals: { default: 6, min: 4, max: 9, about: 'Number of lobes around each seed pearl.' },
    radius: { default: .72, min: .49, max: .83, about: 'Radius of the open flower inside the rings.' },
    pulses: { default: 3, min: 1, max: 5, about: 'Light pulses in one full swing.' },
    reach: { default: .29, min: .09, max: .36, about: 'Distance the silver waves travel with each pulse.' },
    width: { default: .061, min: .035, max: .085, about: 'Thickness of the inner silver band.' },
    leaf: { default: .66, min: .4, max: .83, about: 'Length of the leaves flanking the stalk.' },
    flowers: { default: 1, min: 1, max: 3, about: 'Bloom count, adding smaller blossoms at the sides.' },
  },
  variants: {
    nightGarden: {
      about: 'Dark violet flowers pulse with light in succession beside a night path.',
      colors: { primary: '#5ed5dc', secondary: '#170f37', accent: '#3d2462', core: '#fff9ca' },
      params: { flowers: 3, petals: 5, swing: .18, pulses: 2, width: .037 },
      parts: { rings: { off: true } },
    },
    sunwheel: {
      about: 'A many-petalled golden bloom sends quick amber ripples from a sunny checkpoint.',
      colors: ['#73b94a', '#b54920', '#ffb827', '#fff6a0'],
      params: { petals: 9, radius: .81, pulses: 5, swing: .27, width: .079 },
    },
    frostBell: {
      about: 'A small four-petal ice flower rocks slowly inside broad blue waves.',
      colors: ['#57eec9', '#3259ad', '#91d6ef', '#e4fbff'], speed: .72,
      params: { petals: 4, pulses: 1, swing: .63, radius: .5, reach: .36, leaf: .46 },
    },
  },
  build(fx) { flower(fx, false); },
  reduced(fx) { flower(fx, true); },
});
