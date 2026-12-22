import { bump, defineEffect, ease, fade, keys } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { natureFrame } from '../../shapes/nature-frame.ts';

// The frame's half-size at the default frame size, in units: wide and not tall, like a hive frame held by its lugs.
const HALF_W = 1.15;
const HALF_H = 0.8;

export default defineEffect({
  id: 'nature.beekeeping',
  title: 'Hive frame lift',
  category: 'nature',
  use: 'A beekeeper lifts a frame out of the hive: play it at the box where the frame comes out, for a harvest, an inspection or a honey pickup.',
  find: {
    en: ['hive frame', 'frame lift', 'beekeeping', 'honey frame', 'honeycomb', 'honey harvest', 'bee hive', 'apiary'],
    zh: ['蜂箱', '巢框', '养蜂', '蜂蜜', '蜂巢', '采蜜'],
  },
  events: ['pickup.item', 'chest.open'],
  timing: 'once',
  duration: 1.8,
  extent: 2.6,
  center: [0.2, 0.7],
  // The tallest, largest frame, tilted furthest, with honey dripping off its lower edge.
  extentMax: 4.4,
  params: {
    rise: { default: 1, min: 0.5, max: 1.6, about: 'How high the frame is lifted, as a share of the usual height.' },
    tilt: { default: 0.32, min: 0, max: 0.7, about: 'How far the frame tips toward the light, in radians; 0 keeps it upright.' },
    frameSize: { default: 1, min: 0.6, max: 1.5, about: 'Size of the frame, as a share of the usual size.' },
    honey: { default: 0.4, min: 0, max: 1, about: 'How much of the sheet is full of honey, from the bottom; 0 is a bare foundation sheet.' },
    cells: { default: 7, min: 4, max: 12, about: 'Hexagon cells across the foundation sheet.' },
    drips: { default: 8, min: 0, max: 24, about: 'Drops of honey that run off the lower edge; 0 for none.' },
    bees: { default: 6, min: 0, max: 20, about: 'Bees circling the frame as it comes up; 0 for none.' },
    gleam: { default: 1, min: 0.3, max: 2, about: 'Strength of the glint that runs along the top bar.' },
  },
  variants: {
    royal: {
      about: 'A golden harvest frame: full of honey, heavy drips and a bright glint along the bar.',
      colors: ['#c98a2a', '#ffc933', '#ffe9a0', '#fff6d0'], params: { honey: 0.9, drips: 18, gleam: 1.8 },
    },
    bare: {
      about: 'A new, empty frame of pale wax foundation with no honey, no drips and few bees.',
      colors: ['#c7a36a', '#9a7a3f', '#f4e9cf', '#fffaf0'], params: { honey: 0, drips: 0, bees: 2, tilt: 0.15 },
    },
    swarm: {
      about: 'An angry hive: a small frame lifted quickly with a cloud of bees and no drips.',
      colors: ['#8a5a1f', '#ffb81c', '#ffe27a', '#ffffff'], params: { bees: 20, frameSize: 0.7, drips: 0, tilt: 0.5 }, parts: { sunbeam: { off: true } },
    },
    mead: {
      about: 'A dark, boozy frame dripping thick amber honey from a tilted comb.',
      colors: ['#6b3a12', '#c4561b', '#ffa14a', '#ffd9a8'], params: { honey: 1, drips: 24, tilt: 0.6, cells: 5 },
    },
  },
  build(fx) {
    const n = fx.intensity;
    const soft = fx.look.edge > 0.2;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;
    const F = fx.p.frameSize;
    const W = HALF_W * F * 1.1;
    const H = HALF_H * F * 1.1;
    const tilt = fx.p.tilt;
    const up = 0.5 * fx.p.rise;
    // Where the frame sits over the effect: it starts low in the box, rises to the top of the lift and, in the last
    // quarter, swings clear to the right and shrinks away (a fade is a grey ghost in flat styles, so it shrinks).
    const lift = (u: number): number => ease.outCubic(Math.min(1, u / 0.5));
    const clear = (u: number): number => ease.in(Math.max(0, (u - 0.75) / 0.25));
    const pos = (u: number): [number, number, number] => [0.45 * clear(u) + 0.05 * Math.sin(u * 3), -0.45 * F + (1.1 * up + 0.45) * lift(u) + 0.3 * clear(u), 0.25 * clear(u)];
    const honeyPos = (u: number): [number, number, number] => {
      const [x, y, z] = pos(u);
      return [x, y, z + 0.035];
    };
    const turn = (u: number): number => -tilt * ease.inOut(Math.min(1, Math.max(0, (u - 0.1) / 0.5))) * (1 + 0.25 * clear(u));
    const shrink = (u: number): number => (u < 0.85 ? 0.55 + 0.45 * ease.outCubic(Math.min(1, u / 0.2)) : 1 - ease.in((u - 0.85) / 0.15));
    // Where the glint is on the top bar: it runs across once the frame is up.
    const glintAt = (u: number): number => (u < 0.4 || u > 0.72 ? -1 : (u - 0.4) / 0.32);
    // The corner of the frame it tips toward the light, for drips and flares.
    const sheet = {
      bar: 0.1 * Math.max(1, Math.sqrt(chunk)) / Math.max(1, F * 0.9), top: 1.5, cells: fx.p.cells, print: 1, fillup: fx.p.honey, shine: fx.p.gleam,
    };

    // ---- a shaft of light from the side the frame tips toward. Soft styles only: see-through light is a grey ghost in flat ones.
    if (soft) {
      fx.shape(glow, {
        name: 'sunbeam', pos: [-0.4 * F, 1.1, -0.22], size: [1.5 * F, 1.5 * F], color: 'secondary', color2: 'core', glow: 1,
        alpha: keys([0, 0], [0.25, 0.28], [0.7, 0.22], [1, 0]), p: { power: 1.4 },
      });
    }

    // ---- the frame
    const place = { rot: turn, size: [(u: number) => W * shrink(u), (u: number) => H * shrink(u)] as [(u: number) => number, (u: number) => number] };
    fx.shape(natureFrame, {
      name: 'frame', pos, facing: 'upright', ...place, color: 'primary', color2: 'core', color3: 'accent', glow: 0.3, p: { ...sheet, mode: 0, glint: glintAt },
    });
    // The honey in the sheet is a part of its own, in the second colour, so a game can recolour or remove it alone.
    fx.shape(natureFrame, {
      name: 'honey', pos: honeyPos, facing: 'upright', ...place, color: 'secondary', color2: 'accent', color3: 'secondary', glow: 0.3, p: { ...sheet, mode: 1, glint: -1 },
    });

    // ---- honey running off the lower edge once the frame is up
    fx.sprites({
      name: 'drips', sprite: 'drop', at: 0.45, count: fx.p.drips * n, emit: 0.5, life: [0.6, 0.9],
      from: { shape: 'line', from: [-0.55 * W, 0.2], to: [0.5 * W, 0.2 + up * 0.5] }, dir: -Math.PI / 2, spread: 0.3, speed: [0.1, 0.5], gravity: 6,
      depthOffset: (p) => 0.04 + (p.r[3] - 0.5) * 0.55 * Math.min(1, p.u * 2),
      size: [0.05, 0.09], sizeOver: pix ? keys([0, 0.6], [0.2, 1], [0.8, 0.9], [1, 0]) : keys([0, 0.8], [0.7, 1], [1, 0.2]),
      alphaOver: pix ? undefined : fade(0.05, 0.3), color: ['secondary', 'accent'], glow: 0.4,
    });

    // ---- bees circling in front of and behind the frame as it comes up
    fx.sprites({
      name: 'bees', sprite: 'mote', count: fx.p.bees * n, emit: 0.4, life: [0.9, 1.5],
      from: { shape: 'disc', r: 0.5 * W, at: [0, 0.2] }, speed: [0.3, 0.9], drag: 0.4, wobble: { amp: 0.35, freq: 2.2 }, orbit: [-3, 3],
      depthOffset: (p) => Math.sin(p.u * 8 + p.r[3] * Math.PI * 2) * (0.45 + 0.55 * W),
      size: [0.05, 0.08], sizeOver: pix ? keys([0, 0.5], [0.2, 1], [0.8, 0.9], [1, 0]) : bump(0.4), alphaOver: pix ? undefined : fade(0.1, 0.3),
      color: ['secondary', 'primary'], glow: 0.2,
    });

    // ---- a few wax flecks that sparkle as the frame tips into the light
    fx.sprites({
      name: 'flares', sprite: 'flare', at: 0.5, count: 5 * fx.p.gleam * n, emit: 0.2, life: [0.3, 0.55],
      from: { shape: 'line', from: [-0.8 * W, 1.0 * H + 0.5 * up + 0.2], to: [0.8 * W, 1.0 * H + 0.5 * up + 0.2] }, speed: [0.2, 0.7], drag: 2,
      depthOffset: (p) => 0.06 + (p.r[3] - 0.5) * 0.45,
      size: [0.08, 0.14], sizeOver: bump(0.3), alphaOver: pix ? undefined : bump(0.35), spin: [-2, 2], color: ['core', 'accent'], glow: 1,
    });

    fx.light({ name: 'light', color: 'accent', intensity: keys([0, 0], [0.3, 0.55], [0.75, 0.5], [1, 0]), radius: 3 * F + 1, pos: [0, 1.0] });
    fx.sound('whoosh', { volume: 0.25, pitch: 0.7 });
    fx.sound('sparkle', { at: 0.7, volume: 0.35 });
  },
});
