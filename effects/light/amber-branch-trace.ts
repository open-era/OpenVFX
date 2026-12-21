import { defineEffect, keys } from '../../core/index.ts';
import type { Vec3 } from '../../core/types.ts';
import { branchGlint } from '../../shapes/amber-branch-trace.ts';
import { branchPool } from '../../shapes/light-amber-branch-trace-depth.ts';

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => x * x * (3 - 2 * x);

type Limb = {
  path: (s: number) => Vec3;
  start: number;
  travel: number;
  girth: number;
  twig: boolean;
};

export default defineEffect({
  id: 'light.amber-branch-trace',
  title: 'Amber light climbs tree branches',
  category: 'light',
  use: 'Place at the roots when a dormant tree awakens and light runs through each fork to the tips.',
  find: {
    en: ['amber light climbs tree branches', 'glowing sap rises up trunk', 'golden light traces tree limbs', 'tree of life awakening', 'illuminated twigs'],
    zh: ['琥珀色的光沿树枝向上蔓延', '金光爬上树干', '发光的树液', '生命之树苏醒', '点亮枝梢'],
  },
  events: ['spell.cast', 'spawn'],
  timing: 'once', duration: 2.8,
  center: [0, 2.15], extent: 2.62, extentMax: 3.45,
  kind: 'glow', objects: ['tree'],
  params: {
    height: { default: 4.25, min: 3.3, max: 4.95, about: 'Height of the leader above the roots.' },
    spread: { default: 2.04, min: 1.3, max: 2.65, about: 'How far the lowest boughs reach to either side.' },
    forks: { default: 8, min: 4, max: 12, about: 'Number of fine offshoots that catch the light.' },
    bend: { default: 1, min: 0.35, max: 1.45, about: 'Crook of the trunk and upward sweep of the boughs.' },
    thickness: { default: 1, min: 0.7, max: 1.4, about: 'Thickness of the woody silhouette behind the light.' },
    strand: { default: 0.105, min: 0.06, max: 0.15, about: 'Width of the luminous vein running up the trunk.' },
    climb: { default: 1.65, min: 1.1, max: 1.92, about: 'Seconds for the pulse to reach the crown.' },
    glint: { default: 0.21, min: 0.12, max: 0.31, about: 'Radius of the glint as each tip lights up.' },
  },
  variants: {
    sapling: { about: 'A few quick threads of light climb a slender young tree.', params: { height: 3.4, spread: 1.35, forks: 4, thickness: 0.75, climb: 1.13 } },
    moonlit: { about: 'Silver light seeps slowly through the blue limbs of a broad old tree.', colors: ['#95e1ff', '#37417a', '#827acc', '#f4faff'], params: { spread: 2.5, bend: 1.32, climb: 1.9, glint: 0.28 } },
    spring: { about: 'Many fine shoots light up in green and lemon for spring growth.', colors: ['#b6f879', '#26615b', '#48b69a', '#fffcbb'], params: { forks: 12, height: 4.75, strand: 0.115, bend: 0.55 } },
  },
  build(fx) {
    const { height, spread, forks, bend, thickness, strand, climb, glint } = fx.p as Record<
      'height' | 'spread' | 'forks' | 'bend' | 'thickness' | 'strand' | 'climb' | 'glint', number>;
    const calm = fx.reduced;
    const power = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const lean = fx.rand.range(-0.14, 0.14);
    // The trunk stands in space with a shallow S-curve in depth; x and y stay the 2D silhouette.
    const trunk = (s: number): Vec3 => [
      lean * s + bend * (0.11 * Math.sin(9 * s) - 0.055 * Math.sin(16 * s)),
      height * s,
      bend * 0.18 * Math.sin(5 * s) * s,
    ];
    const limbs: Limb[] = [{ path: trunk, start: 0, travel: 1, girth: 0.43, twig: false }];
    // Time on a daughter starts at the exact point of contact on its parent.
    for (let i = 0; i < 6; i++) {
      const side = i % 2 ? 1 : -1;
      const start = 0.26 + 0.102 * i + fx.rand.range(-0.018, 0.018);
      const [x, y, z] = trunk(start);
      const dx = side * spread * (1 - 0.116 * i) * fx.rand.range(0.92, 1.04);
      // Boughs fan both forward and back through the crown, so the crown has real depth.
      const dz = (i % 2 === 0 ? -1 : 1) * spread * (1 - 0.09 * i) * fx.rand.range(0.32, 0.58);
      const dy = height * (0.31 - 0.027 * i) * fx.rand.range(0.89, 1.09);
      const arch = bend * fx.rand.range(0.09, 0.16);
      const travel = (1 - start) * fx.rand.range(0.73, 0.96);
      const path = (s: number): Vec3 => [x + dx * (s + arch * Math.sin(3.14 * s)),
        y + dy * (s - arch * Math.sin(4.7 * s) + 0.045 * Math.sin(10 * s)),
        z + dz * (s + arch * Math.sin(3.14 * s)) + dz * 0.07 * Math.sin(9 * s)];
      limbs.push({ path, start, travel, girth: 0.22 - 0.018 * i, twig: false });
      for (let j = i; j < Math.round(forks); j += 6) {
        const inner = j < 6;
        const joint = (inner ? 0.39 : 0.71) + fx.rand.range(-0.07, 0.07);
        const [a, b, az] = path(joint);
        const reach = dx * (inner ? fx.rand.range(0.03, 0.22) : 0.39);
        const reachZ = dz * (inner ? fx.rand.range(0.15, 0.45) : fx.rand.range(-0.3, 0.4));
        const rise = dy * (inner ? fx.rand.range(0.72, 1.05) : 0.13);
        limbs.push({ path: s => [a + reach * s + side * arch * 0.49 * Math.sin(s * 5), b + rise * s + arch * s * s,
          az + reachZ * s + dz * 0.08 * Math.sin(s * 4)],
          start: start + travel * joint, travel: travel * (1 - joint) * 0.88, girth: 0.093, twig: true });
      }
    }

    const roots: Limb[] = [];
    for (const side of [-1, 1]) {
      const [x, y, z] = trunk(0.12);
      const toe = side * spread * fx.rand.range(0.21, 0.32);
      const toeZ = side * spread * fx.rand.range(0.14, 0.26);
      roots.push({ path: s => [x * (1 - s) + toe * s * s, y * (1 - s) ** 2 - 0.035 * s,
        z * (1 - s) + toeZ * s * s],
        girth: 0.27, start: 0, travel: 0.1, twig: false });
    }

    // Batch each pair of boughs and its shoots. Two zero-width samples make
    // the span between successive paths invisible, even when the tips move.
    const groups: Limb[][] = [[limbs[0]!], [], [], []];
    let pair = 0;
    for (const limb of limbs.slice(1)) {
      if (!limb.twig) pair++;
      groups[Math.ceil(pair / 2)]!.push(limb);
    }
    const wood = keys([0, 0], [0.085, 1], [0.72, 1], [0.91, 0]);
    const vein = fx.recoloured('veins') ? 'primary' : 'gold';
    const trace = keys([0, 0], [0.08, 1], [0.09 + climb, 1], [2.17, 0.86], [2.55, 0]);

    // The amber light spills onto the floor at the roots: a soft pool on the ground (space: 'ground'),
    // widening as the pulse climbs and fading with the veins above it.
    const poolW = spread * 0.62 * power;
    const poolH = poolW * 0.34;
    const poolGrow = (u: number) => 0.5 + 0.5 * smooth(clamp(u * 1.4));
    fx.shape(branchPool, {
      name: 'veins', space: 'ground', at: 0.09, dur: 2.46,
      pos: [0, -0.02],
      size: [poolW, poolH],
      color: vein, color2: 'core',
      alpha: keys([0, 0], [0.07, 0.78], [0.55, 0.95], [0.84, 0.55], [1, 0]),
      glow: 0.55,
      p: { grow: poolGrow },
    });
    for (const lit of [false, true]) {
      for (const group of groups) {
        const leader = group === groups[0];
        const paths = leader && !lit ? [...group, ...roots] : group;
        const stride = leader ? 16 : 10;
        const segments = paths.length * stride - 1;
        const dur = lit ? 2.55 : 0.91 * fx.duration;
        const sample = (s: number) => Math.round(s * segments);
        const limbAt = (n: number) => paths[Math.floor(n / stride)]!;
        const fraction = (n: number) => (n % stride) / (stride - 1);
        fx.ribbon({ name: lit ? 'veins' : 'tree', segments, dur,
          path: (s, u) => {
            const n = sample(s);
            const limb = limbAt(n);
            const age = u * dur - 0.09 - limb.start * climb;
            const front = !lit ? 1 : calm ? smooth(clamp(age / 0.65)) : clamp(age / (limb.travel * climb));
            return limb.path(fraction(n) * front);
          },
          width: u => lit ? strand * power * trace(u * dur) : thickness * wood(u * dur / fx.duration),
          taper: s => {
            const n = sample(s);
            const t = fraction(n);
            if ((n > 0 && t === 0) || t === 1) return 0;
            const { girth, twig } = limbAt(n);
            return lit ? (twig ? 0.7 : leader ? 1.35 : 0.96) * (1 - 0.28 * t)
              : girth * ((1 - t) ** 0.72 + 0.055);
          },
          color: lit ? vein : leader ? ['secondary', 'secondary', 'accent'] : ['secondary', 'accent', 'secondary'],
          glow: lit ? 0.08 : 0 });
      }
    }

    for (const { path, start, travel, girth } of limbs.filter(limb => !limb.twig)) {
      const at = 0.09 + start * climb;
      const span = travel * climb;
      const arrival = at + span;
      const scale = glint * power * (girth > 0.3 ? 1.25 : 0.9);
      if (!calm) fx.shape(branchGlint, { name: 'pulse', pos: path, at, dur: span,
        size: u => scale * (flat ? 2.3 : 2.55) * Math.min(1, u * 8),
        color: fx.recoloured('pulse') ? 'primary' : 'gold', color2: 'core', glow: 0.85 });
      fx.shape(branchGlint, { name: 'tips', at: arrival, dur: 2.6 - arrival, pos: path(1),
        size: u => scale * (calm ? 1.2 * Math.sin(Math.PI * u) : 2.35 * (1 - smooth(u))),
        color: fx.recoloured('tips') ? 'primary' : 'gold', color2: 'core', glow: 0.72,
        p: { open: u => smooth(clamp(u * 4)) } });
    }

    // The light also reaches into the scene: warm motes lift through a real depth volume around the
    // whole tree (buoyant, carried by wind), and two lights spill the climb onto the floor and crown.
    const pulseRole = fx.recoloured('pulse') ? 'primary' : 'gold';
    const tipRole = fx.recoloured('tips') ? 'primary' : 'gold';
    const d = fx.duration;
    const emitDur = Math.max(0.1, Math.min(climb * 0.92, d - 0.09 - 1.15 - 0.02));
    const moteCount = Math.max(1, Math.round(110 * fx.intensity * (0.55 + forks / 24)));
    fx.field({
      name: 'pulse', sprite: 'mote', at: 0.09, emit: emitDur, count: moteCount,
      life: [0.55, 1.15],
      from3d: { shape: 'box', at: [0, height * 0.46, 0], w: spread * 1.55, h: height * 0.84, d: 2.2 },
      dir: Math.PI / 2, spread: 0.95, speed: [0.06, 0.36], drag: 1.4, dragZ: 1.4, gravity: -0.32,
      flow: { strength: 0.1, scale: 0.65, scroll: 0.9, z: 0.12 },
      size: [0.045 * power, 0.095 * power],
      sizeOver: keys([0, 0], [0.16, 1], [0.68, 0.8], [1, 0]),
      alphaOver: keys([0, 0], [0.1, 1], [0.6, 0.85], [1, 0]),
      color: ['core', pulseRole, pulseRole],
      glow: 0.9,
    });
    const rootLight = keys([0, 0], [0.09 / d, 0.72], [(0.09 + climb * 0.62) / d, 1], [0.82, 0.52], [0.91, 0]);
    const crownLight = keys([0, 0], [(0.09 + climb * 0.42) / d, 0], [(0.09 + climb * 0.82) / d, 0.8], [(0.09 + climb) / d, 1], [0.91, 0]);
    fx.light({ name: 'veins', color: vein, pos: [0, height * 0.1], radius: 1.7 + spread * 0.5,
      intensity: (u) => rootLight(u) * 0.85 * power });
    fx.light({ name: 'tips', color: tipRole, pos: [0, height * 0.68], radius: 1.6 + spread * 0.45,
      intensity: (u) => crownLight(u) * 0.8 * power });
    fx.sound('whoosh', { at: 0.08, pitch: 0.8, volume: 0.18 });
    fx.sound('sparkle', { at: 0.09 + climb * 0.8, volume: 0.42 });
  },
});
