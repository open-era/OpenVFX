import { defineEffect, ease } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { spiceJar } from '../../shapes/spice-jar.ts';

const duration = 2.4;
/** tan(15°): keeps the 3D turned jars aligned with upright glints under the 30° flat host camera. */
const TAN15 = 0.2679491924311227;

/** Turned glass spice jar body, neck and fluted cap (112 triangles at 8 segments). */
function jarBodyGeo(lid: number): { kind: 'lathe'; segments: number; profile: Vec2[] } {
  return {
    kind: 'lathe',
    segments: 8,
    profile: [
      [0, 0], [0.43, 0], [0.565, 0.14], [0.565, 1.06], [0.405, 1.22],
      [0.405, 1.32], [0.505, 1.33], [0.505, 1.33 + lid], [0, 1.33 + lid],
    ],
  };
}

/** Turned mound of ground spice seated inside the jar (32 triangles at 8 segments). */
function spiceMoundGeo(jarLevel: number): { kind: 'lathe'; segments: number; profile: Vec2[] } {
  const top = Math.max(0.32, Math.min(1.08, 0.78 + jarLevel));
  const rim = Math.max(0.14, top - 0.14);
  return {
    kind: 'lathe',
    segments: 8,
    profile: [[0, 0.08], [0.46, 0.08], [0.46, rim], [0, top]],
  };
}

