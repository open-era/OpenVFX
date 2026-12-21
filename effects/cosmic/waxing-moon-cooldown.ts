import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { lunarCorona, waxingMoon } from '../../shapes/waxing-moon.ts';

type Param = 'radius' | 'fillStart' | 'shade' | 'halo' | 'rim' | 'rays' | 'count' | 'speed' | 'spread' | 'revealAt';

const DURATION = 2.8;

/** Shared builder: the moon always fills in one steady sweep from crescent to full, then flares once and clears. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { radius, fillStart, shade, halo, rim, rays, count, speed, spread, revealAt } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const R = radius * k;
  const yOff = R * 0.45;
  const revealT = revealAt * DURATION;
  const tail = Math.max(0.12, DURATION - revealT);
  const fadeU = revealAt + (1 - revealAt) * 0.45;
  const shutU = 0.97;
  const tilt = fx.rand.range(-0.55, -0.2);
  const spin0 = fx.rand.range(0, TAU);
  const turn = fx.rand.range(-0.16, 0.16);
  const tailU = (u: number): number => clamp01((u - revealAt) / Math.max(1e-3, 1 - revealAt));
  // One steady, linear waxing: crescent at the start to full at revealAt, then held full while it clears.
  const fillOf = (u: number): number => fillStart + (1 - fillStart) * clamp01(u / revealAt);
  const shut = (u: number): number => 1 - ease.smooth(clamp01((u - fadeU) / Math.max(1e-3, shutU - fadeU)));
  const swell = (u: number): number => 1 + 0.72 * Math.sin(Math.PI * tailU(u));

  // ---- 1. groundRing: moonlight pooled on the floor beneath the moon, growing with the lit face and clearing last.
  const groundR = (u: number): number => R * (1.05 + 0.75 * fillOf(u)) * (1 + 0.12 * Math.sin(Math.PI * tailU(u))) * shut(u);
  fx.mesh({
    name: 'groundRing',
    geometry: 'ring3',
    size: (u) => groundR(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    rim: 0.65,
    emissive: 0.55,
    alpha: 1,
    fallback: {
      shape: ring,
      spec: {
        size: (u) => groundR(u) / 0.68,
        color: 'primary',
        color2: 'secondary',
        glow: soft ? 0.45 : 0.2,
        p: { radius: 0.68, width: 0.11, bloom: 0.8 },
      },
    },
  });

  // ---- 2. halo: a soft aura and a crisp ring around the moon that brighten as it fills and swell at the reveal.
  const haloR = R * halo;
  const quadH = haloR / 0.68;
  if (soft) {
    fx.shape(glow, {
      name: 'halo',
      pos: [0, yOff],
      size: (u) => haloR * 1.18 * shut(u),
      color: 'primary',
      color2: 'secondary',
      glow: 0.55,
      alpha: (u) => (0.28 + 0.34 * fillOf(u)) * shut(u),
      p: { radius: 1, power: 2.2 },
    });
  }
  fx.shape(ring, {
    name: 'halo',
    pos: [0, yOff],
    size: quadH,
    color: 'accent',
    color2: 'secondary',
    glow: soft ? 0.62 : 0.25,
    alpha: shut,
    p: {
      radius: (u) => (haloR * (1 + 0.05 * Math.sin(Math.PI * tailU(u)))) / quadH,
      width: (u) => ((rim * R * (0.32 + 0.68 * fillOf(u)) * swell(u)) / quadH),
      bloom: 1.1,
    },
  });

  // ---- 3. rays: a corona of tapered rays that bursts outward and retracts as the full moon reveals.
  const coronaQuad = R * 2.3;
  fx.shape(lunarCorona, {
    name: 'rays',
    at: revealT,
    dur: tail,
    pos: [0, yOff],
    size: coronaQuad,
    color: 'accent',
    color2: 'primary',
    glow: soft ? 0.75 : 0.3,
    alpha: (u) => clamp01((1 - u) / 0.22),
    p: {
      radius: (R * 0.88) / coronaQuad,
      reach: (u) => ((R * 1.15) / coronaQuad) * Math.sin(Math.PI * Math.pow(clamp01(u), 0.62)),
      rays: Math.round(rays),
      sharp: 1.45,
      spin: (u) => spin0 + turn + (calm ? 0 : 0.35 * u),
      bloom: 1,
    },
  });

  // ---- 4. motes (gathering): motes drift in from a 3-D shell around the moon as its lit face grows.
  const gatherLife = 0.85;
  fx.field({
    name: 'motes',
    sprite: 'mote',
    count: Math.round(count * 0.55 * fx.intensity),
    emit: Math.max(0.2, revealT - gatherLife),
    life: [0.5, gatherLife],
    from3d: { shape: 'sphere', r: R * spread * 1.2, at: [0, yOff, 0] },
    speed: [0.05, 0.25],
    gravity: -0.12,
    drag: 0.9,
    dragZ: 0.6,
    pull: { to: [0, yOff], over: (u) => ease.smooth(u) },
    size: [0.035 * k, 0.075 * k],
    sizeOver: keys([0, 0.12], [0.2, 1], [0.75, 0.8], [1, 0]),
    alphaOver: fade(0.15, 0.28),
    color: ['accent', 'secondary', 'core', 'primary'],
    glow: soft ? 0.85 : 0.4,
    flow: { strength: calm ? 0.03 : 0.08, scale: 0.7, scroll: 0.5, z: 0.04 },
  });

  // ---- 5. moon: the waxing disc itself, crescent at the start and full at the reveal, clearing after the flare.
  fx.shape(waxingMoon, {
    name: 'moon',
    pos: [0, yOff],
    size: R / 0.78,
    rot: tilt,
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? 0.55 : 0.2,
    alpha: shut,
    p: { radius: 0.78, fill: fillOf, shade, bloom: 1 },
  });

  // ---- 6. revealRing: one clean ring expanding off the full moon.
  const quadReveal = (R * 2.05) / 0.78;
  fx.shape(ring, {
    name: 'revealRing',
    at: revealT,
    dur: tail,
    pos: [0, yOff],
    size: quadReveal,
    color: 'accent',
    color2: 'primary',
    glow: soft ? 0.7 : 0.25,
    alpha: (u) => clamp01((1 - u) / 0.2),
    p: {
      radius: (u) => (R * (0.94 + 1.11 * ease.outCubic(u))) / quadReveal,
      width: (u) => ((R * rim * 1.7 * Math.pow(1 - u, 1.4)) / quadReveal),
      bloom: 1.1,
    },
  });

  // ---- 7. flash: the brief hot flare on the full moon, with a light for hosts that have lighting.
  if (soft) {
    fx.shape(glow, {
      name: 'flash',
      at: revealT,
      dur: tail,
      pos: [0, yOff],
      size: (u) => R * 2.2 * (0.4 + 0.6 * ease.outCubic(clamp01(u / 0.35))),
      color: 'core',
      color2: 'accent',
      glow: 0.9,
      alpha: (u) => Math.min(1, u / 0.08) * Math.pow(1 - u, 1.6),
      p: { radius: 1, power: 2 },
    });
  }
  fx.shape(ring, {
    name: 'flash',
    at: revealT,
    dur: tail * 0.8,
    pos: [0, yOff],
    size: R * 1.7,
    color: 'accent',
    color2: 'core',
    glow: soft ? 0.95 : 0.3,
    p: {
      radius: (u) => 0.5 + 0.36 * ease.outCubic(u),
      width: (u) => 0.16 * (1 - u) * (1 - u),
      bloom: 1,
    },
  });
  fx.light({
    name: 'flash',
    color: 'accent',
    radius: R * 4.2,
    pos: [0, yOff],
    intensity: (u) => (u < revealAt ? 0 : 1.5 * shut(u) * Math.sin(Math.PI * tailU(u))),
  });

  // ---- 8. motes (reveal): moonlight motes burst from the shell around the full moon and float apart.
  fx.field({
    name: 'motes',
    sprite: 'mote',
    count: Math.round(count * fx.intensity),
    at: revealT,
    dur: tail,
    emit: 0.04,
    life: [0.2, 0.38],
    from3d: { shape: 'sphere', r: R * spread, at: [0, yOff, 0] },
    speed: [speed * 0.45 * k, speed * k],
    gravity: -0.22,
    drag: 1.8,
    dragZ: 1.5,
    size: [0.045 * k, 0.1 * k],
    sizeOver: keys([0, 0.12], [0.2, 1], [0.72, 0.78], [1, 0]),
    alphaOver: fade(0.05, 0.42),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: soft ? 0.95 : 0.45,
    flow: { strength: calm ? 0.02 : 0.06, scale: 0.8, scroll: 0.4, z: 0.05 },
  });

  fx.sound('charge', { volume: 0.26, pitch: 1.12 });
  fx.sound('chime', { at: revealT, volume: 0.6, pitch: 1.06 });
}

export default defineEffect({
  id: 'cosmic.waxing-moon-cooldown',
  title: 'Waxing moon cooldown reveal',
  category: 'cosmic',
  use: 'Play at the start of an ability cooldown over the character or icon: a crescent moon waxes steadily to full, then flares when the cooldown ends.',
  find: {
    en: ['waxing moon cooldown reveal', 'crescent filling to full moon', 'moon cooldown ready reveal', 'crescent moon cooldown meter', 'lunar ability ready flare'],
    zh: ['渐盈月冷却揭示', '月牙逐渐变满月', '月亮冷却就绪', '月相冷却指示', '弯月渐满'],
  },
  events: ['ui.ready', 'spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 2.5,
  extentMax: 3.4,
  kind: 'sky',
  objects: [],
  elemental: true,
  params: {
    radius: { default: 0.92, min: 0.7, max: 1.1, about: 'Radius of the moon disc in effect units.' },
    fillStart: { default: 0.14, min: 0.05, max: 0.34, about: 'Share of the moon already lit when the waxing begins; the rest fills steadily to full.' },
    shade: { default: 0.22, min: 0, max: 0.5, about: 'Width of the unlit limb rim as a share of the moon radius; 0 for no rim.' },
    halo: { default: 1.62, min: 1.25, max: 2.05, about: 'Radius of the halo ring in moon radii.' },
    rim: { default: 0.09, min: 0.05, max: 0.15, about: 'Thickness of the halo and reveal rings as a share of the moon radius.' },
    rays: { default: 10, min: 6, max: 16, about: 'Number of rays in the reveal corona.' },
    count: { default: 46, min: 16, max: 90, about: 'Number of moonlight motes in the reveal burst.' },
    speed: { default: 2.3, min: 1.2, max: 3.4, about: 'Outward speed of the reveal motes in effect units per second.' },
    spread: { default: 1, min: 0.5, max: 1.4, about: 'Radius of the 3D shell the motes drift from, in moon radii.' },
    revealAt: { default: 0.76, min: 0.62, max: 0.84, about: 'Point in the play when the moon reaches full and the reveal fires.' },
  },
  variants: {
    silverFull: {
      about: 'A pale silver moon with a wide soft halo and a full scatter of mote-light as the cooldown closes.',
      colors: ['#e6f0ff', '#7f9cff', '#aef4ff', '#ffffff'],
      params: { revealAt: 0.82, halo: 1.9, rim: 0.06, count: 72, rays: 14, speed: 1.8 },
      glow: 1.25,
      speed: 0.9,
    },
    bloodMoon: {
      about: 'A heavy crimson harvest moon with a thick dark rim and an ember-bright reveal.',
      colors: ['#ff6a3d', '#9c1f3a', '#ffc15c', '#fff0d0'],
      params: { fillStart: 0.22, shade: 0.34, halo: 1.48, rim: 0.12, rays: 12, count: 40, speed: 2.9, revealAt: 0.72 },
      glow: 0.9,
    },
    quietMoon: {
      about: 'A quiet cool moon with a slim halo, no corona or ground ring and only a few drifting motes.',
      colors: ['#bfe3ff', '#5c7cd6', '#9ff0e6', '#f2fbff'],
      parts: { rays: { off: true }, groundRing: { off: true } },
      params: { count: 16, halo: 1.28, rim: 0.06, fillStart: 0.1, speed: 1.4, revealAt: 0.8 },
      glow: 0.8,
    },
  },
  build(fx) {
    make(fx, fx.reduced === true);
  },
});
