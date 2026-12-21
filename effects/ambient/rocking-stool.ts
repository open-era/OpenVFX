import { defineEffect, fade, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { stoolSway, woodenStool } from '../../shapes/wooden-stool.ts';

type Controls = 'height' | 'seat' | 'splay' | 'thick' | 'swing' | 'rocks' | 'grain' | 'dust';

function scene(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { height, seat, splay, thick, swing, rocks, grain, dust } = fx.p as Record<Controls, number>;
    const k = Math.sqrt(fx.intensity);
    const s = 1.06 * height * k;
    const turns = calm ? 1 : Math.max(1, Math.round(rocks));
    const amp = swing * (calm ? 0.34 : 1);
    const phase = fx.rand.range(0, TAU);
    const knot = fx.rand.range(-0.42, 0.42);
    const wave = (u: number) => Math.sin(TAU * turns * u + phase);
    const tilt = (u: number) => amp * wave(u);
    const footX = 0.64 * splay * s;
    const floorOff = 0.80 * s;
    // Plant the two feet on the side the stool leans onto and roll the whole quad about that contact point.
    const plantedSide = (a: number) => (a >= 0 ? -1 : 1);
    const stand = (u: number): [number, number] => {
      const a = tilt(u);
      const px = plantedSide(a) * footX;
      const c = Math.cos(a);
      const sn = Math.sin(a);
      const dx = -px;
      const dy = floorOff;
      return [px + c * dx - sn * dy, sn * dx + c * dy];
    };
    const close = { size: (u: number) => Math.max(0, 1 - u / 0.86) ** 2 };
    const closeDust = { size: (u: number) => Math.max(0, 1 - u / 0.62) ** 2 };

    // Soft contact shadow on the ground, drifting toward the planted legs and narrowing as it rocks.
    fx.shape(disc, {
      name: 'shadow', space: 'ground',
      pos: (u: number) => [plantedSide(tilt(u)) * 0.20 * s * Math.abs(wave(u)), 0.012],
      size: [(u: number) => (0.77 + 0.06 * Math.abs(wave(u))) * s, 0.155 * s],
      color: 'secondary', color2: 'secondary', alpha: 0.5, glow: 0,
      p: { radius: 0.86, hole: -0.1, bloom: 0 }, close,
    });

    // The wooden stool itself, seen in three-quarter view and rocking from leg to leg.
    fx.shape(woodenStool, {
      name: 'stool', size: s, pos: stand, rot: tilt,
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { seat, splay, thick, grain, knot, shine: (u: number) => wave(u) * 0.7 },
      close,
    });

    // Curved motion strokes beside the seat on the outgoing side.
    fx.shape(stoolSway, {
      name: 'sway', pos: [0, 1.30 * s], size: [1.45 * s, 0.46 * s],
      color: 'core', color2: 'accent', p: { lean: (u: number) => wave(u) }, glow: 0.08, close,
    });

    // Each half-swing sets the opposite pair of legs down: a low creak and a small puff of dust.
    const dustN = Math.round(dust);
    const contacts: { t: number; side: number }[] = [];
    for (let i = 0; i < 2 * turns; i++) {
      const uK = ((((i * Math.PI - phase) / (TAU * turns)) % 1) + 1) % 1;
      const theta = TAU * turns * uK + phase;
      contacts.push({ t: uK * fx.duration, side: Math.cos(theta) >= 0 ? -1 : 1 });
    }
    contacts.sort((a, b) => a.t - b.t);
    for (const { t, side } of contacts) {
      fx.sound('click', { at: t, volume: 0.14, pitch: side > 0 ? 0.52 : 0.58 });
      if (dustN > 0) {
        fx.field({
          name: 'motes', sprite: 'mote', at: t,
          count: Math.max(1, dustN * fx.intensity), emit: 0.08,
          life: [0.5, 1],
          from3d: {
            shape: 'box', at: [side * 0.52 * splay * s, 0.06 * s, 0],
            w: 0.36 * splay * s, h: 0.11 * s, d: 0.5 * s,
          },
          dir: side > 0 ? 0.42 : Math.PI - 0.42, spread: 1.05, tilt: 0.18,
          speed: [0.2 * s, 0.68 * s], gravity: 1.5 * s, drag: 2.0,
          size: [0.042 * s, 0.085 * s], sizeOver: fade(0.05, 0.55), alphaOver: fade(0.08, 0.5),
          color: ['core', 'primary', 'accent'], glow: 0.66, close: closeDust,
        });
      }
    }
  };
}

