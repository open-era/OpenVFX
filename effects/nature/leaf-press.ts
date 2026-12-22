import { defineEffect } from '../../core/index.ts';
import { pressBoard, pressingLeaf, pressJets } from '../../shapes/leaf-press.ts';

function stepAt(u: number, start: number, end: number) {
  const x = Math.max(0, Math.min(1, (u - start) / (end - start)));
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'nature.leaf-press',
  title: 'Leaf press',
  category: 'nature',
  use: 'Centre on a herbarium workbench as two wooden boards press a curled leaf flat and open to reveal the specimen.',
  find: {
    en: ['boards pressing curled leaf flat', 'plant specimen press', 'flatten a rolled leaf', 'dry herbs between wooden planks', 'herbarium crafting'],
    zh: ['木板压平卷曲的叶子', '植物标本压制', '压叶器', '压干草药'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 2,
  extent: 2.05,
  extentMax: 2.24,
  kind: 'deform',
  objects: ['bed', 'lid'],
  params: {
    span: { default: 0.79, min: 0.69, max: 0.89, about: 'Half the length of each wooden board relative to the frame.' },
    thickness: { default: 0.12, min: 0.08, max: 0.17, about: 'Height of the cut timber faces.' },
    curl: { default: 4.35, min: 2.7, max: 4.8, about: 'Angle in radians through which the leaf tip curls before contact.' },
    breadth: { default: 0.155, min: 0.11, max: 0.19, about: 'Width of the blade on either side of its midrib.' },
    length: { default: 0.69, min: 0.54, max: 0.78, about: 'Length of the rolled section once the leaf is flat.' },
    veins: { default: 6, min: 4, max: 9, about: 'Number of paired side veins across the blade.' },
    contact: { default: 0.45, min: 0.36, max: 0.54, about: 'Fraction of the action before the press shuts tight.' },
    flecks: { default: 6, min: 3, max: 12, about: 'Number of pressure marks fanning out from each end of the press.' },
  },
  variants: {
    herbarium: {
      about: 'Press a broad green herb between warm walnut boards for a botanical collection.',
      colors: ['#70bb40', '#95502b', '#e19c51', '#fff1a2'], params: { breadth: 0.19, contact: 0.53, thickness: 0.15 },
      parts: { leaf: { colors: ['#89c943', '#177245', '#f5f8a4'] } },
    },
    autumn: {
      about: 'A long copper leaf snaps flat in a brisk shower of golden pollen.',
      colors: ['#fd7a25', '#683047', '#bf5351', '#ffe39a'], speed: 1.35,
      params: { length: 0.78, breadth: 0.12, curl: 4.7, flecks: 12, contact: 0.38 },
    },
    pocket: {
      about: 'Small thin boards ease a short, loosely curled leaf flat with very little dust.',
      scale: 0.76, params: { span: 0.69, length: 0.55, thickness: 0.08, curl: 2.8, veins: 4, flecks: 3 },
    },
  },
  build(fx) {
    const { span, thickness, curl, breadth, length, veins, contact, flecks } = fx.p as Record<
      'span' | 'thickness' | 'curl' | 'breadth' | 'length' | 'veins' | 'contact' | 'flecks', number
    >;
    const scale = 1.8 * Math.sqrt(fx.intensity);
    const size = (u: number) => scale * (0.8 + 0.2 * stepAt(u, 0, 0.09)) * (1 - stepAt(u, 0.82, 0.985));
    const shut = (u: number) => stepAt(u, contact - 0.29, contact);
    const open = (u: number) => stepAt(u, contact + 0.07, contact + 0.25);
    const grain = 0.15;
    const atDepth = (dz: number) => (u: number): [number, number, number] => [0, 0, dz * size(u)];
    // Stack tightly spaced upright plank slices in depth so the bed and lid read as thick wooden slabs in 3D while 2D keeps the crisp front face.
    for (const dz of [-0.21, -0.168, -0.126, -0.084, -0.042, 0]) {
      fx.shape(pressBoard, {
        name: 'bed', dur: 2, pos: atDepth(dz), facing: 'upright', size,
        color: 'secondary', color2: 'accent', color3: 'core', glow: 0,
        p: { base: -0.37 - thickness, depth: 0.37, thick: thickness, span, grain },
      });
    }
    fx.shape(pressingLeaf, {
      name: 'leaf', dur: 2, pos: atDepth(0.02), facing: 'upright', size,
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { turn: u => curl * (1 - stepAt(u, contact - 0.255, contact - 0.055)), breadth, length, veins },
    });
    for (const dz of [-0.17, -0.128, -0.086, -0.044, -0.002, 0.04]) {
      fx.shape(pressBoard, {
        name: 'lid', dur: 2, pos: atDepth(dz), facing: 'upright', size,
        color: 'secondary', color2: 'accent', color3: 'core', glow: 0,
        p: { base: u => 0.39 - 0.75 * shut(u) + 0.72 * open(u), depth: 0.37, thick: thickness, span, grain: 1 - grain },
      });
    }
    for (const [dz, facing, alpha] of [
      [-0.14, [-0.24, 0, 0.97] as [number, number, number], 0.4],
      [-0.05, 'upright' as const, 0.8],
      [0.04, [0.24, 0, 0.97] as [number, number, number], 0.4],
    ] as const) {
      fx.shape(pressJets, {
        name: 'pressure', at: 2 * contact, dur: 0.32, pos: [0, 0, dz * scale], facing, size: 1.24 * scale, alpha,
        color: 'core', color2: 'primary', glow: 0.28,
        p: { span, count: Math.round(flecks) },
      });
    }
    fx.feel({ at: 2 * contact, shake: 0.07 });
    fx.sound('hit', { at: 2 * contact });
  },
});
