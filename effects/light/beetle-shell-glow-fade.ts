import { clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import { beetleCarapace, carapaceGlow, shellPool } from '../../shapes/beetle-shell-glow-fade.ts';

const DUR = 2.2;
const UP = Math.PI / 2;

export default defineEffect({
  id: 'light.beetle-shell-glow-fade',
  title: 'Beetle shell glow fade',
  category: 'light',
  use: 'Centre on a beetle or scarab enemy when the glow on its carapace cools and dies out across the shell.',
  find: {
    en: ['beetle shell glow dying out', 'beetle shell glow fade', 'carapace glow fading out', 'bioluminescent shell dimming', 'scarab shell light going dark', 'glowing beetle shell dying'],
    zh: ['甲虫甲壳光渐暗', '甲壳荧光熄灭', '甲虫壳光消退', '甲壳光暗下去'],
  },
  events: ['death.enemy'],
  timing: 'once',
  duration: DUR,
  extent: 1.35,
  extentMax: 1.75,
  center: [0, 0.55],
  kind: 'glow',
  objects: ['shell'],
  elemental: true,
  params: {
    shellSize: { default: 1, min: 0.78, max: 1.32, about: 'Half-height of the carapace in units.' },
    glowSpread: { default: 0.78, min: 0.35, max: 1.1, about: 'How far the luminous patches spread from the middle of the shell.' },
    patches: { default: 4, min: 2, max: 9, about: 'How many bioluminescent patches cover the carapace.' },
    uneven: { default: 0.55, min: 0, max: 1, about: 'How unevenly the patches die out; 0 fades as one, 1 winks out patch by patch.' },
    hold: { default: 0.16, min: 0.02, max: 0.35, about: 'Seconds the shell burns bright before its glow begins to fade.' },
    fade: { default: 1.2, min: 0.45, max: 1.45, about: 'Seconds the glow takes to die across the carapace.' },
    motes: { default: 18, min: 4, max: 44, about: 'Light motes lifting off the shell as its glow dies.' },
    buoyancy: { default: 0.42, min: 0.1, max: 0.85, about: 'Buoyant upward acceleration of the light motes.' },
    poolSize: { default: 1.05, min: 0.6, max: 1.4, about: 'Radius of the low light pooled on the ground beneath the shell.' },
    ridge: { default: 0.7, min: 0, max: 1, about: 'Depth of the ridges and seam grooves on the carapace; 0 for a smooth shell.' },
  },
  variants: {
    ember: {
      about: 'A warm amber shell that holds its glow longer and sheds embers while it cools.',
      colors: ['#ff9a3a', '#7e2a10', '#ffe6a3'],
      speed: 0.92,
      params: { hold: 0.28, fade: 1.32, patches: 3, uneven: 0.35, motes: 32, buoyancy: 0.62 },
    },
    moon: {
      about: 'A cold moon-white shell whose glow snaps out in jagged patches.',
      colors: ['#9be8ff', '#254b8e', '#e9ffff'],
      speed: 1.15,
      params: { hold: 0.06, fade: 0.55, uneven: 0.95, patches: 7, glowSpread: 0.97, motes: 10 },
    },
    grub: {
      about: 'A small, quick take with a tight pool of light and only a few drifting motes.',
      scale: 0.62,
      speed: 1.25,
      params: { shellSize: 0.82, poolSize: 0.7, motes: 7, fade: 0.85 },
    },
    husk: {
      about: 'A big, sluggish shell whose light lingers over a broad pool before it goes dark.',
      scale: 1.12,
      speed: 0.8,
      params: { shellSize: 1.2, poolSize: 1.3, hold: 0.33, fade: 1.42, patches: 6, buoyancy: 0.18, motes: 40 },
    },
  },
  build(fx) {
    const { shellSize, glowSpread, patches, uneven, hold, fade: fadeSec, motes, buoyancy, poolSize, ridge } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const S = shellSize * k;
    const holdT = hold;
    const fadeT = Math.min(fadeSec, DUR * 0.82 - holdT);
    const dieAt = (u: number): number => clamp01((u * DUR - holdT) / Math.max(fadeT, 0.05));
    const glowEndU = (holdT + fadeT) / DUR;
    const huskStart = Math.min(0.96 - 0.26, Math.max(0.32, glowEndU + 0.02));
    const shellAlpha = keys([0, 1], [huskStart, 1], [0.96, 0]);
    // The shader already draws nothing once die reaches 1; close the layer's own alpha then too so the
    // last frames of the play carry no quad at all.
    const litAlpha = (u: number): number => (dieAt(u) >= 0.999 ? 0 : 1);
    const shellPos: [number, number] = [0, 0.77 * S];
    const shellHalf: [number, number] = [0.86 * S, 0.86 * S];
    const poolR = poolSize * S * 0.86;
    const emitAt = 0.03 * DUR;
    const emitDur = Math.max(0.12, Math.min(0.68 * DUR, holdT + fadeT * 0.82) - emitAt);
    // Per-play lean and drift so two plays of the shell never sit the same way.
    const lean = fx.rand.range(-0.05, 0.05);
    const drift = fx.rand.range(-0.07, 0.07);
    const rock = (u: number): number => lean + drift * Math.sin(u * Math.PI);

    // 1. Low pool of light on the ground under the shell, lying flat in the world and drawn first so the shell
    //    stands on it.
    fx.shape(shellPool, {
      name: 'pool',
      space: 'ground',
      pos: [0, 0],
      size: [poolR, poolR * 0.55],
      color: 'accent',
      color2: 'primary',
      alpha: litAlpha,
      glow: 0.6,
      p: { die: dieAt },
    });

    // 2. The carapace itself (object part 'shell'): glossy chitin dome, seam, ridges and thorax shield.
    fx.shape(beetleCarapace, {
      name: 'shell',
      pos: shellPos,
      size: shellHalf,
      rot: rock,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      alpha: shellAlpha,
      glow: 0.16,
      p: { seam: 0.03, ridge, heat: (u) => 1 - dieAt(u) },
    });

    // 3. Bioluminescent glow across the carapace itself, cooling and winking out patch by patch.
    fx.shape(carapaceGlow, {
      name: 'glow',
      pos: shellPos,
      size: shellHalf,
      rot: rock,
      color: 'core',
      color2: 'accent',
      color3: 'primary',
      alpha: litAlpha,
      glow: 0.75,
      p: { die: dieAt, spread: glowSpread, cells: patches, uneven },
    });

    // 4. Light motes lifting off the carapace volume in 3D as the glow dies.
    fx.field({
      name: 'motes',
      sprite: 'mote',
      at: emitAt,
      emit: emitDur,
      count: Math.max(1, Math.round(motes * fx.intensity)),
      life: [0.34, 0.55],
      from3d: { shape: 'sphere', at: [0, 0.78 * S, 0], r: 0.46 * S },
      dir: UP,
      spread: 1.35,
      tilt: 0.35,
      speed: [0.3, 0.85],
      gravity: -buoyancy,
      drag: 0.9,
      size: [0.04, 0.085],
      sizeOver: ramp(1.0, 0.35, ease.out),
      alphaOver: fade(0.08, 0.5),
      color: ['core', 'accent', 'primary'],
      glow: 0.9,
    });

    // 5. Light for hosts that have lighting, dimming with the shell.
    fx.light({
      name: 'glow',
      at: 0,
      dur: Math.min(DUR, holdT + fadeT * 1.15),
      color: 'accent',
      intensity: (u) => 1.5 * (1 - u) * (1 - u),
      radius: S * 2.6,
      pos: [0, 0.74 * S],
    });

    fx.sound('shimmer', { at: 0, volume: 0.32 });
    fx.sound('hiss', { at: holdT, volume: 0.14 });
  },
});
