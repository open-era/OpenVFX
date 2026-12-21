import { clamp01, defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { bubbleRing, twigNest, waterSurface } from '../../shapes/nest-submerge-bubble-ring.ts';

type Controls = 'nestSize' | 'sinkDepth' | 'ringRadius' | 'count' | 'bubbleSize' | 'wave' | 'tilt' | 'foam';

const DURATION = 2.4;
const SQUASH = 0.44;

function buildWith(fx: Fx<Controls>, calm: boolean) {
  const { nestSize, sinkDepth, ringRadius, count, bubbleSize, wave, tilt, foam } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.angle();
  const dir = fx.rand.sign();
  const ringSeed = fx.rand.next();
  const D = fx.duration;

  // The nest tips and slips under with a mounting sink, shallower when motion is calmed.
  const sinkStart = calm ? 0.16 : 0.12;
  const sinkDur = calm ? 1.9 : 1.42;
  const sinkNow = sinkDepth * (calm ? 0.58 : 1);
  const tiltNow = tilt * (calm ? 0.3 : 1);
  const slip = (u: number): number => {
    const p = clamp01((u * D - sinkStart) / sinkDur);
    return calm ? 0.7 * ease.smooth(p) : ease.inCubic(p);
  };

  const poolW = (ringRadius * 0.96 + 0.12) * k;
  const poolKeep = keys([0, 1], [0.76, 1], [0.985, 0]);
  const surfaceP = (front: number) => ({ wave, phase, front });

  // Far half of the pool, then the nest, then the near half in front of it.
  fx.shape(waterSurface, {
    name: 'surface', size: [u => poolW * poolKeep(u), u => poolW * SQUASH * poolKeep(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', p: surfaceP(0), glow: 0,
  });

  const ringAt = calm ? 0.34 : 0.30;
  const ringDur = Math.min(calm ? 1.8 : 1.72, D - ringAt - 0.06);
  const startFrac = Math.min(0.42, Math.max(0.18, 0.54 * nestSize / ringRadius));
  const endFrac = 0.72;
  const wBase = bubbleSize * 1.20 / ringRadius;
  const ringSize = [ringRadius * k, ringRadius * k] as const;
  const ringP = (front: number) => ({
    squash: SQUASH,
    radius: (u: number) => startFrac + (calm ? endFrac * 0.84 - startFrac : endFrac - startFrac) * ease.outCubic(u),
    width: (u: number) => wBase * (1.08 - 0.14 * u),
    beads: Math.max(3, Math.round(count)),
    phase: ringSeed,
    spin: (u: number) => (calm ? 0.015 : 0.03 + 0.10 * u),
    front,
  });
  const ringAlpha = keys([0, 0], [0.07, 1], [0.76, 1], [0.98, 0]);

  // The trapped air ring forms around the nest rim at the waterline, far arc behind the nest.
  fx.shape(bubbleRing, {
    name: 'bubbleRing', at: ringAt, dur: ringDur, size: ringSize,
    color: 'primary', color2: 'accent', color3: 'core', p: ringP(0), alpha: ringAlpha, glow: 0.35,
  });

  const y0 = 0.60 * nestSize * k;
  const nestPos = (u: number): [number, number] => [0, y0 - sinkNow * k * slip(u)];
  // Slips out of sight behind the near water before it can leave the pool's lower edge.
  const nestKeep = (u: number): number => 1 - ease.smooth(clamp01((slip(u) - 0.66) / 0.16));
  const nestScale = (u: number): number => nestSize * k * (1 - 0.26 * slip(u)) * nestKeep(u);
  const rock = (u: number): number => (calm ? 0 : 0.035 * Math.sin(9 * u * D + phase) * (1 - 0.5 * slip(u)));
  const nestRot = (u: number): number =>
    dir * tiltNow * (0.82 * slip(u) + 0.18 * Math.sin(Math.PI * slip(u))) + rock(u);
  fx.shape(twigNest, {
    name: 'nest', size: [nestScale, (u: number) => nestScale(u) * 0.82], pos: nestPos, rot: nestRot,
    color: 'primary', color2: 'secondary', color3: 'core', p: { weave: 0.06, phase }, glow: 0,
  });

  // Near half of the pool, over the nest below the waterline.
  fx.shape(waterSurface, {
    name: 'surface', size: [u => poolW * poolKeep(u), u => poolW * SQUASH * poolKeep(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', p: surfaceP(1), glow: 0,
  });

  // Expanding surface ripples where the nest breaks through.
  const rippleCount = calm ? 2 : 3;
  for (let i = 0; i < rippleCount; i++) {
    const at = calm ? 0.56 + 0.68 * i : 0.34 + 0.33 * i;
    const dur = Math.min(0.94, D - at - 0.10);
    if (dur > 0.1) {
      const reach = ringRadius * k * (0.95 - 0.10 * i) * (calm ? 0.78 : 1);
      fx.shape(ring, {
        name: 'ripples', at, dur, size: [reach, reach * 0.40],
        color: i % 2 === 1 ? 'accent' : 'primary', color2: 'core',
        p: { radius: ramp(0.24, 0.90, ease.outCubic), width: ramp(calm ? 0.10 : 0.17, 0.03, ease.out), bloom: 0.9 },
        alpha: keys([0, 0.9], [0.22, 1], [0.72, 0.7], [1, 0]), glow: 0.4,
      });
    }
  }

  // Near arc of the ring, in front of the sinking nest.
  fx.shape(bubbleRing, {
    name: 'bubbleRing', at: ringAt, dur: ringDur, size: ringSize,
    color: 'primary', color2: 'accent', color3: 'core', p: ringP(1), alpha: ringAlpha, glow: 0.35,
  });

  // Loose bubbles shaken free as the ring breaks the surface.
  fx.sprites({
    name: 'bubbles', sprite: 'mote', at: calm ? 0.55 : 0.42, emit: calm ? 0.85 : 0.90,
    count: foam * fx.intensity, life: [0.45, 0.85],
    from: { shape: 'box', w: ringRadius * k * 1.15, h: ringRadius * k * 0.42 },
    dir: Math.PI / 2, spread: 1.15, speed: [0.16 * k, (calm ? 0.36 : 0.60) * k],
    gravity: -(calm ? 0.9 : 1.7) * k, drag: 1.05, wobble: { amp: 0.055 * k, freq: calm ? 3.5 : 6.0 },
    size: [bubbleSize * k * 0.34, bubbleSize * k * 0.72],
    sizeOver: keys([0, 0], [0.16, 1], [0.62, 0.94], [1, 0]),
    alphaOver: keys([0, 0.85], [0.55, 1], [1, 0]),
    color: ['core', 'primary', 'accent', 'secondary'], glow: 0.42,
  });

  fx.sound('splash', { at: 0.10, volume: 0.30, pitch: 1.10 });
  fx.sound('bubble', { at: ringAt, volume: 0.42, pitch: 0.92 });
  fx.sound('pop', { at: ringAt + 0.42, volume: 0.28, pitch: 1.32 });
}

export default defineEffect({
  id: 'liquid.nest-submerge-bubble-ring',
  title: 'Submerging nest bubble ring',
  category: 'liquid',
  use: 'Play at a waterline when a woven nest slips under, sending up a ring of trapped air bubbles.',
  find: {
    en: ['nest submerging with bubble ring', 'sinking bird nest bubbles', 'nest plunging under water', 'trapped air ring around nest', 'submerging nest splash'],
    zh: ['鸟巢沉入水中冒出气泡圈', '鸟巢下沉气泡环', '沉没的鸟巢', '水下气泡圈'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 1.65,
  extentMax: 2.20,
  center: [0, -0.35],
  elemental: true,
  kind: 'bubbles',
  objects: ['nest'],
  params: {
    nestSize: { default: 0.85, min: 0.62, max: 1.05, about: 'Half-width of the woven nest in units.' },
    sinkDepth: { default: 1.05, min: 0.72, max: 1.50, about: 'How far below the waterline the nest descends.' },
    ringRadius: { default: 1.55, min: 1.12, max: 2.00, about: 'Outer radius the ring of trapped air reaches on the surface.' },
    count: { default: 14, min: 8, max: 22, about: 'Number of bubbles beaded around the ring.' },
    bubbleSize: { default: 0.20, min: 0.15, max: 0.28, about: 'Thickness of the air band and the size of its bubbles.' },
    wave: { default: 0.12, min: 0.06, max: 0.20, about: 'Height of the surface waves and the wobble of the pool rim.' },
    tilt: { default: 0.26, min: 0.08, max: 0.46, about: 'Angle in radians the nest tips as it slips under.' },
    foam: { default: 12, min: 5, max: 22, about: 'Loose bubbles shaken free as the ring breaks the surface.' },
  },
  variants: {
    deepPlunge: {
      about: 'A big nest drops fast in deep bright water with a wide ring of large bubbles.',
      colors: ['#2f7bff', '#0e2a70', '#8fd6ff', '#f3fcff'], speed: 0.85,
      params: { nestSize: 1.00, ringRadius: 1.98, sinkDepth: 1.46, bubbleSize: 0.26, count: 20, foam: 20, wave: 0.18, tilt: 0.42 },
    },
    pondRipple: {
      about: 'A small nest settles gently into a quiet green pond with a modest ring.',
      colors: ['#7ccf6e', '#205b3d', '#dcffb0', '#fbffe8'], speed: 0.70,
      params: { nestSize: 0.68, ringRadius: 1.24, sinkDepth: 0.82, bubbleSize: 0.15, count: 9, foam: 6, wave: 0.07, tilt: 0.10 },
    },
    marshSplash: {
      about: 'A warm amber marsh churns quickly as a mid-sized nest plunges through the surface.',
      colors: ['#ffa63d', '#8f3d1a', '#ffe07a', '#fff7d6'], speed: 1.35,
      params: { nestSize: 0.90, ringRadius: 1.72, sinkDepth: 1.18, bubbleSize: 0.22, count: 16, foam: 22, wave: 0.20, tilt: 0.34 },
    },
  },
  build(fx) {
    buildWith(fx, false);
  },
  reduced(fx) {
    buildWith(fx, true);
  },
});
