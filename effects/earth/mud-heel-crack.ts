import { clamp01, defineEffect, ease, fall } from '../../core/index.ts';
import { heelCracks, heelPrint, mudBed } from '../../shapes/mud-heel-crack.ts';

/** The whole play, in seconds. */
const D = 2;
/** Seconds the heel takes to sink into the mud. */
const PRESS = 0.11;
/** Seconds after the start when the first crack starts to run inward. */
const CRACK_START = 0.13;

/**
 * A heel pressing into wet mud. The heel sinks into a deep glossy print with a raised lip of squeezed mud around
 * it, and then cracks start at the outer rim of the mud and run inward to the lip, forking and joining into plates
 * as the tips race toward the print. Wet clods and splashes fly out from under the heel and the widening fissures.
 * The cracked print holds a moment and then shrinks away.
 */
export default defineEffect({
  id: 'earth.mud-heel-crack',
  title: 'Muddy heel imprint cracking inward',
  category: 'earth',
  kind: 'branch',
  objects: ['mud'],
  use: 'Play where a heel presses into wet mud, toes along +x: the print sinks in and cracks run inward from the mud rim to the pressed lip. Use it for a heavy step on soft ground.',
  find: {
    en: ['muddy heel imprint cracking inward', 'heel print cracking mud', 'mud cracking inward', 'wet mud heel mark', 'cracked mud footprint', 'footprint cracks in mud', 'mud cracks around heel print'],
    zh: ['泥地脚跟印向内开裂', '泥印龟裂', '湿泥脚印裂纹', '脚跟踩进泥里', '泥地裂缝向内延伸'],
  },
  events: ['footstep', 'land', 'hit.light'],
  timing: 'once',
  duration: D,
  extent: 1.75,
  extentMax: 1.95,
  elemental: true,
  params: {
    radius: { default: 1.35, min: 0.95, max: 1.8, about: 'Half-size of the patch of mud around the heel in game units.' },
    printSize: { default: 1, min: 0.72, max: 1.25, about: 'Size of the heel print itself within the mud patch.' },
    depth: { default: 1, min: 0.35, max: 1.7, about: 'How deep the heel sinks: a darker, deeper pit and a stronger inner shadow.' },
    rim: { default: 1, min: 0.25, max: 1.8, about: 'How thick and high the lip of squeezed-up mud stands around the print.' },
    cracks: { default: 8, min: 4, max: 12, about: 'How many cracks run inward toward the print. Rounded to a whole number.' },
    thickness: { default: 1, min: 0.4, max: 1.9, about: 'Thickness of the fissures and their raised lips, as a share of the usual width.' },
    branchChance: { default: 0.65, min: 0, max: 1, about: 'Share of the cracks that fork as they run inward; 0 for none.' },
    jaggedness: { default: 1, min: 0.25, max: 1.5, about: 'How sharply the cracks and their forks wander as they run inward.' },
    speed: { default: 1, min: 0.65, max: 2, about: 'How quickly the cracks run inward; higher is faster.' },
    crumbs: { default: 16, min: 0, max: 40, about: 'How many wet crumbs and splashes of mud fly out of the print and cracks; 0 for none.' },
    wet: { default: 1, min: 0, max: 1.6, about: 'Strength of the wet gloss on the mud and the pooled glint inside the print; 0 for dull dry mud.' },
    hold: { default: 0.6, min: 0.15, max: 0.9, about: 'Seconds the finished cracked print holds before it fades away.' },
  },
  variants: {
    afterRain: {
      about: 'A deep heel print in rain-soaked dark mud, with thick glossy cracks and a high wet lip.',
      colors: ['#7a4a26', '#3d2412', '#c98a4e', '#ffe2b0'],
      glow: 1.25, params: { depth: 1.4, rim: 1.35, wet: 1.5, thickness: 1.25, speed: 0.85, hold: 0.75 },
    },
    dryBaked: {
      about: 'A pale patch of clay baked dry: many thin cracks fork quickly and no gloss or splash flies.',
      colors: ['#d9b98a', '#8a6a4a', '#f6dfb4', '#fff4dc'],
      params: { cracks: 12, thickness: 0.6, branchChance: 0.95, jaggedness: 1.35, wet: 0.15, rim: 0.6, crumbs: 22, speed: 1.35 },
      parts: { clods: { colors: ['#d9b98a', '#a88862', '#f6dfb4', '#fff4dc'], size: 0.85 } },
    },
    deepStomp: {
      about: 'A heavy stomp drives a huge deep print into the mud and throws a wide spray of muck as wide cracks split inward.',
      scale: 1.22, shake: 1.4, params: { depth: 1.6, rim: 1.65, thickness: 1.55, speed: 0.8, crumbs: 34, hold: 0.8 },
    },
    quickStep: {
      about: 'A small, light step: a compact quick print whose few fine cracks snap inward almost at once.',
      scale: 0.68, speed: 1.75, glow: 1.6, params: { cracks: 6, thickness: 0.75, speed: 1.8, crumbs: 8, hold: 0.22, rim: 0.7 },
    },
    glowingSeep: {
      about: 'A luminous print in dark mud whose cracks and lip glow with amber wet light.',
      colors: ['#3b2416', '#141e28', '#ff9a3d', '#fff0b5'],
      glow: 2.4, params: { wet: 1.3, branchChance: 0.9, thickness: 1.15, depth: 1.2 },
    },
  },
  build(fx) {
    const { radius, printSize, depth, rim, cracks, thickness, branchChance, jaggedness, speed, crumbs, wet, hold } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const R = radius * k;
    const t = (u: number) => u * D;
    const grow = 0.8 / speed;
    const crackEnd = CRACK_START + grow;
    const fadeStart = Math.min(Math.max(crackEnd + hold, D - 0.85), D - 0.32);
    const leaveDur = D - fadeStart;
    const leave = (u: number) => 1 - ease.smooth(clamp01((t(u) - fadeStart) / leaveDur));
    const press = (u: number) => ease.outCubic(clamp01(t(u) / PRESS));
    const wave = (u: number) => clamp01(t(u) / 0.55);
    const front = (u: number) => clamp01((t(u) - CRACK_START) / grow);
    const settle = (u: number) => 1 - 0.18 * ease.smooth(clamp01((t(u) - crackEnd) / Math.max(0.2, fadeStart - crackEnd)));

    // The wet mud patch the heel lands in; it shoves a shallow ripple out as the weight comes down.
    fx.shape(mudBed, {
      name: 'mud', space: 'ground', dur: D, size: R, color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: leave, glow: 0.08, p: { wave, wet },
    });
    // The heel print: a deep glossy pit with pooled light in its hollow and a raised lip of squeezed mud around it.
    fx.shape(heelPrint, {
      name: 'imprint', space: 'ground', dur: D, size: R, color: 'secondary', color2: 'accent', color3: 'core',
      alpha: (u: number) => press(u) * leave(u), glow: 0.16,
      p: { press, sink: (u: number) => depth * settle(u), rim: (u: number) => rim * (0.35 + 0.65 * press(u)), psize: printSize, gloss: wet },
    });
    // The cracks: they start at the outer mud rim and run inward to the lip of the print, forking and joining.
    fx.shape(heelCracks, {
      name: 'cracks', space: 'ground', dur: D, size: R, color: 'secondary', color2: 'accent', color3: 'core',
      alpha: leave, glow: 0.24,
      p: { front, cracks, thickness: 0.026 * thickness, branch: branchChance, jagged: jaggedness, psize: printSize, rim },
    });

    if (crumbs >= 1) {
      const sp = Math.sqrt(R);
      const c = crumbs * fx.intensity;
      // Wet clods thrown out from under the heel as it lands.
      fx.sprites({
        name: 'clods', sprite: 'shard', at: 0.01, count: c * 0.5, emit: 0.09, life: [0.24, 0.4],
        from: { shape: 'ring', r: 0.36 * R, at: [0.06 * R, 0] }, speed: [0.9 * sp, 1.9 * sp], drag: 1.2, gravity: 6.5 * sp,
        size: [0.05 * sp, 0.09 * sp], sizeOver: fall(0.45), rot: [0, 6.28], spin: [-7, 7],
        color: ['primary', 'secondary', 'accent', 'primary'], glow: 0.25,
      });
      // Fine splashes of wet mud flung up with them.
      fx.sprites({
        name: 'clods', sprite: 'mote', at: 0.02, count: c * 0.3, emit: 0.08, life: [0.2, 0.34],
        from: { shape: 'ring', r: 0.32 * R }, speed: [0.8 * sp, 1.7 * sp], drag: 1.3, gravity: 7 * sp,
        size: [0.04 * sp, 0.07 * sp], sizeOver: fall(0.5),
        color: ['core', 'accent', 'primary'], glow: 0.35,
      });
      // Crumbs shaken off the widening cracks as their tips race inward.
      fx.sprites({
        name: 'clods', sprite: 'shard', at: CRACK_START + 0.08, count: c * 0.2, emit: Math.max(0.1, grow * 0.65), life: [0.22, 0.38],
        from: { shape: 'ring', r: 0.56 * R }, speed: [0.5 * sp, 1.3 * sp], drag: 1.1, gravity: 6.5 * sp,
        size: [0.045 * sp, 0.08 * sp], sizeOver: fall(0.4), rot: [0, 6.28], spin: [-6, 6],
        color: ['accent', 'primary', 'secondary'], glow: 0.25,
      });
    }

    fx.feel({ shake: 0.08 });
    fx.sound('splash', { at: 0.02, volume: 0.3, pitch: 0.62 });
    fx.sound('hit', { at: CRACK_START, volume: 0.2, pitch: 1.5 });
    fx.sound('hit', { at: CRACK_START + grow * 0.42, volume: 0.12, pitch: 1.85 });
  },
});
