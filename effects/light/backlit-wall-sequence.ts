import { defineEffect, keys } from '../../core/index.ts';
import { backlitWallSequence } from '../../shapes/backlit-wall-sequence.ts';
import { wallFloorWash } from '../../shapes/light-backlit-wall-sequence-depth.ts';
import {
  PLAQUE_FACE, WALL_AWAY, WALL_DEPTH, plaqueSolid, wallSolid,
} from '../../shapes/backlit-wall-sequence-solid.ts';

type WallBuilder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
type WallParams = Readonly<Record<'span' | 'radius' | 'spread' | 'rim' | 'arch' | 'linger', number>>;

// Wall layout in effect units, matching shapes/backlit-wall-sequence.ts: the course spans 1.86 / count across the
// quad's half-width `width`, and each chamfered tile reaches 1.32 up from its lane centre. The wall stands on the
// floor at the effect origin, so its foot is lifted by that reach above the floor wash beneath it.
const PITCH = 1.86;
const TILE_HALF_H = 1.32;
// Small gap between the foot of the wall and the floor it stands on.
const FLOOR_GAP = 0.02;
// Height of the wall's foot above the floor at default parameters, where the 2D frame stays centred on the wall.
const ROOT_Y = Math.round(((TILE_HALF_H + 0.24) * (PITCH / 2 / 5) * 2.7 + FLOOR_GAP) * 1000) / 1000;

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

