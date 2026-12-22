import { defineEffect } from '../../core/index.ts';
import { contactPlate, terminalShadow, terminalPins, probeSleeve, probeTip, probeAura, floatingShadow } from '../../shapes/electrode-sweep.ts';

function smooth(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'shadow.electrode-sweep', title: 'Glowing electrode casts moving shadows', category: 'shadow',
  kind: 'shadow', objects: ['plate', 'pins', 'sleeve', 'tip'], elemental: true,
  use: 'Place at the centre of a powered workbench to sweep a glowing electrode over the contacts and swing their shadows across the plate.',
  find: {
    en: ['glowing electrode casts moving shadows', 'electric probe moving shadows', 'sweeping light over terminals', 'moving light source shadow projection'],
    zh: ['发光电极投下移动的阴影', '电极照明', '扫过接线柱的光影', '动态投影'],
  },
  events: ['level.start'], timing: 'once', duration: 4, extent: 2.6, extentMax: 3.12,
  params: {
    radius: { default: 2.6, min: 1.8, max: 3.12, about: 'Overall radius of the work area in game units.' },
    orbit: { default: 0.49, min: 0.29, max: 0.58, about: 'Horizontal reach of the moving light across the plate.' },
    depth: { default: 0.16, min: 0.07, max: 0.23, about: 'Depth of the elliptical path as seen from above.' },
    reach: { default: 0.82, min: 0.4, max: 1.19, about: 'Length of the shadows cast away from the tip.' },
    width: { default: 0.054, min: 0.035, max: 0.077, about: 'Radius of each contact and its attached shadow.' },
    bulb: { default: 0.112, min: 0.079, max: 0.169, about: 'Radius of the incandescent electrode tip.' },
    spread: { default: 0.38, min: 0.24, max: 0.56, about: 'Radius of the moving pool of light.' },
    turns: { default: 1, min: 0.55, max: 1.55, about: 'Revolutions completed while the electrode is powered.' },
  },
  variants: {
    orbitingSphere: {
      about: 'A free amber sphere circles the plate with a flattened shadow following directly beneath it.',
      colors: ['#ffc065', '#5a365f', '#ff7936'], params: { bulb: 0.169, orbit: 0.55, depth: 0.23, spread: 0.29 },
      parts: { sleeve: { off: true }, pins: { off: true }, shadows: { off: true }, corona: { off: true } },
    },
    highVoltage: {
      about: 'A hot violet electrode races past thick terminals and throws long shadows.',
      colors: ['#ac7aff', '#392597', '#54fcff'], params: { turns: 1.51, width: 0.074, reach: 1.16, spread: 0.54, bulb: 0.138 },
    },
    inspection: {
      about: 'A fine green test probe makes one slow pass over narrow contacts.',
      colors: ['#6fffc7', '#165775', '#caff69'], params: { turns: 0.56, depth: 0.08, width: 0.036, spread: 0.25, bulb: 0.081 }, speed: 0.8,
    },
    warningBeacon: {
      about: 'A free red warning beacon spins fast and sweeps long rotating shadows across the contacts.',
      colors: ['#ff3d1c', '#5a0b16', '#ffc247'], params: { turns: 1.55, orbit: 0.56, depth: 0.22, reach: 1.18, width: 0.07, spread: 0.56, bulb: 0.16, radius: 2.9 },
      parts: { sleeve: { off: true } },
    },
  },
  build(fx) {
    const { radius, orbit, depth, reach, width, bulb, spread, turns } = fx.p as Record<'radius' | 'orbit' | 'depth' | 'reach' | 'width' | 'bulb' | 'spread' | 'turns', number>;
    const start = fx.rand.range(2.58, 3.48);
    const phase = fx.rand.range(0, 6.283);
    const angle = (u: number) => start + 6.283 * turns * (fx.reduced ? 0.08 : 1) * (u - 0.035);
    const x = (u: number) => orbit * Math.cos(angle(u));
    const y = (u: number) => -0.14 + depth * Math.sin(angle(u));
    const pulse = (u: number) => 1 + (fx.reduced ? 0.018 : 0.07) * Math.sin(phase + 31.416 * u);
    const size = (u: number) => radius * Math.sqrt(fx.intensity) * smooth(u / 0.085) * smooth((0.988 - u) / 0.14);
    const layer = { dur: fx.duration, size, glow: 0 };
    fx.shape(contactPlate, { ...layer, name: 'plate', color: 'primary', color2: 'secondary', color3: 'accent', p: { x, y, spread } });
    fx.shape(floatingShadow, { ...layer, name: 'footprint', color: 'secondary', color2: 'primary', p: { x, y, bulb } });
    fx.shape(terminalShadow, { ...layer, name: 'shadows', color: 'secondary', color2: 'primary', p: { x, y, reach, width } });
    fx.shape(terminalPins, { ...layer, name: 'pins', color: 'primary', color2: 'secondary', color3: 'accent', p: { x, y, width } });
    fx.shape(probeAura, { ...layer, name: 'corona', color: 'primary', color2: 'accent', glow: 0.73, p: { x, y, bulb, pulse } });
    fx.shape(probeSleeve, { ...layer, name: 'sleeve', color: 'primary', color2: 'secondary', color3: 'accent', p: { x, y, bulb } });
    fx.shape(probeTip, { ...layer, name: 'tip', color: 'core', color2: 'primary', color3: 'accent', glow: 0.24, p: { x, y, bulb, pulse, boost: fx.look.backdrop === 'light' ? 2.4 : 0.2 } });
    fx.sound('sweep', { at: 0.09, pitch: 0.63, volume: 0.21 });
  },
});
