import { defineEffect, keys } from '../../core/index.ts';
import { beadedLace } from '../../shapes/beaded-lace.ts';

function hang(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const p = fx.p;
  const shared = {
    count: Math.round(p.count!), thread: p.thread!, bead: p.bead!, drop: p.drop!,
    sway: p.sway! * (calm ? 0.12 : 1), cast: p.cast!, softness: p.softness!,
  };
  const size = 2.4 * Math.sqrt(fx.intensity);
  const close = { size: keys([0, 1], [0.22, 0.86], [0.69, 0], [1, 0]) };
  // The shadow falls on the wall well behind the lace and the beads hang proud in front of the lace cloth;
  // every 2D position stays the same.
  fx.shape(beadedLace, {
    name: 'shadow', size, dur: 4, close, glow: 0, pos: [0, 0, -0.55], facing: 'upright',
    color: fx.recoloured('shadow', true) ? 'primary' : 'dark', color2: 'secondary',
    p: { ...shared, pass: 0 },
  });
  fx.shape(beadedLace, {
    name: 'lace', size, dur: 4, close, glow: 0, pos: [0, 0, 0], facing: 'upright',
    color: 'primary', color2: 'secondary', color3: 'accent', p: { ...shared, pass: 1 },
  });
  fx.shape(beadedLace, {
    name: 'beads', size, dur: 4, close, glow: 0, pos: [0, 0, 0.1], facing: 'upright',
    color: 'accent', color2: 'secondary', color3: 'core', p: { ...shared, pass: 2 },
  });
  fx.sound('wind' as Parameters<typeof fx.sound>[0], { loop: true, volume: 0.09 });
}

export default defineEffect({
  id: 'shadow.beaded-lace',
  title: 'Swinging beaded lace casting shadows',
  category: 'shadow',
  use: 'Place across a window or doorway to cast the moving pattern of a beaded lace valance on the wall behind it.',
  find: {
    en: ['swinging beaded lace casting shadows', 'pearl fringe', 'swaying lace curtain', 'scalloped valance shadow'],
    zh: ['摇曳的串珠蕾丝投影', '珠帘影子', '花边窗帘', '摇摆的流苏'],
  },
  events: [],
  kind: 'shadow',
  objects: ['lace', 'beads'],
  timing: 'loop', duration: 4, release: 0.5,
  extent: 2.4, extentMax: 2.4,
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of flower fans and hanging strands across the valance.' },
    thread: { default: 0.014, min: 0.011, max: 0.019, about: 'Weight of the stitched cords and petal borders.' },
    drop: { default: 0.4, min: 0.24, max: 0.55, about: 'Length of each long strand below the scallops.' },
    bead: { default: 0.049, min: 0.032, max: 0.068, about: 'Radius of the pendants and their smaller spacer pearls.' },
    sway: { default: 0.15, min: 0.035, max: 0.23, about: 'Sideways travel at the tips of the moving fringe.' },
    cast: { default: 0.26, min: 0.1, max: 0.34, about: 'Distance the projected pattern falls below the lace.' },
    softness: { default: 0.031, min: 0.012, max: 0.068, about: 'Width of the shadow penumbra in soft light.' },
  },
  variants: {
    wallShadow: {
      about: 'Project only a soft lace shadow across a wall in a gentle draft.',
      objects: false, speed: 0.58, params: { cast: 0.15, sway: 0.08, softness: 0.056, drop: 0.26 },
    },
    glassDrops: {
      about: 'Three long strands of sea glass swing widely below an airy border.',
      colors: ['#65c8d9', '#306691', '#bdfff1'], params: { count: 3, bead: 0.068, drop: 0.54, sway: 0.22, thread: 0.011 },
    },
    brocade: {
      about: 'A close fringe of short gold drops trims a heavy red festival curtain.',
      colors: ['#dc4956', '#702a54', '#ffc463'], params: { count: 7, bead: 0.036, thread: 0.015, drop: 0.25, cast: 0.13 },
    },
    meltedWax: {
      about: 'Long thick wax strands sway heavily and throw an uneven melted shadow across the wall.',
      colors: ['#f2ddb0', '#9a5a24', '#ffe9b8'], speed: 0.62,
      params: { count: 4, thread: 0.019, drop: 0.55, bead: 0.032, sway: 0.23, cast: 0.34, softness: 0.036 },
    },
  },
  build(fx) { hang(fx, false); },
  reduced(fx) { hang(fx, true); },
});