function illuminate(fx: WallBuilder, calm: number) {
  const { span, radius, spread, rim, arch, linger } = fx.p as WallParams;
  const count = Math.round(fx.p.count!);
  const offset = Math.floor(fx.rand.range(0, 5));
  const duration = 2.6;
  const size = keys([0, 0], [0.08 + 0.08 * calm, 1], [0.83 - 0.06 * calm, 1], [0.95, 0], [1, 0]);
  const phase = (u: number) => (u - 0.12) * (count - 1) / 0.62;
  const litOf = (u: number, index: number) => {
    const delta = phase(u) - index;
    const raw = smoothstep(-0.85 - calm, 0, delta) * (1 - smoothstep(0.15, linger + calm, delta));
    return mix(raw, 0.32 + 0.42 * raw, calm);
  };
  const common = { count, radius, spread, rim, arch, phase, linger, offset, calm };
  const width = span * Math.sqrt(fx.intensity);
  const pitch = PITCH / count;
  const mid = (count - 1) * 0.5;
  const spacing = pitch * width;
  const halfW = 0.4875 * spacing;
  const halfH = TILE_HALF_H * 0.5 * spacing;
  const liftFor = (lane: number) => (mid > 0.5 ? arch * (1 - 2 * Math.pow(Math.abs(lane / mid), 2)) : 0);
  // The wall stands upright with its foot just above the floor at the origin. In 3D it is a real solid wall slab
  // set slightly back from the depth origin so the tile lights sit in front of its face and light it as the wave
  // passes; the drawn backlight and plates stand upright in the same wall plane.
  const pos: [number, number] = [0, (TILE_HALF_H + Math.abs(arch)) * 0.5 * spacing + FLOOR_GAP];
  const wallPos: [number, number, number] = [0, WALL_AWAY * spacing, pos[1]];
  const faceZ = (u: number): number => (-WALL_AWAY + (WALL_DEPTH * 0.5 + 0.004) * size(u)) * spacing;
  const overlay = {
    dur: duration, facing: 'upright' as const,
    pos: (u: number): [number, number, number] => [0, pos[1], faceZ(u)],
    size: (u: number) => width * size(u),
  };

  // The tile wall: one carved solid slab whose chamfered tiles are joined by thin webs at mid-height, with real
  // thickness and stepped depth across its face. Positions and size are in spacing units so it grows and fades
  // exactly as the drawn wall did. Flat hosts keep the original drawn tiles through the fallback.
  fx.mesh({
    name: 'tiles', dur: duration, geometry: wallSolid(count, arch), size: (u: number) => spacing * size(u),
    pos: wallPos, variation: 0,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: 0.04,
    fallback: 'none',
  });
  // The carved wall face keeps its drawn stone detail: the tile drawing lies upright on the slab's front face.
  fx.shape(backlitWallSequence, { ...overlay, name: 'tiles', color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, p: { ...common, layer: 0 } });
  // The backlight halo and bright lip stand upright in the wall face just proud of the tiles, behind the plaques.
  fx.shape(backlitWallSequence, { ...overlay, name: 'spill', color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.75, p: { ...common, layer: 1 } });
  fx.shape(backlitWallSequence, { ...overlay, name: 'rims', color: 'primary', color2: 'secondary', color3: 'core', glow: 0.35, p: { ...common, layer: 2 } });

  // Each raised geometric plaque is a solid beveled plate proud of the wall face, placed at its lane's height and
  // catch the light of that tile as the wave passes.
  for (let i = 0; i < count; ++i) {
    fx.mesh({
      name: 'plaques', dur: duration, geometry: plaqueSolid(i, count, offset, radius, arch),
      size: (u: number) => spacing * size(u), pos: wallPos, variation: 0,
      color: 'secondary', color2: 'accent', color3: 'primary', rim: 0.6, emissive: 0.06,
      fallback: 'none',
    });
  }

  // The backlight spills onto the floor in front of the wall: one soft pool and the projected silhouette of the
  // raised plaque per tile, lying flat on the ground and chasing the same wave as the wall (glow still upright
  // above its contact mark).
  const washDepth = 2.0 * width / count;
  fx.shape(wallFloorWash, {
    name: 'spill', space: 'ground', pos: [0, 0], dur: duration,
    size: [u => width * size(u), u => washDepth * size(u)],
    color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.75,
    p: common,
  });

  // Each warm tile sheds spatial motes from a volume just in front of its face: as the wave reaches it, bright
  // specks lift off the plaque into the air in front of the wall, buoyant and carried by the scene's gravity and wind.
  const sizeK = Math.sqrt(width / 2.7);
  const calmK = calm > 0 ? 0.55 : 1;
  const tileCount = Math.max(2, Math.round((calm > 0 ? 8 : 18) * fx.intensity));
  const waveGap = 0.62 * duration / Math.max(1, count - 1);
  const emitFor = calm > 0 ? 0.78 : Math.min(0.34, Math.max(0.16, 0.9 * waveGap));
  for (let i = 0; i < count; ++i) {
    const lane = i - mid;
    const x = lane * spacing;
    const y = pos[1] + liftFor(lane) * 0.5 * spacing;
    const at = calm > 0
      ? 0.14 * duration
      : Math.min(duration - emitFor - 0.58, 0.05 * duration + 0.58 * duration * i / Math.max(1, count - 1));
    fx.field({
      name: 'spill', sprite: 'mote', at: Math.max(0, at), emit: emitFor, count: tileCount,
      life: calm > 0 ? [0.46, 0.78] : [0.4, 0.6],
      from3d: {
        shape: 'box', at: [x, y, (PLAQUE_FACE + 0.12) * spacing],
        w: halfW * 1.3, h: halfH * 1.05, d: 0.26 * spacing,
      },
      dir: Math.PI / 2, spread: 2.2, tilt: 0.5,
      speed: [0.1 * sizeK * calmK, 0.38 * sizeK * calmK],
      drag: 1.4, dragZ: 1.2, gravity: -5.5 * calmK, gravityZ: 0.4 * calmK,
      flow: { strength: 0.10 * sizeK, scale: 0.42, scroll: 1.1, z: 0.12 },
      size: [0.07 * sizeK, 0.14 * sizeK],
      sizeOver: keys([0, 0], [0.14, 1], [0.7, 0.78], [1, 0]),
      alphaOver: keys([0, 0], [0.08, 1], [0.55, 0.85], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.95,
    });
    // The lit plaque also throws a short light into the scene around the wall, travelling with the wave.
    fx.light({
      name: 'spill', color: 'primary', pos: [x, y], radius: (1.15 + 0.9 * spread) * spacing,
      intensity: (u) => litOf(u, i) * 1.2 * Math.sqrt(fx.intensity) * (0.8 + 0.5 * spread),
    });
  }
  fx.sound('chime' as Parameters<typeof fx.sound>[0], { at: 0.31 });
}

export default defineEffect({
  id: 'light.backlit-wall-sequence',
  title: 'Backlit wall shapes glowing sequentially',
  category: 'light',
  use: 'Centre on a puzzle wall to send a wave of light behind its raised geometric plaques as a code is confirmed.',
  find: {
    en: ['backlit wall shapes glowing sequentially', 'geometric wall panels lighting up one by one', 'puzzle light chase', 'sequential halo behind plaques'],
    zh: ['墙面几何图案依次亮起', '背光浮雕', '解谜墙灯光序列'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: 2.6,
  extent: 2.7,
  extentMax: 3.6,
  center: [0, ROOT_Y],
  kind: 'lamprow',
  objects: ['tiles', 'plaques'],
  elemental: true,
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of plaques along the wall.' },
    span: { default: 2.7, min: 1.8, max: 3.6, about: 'Half width of the wall in world units.' },
    radius: { default: 0.57, min: 0.4, max: 0.64, about: 'Size of each plaque relative to its tile.' },
    spread: { default: 0.36, min: 0.18, max: 0.58, about: 'How far the backlight spills onto the wall.' },
    rim: { default: 0.085, min: 0.04, max: 0.14, about: 'Depth of the bright lip behind each plaque.' },
    arch: { default: 0.24, min: -0.42, max: 0.52, about: 'Bend of the course of tiles, from a dip to a raised centre.' },
    linger: { default: 1.55, min: 0.85, max: 3.2, about: 'How many steps a lamp stays warm after the wave passes.' },
  },
  variants: {
    vault: { about: 'Three large amber seals light slowly above a vault.', colors: ['#ffb238', '#7d4235', '#ffe389'], params: { count: 3, arch: 0.48, radius: 0.62 }, speed: 0.78 },
    runway: { about: 'A straight bank of seven cool lamps gives a quick direction cue.', colors: ['#44eeff', '#294c97', '#42ffc1'], params: { count: 7, arch: 0, linger: 2.8 }, speed: 1.24 },
    hollow: { about: 'Open violet shapes chase along a dipping course without solid face plates.', parts: { plaques: { off: true } }, colors: ['#d798ff', '#522188', '#ff5696'], params: { arch: -0.4, spread: 0.55, radius: 0.44 } },
  },
  build(fx) { illuminate(fx, 0); },
  reduced(fx) { illuminate(fx, 1); },
});