export default defineEffect({
  id: 'ambient.rocking-stool',
  title: 'Rocking wooden stool',
  category: 'ambient',
  use: 'Place on the floor at the centre of a wooden stool in an idle scene so it rocks gently from leg to leg while it waits.',
  find: {
    en: ['wooden stool gently rocking', 'rocking wooden stool', 'wooden seat rocking side to side', 'stool tilting on its legs', 'creaking stool idle', 'wooden stool wobble loop'],
    zh: ['木凳轻轻摇晃', '木制凳子左右轻晃', '小板凳缓缓摇摆', '木凳来回轻摇'],
  },
  events: ['objective'],
  timing: 'loop', duration: 4, release: 0.55,
  extent: 1.45, extentMax: 2.2, center: [0, 0.9],
  kind: 'jolt', objects: ['stool'],
  params: {
    height: { default: 1, min: 0.78, max: 1.28, about: 'Overall height and width of the stool in units.' },
    seat: { default: 1, min: 0.78, max: 1.22, about: 'Half-width of the round seat relative to the legs.' },
    splay: { default: 1, min: 0.78, max: 1.2, about: 'How far the four feet spread out from under the seat.' },
    thick: { default: 1, min: 0.72, max: 1.32, about: 'Thickness of the legs, stretchers and foot pads.' },
    swing: { default: 0.17, min: 0.07, max: 0.26, about: 'Peak lean of the rocking stool in radians.' },
    rocks: { default: 2, min: 1, max: 3, about: 'Whole back-and-forth rocks in one four-second loop.' },
    grain: { default: 0.8, min: 0.15, max: 1.2, about: 'Strength of the wood grain, knot rings and shading.' },
    dust: { default: 12, min: 0, max: 18, about: 'Dust motes loosed at each leg contact; 0 for none.' },
  },
  variants: {
    lullaby: {
      about: 'A warm honey stool that rocks slowly once a loop and barely stirs the dust.',
      colors: ['#d99a4e', '#6b3f1c', '#ffe3a3', '#fff4d6'],
      speed: 0.8, params: { swing: 0.11, rocks: 1, dust: 5, grain: 0.95 },
    },
    sturdy: {
      about: 'A wide, low, heavy oak stool with thick splayed legs taking deep slow rocks.',
      colors: ['#b97a45', '#4e2c17', '#f6c67a', '#ffe9bd'],
      params: { height: 0.85, seat: 1.14, splay: 1.18, thick: 1.3, swing: 0.21, rocks: 1, dust: 7 },
    },
    dusty: {
      about: 'An old pale attic stool that shakes a full cloud of dust with no motion strokes drawn.',
      colors: ['#c9a97a', '#5d4a36', '#f1dfbc', '#fff6e4'],
      params: { dust: 18, grain: 1.15, rocks: 2 },
      parts: { sway: { off: true } },
    },
    tall: {
      about: 'A narrow tall bar stool with quick lively rocks and a light scatter of dust.',
      colors: ['#c7813f', '#59301a', '#ffcb7a', '#fff0cc'],
      speed: 1.15, hue: 18,
      params: { height: 1.24, seat: 0.82, splay: 0.82, thick: 0.85, swing: 0.2, rocks: 3, dust: 6 },
    },
    rugDent: {
      about: 'A wobbly stool that presses a deep wine dent into a plush rug under each planted leg in turn and raises no dust.',
      colors: ['#b96a36', '#5b2a17', '#ffd08a', '#fff1cf'],
      params: { swing: 0.25, rocks: 2, dust: 0, splay: 1.12, thick: 0.9 },
      parts: {
        shadow: { colors: ['#c9455c', '#260811'], size: 1.32, brightness: 0.8 },
      },
    },
  },
  build: scene(false),
  reduced: scene(true),
});
