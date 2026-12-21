import { defineEffect, ease, keys } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { rollingBreaker } from '../../shapes/rolling-breaker.ts';

const smooth = (u: number) => ease.smooth(Math.min(1, Math.max(0, u)));

export default defineEffect({
  id: 'water.stacked-breakers', category: 'water', title: 'Stacked breakers',
  use: 'Place at the waterline as a surge builds into three high waves that fold forward one over another.',
  find: {
    en: ['stacked water waves folding high', 'towering curling breakers', 'layered surf', 'three waves rolling over', 'wall of whitecaps'],
    zh: ['层层叠起的高浪', '巨浪翻卷', '三重浪涛', '浪花飞溅'],
  },
  kind: 'liquid', objects: [], elemental: true, events: ['hit.heavy'],
  timing: 'once', duration: 2.2, center: [0, 1.85], extent: 3.35, extentMax: 4.4,
  params: {
    height: { default: 4.1, min: 3.2, max: 5.1, about: 'Height of the tallest breaker above the waterline.' },
    width: { default: 2.35, min: 1.8, max: 2.9, about: 'Half span of the swell before it spills.' },
    stagger: { default: 0.16, min: 0.08, max: 0.23, about: 'Seconds between the rise of successive breakers.' },
    curl: { default: 3.95, min: 2.7, max: 4.52, about: 'Angle in radians through which each lip turns.' },
    offset: { default: 0.67, min: 0.32, max: 0.91, about: 'Forward step between the peaks of successive waves.' },
    foam: { default: 1, min: 0.55, max: 1.45, about: 'Thickness and scalloping of the foam caps.' },
    spray: { default: 52, min: 12, max: 110, about: 'Number of airborne drops torn from each lip.' },
  },
  variants: {
    reef: { about: 'Low wide rollers break fast over a shallow reef.', speed: 1.25, params: { height: 3.2, width: 2.9, stagger: 0.09, curl: 3.1, foam: 1.35 } },
    kingTide: { about: 'A tall tight bank of surf hangs above the shore before breaking.', speed: 0.83, params: { height: 5.1, width: 1.95, offset: 0.36, curl: 4.4, spray: 90 } },
    glass: { about: 'Slow widely spaced waves turn over in nearly still air.', params: { stagger: 0.23, offset: 0.9, foam: 0.58, spray: 14 }, parts: { wash: { opacity: 0.5 } }, speed: 0.72 },
  },
  build(fx) {
    const { height, width, stagger, curl, offset, foam, spray } = fx.p as Record<'height' | 'width' | 'stagger' | 'curl' | 'offset' | 'foam' | 'spray', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const life = 1.59;
    const advance = calm ? 0.12 : 0.44;
    const span = width * k;
    const settle = keys([0, 0], [0.18, 1], [0.78, 0.8], [1, 0]);
    fx.shape(ring, {
      name: 'wash', space: 'ground', dur: 2.05, color: 'accent', color2: 'primary',
      size: [u => span * (0.75 + 0.56*u), u => span * (0.15 + 0.28*u) * (1 - smooth((u - 0.83)/0.17))],
      alpha: u => 1 - smooth((u - 0.78)/0.22),
      p: { radius: u => 0.45 + 0.44*ease.out(u), width: u => 0.14*settle(u), bloom: 0 },
    });
    for (let i = 0; i < 3; i++) {
      const depth = (i - 1) * 0.56 * k;
      const at = i * stagger;
      const phase = fx.rand.angle();
      const h = height * (1 - 0.28*i) * k * fx.rand.range(0.97, 1.025);
      const w = span * (1 - 0.105*i);
      const base = (i - 1) * offset * k;
      const rise = (u: number) => ease.outCubic(Math.min(1, u / 0.46));
      const crash = (u: number) => smooth((u - 0.59) / 0.39);
      const high = (u: number) => h * rise(u) * (1 - crash(u));
      const x = (u: number) => base + k * advance * (smooth(u) - 0.5);
      const breadth = (u: number) => w * (0.65 + 0.35*rise(u) + 0.12*crash(u));
      const turn = (u: number) => curl * (0.42 + 0.58*smooth((u - 0.14) / 0.57));
      fx.shape(rollingBreaker, {
        name: i === 0 ? 'swell' : i === 1 ? 'breaker' : 'shorebreak', at, dur: life,
        pos: u => [x(u), 0.5*high(u)], size: [breadth, u => high(u)*0.57],
        color: i === 1 ? 'accent' : 'primary', color2: i === 1 ? 'primary' : 'secondary', color3: 'core',
        p: { phase, turn, foam, drift: u => u*(calm ? 1.6 : 6.3) },
      });
      // Take the spray source from the moving lip at two instants, first up
      // through the crest, then forward into the open barrel of each wave.
      for (let j = 0; j < 2; j++) {
        const u = 0.34 + 0.19*j;
        const angle = turn(u) * 0.9;
        const px = x(u) + breadth(u) * (0.315 - 0.329*Math.cos(angle));
        const py = high(u) * (0.61 + 0.263*Math.sin(angle));
        const power = (calm ? 0.5 : 1) * k;
        fx.field({
          name: 'spray', at: at + u*life, count: Math.round(spray * fx.intensity * 0.5), emit: 0.105,
          sprite: 'mote', from3d: { shape: 'box', at: [px, py, depth], w: 0.28*w, h: 0.095*h, d: 0.52*k },
          dir: j ? 0.46 : 1.09, spread: 1.96, tilt: 0.16*(i - 1), speed: [1.35*power, 3.15*power],
          gravity: 8.9*k, drag: 0.95, dragZ: 0.8, flow: { strength: 0.19*power, z: 0.36*power },
          life: [0.25, 0.53], size: [0.032*k, (0.058 + 0.035*foam)*k], sizeOver: v => (1 - v*v) / fx.look.chunk,
          color: ['core', 'primary', 'accent'], glow: 0.36,
        });
      }
      // A shallow fan breaks the waterline where the lip folds back into it.
      fx.field({
        name: 'runout', at: at + 0.79*life, emit: 0.08, count: Math.round(spray * 0.72 * fx.intensity),
        sprite: 'mote', from3d: { shape: 'box', at: [x(0.79) + 0.43*w, 0.09*k, depth], w: 0.58*w, h: 0.14*k, d: 0.6*k },
        dir: 0.59, spread: 1.35, speed: [0.6*k, (calm ? 1 : 2.35)*k], gravity: 9*k, drag: 1.6,
        tilt: 0.32, life: [0.16, 0.32], size: [0.036*k, 0.082*k], sizeOver: v => 1 - v*v,
        color: ['core', 'accent', 'primary'], glow: 0.15,
      });
    }
    fx.sound('splash', { at: 0.48, pitch: 0.8, volume: 0.66 });
    fx.sound('splash', { at: 1.13 + stagger, pitch: 0.98, volume: 0.84 });
    fx.feel({ at: 1.13 + stagger, shake: 0.13 });
  },
});