export default defineEffect({
  id: 'light.spice-jar-fade',
  title: 'Glowing spice jars fading sequentially',
  category: 'light',
  use: 'Center on a spice rack when a recipe consumes the glowing jars one at a time from left to right.',
  find: {
    en: ['glowing spice jars fading sequentially', 'spice rack going dark one by one', 'enchanted seasoning jars disappearing in order', 'ingredient countdown'],
    zh: ['发光香料罐依次淡出', '调料瓶逐个熄灭', '香料架上的罐子按顺序消失', '烹饪材料倒计时'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration,
  extent: 3.1, center: [0, 0.75], extentMax: 5.4,
  kind: 'glow', objects: ['jars'], elemental: true,
  params: {
    count: { default: 4, min: 2, max: 5, about: 'Number of jars on the rack.' },
    radius: { default: 0.93, min: 0.68, max: 1.12, about: 'Scale of each jar and its pool of light.' },
    spacing: { default: 1.4, min: 1.22, max: 1.72, about: 'Center spacing as a multiple of jar size.' },
    level: { default: 0.18, min: -0.14, max: 0.31, about: 'Height of the spice mound above the middle of the jar.' },
    lid: { default: 0.23, min: 0.15, max: 0.34, about: 'Height of the fluted metal cap.' },
    spill: { default: 1.24, min: 1, max: 1.5, about: 'Reach of the colored light around each jar.' },
    hold: { default: 0.12, min: 0.04, max: 0.32, about: 'Fraction of the play spent showing the whole rack before the first fade.' },
    fade: { default: 1.12, min: 0.65, max: 1.65, about: 'Length of each fade in beats between neighboring jars.' },
  },
  variants: {
    saffron: { about: 'Two broad jars of warm saffron fade slowly as a rare recipe completes.', colors: ['#ff9633', '#99352c', '#ffe371'], params: { count: 2, radius: 1.1, lid: 0.16, level: 0.3 }, speed: 0.78 },
    herbRack: { about: 'Five close green herb jars count down quickly in a busy kitchen.', colors: ['#61df87', '#245155', '#defc74'], params: { count: 5, spacing: 1.24, radius: 0.8, hold: 0.05, fade: 0.75 }, speed: 1.3 },
    nightMarket: { about: 'Three nearly empty violet jars cast overlapping pools of light on a market stall.', colors: ['#aa71ff', '#41339d', '#ff82b8'], params: { count: 3, spill: 1.5, fade: 1.6, lid: 0.33, level: -0.12 } },
  },
  build(fx) {
    const { count, radius, spacing, level, lid, spill, hold, fade } = fx.p as Record<
      'count' | 'radius' | 'spacing' | 'level' | 'lid' | 'spill' | 'hold' | 'fade', number>;
    const n = Math.round(count);
    const size = radius * Math.sqrt(fx.intensity);
    const beat = (0.96 - hold) / (n - 1 + fade);
    const flat = fx.look.solid > 0;
    const midY = 0.79 * size;
    const away = midY * TAN15;
    const glassGeo = jarBodyGeo(lid);
    const shelf = Array.from({ length: n }, (_, i) => {
      const start = hold + beat * i;
      const end = start + fade * beat;
      const x = (i - (n - 1) / 2) * spacing * size;
      // Layer age ends at this jar's own deadline; no later beat can turn it back on.
      const dim = (u: number) => 1 - ease.smooth(Math.max(0, (u * end - start) / (end - start)));
      const heat = (u: number) => dim(u) ** 2;
      const jarLevel = level + fx.rand.range(-0.07, 0.07);
      const p = { level: jarLevel, grain: fx.rand.range(0, 12), lid, heat, spice: (i % 3) / 2 };
      fx.sound('chime', { at: duration * start, volume: 0.24, pitch: 1.23 - 0.11 * i });
      return { i, x, dur: duration * end, dim, heat, jarLevel, p };
    });

    // Ground-plane glowing pools under all jars packed into one draw item (16 total at count 5).
    fx.sim({
      name: 'halo',
      space: 'ground',
      init: () => 0,
      step: () => {},
      draw: (_s, pen, t) => {
        for (const j of shelf) {
          const u = t / j.dur;
          if (u < 1) {
            const a = flat ? (j.heat(u) > 0.25 ? 1 : 0) : 0.74 * j.heat(u);
            if (a > 0.004) {
              pen.mark({
                x: j.x, y: 0, z: 0,
                size: size * spill * 1.15 * (flat ? j.dim(u) : 1),
                sprite: flat ? 'disc' : 'glow',
                color: j.i % 3 === 0 ? 'accent' : j.i % 3 === 1 ? 'secondary' : 'primary',
                alpha: a,
              });
            }
          }
        }
      },
    });

    for (const { i, x, dur, dim, heat, jarLevel, p } of shelf) {
      const bodySize = (u: number) => size * (flat ? dim(u) : 1);
      const glintY = midY + (lid - 0.23) * 0.5 * size;
      fx.mesh({
        name: 'jars', pos: [x, away, 0], dur, size: bodySize, variation: 0,
        geometry: glassGeo, color: 'primary', color2: 'secondary', color3: 'accent',
        alpha: flat ? 1 : u => 0.56 * dim(u),
        rim: flat ? 0.14 : 0.36 + lid * 0.35, emissive: flat ? 0.06 : 0.18,
        fallback: {
          shape: spiceJar,
          spec: { name: 'jars', pos: [x, midY], dur, size: bodySize, alpha: flat ? 1 : dim, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05, p: { ...p, layer: 1 } },
        },
      });
      fx.mesh({
        name: 'jars', pos: [x, away, 0], dur, size: bodySize, variation: 0,
        geometry: spiceMoundGeo(jarLevel),
        color: i % 2 === 0 ? 'secondary' : 'accent', color2: 'primary', color3: 'core',
        alpha: flat ? 1 : dim,
        rim: flat ? 0.12 : 0.3, emissive: flat ? 0.08 : 0.16 + Math.max(0, jarLevel + 0.14) * 0.38,
        fallback: {
          shape: spiceJar,
          spec: { name: 'jars', pos: [x, midY], dur, size: bodySize, alpha: 0, color: 'accent', color2: 'primary', glow: 0, p: { ...p, layer: 1 } },
        },
      });
      fx.shape(spiceJar, {
        name: 'glints', pos: [x, glintY, -away + 0.56 * size], facing: 'upright', dur, size: bodySize,
        color: 'core', color2: 'accent', glow: 0.72, alpha: flat ? 1 : heat, p: { layer: 2 },
      });
    }
  },
});
