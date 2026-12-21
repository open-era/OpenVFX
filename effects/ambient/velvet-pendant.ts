import { defineEffect, keys, TAU } from '../../core/index.ts';
import { pearlChain, pendantLight, stepCut, velvetPad } from '../../shapes/velvet-pendant.ts';
import { pendantFloorGlow, pendantFloorShadow } from '../../shapes/ambient-velvet-pendant-depth.ts';

// The velvet display stands upright on the tabletop: the pad's bowed pinched corners rest on the floor (y = 0) at
// uv.y = -PAD_FOOT, so every part lifts by PAD_FOOT * size above the floor while the declared square is re-centred
// on the standing display and the marks it casts on the table.
const PAD_FOOT = 0.758;
const CENTER_Y = 1.35;

export default defineEffect({
  id: 'ambient.velvet-pendant', title: 'Jewelry softly pulsing on velvet', category: 'ambient',
  use: 'Centre on a jeweler’s display to draw attention to a necklace waiting to be chosen.',
  find: {
    en: ['jewelry softly pulsing on velvet', 'glowing pendant necklace', 'jewellery on a velvet cushion', 'breathing gemstone', 'pearl chain catching the light'],
    zh: ['天鹅绒上柔和脉动的珠宝', '微光宝石吊坠', '绒垫上的项链', '珍珠链闪光'],
  },
  events: ['ambient.dust'], timing: 'loop', duration: 4, release: 0.65,
  kind: 'glow', objects: ['velvet', 'necklace', 'pendant'], elemental: true,
  extent: 2.25, extentMax: 3.05, center: [0, CENTER_Y],
  params: {
    size: { default: 2, min: 1.4, max: 2.5, about: 'Half-width of the display including its margin.' },
    folds: { default: 1, min: 0.28, max: 1.45, about: 'Depth of the folds running in from the velvet corners.' },
    radius: { default: 0.33, min: 0.23, max: 0.4, about: 'Height of the stone relative to the display width.' },
    cut: { default: 0.77, min: 0.56, max: 1, about: 'Width of the step cut relative to its height.' },
    spread: { default: 0.68, min: 0.47, max: 0.77, about: 'How far apart the necklace ends lie on the pad.' },
    count: { default: 9, min: 5, max: 12, about: 'Beads along each side of the necklace.' },
    beats: { default: 2, min: 1, max: 4, about: 'Light pulses in each four-second loop.' },
    flare: { default: 0.9, min: 0.48, max: 1.25, about: 'Reach of the reflected stars on the stone and pearls.' },
  },
  variants: {
    ruby: { about: 'A wide, deep red stone on plum velvet for a royal collection.', colors: ['#f83865', '#662059', '#ffc46b', '#fff5d7'], params: { radius: 0.39, cut: 1, count: 6, beats: 1 } },
    seaGlass: { about: 'A slender sea-green pendant glows between close silver strands.', colors: ['#1addb4', '#173c67', '#89d9ff', '#efffff'], params: { cut: 0.58, spread: 0.48, count: 11, flare: 0.6 } },
    keepsake: { about: 'A small amber charm with a quick sparkle on just a few beads.', colors: ['#ff9c29', '#73302e', '#ffe886'], params: { radius: 0.24, size: 1.52, beats: 3, count: 5, flare: 1.2 } },
  },
  build(fx) {
    const { size, folds, radius, cut, spread, count, beats, flare } = fx.p as Record<
      'size' | 'folds' | 'radius' | 'cut' | 'spread' | 'count' | 'beats' | 'flare', number>;
    const close = { size: keys([0, 1], [0.2, 0.93], [0.68, 0.11], [0.84, 0]) };
    const lift = PAD_FOOT * size;
    // Align the mesh pivot with the pad in the flat projection, which looks down at 30 degrees.
    const away = (2 - Math.sqrt(3)) * lift;
    const frame = (z: number) => ({ size, close, glow: 0, facing: 'upright' as const, pos: [0, lift, z * size - away] as const });
    const offset = fx.rand.range(-0.13, 0.13);
    const motion = fx.reduced ? 0.18 : 1;
    const strength = Math.min(1.25, Math.sqrt(fx.intensity));
    const wave = (u: number, lag = 0) => 0.5 - 0.5 * motion * Math.cos(TAU * (Math.round(beats) * u + offset - lag));
    const shine = (u: number) => wave(u) * strength;
    const n = Math.round(count);

    // 1. The board rests on the tabletop: a soft contact shadow and a pulsing pool of the pendant's reflected light
    //    lie flat on the ground plane beneath it, the only marks on the floor.
    fx.shape(pendantFloorShadow, {
      name: 'shadow', space: 'ground', pos: [0, away * 0.42 - 0.04 * size] as const, close,
      size: [0.95 * size, 0.34 * size] as const, color: 'secondary', color2: 'primary', glow: 0,
      p: { soft: 0.82, dense: 0.9, nap: 0.34 },
    });
    fx.shape(pendantFloorGlow, {
      name: 'pulse', space: 'ground', pos: [0, away * 0.42 - 0.2 * size] as const, close,
      size: [0.52 * size, 0.24 * size] as const, color: 'accent', color2: 'secondary', color3: 'core', glow: 0.4,
      p: { shine: (u: number) => Math.max(0, Math.min(1.2, shine(u))), spread: 0.78, core: 0.44 },
    });

    // 2. The upright display: velvet pad, bead chain, step-cut stone and its breathing inner light.
    const depth = radius * 0.21;
    fx.shape(velvetPad, { ...frame(-depth), name: 'velvet', color: 'secondary', color2: 'accent', color3: 'primary',
      p: { folds, radius, shine: u => wave(u, 0.08) * strength } });
    fx.shape(pearlChain, { ...frame(0), name: 'necklace', color: 'accent', color2: 'primary', color3: 'core',
      p: { radius, count: n, spread, shine } });
    const outline = (scale: number) => {
      const h = radius * scale, w = cut * h;
      return [[-0.54*w, h], [0.54*w, h], [w, 0.54*h], [w, -0.54*h], [0.54*w, -h], [-0.54*w, -h], [-w, -0.54*h], [-w, 0.54*h]]
        .map(([x, y]): [number, number] => [x!, y! - 0.16]);
    };
    const mount = { name: 'pendant', size, pos: [0, away, lift] as const, close, fallback: 'none' } as const;
    fx.mesh({ ...mount, color: 'accent', color2: 'secondary', color3: 'core', emissive: 0.08,
      geometry: { kind: 'extrude', outline: outline(1.11), depth: depth * 1.6, bevel: depth * 0.21 } });
    fx.mesh({ ...mount, color: 'primary', color2: 'secondary', color3: 'accent', emissive: 0.12,
      geometry: { kind: 'extrude', outline: outline(0.89), depth: depth * 2, bevel: depth * 0.36 } });
    fx.shape(stepCut, { ...frame(depth), name: 'pendant', color: 'primary', color2: 'secondary', color3: 'accent',
      p: { radius, widthRatio: cut, shine } });
    fx.shape(pendantLight, { ...frame(depth * 1.05), name: 'pulse', color: 'accent', color2: 'secondary', color3: 'core', glow: 0.68,
      p: { shine, reach: u => radius * flare * (0.32 + 0.65 * shine(u)) } });

    // 3. Snap each reflection to a bead, letting the left and right strands answer in turn; a light at each bead
    //    throws its flash onto the table and the velvet as it catches.
    const foot = 1.1 * radius - 0.11;
    for (const side of [-1, 1]) {
      const s = Math.round(fx.rand.range(0.32, 0.83) * n) / n;
      const lag = (side > 0 ? 0.26 : -0.18) + fx.rand.range(-0.04, 0.04);
      const catchLight = (u: number) => wave(u, lag) ** 3;
      const beadY = foot + (0.635 - foot) * s * (0.42 + 0.58 * s);
      fx.shape(pendantLight, { ...frame(0.006), name: 'glints', color: 'accent', color2: 'secondary', color3: 'primary', glow: 0.48,
        p: { x: side * spread * s, y: beadY,
          shine: catchLight, reach: u => flare * (0.045 + 0.15 * strength * catchLight(u)) } });
      fx.light({ name: 'glints', color: 'accent', pos: [side * spread * s * size, lift + beadY * size],
        radius: 1.05 * size, intensity: u => 1.05 * strength * catchLight(u) });
    }

    // 4. The breathing gem throws its own light onto the table and the scene around the display.
    fx.light({ name: 'pulse', color: 'accent', pos: [0, lift - 0.16 * size], radius: 1.5 * size,
      intensity: u => 0.18 + 1.15 * Math.min(1.2, shine(u)) });

    // 5. Fine sparkle dust lifts off the velvet and the stones through a real depth volume around the display:
    //    buoyant, drifting with the wind and curling in depth, twinkling as it passes the pulsing light.
    const calm = fx.reduced;
    fx.field({
      name: 'motes', sprite: 'mote',
      rate: Math.max(1.5, 7.4 * fx.intensity * (calm ? 0.4 : 1)),
      life: [0.8, 1.45], close: { size: (u: number) => Math.max(0, 1 - u * 2.4) },
      from3d: { shape: 'box', at: [0, lift + 0.12 * size, 0.02 * size - away], w: 1.3 * size, h: 0.62 * size, d: 0.44 * size },
      dir: 0, spread: TAU,
      speed: [0.03 * size, 0.16 * size], drag: 1.25, dragZ: 1.2, gravity: -0.13 * size,
      flow: { strength: 0.04 * size, scale: 0.5, scroll: 0.9, z: 0.05 * size },
      size: [0.024 * size, 0.055 * size],
      sizeOver: keys([0, 0], [0.18, 1], [0.68, 0.82], [1, 0]),
      alphaOver: fx.look.solid > 0 ? undefined : keys([0, 0], [0.14, 1], [0.66, 0.75], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.88,
    });
    fx.sound('sparkle', { volume: 0.08, pitch: 0.86 });
  },
});
