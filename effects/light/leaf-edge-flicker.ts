import { defineEffect, fade, keys, type Role } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { lampBeam, lampHood, leafFan } from '../../shapes/leaf-edge-lamp.ts';

type Param = 'radius' | 'leaves' | 'spread' | 'breadth' | 'arch' | 'edgeWidth' | 'flickers' | 'glints' | 'lampSize' | 'motes';

const TAU = Math.PI * 2;
/** One loop is two seconds: a whole number of drawings at 12 and 15 frames a second. */
const PERIOD = 2;
const RELEASE = 0.5;

/** The lamp's brightness over one loop: steady, then a quick gutter down and a slow rise, `F` times per period. */
function lampPower(u: number, F: number, shift: number, calm: boolean): number {
  if (calm) return 0.86 + 0.14 * Math.cos(TAU * u);
  const c = ((((u + shift) * F) % 1) + 1) % 1;
  const x = (c - 0.52) / 0.16;
  const b = x > -1 && x < 1 ? 1 - x * x : 0;
  return 1 - 0.8 * b * b;
}

function make(fx: Fx<Param>, calm: boolean): void {
  const { radius, leaves, spread, breadth, arch, edgeWidth, glints, lampSize, motes } = fx.p;
  const F = Math.max(1, Math.round(fx.p.flickers));
  const n = Math.max(3, Math.min(7, Math.round(leaves)));
  const soft = fx.look.edge > 0.2;
  const k = Math.sqrt(fx.intensity);
  const shift = fx.rand.range(0, 0.09);
  const power = (u: number) => lampPower(u, F, shift, calm);
  const tempo = calm ? 1 : F;
  const closeShape = {
    size: keys([0, 1], [0.42, 1], [1, 0]),
    alpha: keys([0, 1], [0.55, 1], [1, 0]),
  };

  // The leaves are the object; when the game recolours the play (or this part) the leaf body takes the main,
  // second and third colours, and unrecoloured it is a green leaf with golden veins.
  const leafMain: Role = fx.recoloured('leaves') ? 'primary' : 'good';
  const leafShade: Role = fx.recoloured('leaves') ? 'secondary' : 'good';
  const leafVein: Role = fx.recoloured('leaves') ? 'accent' : 'gold';

  // Layout: the leaf fan is centred on the origin (the plant), the lamp hangs a short gap above its tips.
  const lampY = 0.8 * radius + 0.5 + 0.14 * lampSize;
  const lampAt: Vec2 = [0, lampY];
  const beamTop = lampY + 0.03;
  const beamBottom = -0.55 * radius;
  const beamW = 0.92 * radius;
  const fanPhase = (u: number) => u * TAU;
  const fan = {
    leaves: n, spread, breadth, arch, edge: edgeWidth, cells: 6,
    power, phase: fanPhase, tempo, glint: Math.min(1.8, glints * k),
  };

  // ---- the cone of light falling from the lamp onto the leaves (soft themes only: flat paint makes a heavy wedge)
  if (soft) {
    fx.shape(lampBeam, {
      name: 'beam', dur: PERIOD, pos: [0, (beamTop + beamBottom) / 2],
      size: [beamW, (beamTop - beamBottom) / 2],
      color: 'primary', color2: 'accent', glow: 0.35,
      p: { power: u => power(u) * (0.65 + 0.35 * k), top: 0.14 },
      close: closeShape,
    });
  }

  // ---- the halo around the lamp head, guttering with it
  if (soft) {
    fx.shape(glow, {
      name: 'lamp', dur: PERIOD, pos: lampAt, size: lampSize * 1.45 * k,
      color: 'primary', color2: 'core', glow: 0.85,
      alpha: u => 0.3 + 0.7 * power(u),
      p: { radius: 1, power: 2.4 },
      close: { alpha: keys([0, 1], [0.55, 1], [1, 0]) },
    });
  }

  // ---- the leaf bodies (object part)
  fx.shape(leafFan, {
    name: 'leaves', dur: PERIOD, size: radius,
    color: leafMain, color2: leafShade, color3: leafVein, glow: 0,
    p: { ...fan, layer: 0 },
    close: closeShape,
  });

  // ---- the flickering light crawling along the leaf edges
  fx.shape(leafFan, {
    name: 'edges', dur: PERIOD, size: radius,
    color: 'core', color2: 'primary', color3: 'accent', glow: soft ? 0.55 : 0,
    p: { ...fan, layer: 1 },
    close: closeShape,
  });

  // ---- star glints twinkling off the edges
  fx.shape(leafFan, {
    name: 'glints', dur: PERIOD, size: radius,
    color: 'core', color2: 'primary', color3: 'accent', glow: soft ? 0.7 : 0,
    p: { ...fan, layer: 2 },
    close: closeShape,
  });

  // ---- the hanging lamp head (object part)
  fx.shape(lampHood, {
    name: 'lamp', dur: PERIOD, pos: lampAt, size: lampSize,
    color: 'core', color2: 'secondary', color3: 'accent', glow: soft ? 0.3 : 0,
    p: { power },
    close: closeShape,
  });
  fx.light({
    name: 'lamp', pos: lampAt, color: 'primary', radius: 2.4 * radius,
    intensity: u => (0.3 + 0.95 * power(u)) * (0.7 + 0.3 * k),
    close: { alpha: keys([0, 1], [0.55, 1], [1, 0]) },
  });

  // ---- dust motes twinkling in the light
  fx.sprites({
    name: 'motes', sprite: 'mote', rate: motes * fx.intensity, life: [0.5, 1],
    from: { shape: 'box', w: 1.1 * radius, h: 0.75 * radius, at: [0, 0.1 * radius] },
    dir: Math.PI / 2, spread: 2.4, speed: [0.02, 0.1], gravity: -0.12, drag: 0.4,
    size: [0.035, 0.072], sizeOver: fade(0.15, 0.4),
    alphaOver: soft ? fade(0.2, 0.35) : undefined,
    color: ['core', 'accent', 'primary'], glow: 1,
    wobble: { amp: 0.05, freq: 1.1 },
    each: (p) => {
      if (soft) p.alpha *= 0.4 + 0.6 * Math.pow(Math.max(0, Math.sin(p.r[0] * TAU + p.age * 9)), 2);
    },
    close: { size: keys([0, 1], [0.4, 0], [1, 0]), alpha: keys([0, 1], [0.4, 0], [1, 0]) },
  });

  fx.sound('hum', { loop: true, volume: 0.2 });
}

