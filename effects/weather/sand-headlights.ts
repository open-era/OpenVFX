import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import { dustyFan, dustyGrille, roadLamp } from '../../shapes/sand-headlights.ts';

type Controls = 'spacing' | 'reach' | 'spread' | 'lampSize' | 'density' | 'grainSize' | 'crosswind' | 'settling';

export default defineEffect({
  id: 'weather.sand-headlights',
  title: 'Headlights cutting through blowing sand',
  category: 'weather',
  use: 'Place the origin between an oncoming vehicle’s headlights as a crosswind sweeps grit through their beams.',
  find: {
    en: ['headlights cutting through blowing sand', 'sandstorm high beams', 'headlamps in desert dust', 'windblown grit in car lights'],
    zh: ['车灯穿透风沙', '沙尘暴中的车头灯', '远光灯照亮飞沙', '车前灯下的扬尘'],
  },
  events: ['weather.storm'],
  timing: 'loop', duration: 2, attack: 0.18, release: 0.68,
  extent: 3.55, extentMax: 4.25, center: [0, -1.08],
  kind: 'lightcast', objects: ['grille'],
  params: {
    spacing: { default: 1.82, min: 1.34, max: 2.35, about: 'Distance between lamp centres.' },
    reach: { default: 3.35, min: 2.1, max: 4.1, about: 'Distance the cones project towards the viewer.' },
    spread: { default: 1.05, min: 0.6, max: 1.35, about: 'Half width of each cone at the far end.' },
    lampSize: { default: 1, min: 0.72, max: 1.28, about: 'Size of the twin projector lenses and their glare.' },
    density: { default: 1, min: 0.42, max: 1.65, about: 'Number of suspended grains in the crosswind.' },
    grainSize: { default: 0.045, min: 0.029, max: 0.082, about: 'Radius of the closest grains or flakes.' },
    crosswind: { default: 5.4, min: 0.25, max: 8, about: 'Horizontal speed in units per second, stretching fast grains into streaks.' },
    settling: { default: 0.75, min: 0.24, max: 7.6, about: 'Downward acceleration of loose grit or snow.' },
  },
  variants: {
    snowfall: {
      about: 'Cold headlights pick out large, slowly drifting flakes of falling snow.',
      colors: { gold: '#cde9ff', primary: '#a8d2ff', secondary: '#6789bf', accent: '#ebf5ff', core: '#ffffff' },
      params: { crosswind: 0.48, settling: 6.8, grainSize: 0.078, density: 0.72, reach: 3.72, spread: 0.92 },
    },
    dustSquall: {
      about: 'A fierce red desert gust shortens the visible beams and fills the air with sand.',
      colors: ['#ffa749', '#ae4729', '#ffdb76', '#fff5cf'],
      params: { reach: 2.2, spread: 1.32, density: 1.58, crosswind: 7.65, lampSize: 1.22 },
    },
    spotlights: {
      about: 'Widely spaced rally lamps throw tight shafts through light trail dust.',
      params: { spacing: 2.32, spread: 0.62, reach: 4.08, density: 0.48, lampSize: 0.82, crosswind: 3.4 },
    },
  },
  build(fx) {
    const { spacing, reach, spread, lampSize, density, grainSize, crosswind, settling } = fx.p as Record<Controls, number>;
    const half = spacing / 2;
    const phase = fx.rand.angle();
    const flat = fx.look.solid > 0;
    const pixel = fx.look.theme.pixel > 0;
    const calm = fx.reduced;
    const wind = crosswind * (calm ? 0.22 : 1);
    const drop = settling * (calm ? 0.18 : 1);
    const aperture = 0.21 * lampSize;
    const drift = 0.19 * reach;
    const envelope = spread + drift + 0.12;
    const span = half + envelope + 0.55;
    const shut = keys([0, 1], [0.19, 0.79], [0.46, 0]);
    const dustClose = { size: keys([0, 1], [0.2, 0.54], [pixel ? 0.34 : 0.56, 0]) };

    // Extruded grille slices pull the bonnet back into depth behind the glowing front projector lenses.
    for (const gz of [-0.24, -0.12, 0] as const) {
      fx.shape(dustyGrille, {
        name: 'grille', facing: 'upright', pos: [0, 0, gz],
        size: [half * 1.32 + aperture, 0.68], color: 'secondary', color2: 'primary', color3: 'accent',
        glow: 0, close: { size: keys([0, 1], [0.4, 0.96], [0.76, 0]) },
      });
    }
    // Lay both headlight shafts forward along the ground plane while keeping 2D alignment exact.
    for (const side of [-1, 1]) {
      fx.shape(dustyFan, {
        name: 'beams', space: 'ground', facing: 'floor',
        pos: [side * half, -reach / 2, 0.04],
        size: [envelope, reach / 1.8],
        color: 'gold', color2: 'secondary', color3: 'accent', glow: 0.58,
        p: { side, mouth: aperture / envelope, drift: drift / envelope, width: spread / envelope,
          phase: phase + side * 0.37, ripple: calm ? 0.06 : crosswind / 6 },
        close: { p: { open: keys([0, 1], [0.2, 0.72], [0.6, 0]) }, alpha: keys([0, 1], [0.6, 0]) },
      });
      fx.shape(roadLamp, {
        name: 'lamps', facing: 'upright', pos: [side * half, 0, 0.04],
        size: [lampSize, 0.4 * lampSize], color: 'core', color2: 'gold', color3: 'accent',
        glow: 0.94, p: { side }, close: { size: shut },
      });
    }

    fx.sprites({
      name: 'drifts', sprite: 'puff', life: 1, rate: 26 * density * fx.intensity,
      from: { shape: 'box', w: span * 1.72, h: reach + 0.85, at: [-wind * 0.28, 0.3 - reach / 2] },
      flight: {
        from3d: { shape: 'sphere', at: [-wind * 0.22, -reach * 0.22, reach * 0.42], r: span * 0.72 },
        tilt: 0.14, dragZ: 0.6, flowZ: 0.12,
      },
      dir: 0, spread: 0.08, speed: [wind * 0.39, wind * 0.68], gravity: drop * 0.45,
      size: [0.09, 0.21], aspect: [1.2 + wind * 0.64, 1.6 + wind * 1.25], rot: 'velocity',
      color: ['secondary', 'gold', 'gold'], glow: 0.22, sizeOver: fade(0.36, 0.42),
      alpha: flat ? 0.31 : 0.38, close: dustClose,
      each(p) {
        const room = Math.min(span - Math.abs(p.x), 1.8 - p.y, p.y + reach + 0.55);
        p.size *= clamp01(room / (0.25 + p.size * p.aspect));
      },
    });

    // Keep the particle cloud in world space. The same cone equation as the shader
    // lights a grain only while it is actually crossing a shaft, even under wind.
    for (const near of [false, true]) {
      const speed = wind * (near ? 1 : 0.55);
      const size = grainSize * (near ? 1.43 : 0.97);
      const rate = (near ? 108 : 178) * density * fx.intensity * (pixel ? 0.28 : flat ? 0.57 : 1);
      const fall = drop * (near ? 1 : 0.72);
      const travel = speed * 0.5;
      fx.sprites({
        name: near ? 'grains' : 'dust', sprite: near || crosswind < 1.5 ? 'mote' : 'spark', rate, life: 1,
        from: { shape: 'box', w: 2 * span + travel, h: reach + 2.25 + fall * 0.25,
          at: [-travel, 0.62 - reach / 2 + fall * 0.13] },
        flight: {
          from3d: { shape: 'sphere', at: [-travel * 0.5, -reach * 0.2, reach * (near ? 0.5 : 0.32)], r: span * (near ? 0.9 : 0.78) },
          tilt: 0.12, dragZ: 0.5, flowZ: 0.16,
        },
        dir: 0, spread: 0.14, speed: [speed * 0.82, speed * 1.17], gravity: fall,
        size: [size * 0.65, size * 1.25], aspect: [1 + speed * 0.15, 1 + speed * 0.65], rot: 'velocity',
        color: near ? ['accent', 'gold', 'core'] : ['secondary', 'gold', 'primary'],
        sizeOver: fade(0.18, 0.22), glow: near ? 0.68 : 0.26, close: dustClose,
        each(p) {
          const z = clamp01(-p.y / reach);
          const axis = half + drift * z;
          const radius = aperture + (spread - aperture) * z;
          const inside = clamp01(1.35 - Math.abs(Math.abs(p.x) - axis) / radius);
          const light = inside * clamp01((0.24 - p.y) * 3) * clamp01((1 - z) * 4);
          const rim = ease.smooth(clamp01((span - Math.abs(p.x)) * 1.45)) *
            ease.smooth(clamp01(Math.min(1.85 - p.y, p.y + reach + 0.6) * 1.5));
          p.size *= rim * (0.78 + 0.68 * light);
          p.alpha *= (near ? 0.72 : 0.51) + (near ? 0.28 : 0.49) * light;
        },
      });
    }
    fx.sound('whoosh', { loop: true, volume: 0.12 + crosswind * 0.038, pitch: 0.65 + 0.04 * crosswind });
  },
});
