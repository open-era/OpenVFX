import { defineEffect, ease, keys, materialShape, ramp, TAU } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { billow } from '../../shapes/matter.ts';
import { brickWall, strider } from '../../shapes/hero-through-brick.ts';

const D = 2.4;
const smooth = (t: number): number => ease.smooth(Math.min(1, Math.max(0, t)));
const clamp01 = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t);

export default defineEffect({
  id: 'arcane.hero-through-brick',
  title: 'Hero phasing through brick wall',
  category: 'arcane',
  use: 'Play centred on the base of a brick wall as a running hero silhouette phases straight through the intact masonry with ghost echoes and a glowing seam.',
  find: {
    en: ['hero phasing through brick wall', 'character passing through brick wall', 'ghost walk through wall', 'phase dash through masonry', 'silhouette walking through wall', 'run through solid bricks'],
    zh: ['英雄穿墙', '角色穿过砖墙', '幽灵穿墙', '穿墙术', '人影穿过砖墙', '穿墙冲刺'],
  },
  events: ['dash', 'teleport.in'],
  timing: 'once',
  duration: D,
  extent: 3.05,
  extentMax: 3.7,
  center: [0, 1.0],
  kind: 'echo',
  objects: ['wall'],
  elemental: true,
  params: {
    travel: { default: 1.95, min: 1.45, max: 2.5, about: 'Half the run distance on either side of the wall.' },
    wallWidth: { default: 1.05, min: 0.8, max: 1.35, about: 'Half width of the brick wall.' },
    wallHeight: { default: 2.3, min: 1.85, max: 2.75, about: 'Height of the brick wall.' },
    stature: { default: 0.96, min: 0.82, max: 1.1, about: 'Size of the running hero silhouette.' },
    copies: { default: 3, min: 2, max: 5, about: 'Number of trailing ghost afterimages.' },
    lag: { default: 0.14, min: 0.07, max: 0.22, about: 'Share of the run between the hero and its last afterimage.' },
    permeate: { default: 0.88, min: 0.45, max: 1, about: 'How far the figure hollows into brick shapes inside the wall.' },
    rows: { default: 6, min: 4, max: 9, about: 'Courses of bricks in the wall.' },
    pace: { default: 2.25, min: 1.25, max: 3.25, about: 'Running stride cycles across the dash.' },
    aura: { default: 0.85, min: 0.35, max: 1.3, about: 'Brightness of the wall seam glow and ripple.' },
    motes: { default: 64, min: 24, max: 120, about: 'Spectral motes shed at the crossing.' },
    grit: { default: 36, min: 14, max: 64, about: 'Mortar crumbs shaken loose at the crossing.' },
    mist: { default: 0.8, min: 0.35, max: 1.25, about: 'Density of the spectral mist leaking from the wall.' },
  },
  variants: {
    spectralDash: {
      about: 'A quick violet dash throws five cold echoes and a thick glowing fog through the wall.',
      colors: ['#9c7bff', '#3f2f7a', '#5ff3ff', '#e9fbff'], speed: 1.3,
      params: { copies: 5, lag: 0.2, permeate: 1, motes: 100, mist: 1.15, pace: 3.1 },
    },
    heavyGate: {
      about: 'A broad amber-orange runner shoulders through a taller, thicker brick wall with only two echoes.',
      colors: ['#ff6a2c', '#6b2a18', '#ffd36b', '#fff3d6'], speed: 0.82,
      params: { wallWidth: 1.35, wallHeight: 2.7, stature: 1.08, travel: 2.3, copies: 2, lag: 0.08, permeate: 0.62, grit: 60, mist: 0.5, pace: 1.5, rows: 8 },
    },
    ghostWalk: {
      about: 'A slow, small sea-green walker slips through a narrow low wall almost without a trace.',
      colors: ['#6dffb4', '#1f6c4c', '#ffffff', '#d7ffe7'], speed: 0.72,
      params: { pace: 1.25, copies: 2, lag: 0.09, permeate: 0.5, mist: 0.35, motes: 28, grit: 16, stature: 0.85, wallHeight: 1.9, wallWidth: 0.9, travel: 1.7 },
    },
    phantomPass: {
      about: 'The masonry is left out so the game can keep its own wall, showing only the runner and its four echoes.',
      parts: { wall: { off: true } }, params: { copies: 4, lag: 0.17, permeate: 0.7 },
    },
  },
  build(fx) {
    const { travel, wallWidth, wallHeight, stature, copies, lag, permeate, rows, pace, aura, motes, grit, mist } = fx.p as Record<
      'travel' | 'wallWidth' | 'wallHeight' | 'stature' | 'copies' | 'lag' | 'permeate' | 'rows' | 'pace' | 'aura' | 'motes' | 'grit' | 'mist', number>;
    const calm = fx.reduced === true;
    const flat = fx.look.solid > 0;
    const k = Math.sqrt(fx.intensity);
    const halfH = 0.96 * stature * k;
    const footY = halfH * 0.934;
    const wallW = wallWidth * k;
    const wallH = wallHeight * k;
    const travelX = travel * k;
    const salt = fx.rand.next() * 37;
    const gait0 = fx.rand.next() * TAU;
    const cycles = calm ? Math.min(pace, 1.35) : pace;

    // Run: the hero enters at -travel, crosses the wall's centre at uCross and leaves at +travel.
    const run0 = 0.06;
    const run1 = 0.90;
    const span = run1 - run0;
    const uCross = run0 + span * 0.5;
    const progress = (t: number): number => smooth((t - run0) / span);
    const heroX = (t: number): number => travelX * (2 * progress(t) - 1);
    const bodyX = (t: number): number => heroX(t) - halfH * 0.08;
    // Overlap of the figure with the wall's width: 1 inside it, 0 well clear of its faces.
    const ghostOf = (t: number): number => {
      const reach = wallW + halfH * 0.45;
      const width = halfH * 0.35 + 0.22;
      return smooth((reach - Math.abs(heroX(t))) / width);
    };
    // Every silhouette layer retracts into the ground by u = 0.96, cleaning the frame in any theme.
    const runFade = (u: number): number => 1 - smooth((u - 0.885) / 0.075);

    // ---- 1. Ground ripple spreading from the wall's foot as the hero passes (drawn under the wall) ----
    fx.shape(ring, {
      name: 'ripple', space: 'ground', at: D * (uCross - 0.03), dur: D * 0.35,
      pos: [0, 0.02] as const,
      size: (0.95 + 0.25 * wallWidth) * k,
      color: 'accent', color2: 'core', glow: 0.55,
      alpha: flat ? 1 : keys([0, 0.85], [0.4, 0.9], [1, 0]),
      p: { radius: ramp(0.12, 0.92, ease.outCubic), width: keys([0, 0.17], [0.45, 0.10], [1, 0]), bloom: 0.6 },
    });

    // ---- 2. Ground shadow under the running hero (floor contact, part of the hero part) ----
    fx.shape(disc, {
      name: 'hero', space: 'ground', dur: D,
      pos: u => [bodyX(u), 0] as const,
      size: [u => 0.66 * halfH * runFade(u), u => 0.17 * halfH * runFade(u)] as const,
      color: 'dark', color2: 'dark', alpha: 0.42, glow: 0,
      p: { radius: 0.86, hole: -0.1, bloom: 0 },
    });

    // ---- 3. Spectral mist leaking through the wall around the crossing (3D volume with ordinary fallback) ----
    fx.volume({
      name: 'mist', at: D * 0.34, dur: D * 0.46,
      pos: u => [0.18 * k * (u - 0.25), wallH * 0.4 + 0.5 * k * u] as const,
      size: u => (0.4 + 0.52 * u) * k * (0.78 + 0.22 * mist),
      thickness: 0.72,
      density: u => mist * 1.05 * (1 - 0.4 * u),
      turbulence: 0.85, flow: 0.5,
      alpha: u => keys([0, 0], [0.18, 0.52], [0.55, 0.4], [1, 0])(u) * Math.min(1, 0.55 + 0.45 * mist),
      glow: 0.18,
      fallback: billow,
      ...materialShape('steam'),
      p: { age: u => u, light: 2.2, relief: 1 },
    });

    // ---- 4. The intact brick wall (object): glows along the passing seam and sends out a ripple ----
    const wallInset = 0.905;
    fx.shape(brickWall, {
      name: 'wall', dur: D,
      pos: u => [0, (wallH / 2 / wallInset) * runFade(u)] as const,
      size: [u => (wallW / wallInset) * runFade(u), u => (wallH / 2 / wallInset) * runFade(u)] as const,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.2,
      p: {
        rows: Math.max(4, Math.round(rows)),
        bond: 2.15,
        mortar: 0.075,
        salt,
        chip: 0.6,
        px: u => (wallInset * bodyX(u)) / wallW,
        py: (wallInset * (footY - wallH / 2)) / (wallH / 2),
        pass: u => ghostOf(u),
        wave: u => clamp01((u - uCross + 0.02) / 0.4),
        aura,
      },
    });

    // ---- 5. Trailing ghost echoes of the runner, lagging behind its path ----
    const count = Math.max(2, Math.round(calm ? Math.min(copies, 2) : copies));
    for (let i = count; i >= 1; i -= 1) {
      const shift = lag * i / count;
      const echoFade = (u: number): number => smooth((u - shift) / 0.055) * runFade(u);
      fx.shape(strider, {
        name: 'echoes', dur: D,
        pos: u => [heroX(u - shift), footY * echoFade(u)] as const,
        size: u => halfH * echoFade(u) * (1 - 0.035 * i),
        color: 'accent', color2: 'core', color3: 'primary', glow: 0.36,
        p: {
          stride: u => gait0 + (u - shift - 0.02) * cycles * TAU,
          ghost: u => clamp01(0.72 + 0.28 * ghostOf(u - shift)) * Math.max(0.6, permeate),
          cape: 1,
          lean: 0.16,
        },
      });
    }

    // ---- 6. The hero silhouette itself, hollowing into brick shapes while it is inside the wall ----
    fx.shape(strider, {
      name: 'hero', dur: D,
      pos: u => [heroX(u), footY * runFade(u)] as const,
      size: u => halfH * runFade(u),
      color: 'primary', color2: 'core', color3: 'accent', glow: 0.16,
      p: {
        stride: u => gait0 + (u - 0.02) * cycles * TAU,
        ghost: u => Math.max(ghostOf(u), smooth((u - 0.86) / 0.08)) * permeate,
        cape: 1,
        lean: 0.16,
      },
    });

    // ---- 7. Spectral motes sprayed out of the wall slab in three dimensions (from3d field) ----
    const moteCount = Math.round(motes * fx.intensity);
    if (moteCount > 0) {
      fx.field({
        name: 'motes', sprite: 'mote', at: D * 0.30, emit: D * 0.26,
        count: moteCount, life: [0.5, 0.9],
        from3d: { shape: 'box', w: wallW * 0.8, h: wallH * 0.55, d: 0.6, at: [0, wallH * 0.5, 0] },
        spread: 0.9, tilt: 0.65,
        speed: [0.5 * k, 1.9 * k],
        gravity: -0.35, gravityZ: -0.25, drag: 1.15, dragZ: 1.3,
        size: [0.042 * k, 0.082 * k],
        sizeOver: u => 0.7 + 0.6 * u,
        alphaOver: keys([0, 0], [0.12, 1], [0.6, 0.85], [1, 0]),
        color: ['core', 'accent', 'primary'],
        glow: 0.85,
        flow: { strength: 0.28, scale: 0.75, scroll: 1.1, z: 0.2 },
      });
    }

    // ---- 8. Mortar crumbs shaken loose at the crossing, tumbling down under gravity ----
    const gritCount = Math.round(grit * fx.intensity);
    if (gritCount > 0) {
      fx.field({
        name: 'grit', sprite: 'shard', at: D * 0.33, emit: D * 0.22,
        count: gritCount, life: [0.6, 1.0],
        from3d: { shape: 'box', w: wallW * 1.3, h: wallH * 0.6, d: 0.3, at: [0, wallH * 0.5, 0] },
        spread: 0.8, tilt: 0.35,
        speed: [0.4 * k, 1.3 * k],
        gravity: 4.0, drag: 0.45,
        size: [0.032 * k, 0.06 * k],
        aspect: [1.4, 2.4],
        sizeOver: u => 1 - 0.3 * u,
        alphaOver: keys([0, 0], [0.08, 1], [0.55, 0.9], [1, 0]),
        rot: [0, TAU], spin: [-7, 7],
        color: ['primary', 'accent', 'secondary'],
        glow: 0.2,
      });
    }

    fx.feel({ at: D * uCross, shake: 0.07, zoom: 0.015 });
    fx.sound('whoosh', { at: D * 0.25, volume: 0.42, pitch: 0.95 });
    fx.sound('shimmer', { at: D * uCross, volume: 0.36, pitch: 1.05 });
  },
});
