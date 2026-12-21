import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { hearthBowl, hearthFlame, hearthLight, hearthShadows } from '../../shapes/hearth-sway.ts';

type Param = 'radius' | 'sway' | 'length' | 'flicker' | 'hotspot' | 'width' | 'flame' | 'props' | 'weight' | 'embers' | 'wobble';

/** Shared builder for the full and reduced-motion plays so the two cannot drift apart. */
function hearth(fx: Fx<Param>, calm: boolean): void {
  const { radius, sway, length, flicker, hotspot, width, flame, props, weight, embers, wobble } =
    fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const calmK = calm ? 0.24 : 1;
  const sw = sway * calmK;
  const flk = flicker * (calm ? 0.3 : 1);
  const wob = wobble * (calm ? 0.25 : 1);
  const phase = fx.rand.next();
  const close = { size: keys([0, 1], [0.72, 0], [1, 0]) };
  const fireUv = -0.56;
  const fireX = fireUv * R;
  const flameH = 0.38 * R * flame;
  const flameW = 0.30 * R;
  const sR = R / 2.3;

  // 1. The flickering pool of firelight thrown across the floor.
  fx.shape(hearthLight, {
    name: 'firelight',
    space: 'ground',
    pos: [0, 0],
    size: [R, R],
    color: 'secondary',
    color2: fx.recoloured('firelight') ? 'accent' : 'primary',
    color3: 'core',
    glow: 0.45,
    p: {
      flicker: flk,
      core: hotspot * (0.88 + 0.12 * k),
      width,
      shift: sw * 0.22,
      phase,
    },
    close,
  });

  // 2. Long shadows of the hearth-side props swaying across the lit floor.
  fx.shape(hearthShadows, {
    name: 'shadows',
    space: 'ground',
    pos: [0, 0],
    size: [R, R],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0,
    p: { sway: sw, length, weight, wobble: wob, flicker: flk, props: Math.round(props), width, shift: sw * 0.22, phase },
    close,
  });

  // 3. The low stone fire bowl at the edge of the floor, with its glowing coal bed.
  fx.shape(hearthBowl, {
    name: 'hearth',
    space: 'ground',
    pos: [fireX, 0],
    size: [0.27 * R, 0.27 * R],
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    glow: 0.2,
    p: { flicker: flk, phase },
    close,
  });

  // 4. Flames rising from the bowl, swaying with the draught.
  const flameSway = Math.min(1.1, sw * 1.6 + wob * 0.3);
  fx.shape(hearthFlame, {
    name: 'flames',
    pos: [fireX, flameH * 0.82],
    size: [flameW, flameH],
    color: 'core',
    color2: fx.recoloured('flames') ? 'accent' : 'primary',
    color3: 'secondary',
    glow: 0.75,
    p: { sway: flameSway, flicker: flk, phase },
    close,
  });

  // 5. Embers spiralling up from the fire on the game's buoyancy and wind.
  fx.sprites({
    name: 'embers',
    sprite: 'spark',
    rate: embers * fx.intensity,
    life: [0.5, 1],
    from: { shape: 'disc', r: 0.14 * R, at: [fireX, 0.55 * flameH] },
    dir: Math.PI / 2,
    spread: 0.85,
    speed: [0.35 * sR, 0.95 * sR],
    gravity: -0.9 * sR,
    drag: 0.45,
    wobble: { amp: 0.04 * sR, freq: 2.2 },
    size: [0.075 * sR, 0.14 * sR],
    sizeOver: keys([0, 1], [0.85, 0.4]),
    alphaOver: fade(0.12, 0.5),
    color: ['core', fx.recoloured('embers') ? 'accent' : 'primary', 'secondary'],
    glow: 0.85,
    close: { size: keys([0, 1], [0.55, 0], [1, 0]) },
  });

  fx.sound('fire', { loop: true, volume: 0.22, pitch: 0.9 });
}

export default defineEffect({
  id: 'shadow.hearth-sway',
  title: 'Hearth shadows',
  category: 'shadow',
  use: 'Place on the floor beside a hearth or fire bowl so its flickering firelight throws long swaying shadows across the floor.',
  find: {
    en: ['firelight shadows swaying across floor', 'hearth shadows', 'flickering fire shadows on floor', 'campfire shadow sway', 'firelit room floor'],
    zh: ['炉火摇曳的影子', '火光在地板上晃动的影子', '壁炉阴影', '篝火地影', '摇曳的炉火'],
  },
  events: ['fire.burn'],
  timing: 'loop',
  duration: 3,
  release: 0.55,
  extent: 2.3,
  extentMax: 2.8,
  kind: 'shadow',
  objects: ['hearth'],
  elemental: true,
  params: {
    radius: { default: 2.2, min: 1.7, max: 2.8, about: 'Half-size of the lit floor patch and everything in it.' },
    sway: { default: 0.24, min: 0.04, max: 0.36, about: 'How far the shadows swing to either side, in radians.' },
    length: { default: 1.1, min: 0.75, max: 1.25, about: 'Length of the cast shadows across the floor.' },
    flicker: { default: 0.55, min: 0, max: 1, about: 'Depth of the firelight guttering and shadow quiver; 0 for a steady flame.' },
    hotspot: { default: 0.32, min: 0.18, max: 0.5, about: 'Size of the bright firelight core near the hearth.' },
    width: { default: 0.78, min: 0.64, max: 0.88, about: 'Front-to-back breadth of the light pool on the floor.' },
    flame: { default: 1, min: 0.6, max: 1.4, about: 'Height of the flames on the hearth.' },
    props: { default: 2, min: 1, max: 3, about: 'Number of props casting shadows: 1 is a chair, 2 adds a coat stand, 3 adds a potted fern.' },
    weight: { default: 1, min: 0.75, max: 1.25, about: 'Thickness of the shadow silhouettes.' },
    embers: { default: 14, min: 2, max: 24, about: 'Embers rising from the fire per second.' },
    wobble: { default: 0.35, min: 0, max: 0.8, about: 'Heat shimmer waver along the shadow edges; 0 for straight shadows.' },
  },
  variants: {
    gusty: {
      about: 'A gusting draught swings the flames and all three shadows wide and fast with deep flicker.',
      speed: 1.4,
      params: { sway: 0.36, flicker: 0.92, props: 3, length: 1.12, flame: 1.22, wobble: 0.62, embers: 18 },
    },
    banked: {
      about: 'A low banked fire settles into long slow shadows and a dim red glow with few sparks.',
      speed: 0.72,
      colors: ['#ff9a3d', '#7a2a35', '#ffd27a', '#fff0c8'],
      params: { flicker: 0.34, sway: 0.16, length: 1.22, flame: 0.7, embers: 4, hotspot: 0.44, props: 3, wobble: 0.25 },
    },
    quiet: {
      about: 'A still, gentle hearth throws one soft chair shadow with few sparks, for calm interiors.',
      speed: 0.8,
      params: { sway: 0.08, flicker: 0.18, embers: 3, props: 1, length: 0.9, flame: 0.78, wobble: 0.05 },
    },
  },
  build(fx) { hearth(fx, false); },
  reduced(fx) { hearth(fx, true); },
});
