import { defineEffect } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { scallopedSilk, silkWalker } from '../../shapes/silk-spider-orbit.ts';

const turn = Math.PI * 2;
const tuck = (u: number) => Math.max(0, 1 - u * 1.35) ** 2;

export default defineEffect({
  id: 'ambient.silk-spider-orbit',
  title: 'Tiny spiders circling glowing silk',
  category: 'ambient',
  use: 'Place at the centre of a nest or trap to show spiderlings patrolling a luminous floor web.',
  find: {
    en: ['tiny spiders circling glowing silk', 'spiderlings orbiting a luminous web', 'spiders crawling around a nest', 'enchanted cobweb patrol'],
    zh: ['小蜘蛛绕着发光的蛛丝爬行', '蜘蛛环绕蛛网', '发光的蜘蛛巢', '幼蛛巡游'],
  },
  events: ['objective', 'ui.target'],
  timing: 'loop', duration: 6, release: 0.6, elemental: true,
  extent: 2.25, extentMax: 3.05,
  kind: 'orbit', objects: ['spiders', 'web'],
  params: {
    count: { default: 6, min: 3, max: 9, about: 'Number of spiderlings on patrol.' },
    radius: { default: 1.65, min: 1.2, max: 2.2, about: 'Distance from the silk knot to the patrol.' },
    size: { default: 0.44, min: 0.30, max: 0.54, about: 'Half span of each spider including its feet.' },
    spokes: { default: 9, min: 6, max: 13, about: 'Number of silk anchors around the web.' },
    thickness: { default: 0.017, min: 0.011, max: 0.029, about: 'Thread width as a fraction of the web radius.' },
    sag: { default: 0.12, min: 0.04, max: 0.23, about: 'How far the silk bows between anchors.' },
    scurry: { default: 0.58, min: 0.12, max: 0.94, about: 'Speed variation as each spider pauses and darts forward.' },
  },
  variants: {
    hatchlings: { about: 'A crowded brood of small quick spiders on fine green silk.', speed: 1.4, colors: ['#8fffbe', '#177f87', '#ddff77'], params: { count: 9, size: 0.30, spokes: 13 } },
    sentries: { about: 'Three large sentries walk a slow beat on a sparse web.', speed: 0.65, params: { count: 3, size: 0.47, spokes: 6, thickness: 0.025 } },
    emberNest: { about: 'A tight red nest with deeply bowed strands and a restless patrol.', colors: ['#ff5936', '#94336a', '#ffca6b'], params: { radius: 1.28, size: 0.31, scurry: 0.91, sag: 0.22 } },
  },
  build(fx) {
    const { count, radius, size, spokes, thickness, sag, scurry } = fx.p as Record<
      'count' | 'radius' | 'size' | 'spokes' | 'thickness' | 'sag' | 'scurry', number>;
    const start = fx.rand.angle();
    const calm = fx.reduced;
    const n = Math.max(2, Math.min(12, Math.round(count * Math.sqrt(fx.intensity))));
    const span = Math.min(size, 2.65 * radius / n);
    const phase = (u: number) => calm ? 0.08 * Math.sin(turn*u) : turn*u;
    const close = { size: tuck };

    // The web and every foot share the same right/away plane, including under a low camera.
    fx.shape(scallopedSilk, {
      name: 'web', space: 'ground', size: radius * 1.1 * 1.2, close,
      color: 'primary', color2: 'accent', color3: 'core', glow: 0.55,
      p: {
        angleOffset: start, spokes: Math.round(spokes), thread: thickness,
        sag: sag * Math.min(1, 9 / Math.round(spokes)), shine: u => phase(u)*2,
      },
    });
    fx.shape(disc, {
      name: 'silkKnot', space: 'ground', size: u => radius * (0.152 + 0.017*Math.cos(phase(u)*3)),
      color: 'accent', color2: 'core', glow: 0.85, close, p: { radius: 0.74, hole: -0.2 },
    });
    for (let i = 0; i < n; i++) {
      const at = start + turn * (i + fx.rand.range(-0.055, 0.055)) / n;
      const pace = fx.rand.angle();
      const length = span * fx.rand.range(0.88, 1.04);
      const angle = (u: number) => at + phase(u) + scurry * Math.sin(phase(u)*8 + pace)/8;
      fx.shape(silkWalker, {
        name: 'spiders', space: 'ground', size: length, close,
        pos: u => {
          const a = angle(u);
          const r = radius * (0.955 + 0.045*Math.sin(phase(u)*3 + pace));
          return [Math.cos(a)*r, Math.sin(a)*r];
        },
        rot: u => angle(u) + Math.PI/2 - 0.13*Math.cos(phase(u)*3 + pace),
        color: 'secondary', color2: 'accent', color3: 'core', glow: 0.08,
        p: { stepPhase: u => Math.sin(phase(u)*(calm ? 3 : 19) + pace) },
      });
    }
    fx.field({
      name: 'silkDust', space: 'ground', sprite: 'mote', rate: 20 * fx.intensity,
      from3d: { shape: 'box', w: radius * 1.04, h: radius * 1.04, d: 0.12, at: [0, 0, 0.13] },
      life: [0.6, 1], speed: [0.03, 0.15], gravityZ: 0.28, size: [0.029, 0.068],
      sizeOver: u => Math.sin(Math.PI*u), color: ['accent', 'core', 'primary'], glow: 0.9, close,
    });
    fx.sound('sparkle', { volume: 0.16, pitch: 1.26 });
  },
});
