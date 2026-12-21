import { defineEffect, fade, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { powderPulse, powderWall } from '../../shapes/powder-wave-wall.ts';

type Params = 'width' | 'height' | 'waves' | 'swell' | 'pulses' | 'reach' | 'grit' | 'dust' | 'fall';

const DUR = 2;
const RELEASE = 0.6;

function build(fx: Fx<Params>): void {
  const p = fx.p;
  const calm = !!fx.reduced;
  const scale = Math.sqrt(fx.intensity);
  const halfW = p.width * 0.5 * scale;
  const halfH = p.height * 0.5 * scale;
  const waves = Math.max(1, Math.round(p.waves));
  const pulses = Math.max(1, Math.min(4, Math.round(calm ? Math.max(1, p.pulses * 0.5) : p.pulses)));
  const swell = p.swell * (calm ? 0.58 : 1);
  const cycles = calm ? 1 : 2;
  const seed = fx.rand.range(0.4, 38.6);
  const soft = fx.look.solid === 0;
  const wallW = p.width * 0.5;
  const wallH = p.height * 0.5;
  const wallHalfW = wallW * 1.07 * scale;
  const wallHalfH = wallH * 1.07 * scale;
  const pulseW = (wallW * 0.95 + 0.42 + 0.34 * p.reach) * scale;
  const pulseH = (wallH * 0.95 + 0.36 + 0.26 * p.reach) * scale;

  const shrink = (u: number): number => Math.max(0, 1 - u) ** 1.6;
  const closeShape = { size: shrink, alpha: (u: number): number => Math.max(0, 1 - u / 0.86) ** 1.4 };
  const closeSpray = {
    size: (u: number): number => Math.max(0, 1 - u / 0.86) ** 2,
    alpha: (u: number): number => Math.max(0, 1 - u / 0.4) ** 2,
  };

  const surface = { pass: 0, grain: p.grit, waves, swell, cycles, seed, warp: 0.55 };

  fx.shape(powderWall, {
    name: 'wall', dur: DUR, size: [wallHalfW, wallHalfH], close: closeShape,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.05,
    p: surface,
  });
  fx.shape(powderWall, {
    name: 'crests', dur: DUR, size: [wallHalfW, wallHalfH], close: closeShape,
    color: 'accent', color2: 'primary', color3: 'core', glow: 0.32,
    p: { ...surface, pass: 1 },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'aura', dur: DUR, size: [wallHalfW * 1.18, wallHalfH * 1.4], close: closeShape,
      color: 'primary', color2: 'secondary', glow: 0.5,
      alpha: (u: number): number => 0.15 + 0.07 * Math.cos(TAU * cycles * u),
      p: { radius: 1, power: 2 },
    });
  }
  fx.shape(powderPulse, {
    name: 'pulses', dur: DUR, size: [pulseW, pulseH], close: closeShape,
    color: 'accent', color2: 'primary', color3: 'core', glow: 0.5,
    p: { pulses, cycles, thin: 0.105, seed, grain: 32 },
  });
  fx.field({
    name: 'dust', sprite: 'mote',
    rate: Math.round(p.dust * fx.intensity),
    life: [0.7, 1.45],
    from: { shape: 'box', w: halfW * 1.72, h: halfH * 1.62 },
    dir: Math.PI / 2, spread: 2.5,
    speed: [0.08, 0.52],
    gravity: 0.3, drag: 1.35,
    size: [0.038 * scale, 0.09 * scale],
    sizeOver: (u: number): number => 0.68 + 0.42 * Math.sin(Math.PI * u),
    alphaOver: fade(0.14, 0.4),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: 0.4,
    flow: { strength: 0.22, scale: 0.62, scroll: 0.9 },
    close: closeSpray,
  });
  fx.sprites({
    name: 'clumps', sprite: 'puff',
    rate: Math.round(p.fall * fx.intensity),
    life: [0.55, 1.05],
    from: { shape: 'line', from: [-halfW * 0.84, -halfH * 0.8], to: [halfW * 0.84, -halfH * 0.8] },
    dir: -Math.PI / 2, spread: 0.9,
    speed: [0.12, 0.5],
    gravity: 1.15, drag: 0.5,
    size: [0.06 * scale, 0.14 * scale],
    sizeOver: (u: number): number => 0.72 + 0.42 * Math.sin(Math.PI * Math.min(1, u * 1.12)),
    alphaOver: fade(0.1, 0.45),
    color: ['accent', 'primary', 'secondary'],
    glow: 0.18,
    close: closeSpray,
  });
  fx.sound('hum', { loop: true, volume: calm ? 0.13 : 0.19, pitch: 0.78 });
  fx.sound('shimmer', { loop: true, volume: calm ? 0.05 : 0.08, pitch: 1.08 });
}