export default defineEffect({
  id: 'light.leaf-edge-flicker',
  title: 'Leaf edges flickering under a lamp',
  category: 'light',
  use: 'Play over a leafy plant beneath a hanging lamp when the lamp gutters and bright glints flicker along the leaf edges; stop it when the scene moves on.',
  find: {
    en: ['leaf edges flickering under lamp', 'leaf rim flicker', 'leaves under a flickering lamp', 'flickering leaf edges', 'foliage rim light', 'lamp glint on leaves'],
    zh: ['叶片边缘在灯下闪烁', '树叶边缘闪光', '灯下树叶闪烁', '叶片边缘微光', '摇晃的灯光照叶'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.9,
  center: [0, 0.62],
  extentMax: 2.4,
  kind: 'rim',
  objects: ['leaves', 'lamp'],
  params: {
    radius: { default: 1.12, min: 0.86, max: 1.38, about: 'Half-size of the leaf spray, in units.' },
    leaves: { default: 5, min: 3, max: 7, about: 'How many leaves fan out from the stalk; rounded to a whole number.' },
    spread: { default: 0.84, min: 0.5, max: 1.18, about: 'Half-angle of the leaf fan in radians: 0.5 a narrow spray, 1.18 a wide one.' },
    breadth: { default: 0.17, min: 0.1, max: 0.26, about: 'Half-width of each leaf as a share of its length.' },
    arch: { default: 0.14, min: 0, max: 0.32, about: 'How strongly each leaf curves along its midrib; 0 for straight leaves.' },
    edgeWidth: { default: 0.062, min: 0.035, max: 0.095, about: 'Width of the flickering light along each leaf edge, in shape units.' },
    flickers: { default: 3, min: 1, max: 4, about: 'How many times the lamp gutters per two-second loop; rounded to a whole number.' },
    glints: { default: 0.9, min: 0, max: 1.5, about: 'Size and brightness of the star glints along the edges; 0 for none.' },
    lampSize: { default: 0.62, min: 0.46, max: 0.86, about: 'Size of the hanging lamp head and its halo.' },
    motes: { default: 9, min: 0, max: 22, about: 'Dust motes drifting in the lamp light each second; 0 for none.' },
  },
  variants: {
    sodium: {
      about: 'A tired orange sodium lamp gutters slowly over warm-lit leaves with no dust in the air.',
      colors: ['#ff9d3a', '#7a3410', '#ffd27a', '#fff7e0'],
      params: { flickers: 1, lampSize: 0.82, glints: 1.2, radius: 1.18 },
      parts: { motes: { off: true } },
    },
    moonlit: {
      about: 'A cool blue lamp barely wavers over narrow curling leaves with dust thick in the beam.',
      colors: ['#9fd8ff', '#264a7a', '#dff3ff', '#ffffff'],
      params: { flickers: 2, arch: 0.3, breadth: 0.11, spread: 0.62, glints: 0.6, motes: 16, lampSize: 0.5, radius: 1.05 },
    },
    gusty: {
      about: 'Seven broad leaves fanned wide shiver under a fast-stuttering lamp with heavy edge glints.',
      colors: ['#d8ff5a', '#2f7a2a', '#ffe14d', '#ffffff'],
      params: { leaves: 7, spread: 1.15, breadth: 0.22, edgeWidth: 0.085, flickers: 4, glints: 1.4, radius: 1.3 },
    },
    spellbound: {
      about: 'Violet edge glints shimmer across a curled six-leaf spray with no lamp, beam or dust in sight.',
      colors: ['#c08bff', '#4a1f8f', '#ff9de0', '#ffffff'],
      params: { leaves: 6, spread: 1.05, arch: 0.28, edgeWidth: 0.09, glints: 1.3, flickers: 2 },
      parts: { lamp: { off: true }, beam: { off: true }, motes: { off: true } },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
