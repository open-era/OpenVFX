import { defineEffect, keys, TAU } from '../../core/index.ts';
import { frostedSilk } from '../../shapes/frosted-silk.ts';

type WebBuilder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function weave(fx: WebBuilder, calm: boolean) {
  const p = fx.p;
  const size = p.radius! * Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const close = { size: keys([0, 1], [0.25, 0.84], [0.8, 0], [1, 0]) };
  const ribbonClose = { size: close.size, alpha: close.size };
  const swayAmp = p.sway! * (calm ? 0.09 : 1);
  const twist = fx.rand.sign();
  const silk = {
    size, close, facing: 'upright' as const,
    p: {
      rays: Math.round(p.spokes!), rows: Math.round(p.loops!), slack: p.slack!,
      sway: swayAmp, weight: p.thread! * (flat ? 1.24 : 1),
      dew: p.droplets!, gleam: calm ? 0.08 : 1,
    },
  };
  // Four 3D anchor guy-lines tie the upright web into space forward and back, bowing in the breeze.
  const anchors = [0.68, 2.42, 3.85, 5.56];
  for (let i = 0; i < anchors.length; i++) {
    const a = anchors[i]!;
    const ca = Math.cos(a), sa = Math.sin(a);
    const zSign = (i % 2 ? -1 : 1) * twist;
    fx.ribbon({
      name: 'spokes', segments: 10, color: ['secondary', 'primary', 'core'], glow: 0.22,
      width: size * p.thread! * (flat ? 1.3 : 1.05), taper: s => 1 - 0.35 * s, close: ribbonClose,
      path: (s, u) => {
        const gust = Math.sin(TAU * u + i * 0.9) * swayAmp * (1 - s) * 0.4;
        const r = size * (0.58 + 0.25 * s);
        const sag = -4 * s * (1 - s) * p.slack! * size * 0.45;
        return [ca * r + gust * size, sa * r + sag, zSign * size * (0.04 + 0.42 * s)];
      },
    });
  }
  fx.shape(frostedSilk, {
    ...silk, name: 'spokes', pos: [0, 0, -0.06], color: 'secondary', color2: 'primary', color3: 'core',
    glow: 0.22, p: { ...silk.p, layer: 0 },
  });
  fx.shape(frostedSilk, {
    ...silk, name: 'silk', pos: [0, 0, 0], color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0.28, p: { ...silk.p, layer: 1 },
  });
  fx.shape(frostedSilk, {
    ...silk, name: 'rime', pos: [0, 0, 0.08], color: 'core', color2: 'primary', color3: 'accent',
    glow: 0.5, p: { ...silk.p, weight: p.frost!, layer: 2 },
  });
  fx.shape(frostedSilk, {
    ...silk, name: 'droplets', pos: [0, 0, 0.14], color: 'accent', color2: 'secondary', color3: 'core',
    glow: 0.45, p: { ...silk.p, weight: p.beadSize!, layer: 3 },
  });
  fx.sound('wind' as Parameters<typeof fx.sound>[0], { loop: true, volume: 0.12 });
}

export default defineEffect({
  id: 'nature.swaying-frosted-spiderwebs',
  title: 'Swaying frosted spiderwebs',
  category: 'nature',
  use: 'Place the hub between bare twigs or in an icy window to catch the breeze and the morning light.',
  find: {
    en: ['swaying frosted spiderwebs', 'icy cobweb in the wind', 'hoarfrost on spider silk', 'swaying orb web', 'frozen dew on a spider web'],
    zh: ['摇曳的结霜蛛网', '风中晃动的蜘蛛网', '蛛丝挂霜', '结冰的露珠'],
  },
  events: ['weather.snow'],
  timing: 'loop', duration: 4, release: 0.65,
  extent: 3, extentMax: 3.8,
  kind: 'branch', objects: [], elemental: true,
  params: {
    radius: { default: 3, min: 2.2, max: 3.8, about: 'Half span of the space between the anchor threads.' },
    spokes: { default: 12, min: 8, max: 16, about: 'Number of radial threads tied at the hub.' },
    loops: { default: 6, min: 4, max: 8, about: 'Number of scalloped turns in the catching silk.' },
    slack: { default: 0.075, min: 0.025, max: 0.14, about: 'How deeply each span bows between its supports.' },
    sway: { default: 0.14, min: 0.035, max: 0.22, about: 'Sideways travel of the loose centre in a gust.' },
    thread: { default: 0.023, min: 0.015, max: 0.031, about: 'Thickness of the strands relative to the span.' },
    frost: { default: 0.03, min: 0.009, max: 0.043, about: 'Size of the jagged frost crystals clinging to the silk.' },
    droplets: { default: 0.32, min: 0.18, max: 0.85, about: 'Share of the outer spans carrying a bead of dew.' },
    beadSize: { default: 0.032, min: 0.02, max: 0.049, about: 'Radius of the largest droplets relative to the web.' },
  },
  variants: {
    glowingDew: {
      about: 'Large luminous beads roll in the breeze with the silk in a moonlit garden.',
      colors: ['#62dbff', '#5366ce', '#76ffe1', '#efffff'],
      params: { droplets: 0.74, beadSize: 0.046, frost: 0.01, loops: 5, sway: 0.2 },
      parts: { droplets: { glow: 1.6 } },
    },
    deepFreeze: {
      about: 'A heavy lace of blue ice moves slowly on stiff strands after a hard freeze.',
      colors: ['#9ddaff', '#5978bc', '#c6f7ff'], speed: 0.63,
      params: { spokes: 14, loops: 7, frost: 0.036, thread: 0.017, sway: 0.05 },
    },
    tornSilk: {
      about: 'Sparse amber silk with deep scallops sways quickly in a draughty attic.',
      colors: ['#ffca72', '#b26344', '#ffe3a6'], speed: 1.35,
      params: { loops: 4, spokes: 8, slack: 0.14, sway: 0.21, droplets: 0.2 },
      parts: { rime: { off: true } },
    },
  },
  build(fx) { weave(fx, false); },
  reduced(fx) { weave(fx, true); },
});
