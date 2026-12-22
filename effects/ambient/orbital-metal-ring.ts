import { defineEffect, keys, TAU } from '../../core/index.ts';
import { orbitalAlloy, orbitalStars } from '../../shapes/orbital-metal-ring.ts';

export default defineEffect({
  id: 'ambient.orbital-metal-ring',
  title: 'Orbiting metal ring',
  category: 'ambient',
  use: 'Place at the centre of an orbit to float a spinning machined hoop through a field of stars.',
  find: {
    en: ['floating metal ring orbiting space', 'spinning steel hoop', 'orbital station ring', 'weightless chrome band'],
    zh: ['太空漂浮金属环', '旋转的钢圈', '轨道空间站圆环', '失重金属光环'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 6, release: 0.55,
  extent: 2.25, extentMax: 3.05,
  elemental: true, kind: 'orbit', objects: [],
  params: {
    radius: { default: 1.35, min: 0.95, max: 1.7, about: 'Outer radius of the metal hoop.' },
    gauge: { default: 0.21, min: 0.14, max: 0.29, about: 'Thickness of the bevelled ring section.' },
    tilt: { default: 0.54, min: 0.36, max: 0.78, about: 'Opening of the ring when seen from above.' },
    orbit: { default: 0.42, min: 0.14, max: 0.78, about: 'Distance of the floating ring from its orbital centre.' },
    panels: { default: 12, min: 6, max: 20, about: 'Number of joined plates on the rim.' },
    speed: { default: 1, min: 1, max: 3, about: 'Whole turns of the plates per orbit.' },
    stars: { default: 15, min: 6, max: 24, about: 'Number of distant stars behind the ring.' },
  },
  variants: {
    foundry: { about: 'A thick copper station wheel with six large cast sections.', colors: ['#ffb673', '#76352e', '#ffe5aa'], params: { gauge: 0.29, panels: 6, tilt: 0.74 } },
    skimmer: { about: 'A slender silver hoop seen low over a wide orbit.', colors: ['#bbd6ef', '#354764', '#6cf6ee'], params: { tilt: 0.36, gauge: 0.14, orbit: 0.75, stars: 8 } },
    relay: { about: 'A small fast violet relay with a finely segmented rim.', colors: ['#cda2ff', '#583393', '#f591d7'], params: { speed: 3, panels: 18, radius: 0.98, tilt: 0.68 } },
  },
  build(fx) {
    const { radius, gauge, tilt, orbit, panels, speed, stars } = fx.p as Record<'radius' | 'gauge' | 'tilt' | 'orbit' | 'panels' | 'speed' | 'stars', number>;
    const k = Math.sqrt(fx.intensity);
    const start = fx.rand.next() * TAU;
    const phase = fx.rand.next();
    const motion = fx.reduced ? 0.09 : 1;
    const angle = (u: number) => start + TAU * u;
    const close = { size: keys([0, 1], [0.16, 1.04], [0.84, 0], [1, 0]) };
    fx.shape(orbitalStars, {
      name: 'stars', pos: [0, 0, -0.82 * k], facing: 'upright',
      size: k * (radius + orbit + 0.22), color: 'secondary', color2: 'accent',
      p: { count: Math.round(stars * fx.intensity), twinkle: motion, phase: u => 2 * TAU * u },
      close: { p: { span: keys([0, 1], [0.44, 0], [1, 0]) }, size: keys([0, 1], [0.44, 1], [0.5, 0], [1, 0]) },
    });

    const depthScale = k * (radius / 1.35);
    const orbitAt = (u: number, zOff: number): [number, number, number] => [
      k * orbit * motion * Math.cos(angle(u)),
      k * orbit * motion * 0.61 * Math.sin(angle(u)),
      k * orbit * motion * 0.85 * Math.sin(angle(u) + 0.5) + zOff * depthScale * close.size(u),
    ];
    const rot = (u: number) => 0.28 + 0.47 * motion * Math.sin(angle(u) + 0.5);
    const depth = (u: number) => tilt + 0.1 * motion * Math.cos(angle(u));
    const spin = (u: number) => phase + (fx.reduced ? 0.008 * Math.sin(TAU * u) : Math.round(speed) * u);
    const p = { depth, phase: spin, gauge, panels: Math.round(panels), shine: 1 };
    // Stack tight upright slices so the machined hoop and raised alloy plates read as solid 3D hardware.
    for (const zOff of [-0.25, -0.2, -0.15, -0.1, -0.05, 0]) {
      fx.shape(orbitalAlloy, {
        name: 'rim', pos: u => orbitAt(u, zOff), facing: 'upright',
        size: k * radius / 0.86, rot, close,
        color: 'primary', color2: 'secondary', color3: 'accent', p,
      });
    }
    for (const zOff of [0.025, 0.055, 0.085]) {
      fx.shape(orbitalAlloy, {
        name: 'plates', pos: u => orbitAt(u, zOff), facing: 'upright',
        size: k * radius / 0.86, rot, close,
        color: 'primary', color2: 'secondary', color3: 'core', p: { ...p, face: 1 },
      });
    }
    fx.sound('portal', { loop: true, volume: 0.18, pitch: 0.72 });
  },
});
