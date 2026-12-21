import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { biofilmPool, vesselBar } from '../../shapes/pipe-biofilm-gauge.ts';

type Params = 'height' | 'spacing' | 'thickness' | 'level' | 'fillTime' | 'bubbles' | 'drips' | 'pool';

const DURATION = 3;
const APPEAR = 0.06;
const START = 0.14;
const HOLD = 0.22;
const DRAIN = 0.42;

/** Flat stand-in for an upright vessel column: a rounded bar centred on the column's axis. */
function bar(x: number, y: number, w: number, h: number, c: Role, c2: Role, c3: Role) {
  return { shape: vesselBar, spec: { pos: [x, y] as [number, number], size: [w, h] as [number, number], color: c, color2: c2, color3: c3 } };
}

/** Flat stand-in for a ring around a tube: a squashed circle line at its height. */
function hoop(x: number, y: number, r: number, c: Role, c2: Role) {
  return { shape: ring, spec: { pos: [x, y] as [number, number], size: [r, r * 0.34] as [number, number], color: c, color2: c2, p: { radius: 0.8, width: 0.2 } } };
}

export default defineEffect({
  id: 'liquid.pipe-biofilm-gauge',
  title: 'Pipe biofilm buildup gauge',
  category: 'liquid',
  kind: 'liquid',
  objects: ['pipe'],
  use: 'Play beside a pipe, tank or drain when a gauge should show a slime biofilm layer thickening inside the pipe; place it on the floor with the pipe on the left and its sight gauge on the right.',
  find: {
    en: ['pipe biofilm buildup gauge', 'slime thickening inside pipe', 'biofilm gauge filling', 'pipe sight glass slime', 'buildup meter on pipe', 'slime layer growth gauge', 'slimy pipe level meter'],
    zh: ['管道生物膜堆积仪表', '管道内壁黏液增厚', '管道视镜黏液上升', '生物膜液位计', '污垢堆积进度'],
  },
  events: ['ui.ready'],
  elemental: true,
  timing: 'once',
  duration: DURATION,
  extent: 1.9,
  center: [0, 1],
  extentMax: 2,
  params: {
    height: { default: 2.35, min: 2, max: 2.8, about: 'Height of the standing pipe and gauge tube in units.' },
    spacing: { default: 0.72, min: 0.66, max: 0.95, about: 'Distance of each tube from the centre line.' },
    thickness: { default: 0.86, min: 0.55, max: 0.9, about: 'Peak thickness of the biofilm layer as a share of the pipe radius.' },
    level: { default: 0.86, min: 0.4, max: 0.95, about: 'Peak height the gauge fill reaches inside its tube.' },
    fillTime: { default: 1.55, min: 1, max: 1.9, about: 'Seconds the biofilm and the gauge take to climb to full.' },
    bubbles: { default: 30, min: 0, max: 60, about: 'Bubbles rising through the biofilm; 0 for none.' },
    drips: { default: 7, min: 0, max: 16, about: 'Slime beads dripping from the upper pipe; 0 for none.' },
    pool: { default: 0.42, min: 0.22, max: 0.55, about: 'Spread of the slime pool on the floor.' },
  },
  variants: {
    heavyCrust: {
      about: 'A slow amber crust climbs thick and leaves a wide pool with only a few bubbles.',
      colors: ['#c8862a', '#5a3410', '#ffe08a'],
      params: { thickness: 0.9, level: 0.94, fillTime: 1.88, bubbles: 8, drips: 14, pool: 0.55 }, speed: 0.9,
    },
    thinFilm: {
      about: 'A quick thin teal film fills a small gauge with plenty of fizzing bubbles.',
      colors: ['#3fe0c8', '#0c5c68', '#e2fff7'],
      params: { thickness: 0.58, fillTime: 1.02, bubbles: 44, drips: 2, pool: 0.24 }, speed: 1.15,
    },
    alarm: {
      about: 'A hot red warning gauge fills in a rush with a wide slime puddle on the floor.',
      colors: ['#ff5a3c', '#7d1420', '#ffd37a'],
      params: { spacing: 0.88, level: 0.95, fillTime: 1.05, bubbles: 36, drips: 12, pool: 0.55 }, speed: 1.25,
    },
  },
  build(fx: Fx<Params>) {
    const { height: H, spacing, thickness, level, fillTime, bubbles, drips, pool } = fx.p as Record<Params, number>;
    const pr = 0.22 * H;
    const GH = H * 0.96;
    const gR = 0.22 * GH;
    const px = -spacing;
    const gx = spacing;
    const fillEnd = START + fillTime;
    const holdEnd = fillEnd + HOLD;
    const drainEnd = holdEnd + DRAIN;
    const exitEnd = DURATION - 0.12;
    const exitStart = Math.min(drainEnd + 0.02, exitEnd - 0.18);
    const duration = DURATION;
    const soft = fx.look.edge > 0.2 && fx.look.solid === 0;
    const phase = fx.rand.angle();
    const poolTint = fx.rand.range(0.94, 1.04);
    const bubN = Math.round(bubbles * fx.intensity);
    const dripN = Math.round(drips * fx.intensity);

    // Shared buildup 0..1: rises to full over fillTime, holds, then drains away.
    const bld = (u: number): number => {
      const t = u * duration;
      if (t <= START) return 0;
      if (t < fillEnd) return ease.smooth(clamp01((t - START) / fillTime));
      if (t < holdEnd) return 1;
      if (t < drainEnd) return 1 - ease.inOut(clamp01((t - holdEnd) / DRAIN));
      return 0;
    };
    // A small swell at the full reading while it holds.
    const swell = (u: number): number => {
      const t = u * duration;
      if (t < fillEnd || t > holdEnd) return 0;
      return Math.sin(((t - fillEnd) / HOLD) * Math.PI);
    };
    const appear = (u: number): number => ease.outCubic(clamp01((u * duration - 0.005) / APPEAR));
    const fadeOut = (u: number): number => ease.inCubic(clamp01((u * duration - exitStart) / (exitEnd - exitStart)));
    // Meshes dissolve in and out by erode; shapes shrink by scale.
    const erode = (u: number): number => Math.max(1 - appear(u), fadeOut(u));
    const collarR = pr * 1.06;
    const gCollarR = gR * 1.08;
    // Puddle spreads out beyond the pipe's base collar so it reads as a contact mark on the floor.
    const poolR = 0.56 + pool * 0.5;

    // ---- 1. Slime pool spread on the floor at the pipe base (ground space contact mark)
    fx.shape(biofilmPool, {
      name: 'pool', space: 'ground', pos: [px, 0], dur: duration,
      size: (u) => (poolR / 0.85) * poolTint * (0.42 + 0.58 * bld(u)) * appear(u) * (1 - fadeOut(u)),
      color: 'primary', color2: 'accent', color3: 'core', glow: soft ? 0.55 : 0.22,
      p: { fill: 0.9, phase: (u) => phase + bld(u) * 0.9, gloss: 0.7, bubbles: 5 },
    });

    // ---- 2. Glass pipe: upright 3D vessel behind the slime (partly see-through in soft themes)
    fx.mesh({
      name: 'pipe', geometry: 'column', pos: [px, 0, 0], size: H, dur: duration,
      color: 'secondary', color2: 'primary', color3: 'accent', alpha: soft ? 0.56 : 1, rim: 0.85, emissive: 0.12,
      erode, variation: 0, fallback: bar(px, H * 0.5, pr, H * 0.5, 'secondary', 'primary', 'accent'),
    });
    // Top rim collar on the pipe
    fx.mesh({
      name: 'pipe', geometry: 'ring3', pos: [px, 0, H], size: collarR, dur: duration,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.9, emissive: 0.2,
      erode, variation: 0, fallback: hoop(px, H, collarR, 'primary', 'secondary'),
    });

    // ---- 3. Biofilm slime layer thickening inside the pipe: rises and fattens with the shared buildup
    fx.mesh({
      name: 'biofilm', geometry: 'column', pos: [px, 0, 0], dur: duration,
      size: (u) => H * thickness * bld(u) * (1 + 0.05 * swell(u)),
      color: 'primary', color2: 'accent', color3: 'core', rim: 0.8, emissive: 0.55, variation: 0.08,
      fallback: bar(px, H * thickness * 0.45, pr * thickness, H * thickness * 0.45, 'primary', 'accent', 'core'),
    });
    // Bolted flange studs around the pipe foot, over the slime base
    fx.mesh({
      name: 'pipe', geometry: 'spikes', count: 10, radius: collarR, pos: [px, 0, 0.02], size: 0.16, dur: duration,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.9, emissive: 0.2,
      erode, variation: 0.12, fallback: hoop(px, 0.08, collarR, 'primary', 'secondary'),
    });
    // Slime oozing out around the pipe foot as a low 3D mound
    fx.mesh({
      name: 'pool', geometry: 'dome', pos: [px, 0, 0], dur: duration,
      size: (u) => pr * (0.2 + 0.68 * bld(u)) * (1 + 0.04 * swell(u)),
      color: 'primary', color2: 'accent', color3: 'core', rim: 0.7, emissive: 0.35, erode, variation: 0.05,
      fallback: { shape: disc, spec: { pos: [px, 0.06], size: pr * 0.9, color: 'primary', color2: 'accent', p: { radius: 0.88, hole: -0.1 } } },
    });

    // ---- 4. Sight gauge tube beside the pipe: the fill column is driven by the same buildup curve
    fx.mesh({
      name: 'gauge', geometry: 'column', pos: [gx, 0, 0], size: GH, dur: duration,
      color: 'secondary', color2: 'primary', color3: 'accent', alpha: soft ? 0.5 : 1, rim: 0.85, emissive: 0.12,
      erode, variation: 0, fallback: bar(gx, GH * 0.5, gR, GH * 0.5, 'secondary', 'primary', 'accent'),
    });
    fx.mesh({
      name: 'gauge', geometry: 'ring3', pos: [gx, 0, GH], size: gCollarR, dur: duration,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.9, emissive: 0.2,
      erode, variation: 0, fallback: hoop(gx, GH, gCollarR, 'primary', 'secondary'),
    });
    // Graduation bands of studs up the gauge tube (thirds marks)
    for (const frac of [0.34, 0.67] as const) {
      fx.mesh({
        name: 'gauge', geometry: 'spikes', count: 8, radius: gR * 1.04, pos: [gx, 0, GH * frac], size: 0.11, dur: duration,
        color: 'accent', color2: 'primary', color3: 'core', rim: 0.75, emissive: 0.35,
        erode, variation: 0.08, fallback: hoop(gx, GH * frac, gR * 1.04, 'accent', 'primary'),
      });
    }
    // The rising gauge fill, same colour and timing as the biofilm so the link reads at a glance
    fx.mesh({
      name: 'gauge', geometry: 'column', pos: [gx, 0, 0], dur: duration,
      size: (u) => GH * 0.96 * level * bld(u) * (1 + 0.05 * swell(u)),
      color: 'primary', color2: 'accent', color3: 'core', rim: 0.8, emissive: 0.6, variation: 0.08,
      fallback: bar(gx, GH * level * 0.45, gR * level, GH * level * 0.45, 'primary', 'accent', 'core'),
    });
    fx.mesh({
      name: 'gauge', geometry: 'spikes', count: 8, radius: gCollarR, pos: [gx, 0, 0.02], size: 0.13, dur: duration,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.9, emissive: 0.2,
      erode, variation: 0.1, fallback: hoop(gx, 0.08, gCollarR, 'primary', 'secondary'),
    });

    // ---- 5. Bubbles fizzing up through the biofilm (spatial cloud from3d)
    if (bubN > 0) {
      fx.field({
        name: 'bubbles', at: START, emit: Math.max(0.1, fillTime * 0.95), sprite: 'mote', count: bubN,
        life: [0.4, 0.72], from3d: { shape: 'box', at: [px, H * 0.22, pr * 0.3], w: pr * 0.8, h: H * 0.34, d: pr * 0.8 },
        dir: Math.PI / 2, spread: 0.7, speed: [0.12, 0.42], gravity: -0.85, drag: 0.6,
        size: [0.055, 0.105], sizeOver: (u) => 1 - 0.4 * u, color: ['core', 'accent', 'primary'],
        alphaOver: (u) => Math.min(1, u * 6) * (1 - u * u), glow: 0.9,
      });
    }

    // ---- 6. Heavy slime beads oozing off the upper pipe and falling (spatial cloud from3d)
    if (dripN > 0) {
      fx.field({
        name: 'drips', at: START + 0.35, emit: Math.max(0.1, fillTime * 0.82), sprite: 'mote', count: dripN,
        life: [0.36, 0.58], from3d: { shape: 'box', at: [px, H * 0.78, 0], w: pr * 1.1, h: H * 0.3, d: pr * 1.1 },
        speed: [0.1, 0.4], gravity: 4.6, drag: 0.5,
        size: [0.06, 0.11], sizeOver: (u) => 1 - 0.35 * u, color: ['primary', 'accent', 'core'],
        alphaOver: (u) => Math.min(1, u * 8) * (1 - u * u), glow: 0.5,
      });
    }

    // ---- 7. Glow from the gauge as it fills, and the sounds of bubbling, the full mark and the drain
    fx.light({
      name: 'gauge', dur: duration, pos: [gx, GH * 0.5], radius: 1.7, color: 'accent',
      intensity: (u) => 0.5 * bld(u) * (1 + 0.4 * swell(u)),
    });
    fx.sound('bubble', { at: START + 0.12, volume: 0.26, pitch: 0.78 });
    fx.sound('pop', { at: fillEnd, volume: 0.3, pitch: 1.15 });
    fx.sound('water', { at: holdEnd, volume: 0.22, pitch: 0.9 });
  },
});
