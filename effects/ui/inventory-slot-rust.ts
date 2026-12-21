import { defineEffect, ease, keys } from '../../core/index.ts';
import { rustingSlot, SLOT_DEPTH, slotSolid } from '../../shapes/rusting-slot.ts';

export default defineEffect({
  id: 'ui.inventory-slot-rust',
  title: 'Inventory slot rusting and cracking',
  category: 'ui',
  use: 'Play at the centre of an empty inventory slot when corrosion eats through its rim and disables it.',
  find: {
    en: ['inventory slot rusting and cracking', 'corroding equipment slot', 'cracked item cell border', 'rust eats through a metal UI frame', 'inventory slot decay'],
    zh: ['背包格子生锈开裂', '物品栏边框锈蚀', '装备槽破裂', '金属边框腐蚀剥落'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.8, extent: 1.65, extentMax: 2.25,
  kind: 'creep', objects: ['slot'],
  params: {
    radius: { default: 1.18, min: 0.8, max: 1.5, about: 'Half the outside width of the inventory cell.' },
    rim: { default: 0.23, min: 0.16, max: 0.32, about: 'Thickness of the metal rail relative to the slot.' },
    coverage: { default: 0.91, min: 0.68, max: 1.14, about: 'How far the oxide blooms spread over the rails.' },
    onset: { default: 0.58, min: 0.32, max: 0.82, about: 'Seconds before the first edge splits.' },
    gap: { default: 0.052, min: 0.025, max: 0.085, about: 'Opening at the mouth of each fracture.' },
    depth: { default: 0.55, min: 0.32, max: 0.75, about: 'How far a fracture travels into the recess.' },
    flakes: { default: 5, min: 2, max: 10, about: 'Number of rust scales released at each split.' },
  },
  variants: {
    hairline: { about: 'A narrow trim with early flecks and fine short fractures for light wear.', params: { rim: 0.16, coverage: 0.75, gap: 0.025, depth: 0.35, flakes: 2 } },
    rottenIron: { about: 'A thick iron rim gives way in broad, deep splits under heavy rust.', colors: ['#bc4e23', '#542923', '#e09339', '#ffe8af'], params: { rim: 0.32, coverage: 1.08, gap: 0.08, flakes: 9, depth: 0.71 } },
    verdigris: { about: 'Slow turquoise corrosion creeps across an old bronze socket before it cracks.', colors: ['#40c7a4', '#71432e', '#ace8b4', '#f9d782'], speed: 0.78, params: { onset: 0.81, coverage: 0.98, depth: 0.42 } },
  },
  build(fx) {
    const { radius, rim, coverage, onset, gap, depth, flakes } = fx.p as Record<'radius' | 'rim' | 'coverage' | 'onset' | 'gap' | 'depth' | 'flakes', number>;
    const salt = fx.rand.range(0, 6);
    const size = radius / 0.9;
    const split = (u: number) => Math.max(0, Math.min(1, (1.8 * u - onset) / 0.55));
    const spread = (u: number) => coverage * ease.outCubic(Math.min(1, 1.8 * u / (onset + 0.53)));
    const envelope = keys([0, 0.82], [0.06, 1], [0.76, 1], [0.84, 0.9], [0.96, 0]);
    const body = { dur: 1.8, size: (u: number) => size * envelope(u), glow: 0 };
    const metal = { salt, rim, split, spread, gap, depth };
    const sec = fx.look.rgb.secondary, pri = fx.look.rgb.primary;
    // The slot is a solid stepped metal socket set in the floor, the painted face laid just over its top. The solid
    // is drawn before the painted face, so a flat host hides it behind the face while its rim notches stay open.
    const face = (u: number): [number, number, number] => [0, 0, SLOT_DEPTH * size * envelope(u) + 0.006];
    fx.mesh({
      name: 'slot', dur: 1.8, size: body.size, color: 'secondary', color2: 'primary', color3: 'accent',
      rim: 0.55, emissive: 0, fallback: 'none', geometry: slotSolid(),
    });
    const lying = { space: 'ground' as const, facing: 'floor' as const, pos: face };
    // The metal face and the oxide share one painted layer (pass 3), so the painted layers keep the three layers
    // the flakes' particle streams were seeded from.
    fx.shape(rustingSlot, {
      ...body, ...lying, name: 'rust', color: 'bad', color2: 'gold', color3: 'accent',
      p: { ...metal, pass: 3, sr: sec[0], sg: sec[1], sb: sec[2], pr: pri[0], pg: pri[1], pb: pri[2] },
    });
    fx.shape(rustingSlot, { ...body, ...lying, name: 'cracks', color: 'secondary', color2: 'accent', color3: 'core', p: { ...metal, pass: 2 } });

    for (let side = 0; side < 4; side++) {
      const sign = side % 2 ? 1 : -1;
      const at = onset + 0.058 * side + 0.08;
      const x = sign * radius * 0.97;
      const y = sign * size * 0.36 * Math.sin(salt + side * 2.4);
      fx.sprites({
        name: 'flakes', at, emit: 0.1, count: flakes * fx.intensity, sprite: 'shard', space: 'ground',
        from: { shape: 'point', at: side < 2 ? [y, x] : [x, -y] },
        dir: side < 2 ? sign * Math.PI / 2 : sign < 0 ? Math.PI : 0, spread: 1.9,
        life: [0.23, 0.42], speed: [0.35 * radius, 0.92 * radius], gravity: 3.1 * radius, drag: 2.8,
        spin: [-10, 10], size: [0.044 * radius, 0.079 * radius], aspect: [1, 1.75],
        sizeOver: keys([0, 0.55], [0.15, 1], [0.55, 0.85], [1, 0]), color: ['accent', 'gold', 'bad'], glow: 0,
        // Scrape off the rim top and settle onto the floor in a shallow arc.
        depthOffset: (p) => SLOT_DEPTH * size * (1 - p.u) * (1 - p.u) + 0.05 * (p.r[3] - 0.5) * Math.sin(Math.PI * p.u),
      });
    }
    fx.sound('hit', { at: onset, volume: 0.46, pitch: 0.76 });
    fx.sound('hit', { at: onset + 0.19, volume: 0.25, pitch: 1.25 });
  },
});
