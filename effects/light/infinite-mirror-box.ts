import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { mirrorTunnel, mirrorBoxFrame } from '../../shapes/infinite-mirror-box.ts';

type Params =
  | 'reflections'
  | 'ratio'
  | 'reflectivity'
  | 'thickness'
  | 'view'
  | 'sway'
  | 'pulse'
  | 'rim'
  | 'lamp'
  | 'glints'
  | 'glintSize';

// Half-extents in effect units: the casing is the widest part (extent 1.68), the mirror tunnel overlaps under it.
const TUNNEL_W = 1.72;
const TUNNEL_H = 1.28;
const BOX_W = 1.72;
const BOX_H = 1.28;

/** Both versions share one builder; `calm` is the reduced-motion one: the pulse barely moves and sway settles. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { reflections, ratio, reflectivity, thickness, view, sway, pulse, rim, lamp, glints, glintSize } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const vpx = view * 0.5;
  const swayAmp = sway * (calm ? 0.15 : 1);
  const pulseAmp = pulse * (calm ? 0.3 : 1);
  const hw = TUNNEL_W * k;
  const hh = TUNNEL_H * k;
  // The whole box shrinks shut over the release; sprites are gone in the first two fifths of it.
  const shut = keys([0, 1], [0.35, 1], [1, 0]);
  const shutFast = keys([0, 1], [0.4, 0], [1, 0]);

  // The lamp rides the same sway as the shader's vanishing point, so it always sits where the mirrors converge.
  const vp = (u: number): [number, number] => [
    (vpx + swayAmp * 0.06 * Math.sin(TAU * u)) * hw,
    swayAmp * 0.045 * Math.sin(2 * TAU * u + 1.1) * hh,
  ];
  const breath = (u: number): number => 0.5 + 0.5 * Math.sin(TAU * u);

  // ---- The reflection tunnel: nested frames receding toward the vanishing point.
  fx.shape(mirrorTunnel, {
    name: 'mirrors',
    size: [hw, hh],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.16 : 0,
    close: { size: shut },
    p: { ratio, band: thickness, reflections, reflectivity, vx: vpx, sway: swayAmp, pulse: pulseAmp },
  });

  // ---- The casing: beveled mirror-box frame. A game with its own box hides this object part with objects: false.
  fx.shape(mirrorBoxFrame, {
    name: 'boxFrame',
    size: [BOX_W * k, BOX_H * k],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.08 : 0,
    close: { size: shut },
    p: { rim: rim / BOX_H, round: 0.15 / BOX_H, sheen: soft ? 0.8 : 0.5 },
  });

  // ---- The lamp at the centre of the endless reflection: soft halo, then a hot core with an accent rim.
  if (flat) {
    // Flat themes have no see-through paint: a solid outer disc stands in for the halo without dithering.
    fx.shape(disc, {
      name: 'glow',
      pos: vp,
      size: (u) => 0.52 * lamp * k * (0.94 + 0.08 * breath(u)),
      color: 'accent', color2: 'primary',
      close: { size: shut },
      p: { radius: 0.8, hole: -0.1, bloom: 0.5 },
    });
  } else {
    fx.shape(glow, {
      name: 'glow',
      pos: vp,
      size: 0.7 * lamp * k,
      color: 'core', color2: 'primary',
      alpha: (u) => 0.62 + 0.3 * breath(u),
      glow: 0.85,
      close: { size: shut },
      p: { radius: 1, power: 2.6 },
    });
  }
  fx.shape(disc, {
    name: 'glow',
    pos: vp,
    size: (u) => 0.3 * lamp * k * (0.92 + 0.1 * breath(u)),
    color: 'accent', color2: 'core',
    glow: 0.8,
    close: { size: shut },
    p: { radius: 0.8, hole: -0.1, bloom: 0.8 },
  });

  // ---- Glints drifting up inside the box like dust catching the light.
  fx.sprites({
    name: 'glints',
    sprite: 'spark',
    rate: glints * fx.intensity,
    life: [0.75, 1],
    from: { shape: 'box', w: 2.16 * k, h: 1.36 * k },
    dir: Math.PI / 2, spread: 0.8,
    speed: [0.06, 0.26],
    gravity: -0.12, drag: 0.55,
    wobble: { amp: 0.08 * glintSize, freq: 2.4 },
    size: [0.03, 0.065].map((v) => v * glintSize * k) as [number, number],
    aspect: [1, 1.7],
    rot: 'velocity',
    alphaOver: fade(0.15, 0.4),
    color: ['core', 'accent', 'primary'],
    glow: 0.9,
    close: { size: shutFast },
  });

  fx.sound('hum', { loop: true, volume: 0.22 });
}

export default defineEffect({
  id: 'light.infinite-mirror-box',
  title: 'Infinite mirror box',
  category: 'light',
  use: 'Place over a mirror box, vanity light box or portal device to show its endless receding reflection of light.',
  find: {
    en: ['infinite mirror box', 'infinity mirror', 'mirror tunnel', 'receding reflections', 'mirror box light', 'endless reflection'],
    zh: ['无限镜面盒', '无限反射', '镜中镜', '镜面隧道', '镜屋', '倒影无穷'],
  },
  events: ['portal.open', 'teleport.gate'],
  timing: 'loop',
  duration: 3,
  release: 0.5,
  extent: 1.72,
  extentMax: 1.9,
  kind: 'echo',
  objects: ['boxFrame'],
  params: {
    reflections: { default: 13, min: 6, max: 22, about: 'How many nested reflections show before they melt into the lamp.' },
    ratio: { default: 0.77, min: 0.64, max: 0.85, about: 'How fast each reflection shrinks toward the centre; smaller packs them deeper.' },
    reflectivity: { default: 0.84, min: 0.55, max: 0.96, about: 'Share of light each bounce keeps; lower fades distant reflections faster.' },
    thickness: { default: 0.42, min: 0.22, max: 0.66, about: 'Thickness of each reflected frame ring.' },
    view: { default: 0.1, min: -0.4, max: 0.4, about: 'How far the vanishing point sits off-centre for an angled view; 0 looks straight in.' },
    sway: { default: 0.6, min: 0, max: 1.4, about: 'How much the vanishing point and lamp drift side to side; 0 for a still reflection.' },
    pulse: { default: 0.6, min: 0, max: 1.5, about: 'Strength of the light wave travelling down the mirrors; 0 for a steady glow.' },
    rim: { default: 0.24, min: 0.14, max: 0.36, about: 'Width of the outer box casing in units.' },
    lamp: { default: 1, min: 0.5, max: 1.8, about: 'Size and brightness of the lamp at the vanishing point.' },
    glints: { default: 9, min: 0, max: 26, about: 'Glints drifting inside the box per second; 0 for none.' },
    glintSize: { default: 1, min: 0.5, max: 1.8, about: 'Size of the drifting glints.' },
  },
  variants: {
    deep: {
      about: 'A long hall of mirrors: many tight, slowly fading reflections.',
      params: { reflections: 20, ratio: 0.7, reflectivity: 0.9, thickness: 0.34 }, speed: 0.75,
    },
    pulse: {
      about: 'A bright wave of light races down the mirrors with a livelier sway and a larger lamp.',
      params: { pulse: 1.4, sway: 1.1, lamp: 1.3, ratio: 0.8 }, speed: 1.5,
    },
    jewel: {
      about: 'Rose and violet mirrors around a large warm lamp in a thick casing.',
      colors: ['#ff4fa3', '#7a34ff', '#ffe46b'],
      params: { lamp: 1.5, rim: 0.32, reflections: 10, thickness: 0.5 },
    },
    still: {
      about: 'Quiet glass: no pulse or sway and a deep stack of faint reflections.',
      params: { pulse: 0, sway: 0, reflections: 16, reflectivity: 0.88, ratio: 0.72 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
