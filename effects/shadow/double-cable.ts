import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { cableCast } from '../../shapes/cable-cast.ts';

export default defineEffect({
  id: 'shadow.double-cable', title: 'Flickering doubled cable shadow', category: 'shadow',
  use: 'Place on a wall under a hanging wire where a failing second lamp makes its shadow double and flicker.',
  find: {
    en: ['flickering doubled cable shadow', 'twin wire shadows', 'hanging power line silhouette', 'faulty lamp casting two shadows'],
    zh: ['闪烁的电缆双重投影', '晃动的电线影子', '灯光下的双重线影'],
  },
  events: ['ambient.fireflies'], kind: 'shadow', objects: [],
  timing: 'loop', duration: 3, release: 0.44, extent: 2.4, extentMax: 3.2,
  params: {
    radius: { default: 2.4, min: 1.5, max: 3.2, about: 'Half span of the illuminated wall in units.' },
    depth: { default: 0.59, min: 0.47, max: 0.8, about: 'Height of the lamp pool relative to its width.' },
    sag: { default: 0.48, min: 0.12, max: 0.74, about: 'Bowing of the hanging line between its supports.' },
    slope: { default: 0.22, min: -0.24, max: 0.44, about: 'Rise of the cable toward the right support.' },
    gauge: { default: 0.035, min: 0.023, max: 0.047, about: 'Thickness of the projected wire relative to the pool.' },
    gap: { default: 0.21, min: 0.15, max: 0.33, about: 'Separation of the two projected silhouettes.' },
    flicker: { default: 0.82, min: 0.25, max: 1, about: 'Depth of the voltage drops in the weaker lamp.' },
    sway: { default: 0.046, min: 0.01, max: 0.09, about: 'Travel of the suspended midpoint in the draught.' },
  },
  variants: {
    taut: { about: 'A thin overhead line stretched tight on a steep incline.', params: { sag: 0.13, slope: 0.43, gauge: 0.024, sway: 0.012 } },
    slack: { about: 'A heavy slack cable sways slowly in a wide pool of light.', speed: 0.72, params: { sag: 0.72, slope: -0.08, depth: 0.76, gauge: 0.046, sway: 0.085 } },
    brownout: { about: 'Widely separated shadows under a failing amber work light.', colors: ['#e69a4c', '#392138', '#ffe9a9'], params: { flicker: 1, gap: 0.32, slope: -0.2 } },
    beltDrive: { about: 'Two thick, nearly straight belt shadows slung overhead in steady lamplight.', params: { sag: 0.12, slope: 0.03, gauge: 0.047, gap: 0.33, sway: 0.012, flicker: 0.25, depth: 0.66 } },
    firelight: { about: 'A thick rope shadow sways widely as a guttering fire casts its orange light.', colors: { primary: '#ff7a2f', secondary: '#7a1f0e', accent: '#ffd27a', dark: '#240a05' }, speed: 0.9, params: { sag: 0.6, slope: 0.12, gauge: 0.044, depth: 0.7, gap: 0.18, flicker: 1, sway: 0.09 } },
  },
  build(fx) {
    const { radius, depth, sag, slope, gauge, gap, flicker, sway } = fx.p as Record<
      'radius' | 'depth' | 'sag' | 'slope' | 'gauge' | 'gap' | 'flicker' | 'sway', number>;
    const phase = fx.rand.angle();
    const joint = fx.rand.range(-0.36, -0.1);
    const calm = fx.reduced;
    // Short, uneven dropouts separated by long holds; the nearer lamp stays on.
    const drops = keys([0, 0], [0.09, 0], [0.12, 0.93], [0.16, 0.12], [0.21, 0.55], [0.24, 0],
      [0.49, 0], [0.54, 0.84], [0.63, 1], [0.655, 0.15], [0.7, 0.58], [0.74, 0], [1, 0]);
    const loss = (u: number) => calm ? 0.14 : flicker * drops(u);
    const common = {
      size: radius * Math.sqrt(fx.intensity), glow: 0, dur: fx.duration,
      close: { size: keys([0, 1], [0.38, 0.74], [0.84, 0], [1, 0]) },
    };
    const line = { depth, sag, slope, gauge, joint,
      sway: (u: number) => calm ? 0 : sway * Math.sin(2 * Math.PI * u + phase) };
    // 3D-first: the lit wall is an upright panel at the back; the near lamp's steady main shadow floats
    // just off its face, and the failing second lamp's shadow drifts forward into the room as its voltage
    // drops. The two shadows yaw away from the wall in opposite directions and breathe through depth with
    // the cable's sway, so 0 and 45 degrees read as shadow planes in space. Flat 2D hosts ignore z and
    // facing and project every pass onto the wall exactly as before.
    const WALL_Z = -0.52;
    const flutter = (u: number) => calm ? 0.3 : 1;
    const drift = (u: number, shift: number) => Math.sin(TAU * u + phase + shift);
    const wall: Vec3 = [0, 0, WALL_Z];
    const mainDepth = (u: number): Vec3 => [0, 0, WALL_Z + 0.14 + 0.08 * flutter(u) * drift(u, 0.8)];
    const secondDepth = (u: number): Vec3 => [0, 0, WALL_Z + 0.46 + 0.22 * loss(u) + 0.14 * flutter(u) * drift(u, 2.3)];
    fx.shape(cableCast, {
      ...common, name: 'lamplight', color: 'primary', color2: 'secondary', color3: 'accent',
      pos: wall, facing: 'upright',
      p: { ...line, pass: 0, power: u => 1 - loss(u) },
    });
    fx.shape(cableCast, {
      ...common, name: 'secondShadow', color: fx.recoloured('secondShadow') ? 'secondary' : 'dark', color2: 'primary',
      pos: secondDepth, facing: [-0.27, 0.06, 0.961],
      p: { ...line, pass: 1, spacing: u => gap * (0.55 - 0.28 * loss(u)), blur: gauge * 0.9, power: u => 0.82 * (1 - loss(u)) },
    });
    fx.shape(cableCast, {
      ...common, name: 'mainShadow', color: fx.recoloured('mainShadow') ? 'secondary' : 'dark', color2: 'secondary',
      pos: mainDepth, facing: [0.16, -0.03, 0.986],
      p: { ...line, pass: 2, spacing: -0.45 * gap, blur: gauge * 0.39, power: u => 0.9 + 0.1 * loss(u) },
    });
    fx.sound('hit', { volume: 0.055, pitch: 1.4 });
  },
});
