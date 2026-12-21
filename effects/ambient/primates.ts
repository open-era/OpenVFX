import { clamp01, defineEffect, ease, fade, keys, lerp } from '../../core/index.ts';
import type { Vec2, Vec3 } from '../../core/index.ts';
import { primateBody, primateBranches } from '../../shapes/ambient-primates.ts';

/** One loop is two swings. Two seconds is a whole number of drawings at 12 and 15 a second, so stepped themes close it. */
const PERIOD = 2;
/** Seconds one hand-over-hand swing takes. */
const SWING = PERIOD / 2;
/** The end of the swing's easing: 0 would be a straight run, 1.1 radians a pendulum that is quick at the bottom. */
const BOB = 1.1;
/** The body's shoulder, as a share of the figure's half-size above its centre (the shape draws it there). */
const SHOULDER = 0.34;
/** The most the leaves layer ever draws. */
const SEEN = 16;

export default defineEffect({
  id: 'ambient.primates',
  title: 'Primates',
  category: 'ambient',
  use: 'A jungle or canopy scene with a long-armed ape crossing it hand over hand. Place it on the branch line the ape hangs from; the branches slide past under it and every release leaves an arc of motion hanging in the air.',
  find: {
    en: ['gibbon', 'ape', 'monkey', 'primate', 'brachiation', 'swinging', 'canopy', 'jungle', 'hand over hand', 'vine swing', 'monkey bars'],
    zh: ['长臂猿', '猿', '猴子', '灵长类', '荡树枝', '丛林', '树冠', '悬臂摆荡'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.5,
  extent: 3,
  center: [0, -1.1],
  extentMax: 4.8,
  params: {
    armLength: { default: 1.6, min: 1, max: 2.4, about: 'How far the body hangs below the branch it holds, in units: short arms keep the ape high, long ones let it drop low through each swing.' },
    branchGap: { default: 2.2, min: 1.4, max: 3.2, about: 'Distance between one hand-hold and the next, in units: how far each swing carries the ape.' },
    swing: { default: 1, min: 0.3, max: 1.6, about: 'How deep the swing dips between two branches: 0.3 a shallow glide, 1.6 a deep scoop.' },
    bodySize: { default: 1, min: 0.6, max: 1.5, about: 'Size of the ape itself and the width of its arms.' },
    linger: { default: 0.8, min: 0.3, max: 1, about: 'How long the arc of a release hangs in the air before it has dissolved: 0.3 a quick streak, 1 nearly a whole loop.' },
    arcWidth: { default: 0.26, min: 0.08, max: 0.5, about: 'Thickness of the arcs each release leaves behind, in units.' },
    leaves: { default: 7, min: 0, max: SEEN, about: 'Leaves shaken loose at every release; 0 for none. Rounded to a whole number.' },
    tilt: { default: 0.5, min: 0, max: 1, about: 'How crooked the branches grow: 0 laid level, 1 steeply sloped.' },
  },
  variants: {
    jungle: {
      about: 'A green canopy: dark-green ape, bright leaves and long, lazy arcs.',
      colors: ['#3fbf5a', '#1d7a46', '#c8f26a', '#f4ffd0'], params: { linger: 1, leaves: 12 },
    },
    dusk: {
      about: 'A warm evening swing: amber arcs, a slow dip and a few late leaves.',
      colors: ['#ff9a3c', '#c2410c', '#ffd27a'], speed: 0.8, params: { swing: 1.4, arcWidth: 0.3, leaves: 3 },
    },
    sprint: {
      about: 'A hurried dash: wide gaps, a shallow glide and thin streaks that vanish at once.',
      speed: 1.5, params: { branchGap: 3, swing: 0.5, arcWidth: 0.09, linger: 0.35, tilt: 0.2 },
    },
    mini: {
      about: 'A small, nimble ape on short arms across closely set branches.',
      params: { armLength: 1.2, branchGap: 1.6, bodySize: 0.85, arcWidth: 0.2, leaves: 4 },
    },
    ghost: {
      about: 'A phantom swing: a pale violet ape that leaves only long arcs, with no leaves.',
      colors: ['#b9a8ff', '#5b3dff', '#ffffff'], opacity: 0.85, params: { linger: 1, arcWidth: 0.3 }, parts: { leaves: { off: true } },
    },
  },
  source: 'primates/gibbon-swing',
  build(fx) {
    const g = fx.p.branchGap;
    const bs = 1.15 * fx.p.bodySize;
    const reach = Math.max(fx.p.armLength, 0.6 * g);
    const drop = Math.sqrt(reach * reach - 0.25 * g * g);
    const sinB = Math.sin(BOB);
    /** The body's place along its swing, `tau` 0..1, as a distance ahead of the branch it holds. */
    const ahead = (tau: number): number => (0.5 * g * Math.sin(BOB * (2 * tau - 1))) / sinB;
    /** How far below the branch it holds the body hangs when it is `x` ahead of it. */
    const hang = (x: number): number => drop + fx.p.swing * (Math.sqrt(reach * reach - x * x) - drop);
    /** Which swing of the loop (0 or 1) layer time `u` is in, and how far through it. */
    const split = (u: number): { m: number; tau: number } => {
      const t = Math.min(u, 0.999999) * 2;
      const m = t >= 1 ? 1 : 0;
      return { m, tau: t - m };
    };
    /**
     * The scene is drawn as a camera that rides along with the ape: the branches slide left by one gap a swing and the
     * branch it holds is at (0.5 - tau) gaps. Both swings of a loop are the same picture slid on by one gap, so the loop
     * joins up.
     */
    const heldX = (tau: number): number => (0.5 - tau) * g;
    const body = (tau: number): Vec2 => [heldX(tau) + ahead(tau), -hang(ahead(tau))];
    const lean = (tau: number): number => Math.atan2(ahead(tau), hang(ahead(tau)));
    const shoulder = (tau: number): Vec2 => {
      const [x, y] = body(tau);
      const r = lean(tau);
      return [x - Math.sin(r) * SHOULDER * bs, y + Math.cos(r) * SHOULDER * bs];
    };
    const freeHand = (tau: number): Vec2 => {
      const e = tau * tau * (3 - 2 * tau);
      return [(-0.5 - tau + 2 * e) * g, 0.12 * Math.sin(Math.PI * tau)];
    };
    const soft = fx.look.edge > 0.2;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;

    // The branches slide past one gap a swing, thinning away at the ends of the row.
    fx.shape(primateBranches, {
      name: 'branches', pos: [0, 0], size: [1.3 * g, 0.9], color: 'secondary', color2: 'accent', color3: 'core', glow: 0.35,
      facing: [0, 0.45, 1],
      p: {
        gap: g, off: (u) => heldX(split(u).tau), par: (u) => split(u).m, thick: 0.075 * Math.max(1, 0.7 * chunk), tilt: 0.7 * fx.p.tilt, leaf: 1,
      },
      close: { size: keys([0, 1], [0.8, 1], [1, 0]) },
    });

    // Each release leaves an arc: the body's own path through that swing, drawn as the body goes and then left hanging,
    // sliding back with the branches while it dissolves from its tail.
    const dissolveEnd = 1 + 0.9 * fx.p.linger;
    for (let j = 0; j < 2; j += 1) {
      const age = (u: number): number => (((u * PERIOD - j) % PERIOD) + PERIOD) % PERIOD;
      // Each release arc bows out through depth so it hangs in the air behind the swinging ape rather than on
      // one plane. Flat hosts draw the x/y projection of the same path.
      const arcZ = (s: number): number => 0.26 * Math.sin(Math.PI * s) - 0.11;
      fx.ribbon({
        name: 'arcs',
        path: (s, u): Vec3 => [ahead(s) + (0.5 - age(u) / SWING) * g, -hang(ahead(s)) + 0.04, arcZ(s)],
        head: (u) => clamp01(age(u) / SWING),
        tail: (u) => clamp01((age(u) - 0.95) / (dissolveEnd - 0.95)),
        width: (u) => fx.p.arcWidth * (1 - 0.35 * clamp01((age(u) - SWING) / 0.9)),
        alpha: (u) => 1 - 0.4 * clamp01((age(u) - 0.95) / (dissolveEnd - 0.95)),
        color: ['primary', 'accent', 'core'], glow: 0.9, segments: 24,
        close: { size: keys([0, 1], [0.7, 0.3], [1, 0]), alpha: keys([0, 1], [0.8, 0.5], [1, 0]) },
      });
    }

    // The two arms: one holds the branch the swing hangs from while the other lets go behind and reaches ahead, and they
    // change jobs at the end of each swing, so each hand's release is also the other's grip.
    for (let arm = 0; arm < 2; arm += 1) {
      // The arms curve out of the plane on opposite sides of the body, one bowing toward the viewer and one away;
      // the holding hand meets the branch at z = 0 and the free hand reaches at its own depth.
      const side = arm === 0 ? 1 : -1;
      fx.ribbon({
        name: 'arms',
        path: (s, u): Vec3 => {
          const { m, tau } = split(u);
          const holding = m === arm;
          const hand: Vec2 = holding ? [heldX(tau), 0] : freeHand(tau);
          const sh = shoulder(tau);
          const dx = sh[0] - hand[0];
          const dy = sh[1] - hand[1];
          const len = Math.hypot(dx, dy) || 1;
          const bow = (holding ? 0.05 : -0.22) * len * Math.sin(Math.PI * s);
          const handZ = holding ? 0 : 0.14 * Math.sin(Math.PI * tau);
          const z = lerp(handZ, 0.02, s) + side * 0.22 * Math.sin(Math.PI * s);
          return [lerp(hand[0], sh[0], s) - (dy / len) * bow, lerp(hand[1], sh[1], s) + (dx / len) * bow, z];
        },
        width: 0.13 * bs * Math.max(1, 0.7 * chunk), taper: () => 1, color: 'secondary', alpha: 1, glow: 0.4, segments: 10,
        close: { size: keys([0, 1], [0.7, 0.4], [1, 0]), alpha: keys([0, 1], [0.85, 0.7], [1, 0]) },
      });
    }

    // The ape: head, body and trailing legs, leaning along the line from the branch it holds.
    // The ape is an organic subject, so it keeps its drawing on four depth slices in space: the trailing legs sit
    // behind the torso, the torso holds the middle, the head stands proud in front of it and the pale face patch is
    // proudest. Each slice turns a little differently so the figure reads in depth as the camera orbits, while flat
    // hosts ignore z and facing and see the original single drawing.
    const apeLayers: { part: number; z: (u: number) => number; facing: Vec3 }[] = [
      { part: 0, z: () => 0, facing: [0, 0.45, 1] },
      { part: 1, z: (u) => -0.13 + 0.025 * Math.sin(Math.PI * split(u).tau), facing: [-0.40, 0.32, 1] },
      { part: 2, z: (u) => 0.085 + 0.03 * Math.sin(Math.PI * split(u).tau), facing: [0.38, 0.40, 1] },
      { part: 3, z: (u) => 0.14 + 0.035 * Math.sin(Math.PI * split(u).tau), facing: [0.52, 0.36, 1] },
    ];
    for (const layer of apeLayers) {
      fx.shape(primateBody, {
        name: 'body',
        pos: (u): Vec3 => {
          const [x, y] = body(split(u).tau);
          return [x, y, layer.z(u) * bs];
        },
        facing: layer.facing, rot: (u) => lean(split(u).tau), size: bs,
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0.5, alpha: 1,
        p: { kick: (u) => 0.35 + 0.65 * Math.sin(Math.PI * split(u).tau), part: layer.part },
        close: { size: keys([0, 1], [0.7, 0.5], [1, 0]), alpha: keys([0, 1], [0.85, 0.6], [1, 0]) },
      });
    }

    // Leaves shaken from the branch that was let go, which goes by on the slide: they keep its pace and fall.
    const count = Math.round(fx.p.leaves) * fx.intensity;
    fx.sprites({
      name: 'leaves', sprite: 'petal', count, emit: 0.1, dur: SWING, life: [0.6, 0.95],
      from: { shape: 'line', from: [-0.5 * g - 0.3, 0.05], to: [-0.5 * g + 0.3, 0.2] }, dir: Math.PI, spread: 1.6, speed: [0.45 * g, 0.9 * g], gravity: 1.6, drag: 0.4,
      depthOffset: (p) => (p.r[3] - 0.5) * 1.1 * (0.35 + 0.65 * p.u),
      size: [0.07, 0.13], sizeOver: keys([0, 0.6], [0.15, 1], [0.7, 0.85], [1, pix ? 0.2 : 0]), alphaOver: fade(0.08, 0.35), rot: [0, 6.28], spin: [-4, 4],
      color: ['accent', 'primary', 'secondary'], glow: soft ? 0.8 : 0.3, close: { size: keys([0, 1], [0.4, 0]) },
    });

    fx.sound('sweep', { loop: true, volume: 0.3 });
  },
});
