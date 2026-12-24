import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec } from '../../core/index.ts';
import { shaftMasonry, shaftRipple, shaftWater } from '../../shapes/shaft-flood.ts';

type Param = 'width' | 'height' | 'waterLevel' | 'riseTime' | 'wave' | 'bubbles' | 'seep' | 'wetSpread';

const DURATION = 6;
const LOW = 0.16;
const DRAIN_AT = 0.9;

export default defineEffect({
  id: 'water.groundwater-shaft-flood',
  title: 'Groundwater flooding shaft',
  category: 'water',
  use: 'Place on the floor at the foot of a vertical stone shaft while groundwater slowly seeps in and floods it.',
  find: {
    en: ['groundwater slowly flooding shaft', 'groundwater seeping into shaft', 'water slowly rising in a shaft', 'flooding mine shaft', 'rising water in a well shaft'],
    zh: ['地下水慢慢淹没竖井', '竖井水位缓慢上升', '矿井透水上涨', '地下水渗入井筒', '竖井缓慢灌水'],
  },
  events: ['water.splash'],
  timing: 'sustained',
  duration: DURATION,
  release: 1,
  attack: 0,
  extent: 1.6,
  extentMax: 2.05,
  center: [0, 0.85],
  kind: 'liquid',
  elemental: true,
  objects: ['shaft'],
  params: {
    width: { default: 0.86, min: 0.68, max: 1.06, about: 'Half width of the shaft opening inside its stone walls.' },
    height: { default: 2.05, min: 1.72, max: 2.35, about: 'Height of the shaft from its floor to the top rim.' },
    waterLevel: { default: 0.82, min: 0.55, max: 0.84, about: 'Share of the shaft height the groundwater rises to at full flood.' },
    riseTime: { default: 0.62, min: 0.42, max: 0.84, about: 'Share of each cycle the water takes to climb the shaft.' },
    wave: { default: 0.5, min: 0.15, max: 1, about: 'Strength of the ripple along the rising surface.' },
    bubbles: { default: 14, min: 4, max: 26, about: 'Bubbles per second welling up from the shaft floor.' },
    seep: { default: 10, min: 4, max: 18, about: 'Droplets per second seeping from the walls into the shaft.' },
    wetSpread: { default: 0.85, min: 0.55, max: 1.1, about: 'Spread of the damp patch on the floor around the shaft base.' },
  },
  variants: {
    monsoon: {
      about: 'A fast, high blue flood with heavy seepage and churning bubbles.',
      colors: { primary: '#3a9bf0', secondary: '#15457e', accent: '#8fe4ff', core: '#f0fdff' },
      params: { waterLevel: 0.84, riseTime: 0.46, wave: 0.9, bubbles: 24, seep: 17, wetSpread: 1.05 },
      speed: 1.25,
    },
    sump: {
      about: 'A low, slow muddy rise that barely reaches halfway up the shaft.',
      colors: { primary: '#a07c4e', secondary: '#4e3620', accent: '#d6b27c', core: '#f7e9cf' },
      params: { waterLevel: 0.55, riseTime: 0.84, wave: 0.25, bubbles: 6, seep: 5, wetSpread: 0.6 },
      speed: 0.8,
    },
    crystal: {
      about: 'A bright, glassy flood with strong ripples and a wide wet shine.',
      colors: { primary: '#52d6ff', secondary: '#16619e', accent: '#d6f8ff', core: '#ffffff' },
      params: { waterLevel: 0.84, riseTime: 0.5, wave: 1, bubbles: 18, seep: 8, wetSpread: 0.95 },
    },
    cistern: {
      about: 'A narrow, tall shaft seen closer with a deep violet pool.',
      colors: { primary: '#8c7bff', secondary: '#372a7a', accent: '#e0a6ff', core: '#fbf2ff' },
      params: { width: 0.68, height: 2.35, waterLevel: 0.78, bubbles: 10, seep: 12, wave: 0.35 },
      scale: 0.92,
    },
  },
  build(fx) {
    const { width, height, waterLevel, riseTime, wave, bubbles, seep, wetSpread } = fx.p as Record<Param, number>;
    const calm = fx.reduced === true;
    const soft = fx.look.edge > 0.2;
    const k = Math.sqrt(fx.intensity);
    const W = width * k;
    const H = height * k;
    const hs = H / 2.05;
    const wallW = 0.14 * H;
    const depthH = 0.36 * H;
    const outer = W + wallW;
    const wallCx = W + wallW * 0.5;
    const cardZ = 0.064 * H;
    const masonryZ = 0.05 * H;
    const rillZ = 0.058 * H;
    const cycles = calm ? 1 : 2;
    const waveAmp = wave * (calm ? 0.62 : 1);
    const wallTurn = fx.rand.next();
    const rillOff = 0.08 + 0.24 * fx.rand.next();

    // The water climbs once per cycle, holds at full flood, then drains quickly to a shallow floor pool.
    const fracAt = (u: number): number => {
      const t = clamp01(u);
      if (t < riseTime) return LOW + (waterLevel - LOW) * ease.smooth(t / riseTime);
      if (t < DRAIN_AT) return waterLevel;
      return waterLevel + (LOW - waterLevel) * ease.inOut((t - DRAIN_AT) / (1 - DRAIN_AT));
    };

    // ---- 1. The damp contact patch spreading on the floor around the shaft base.
    const poolR = outer * (0.92 + 0.34 * wetSpread);
    fx.shape(shaftRipple, {
      name: 'seep', space: 'ground', dur: DURATION, pos: [0, 0, 0],
      size: [poolR / 0.88, poolR * 0.3 / 0.88],
      color: 'secondary', color2: 'primary', color3: 'secondary',
      alpha: 0.84, glow: soft ? 0.2 : 0.04,
      p: { rings: 3, phase: (u: number) => u * cycles, strength: 0.7 },
      close: { size: keys([0, 1], [0.55, 0]) },
    });

    // ---- 2. The shaft object: solid back wall and two thick side walls, lined with a masonry face.
    const backGeometry: MeshSpec['geometry'] = {
      kind: 'extrude',
      outline: [[-(W + 0.02), 0], [W + 0.02, 0], [W + 0.02, H], [-(W + 0.02), H]],
      depth: 0.09 * H,
      bevel: 0.015,
    };
    const wallGeometry: MeshSpec['geometry'] = {
      kind: 'extrude',
      outline: [[-wallW * 0.5, 0], [wallW * 0.5, 0], [wallW * 0.5, H], [-wallW * 0.5, H]],
      depth: depthH,
      bevel: Math.min(wallW, depthH) * 0.08,
    };
    const wallClose = { size: keys([0, 1], [0.25, 1], [1, 0]) };
    fx.mesh({
      name: 'shaft', geometry: backGeometry, dur: DURATION, pos: [0, 0, 0], size: 1,
      variation: 0, rim: 0.4, emissive: 0.06,
      color: 'secondary', color2: 'primary', color3: 'accent', fallback: 'none', close: wallClose,
    });
    fx.shape(shaftMasonry, {
      name: 'shaft', dur: DURATION, pos: [0, H * 0.5, masonryZ],
      size: [(W + 0.008) / 0.86, H * 0.5 / 0.86], facing: 'upright',
      color: 'secondary', color2: 'primary', color3: 'accent',
      glow: soft ? 0.12 : 0.03,
      p: { courses: Math.max(4, Math.round(6 * hs)), blocks: 2, turn: wallTurn },
      close: { size: keys([0, 1], [0.25, 1], [1, 0]), alpha: keys([0, 1], [0.7, 1], [1, 0]) },
    });

    // ---- 3. Seeping trickles running down the back wall into the water, and drips falling from the rim.
    const rillW = 0.038 * H;
    for (let i = 0; i < 2; i += 1) {
      const side = i === 0 ? -1 : 1;
      const off = (rillOff + i * 0.5) % 1;
      fx.ribbon({
        name: 'seep', dur: DURATION, segments: 14,
        path: (s: number, u: number): [number, number, number] => {
          const top = H * 0.9;
          const bottom = Math.max(H * 0.1, fracAt(u) * H) + 0.01 * H;
          const y = top + (bottom - top) * s;
          const x = side * W * (0.58 - 0.1 * s + 0.07 * Math.sin(s * 6.5 + side * 1.7) * s) + 0.03 * W * Math.sin(s * 11 + u * cycles * TAU);
          return [x, y, rillZ];
        },
        head: (u: number) => clamp01(((u + off) % 1) / 0.78),
        tail: (u: number) => clamp01((((u + off) % 1) - 0.32) / 0.68),
        width: (u: number) => rillW * Math.pow(Math.sin(Math.PI * ((u + off) % 1)), 0.6),
        taper: (s: number) => 0.45 + 0.55 * Math.sin(Math.PI * clamp01(s)),
        color: ['primary', 'accent', 'core'],
        alpha: 1, glow: soft ? 0.42 : 0.08,
        close: { size: keys([0, 1], [0.35, 0]), alpha: keys([0, 1], [0.55, 1], [0.65, 0]) },
      });
    }
    const dropR = Math.min(W * 0.42, depthH * 0.48);
    const dropRate = seep * fx.intensity * (calm ? 0.6 : 1);
    fx.sprites({
      name: 'seep', dur: DURATION, sprite: 'spark',
      rate: dropRate, life: [0.45, 0.75],
      from: { shape: 'box', w: W * 1.5, h: 0.08 * H, at: [0, H * 0.86] },
      flight: { from3d: { shape: 'sphere', at: [0, H * 0.86, 0], r: dropR } },
      dir: -Math.PI / 2, spread: 0.9, speed: [0.1 * hs, 0.45 * hs], gravity: 2.6 * hs, drag: 0.05,
      size: [0.03 * hs, 0.055 * hs], aspect: [1.6, 2.6], rot: 'velocity',
      sizeOver: keys([0, 0.15], [0.1, 1], [0.8, 0.9], [1, 0.45]),
      alphaOver: fade(0.08, 0.32),
      color: ['core', 'primary', 'accent'], glow: soft ? 0.62 : 0.12,
      close: { size: keys([0, 1], [0.35, 0]) },
    });

    // ---- 4. The rising water body: an upright cross-section plane inside the shaft and its horizontal surface.
    fx.shape(shaftWater, {
      name: 'water', dur: DURATION, pos: [0, H * 0.5, cardZ],
      size: [(W + 0.008) / 0.94, H * 0.5 / 0.94], facing: 'upright',
      color: 'primary', color2: 'accent', color3: 'secondary',
      alpha: 0.94, glow: soft ? 0.26 : 0.05,
      p: {
        level: (u: number) => fracAt(u),
        wave: waveAmp,
        phase: (u: number) => u * cycles,
        foam: 0.55,
        sheen: 0.62,
      },
      close: { alpha: keys([0, 1], [0.86, 1], [1, 0]), p: { level: keys([0, 1], [0.12, 1], [1, 0]) } },
    });
    fx.shape(shaftRipple, {
      name: 'water', dur: DURATION, pos: (u: number): [number, number, number] => [0, fracAt(u) * H + 0.005 * H, 0],
      facing: 'floor',
      size: [W * 0.93 / 0.88, 0.115 * H / 0.88],
      color: 'primary', color2: 'accent', color3: 'secondary',
      alpha: 0.92, glow: soft ? 0.36 : 0.08,
      p: { rings: 4, phase: (u: number) => u * cycles * 2, strength: 0.66 },
      close: { size: keys([0, 1], [0.35, 0]), alpha: keys([0, 1], [0.5, 1], [0.6, 0]) },
    });

    // ---- 5. The two thick side walls framing the opening.
    for (const side of [-1, 1]) {
      fx.mesh({
        name: 'shaft', geometry: wallGeometry, dur: DURATION, pos: [side * wallCx, 0, 0], size: 1,
        variation: 0, rim: 0.5, emissive: 0.08,
        color: 'secondary', color2: 'primary', color3: 'accent', fallback: 'none', close: wallClose,
      });
    }

    // ---- 6. Bubbles welling up from the wet floor inside the shaft.
    fx.sprites({
      name: 'bubbles', dur: DURATION, sprite: 'mote',
      rate: bubbles * fx.intensity * (calm ? 0.6 : 1), life: [0.55, 1],
      from: { shape: 'box', w: W * 1.5, h: 0.08 * H, at: [0, H * 0.1] },
      flight: { from3d: { shape: 'sphere', at: [0, H * 0.1, 0], r: dropR } },
      dir: Math.PI / 2, spread: 1.5, speed: [0.04 * hs, 0.18 * hs], gravity: -0.85 * hs, drag: 1.5,
      size: [0.022 * hs, 0.048 * hs],
      sizeOver: keys([0, 0.12], [0.15, 1], [0.86, 1], [1, 0.45]),
      alphaOver: fade(0.08, 0.24),
      color: ['core', 'primary', 'accent'], glow: soft ? 0.6 : 0.14,
      close: { size: keys([0, 1], [0.32, 0]) },
    });

    fx.sound('water', { loop: true, volume: 0.5 });
  },
});
