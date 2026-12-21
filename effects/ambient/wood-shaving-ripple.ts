import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { shaving } from '../../shapes/wood-shaving-ripple.ts';

type Controls = 'size' | 'breadth' | 'curl' | 'ridges' | 'depth' | 'speed' | 'grain';

function pass(motion: number) {
  return function build(fx: Fx<Controls>) {
    const { size, breadth, curl, ridges, depth, speed, grain } = fx.p as Record<Controls, number>;
    const seed = fx.rand.angle();
    const envelope = keys([0, 0], [0.08, 0.72], [0.2, 1], [0.72, 1], [0.85, 0.78], [0.97, 0]);
    const reach = size * Math.sqrt(fx.intensity);
    const travel = (u: number) => motion * speed * (1 - (1 - u) ** 2);
    const span = (u: number) => reach * envelope(u);
    // The curled shaving is a strip standing in space: the whole drawing turns a little to one side and
    // leans back toward the lit floor camera, so the curl has a real profile from any angle. Its three
    // layers ride at separate depths with the cut edge proud of the ridges and the ridges proud of the
    // wooden body. Depth scales with the current half span so a shrinking shaving keeps its layers
    // together; 2D hosts ignore z and facing, so the planar projection is unchanged.
    const yaw = 0.26;
    const pitch = 0.30;
    const facing: Vec3 = [Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch), Math.cos(pitch) * Math.cos(yaw)];
    const layerZ = (cut: number, u: number) => (cut - 1) * 0.018 * span(u);
    for (const [cut, name] of ['shaving', 'ridges', 'cutEdge'].entries()) {
      const dyed = fx.recoloured(name);
      fx.shape(shaving, {
        name, size: span, glow: 0, facing,
        pos: (u): [number, number, number] => [0, 0, layerZ(cut, u)],
        color: dyed ? (cut === 1 ? 'accent' : 'primary') : 'gold',
        color2: dyed ? 'secondary' : 'gold', color3: 'core',
        p: { breadth, curl, ridges, depth, travel, seed, cut, grain },
      });
    }
    fx.sound('hit', { volume: 0.12, pitch: 1.6 });
  };
}

export default defineEffect({
  id: 'ambient.wood-shaving-ripple',
  title: 'Rippling wood shaving',
  category: 'ambient',
  use: 'Center on a fresh plane cut to show a thin strip of wood flexing as ridges run up its curled end.',
  find: {
    en: ['rippling ridges on wood shaving', 'corrugated wood curl', 'hand plane shaving', 'rippled wood grain', 'curled timber sliver'],
    zh: ['刨花上的起伏波纹', '卷曲的木刨花', '木屑波浪纹', '刨木卷', '木纹起伏'],
  },
  events: ['break.wood'],
  timing: 'once', duration: 2.4,
  extent: 2.4, extentMax: 3.3,
  kind: 'strips', objects: ['shaving', 'cutEdge'],
  params: {
    size: { default: 2.4, min: 1.6, max: 3.3, about: 'Half-size of the shaving in world units.' },
    breadth: { default: 0.17, min: 0.12, max: 0.22, about: 'Width of the cut across the grain.' },
    curl: { default: 0.36, min: 0.28, max: 0.43, about: 'Radius of the loop at the leading end.' },
    ridges: { default: 7, min: 4, max: 11, about: 'Number of raised ribs along the straight section.' },
    depth: { default: 0.042, min: 0.015, max: 0.066, about: 'How far each passing rib lifts the wood.' },
    speed: { default: 2.4, min: 0.8, max: 4, about: 'Distance the ripples advance in ridge spacings during a stroke.' },
    grain: { default: 1, min: 0.25, max: 1.5, about: 'Contrast of the long fibres visible through the ridges.' },
  },
  variants: {
    cedar: {
      about: 'A broad cedar curl with deep folds from a heavy cut.',
      colors: ['#d87f47', '#7b3420', '#ffc582', '#ffe2b4'], params: { breadth: 0.21, ridges: 4, depth: 0.063, curl: 0.41 },
    },
    birch: {
      about: 'A pale, narrow shaving cut with a fine plane iron.',
      colors: ['#e3bf83', '#a47545', '#ffecbe', '#fff9e0'], params: { breadth: 0.125, ridges: 10, depth: 0.022, grain: 0.5 }, speed: 1.25,
    },
    walnut: {
      about: 'Dark, strongly grained wood rolls into a tight curl and settles slowly.',
      colors: ['#995438', '#462326', '#cc9059', '#f3c690'], params: { curl: 0.29, speed: 1.1, grain: 1.45 }, speed: 0.78,
    },
  },
  build: pass(1),
  reduced: pass(0.1),
});
