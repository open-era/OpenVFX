import { defineEffect, keys } from '../../core/index.ts';
import { paintedWall } from '../../shapes/painted-wall-pulse.ts';
import { wallSpill } from '../../shapes/ambient-painted-wall-pulse-depth.ts';

// Centre of the upright wall at its default width: lifting the wall onto the floor keeps the 2D framing unchanged.
const WALL_CENTER_Y = 5.2 * 0.5 * 0.68;

export default defineEffect({
  id: 'ambient.painted-wall-pulse',
  title: 'Pulsing painted wall',
  category: 'ambient',
  use: 'Centre on a painted wall to pulse the colours of its sun mural while a hidden passage is open.',
  find: {
    en: ['painted wall colors pulsing', 'pulsing mural', 'breathing graffiti', 'paint glowing on bricks', 'wall painting changing colours'],
    zh: ['墙体彩绘色彩脉动', '发光壁画', '涂鸦呼吸灯', '砖墙上的彩绘', '变色墙画'],
  },
  events: ['teleport.gate'],
  timing: 'loop', duration: 3, release: 0.6,
  kind: 'glow', objects: ['brickwork'], elemental: true,
  extent: 2.65, extentMax: 3.5, center: [0, WALL_CENTER_Y],
  params: {
    width: { default: 5.2, min: 3.6, max: 6.8, about: 'Width of the painted section in wall units.' },
    rows: { default: 7, min: 5, max: 10, about: 'Number of brick courses under the paint, rounded to whole rows.' },
    stroke: { default: 0.23, min: 0.15, max: 0.3, about: 'Half-width of the brush stroke relative to the wall half-width.' },
    bend: { default: 0.16, min: 0.05, max: 0.22, about: 'Height of the two sweeping bends in the paint.' },
    sun: { default: 0.32, min: 0.23, max: 0.4, about: 'Reach of the sun rays relative to the wall half-width.' },
    rays: { default: 11, min: 7, max: 16, about: 'Number of painted rays around the sun, rounded to a whole number.' },
    beats: { default: 2, min: 1, max: 4, about: 'Colour pulses per three seconds, rounded to whole beats.' },
    depth: { default: 0.85, min: 0.25, max: 1, about: 'How far the resting pigments shift towards the brighter tones.' },
  },
  variants: {
    sunset: { about: 'A broad vermilion wash with a large gold sun for a slow dusk spell.', colors: ['#f14e37', '#472051', '#ffb327', '#fff7bc'], params: { stroke: 0.3, sun: 0.4, rays: 7, beats: 1 } },
    tide: { about: 'Turquoise paint curls high over dark blue masonry in quick ripples.', colors: ['#008da0', '#14295a', '#54efca', '#e3ffeb'], params: { stroke: 0.16, bend: 0.22, sun: 0.24, beats: 4, rows: 9 } },
    fresco: { about: 'A weathered ochre frieze with fine spokes and a gentle change of colour.', colors: ['#b25532', '#55312c', '#e6a646', '#ffebad'], params: { rays: 16, rows: 5, bend: 0.06, depth: 0.4, width: 6.4 } },
  },
  build(fx) {
    const { width, rows, stroke, bend, sun, rays, beats, depth } = fx.p as Record<
      'width' | 'rows' | 'stroke' | 'bend' | 'sun' | 'rays' | 'beats' | 'depth', number>;
    const half = width * 0.5;
    const halfH = half * 0.68;
    const size = [half, halfH] as const;
    const close = { size: keys([0, 1], [0.2, 0.92], [0.62, 0.18], [0.8, 0]) };
    const cycles = fx.reduced ? 1 : Math.round(beats);
    const k = Math.sqrt(fx.intensity);
    const heat = Math.min(1, depth * k) * (fx.reduced ? 0.18 : 1);
    const tau = Math.PI * 2;
    const sunX = -0.08 * half;
    const sunY = halfH + 0.06 * half;
    const sunReach = sun * half;
    // The pulse beats of the dry-brush wash and the sun, shared by the floor spill and the scene lights.
    const sunBeat = (u: number): number => {
      const b = 0.5 + 0.5 * Math.cos(tau * (u * cycles - 0.11));
      return b * b;
    };
    const brushBeat = (u: number): number => {
      const b = 0.5 + 0.5 * Math.cos(tau * u * cycles);
      return b * b;
    };
    const p = {
      rows: Math.round(rows), stroke, bend, sun, rays: Math.round(rays),
      seed: fx.rand.range(1, 40), tilt: fx.rand.range(-0.28, 0.28),
      phase: (u: number) => u * cycles, depth: heat,
    };

    // ---- 1. The wall stands upright on the floor through the effect origin, and the pulsing paint spills its
    // colour onto the ground at its foot: a ground-space pool carrying the same beat as the dry-brush wash. ----
    const poolHalfW = half + 0.08;
    const poolD = 0.16 * half;
    fx.shape(wallSpill, {
      name: 'brushwork', space: 'ground', pos: [0, -0.82 * poolD], size: [poolHalfW, poolD] as const,
      close, color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.16,
      p: { phase: (u: number) => u * cycles, heat, sun: sunX / poolHalfW, foot: 0.82 },
    });

    // ---- 2. The three painted coats, unchanged in shape, size, colours and detail, lifted so the wall's foot
    // rests on the floor and stands above its ground mark. ----
    // Carry the mortar joints around the returns of the solid masonry.
    const outline: [number, number][] = [];
    const course = 1.24 / p.rows;
    for (const side of [1, -1]) {
      outline.push([side * 0.938, -side * 0.614]);
      for (let j = 1; j < p.rows; j++) {
        const y = -0.62 + j * course;
        outline.push([side * 0.938, side * (y - 0.009)], [side * 0.914, side * y], [side * 0.938, side * (y + 0.009)]);
      }
      outline.push([side * 0.938, side * 0.614]);
      if (side === 1) {
        const pitch = 2.3 * course;
        const stagger = (p.rows - 1) % 2 * 0.5;
        for (let j = Math.floor(1.85 / pitch + stagger); j > 0; j--) {
          const x = (j - stagger) * pitch - 0.95;
          outline.push([x + 0.01, 0.614], [x, 0.598], [x - 0.01, 0.614]);
        }
      }
    }
    fx.mesh({
      name: 'brickwork', size: half, pos: [0, half * 0.137, halfH], close,
      geometry: { kind: 'extrude', outline, depth: 0.27 },
      color: 'secondary', color2: 'secondary', color3: 'accent', rim: 0.08, fallback: 'none',
    });
    const coat = (z: number) => ({ facing: 'upright' as const, pos: [0, halfH, z * half] as const, size, close });
    fx.shape(paintedWall, { name: 'brickwork', ...coat(0), color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, p: { ...p, layer: 0 } });
    fx.shape(paintedWall, { name: 'brushwork', ...coat(0.002), color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.03, p: { ...p, layer: 1 } });
    fx.shape(paintedWall, { name: 'sunburst', ...coat(0.004), color: 'accent', color2: 'core', color3: 'primary', glow: 0.08, p: { ...p, layer: 2 } });

    // ---- 3. Glowing pigment lifts off the paint in real depth: warm motes rise from the sun inside a box in front
    // of the wall, and small flecks drift off the dry brush sweep. Buoyant gravity and curl keep them in the scene
    // and responsive to the game's gravity and wind. ----
    fx.field({
      name: 'sunburst', sprite: 'mote', rate: 22 * fx.intensity, life: [0.75, 1.5],
      from3d: { shape: 'box', at: [sunX, sunY, 0.1], w: sunReach * 0.95, h: sunReach * 0.95, d: 0.46 },
      dir: Math.PI / 2, spread: 0.8, tilt: 0.34,
      speed: [0.16 * k, 0.46 * k], drag: 1.2, dragZ: 1.6,
      gravity: -0.28, flow: { strength: 0.14, z: 0.24, scale: 0.5, scroll: 1.1 },
      size: [0.046 * k, 0.098 * k],
      sizeOver: keys([0, 0], [0.16, 1], [0.72, 0.8], [1, 0]),
      alphaOver: keys([0, 0], [0.1, 1], [0.62, 0.85], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.9,
    });
    fx.field({
      name: 'brushwork', sprite: 'mote', rate: 14 * fx.intensity, life: [0.6, 1.25],
      from3d: { shape: 'box', at: [0, halfH, 0.08], w: 1.42 * half, h: 0.62 * half, d: 0.32 },
      dir: Math.PI / 2, spread: 0.9, tilt: 0.26,
      speed: [0.12 * k, 0.38 * k], drag: 1.4, dragZ: 1.7,
      gravity: -0.2, flow: { strength: 0.12, z: 0.2, scale: 0.45, scroll: 1.0 },
      size: [0.04 * k, 0.082 * k],
      sizeOver: keys([0, 0], [0.15, 1], [0.72, 0.75], [1, 0]),
      alphaOver: keys([0, 0], [0.1, 1], [0.6, 0.8], [1, 0]),
      color: ['primary', 'accent', 'secondary'], glow: 0.55,
    });

    // ---- 4. The pulse lights the scene around the wall: a warm light at the sun and a wider one from the dry-brush
    // wash, both beating with the paint. ----
    fx.light({
      name: 'sunburst', color: 'accent', pos: [sunX, sunY], radius: Math.max(2.6, half * 1.1),
      intensity: (u: number) => (0.6 + 1.5 * sunBeat(u) * heat) * k,
    });
    fx.light({
      name: 'brushwork', color: 'primary', pos: [0, halfH], radius: Math.max(2.8, half * 1.25),
      intensity: (u: number) => (0.45 + 1.1 * brushBeat(u) * heat) * k,
    });
    fx.sound('sweep', { volume: 0.22, pitch: 0.76 });
    fx.sound('whoosh', { when: 'stop', volume: 0.15, pitch: 0.9 });
  },
});