export default defineEffect({
  id: 'ambient.powder-wall-waves',
  title: 'Purple powder wall pulses',
  category: 'ambient',
  use: 'Centre on a wall or barrier to show a floating panel of purple powder that swells and sends out pulsing waves.',
  find: {
    en: ['purple powder wall pulses waves', 'purple powder wall', 'pulsing powder curtain', 'violet dust wall ripples', 'powder shockwave wall'],
    zh: ['紫色粉末墙脉动波纹', '紫粉墙脉冲波', '紫色粉尘墙起伏', '粉末墙波纹'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: DUR,
  release: RELEASE,
  attack: 0.25,
  extent: 3.05,
  extentMax: 3.75,
  kind: 'vapour',
  objects: [],
  params: {
    width: { default: 4.6, min: 3.4, max: 5.8, about: 'Width of the powder wall in units.' },
    height: { default: 2.9, min: 2.0, max: 3.7, about: 'Height of the powder wall in units.' },
    waves: { default: 4, min: 2, max: 7, about: 'Ripple crests across the wall, rounded to a whole number.' },
    swell: { default: 1, min: 0.35, max: 1.6, about: 'How strongly each pulse lifts and brightens the powder.' },
    pulses: { default: 2, min: 1, max: 4, about: 'Pulse fronts that leave the wall each loop, rounded to a whole number.' },
    reach: { default: 1, min: 0.6, max: 1.4, about: 'How far each pulse front travels past the wall face.' },
    grit: { default: 46, min: 24, max: 70, about: 'Powder grain count across the wall: higher is finer dust.' },
    dust: { default: 320, min: 0, max: 640, about: 'Loose powder motes streaming off the wall each second; 0 for none.' },
    fall: { default: 20, min: 0, max: 46, about: 'Powder clumps shaken loose from the wall each second; 0 for none.' },
  },
  variants: {
    violet: {
      about: 'A deep violet powder wall breathes wide ripples and sheds soft glowing dust.',
      colors: ['#a259ff', '#4b1f9e', '#f18bff', '#fff0ff'],
      params: { swell: 1.15, dust: 360, fall: 18, pulses: 2, waves: 4 },
    },
    hushed: {
      about: 'A quiet pale-lilac wall with gentle swells, drifting powder and no shock rings or falling clumps.',
      colors: ['#c79bff', '#5d3aa8', '#ffd0f4', '#ffffff'],
      params: { swell: 0.7, waves: 3, pulses: 1, dust: 420, fall: 0 },
      parts: { pulses: { off: true }, clumps: { off: true } },
      speed: 0.8,
    },
    violetStorm: {
      about: 'A fast, wide violet burst that snaps out four bright shock fronts and drags heavy falling clumps.',
      colors: ['#8f5bff', '#3a1378', '#ff7bd5', '#ffe9ff'],
      params: { swell: 1.5, pulses: 4, reach: 1.3, fall: 42, grit: 60, dust: 460 },
      speed: 1.3,
    },
    smallPanel: {
      about: 'A compact narrow powder panel pulsing quickly for a doorway or a small screen.',
      colors: ['#b071ff', '#4a2b8f', '#ff9de2', '#fff4ff'],
      params: { width: 3.4, height: 2.0, waves: 3, pulses: 3, swell: 0.95, dust: 240, fall: 14 },
      scale: 0.62,
    },
  },
  build,
  reduced: build,
});
