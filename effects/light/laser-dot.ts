import { defineEffect, ease, ramp } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { laserScatter } from '../../shapes/laser-scatter.ts';

export default defineEffect({
  id: 'light.laser-dot',
  title: 'Laser dot',
  category: 'light',
  use: 'Place a crisp white laser dot at the point a sight hits a surface and stop it when aiming ends.',
  find: {
    en: ['crisp white laser dot', 'laser pointer spot', 'laser sight', 'aiming dot', 'pinpoint of light', 'laser speckle'],
    zh: ['白色激光点', '激光瞄准点', '激光笔光斑', '激光散斑'],
  },
  events: ['ui.target'],
  timing: 'sustained',
  duration: 1,
  release: 0.24,
  extent: 0.42,
  extentMax: 0.81,
  kind: 'glow',
  objects: [],
  params: {
    radius: { default: 0.12, min: 0.075, max: 0.19, about: 'Radius of the focused spot in world units.' },
    rim: { default: 0.22, min: 0.1, max: 0.4, about: 'Width of the bright edge as a fraction of the spot radius.' },
    spread: { default: 3.1, min: 2.25, max: 3.8, about: 'Reach of the scattered light in spot radii.' },
    grain: { default: 14, min: 7, max: 24, about: 'Number of speckle cells across one radius of the spill.' },
    power: { default: 0.86, min: 0.45, max: 1.3, about: 'Strength of the scattered light around the dot.' },
    pulse: { default: 0.1, min: 0, max: 0.25, about: 'Depth of the focus pulse; 0 holds the dot steady.' },
  },
  variants: {
    white: { about: 'A crisp white laser dot with a cool fine edge for a steady aim point.', colors: { primary: '#9bbace', secondary: '#475a77', core: '#ffffff' }, params: { rim: 0.14, pulse: 0, grain: 18 } },
    redSight: { about: 'A tight red sight with almost no spill for precise aim.', colors: ['#ff241e', '#b00018', '#ff8880'], params: { radius: 0.09, spread: 2.25, power: 0.5, pulse: 0 } },
    greenPointer: { about: 'A strong green pointer with a broad grainy reflection on rough surfaces.', colors: ['#71ff60', '#00ac52', '#c0ffaf'], params: { spread: 3.7, grain: 9, power: 1.25 } },
    beacon: { about: 'A larger, slowly pulsing spot for marking a destination.', speed: 0.65, params: { radius: 0.18, rim: 0.36, pulse: 0.25 } },
  },
  build(fx) {
    const { radius, rim, spread, grain, power, pulse } = fx.p;
    const r = radius * Math.sqrt(fx.intensity);
    const wave = (u: number) => Math.cos(u * Math.PI * 2);
    const focus = (u: number) => r * (1 + 0.32 * pulse * wave(u));
    const close = { size: ramp(1, 0, ease.outCubic) };
    // 3D placement: the dot is projected onto a fixed upright receiving surface that faces the
    // viewer at rest, turned a little off axis. The speckle spill sits on that plane (z = 0); the
    // rim and focused core stand progressively proud of it, parallel to the same plane, so they
    // separate in parallax as the camera orbits while the whole spot foreshortens as one plane.
    // The 2D view still projects the same x/y circles.
    const wall: [number, number, number] = [0.12, 0.045, 0.992];
    // The focus pulse also lifts the rim and core a little off the surface as they swell.
    const lift = (u: number) => pulse * wave(u);
    fx.shape(laserScatter, {
      name: 'scatter', dur: 1, size: r * spread, color: 'secondary', color2: 'primary', glow: 0.45,
      pos: [0, 0, 0], facing: wall,
      p: { grain, power: u => power * (1 + pulse * wave(u)), spread: (1 + rim) / spread },
      close,
    });
    fx.shape(disc, {
      name: 'rim', dur: 1, size: u => focus(u) * (1 + rim) / 0.62, color: 'primary',
      pos: u => [0, 0, 0.016 + 0.02 * lift(u)], facing: wall,
      p: { radius: 0.62, hole: -0.2 }, glow: 0.15, close,
    });
    fx.shape(disc, {
      name: 'spot', dur: 1, size: u => focus(u) / 0.62, color: fx.recoloured('spot', true) ? 'primary' : 'core',
      pos: u => [0, 0, 0.034 + 0.04 * lift(u)], facing: wall,
      p: { radius: 0.62, hole: -0.2 }, glow: 0, close,
    });
    fx.sound('hit', {});
  },
});
