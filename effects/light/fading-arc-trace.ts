import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';

type Param = 'length' | 'width' | 'bend' | 'turns' | 'drawTime' | 'linger' | 'bloom' | 'drips';

const DRIP_AT = [0.3, 0.46, 0.62, 0.78];

function trace(fx: Fx<Param>, calm: boolean) {
  const { length, width: wParam, bend, turns, drawTime, linger, bloom, drips } = fx.p as Record<Param, number>;
  const soft = fx.look.edge > 0.2;
  const width = wParam * Math.sqrt(fx.intensity) * (soft ? 1 : 1.2);
  const grow = (u: number) => ease.out(clamp01(u / drawTime));
  // The tail starts to eat the line once it is half drawn and has caught the head by 0.94.
  const t0 = drawTime * (0.35 + 0.5 * linger);
  const chase = (u: number) => ease.smooth(clamp01((u - t0) / Math.max(0.1, 0.94 - t0)));
  const strength = (u: number) =>
    ease.out(clamp01(u / 0.08)) * (calm ? ease.smooth(clamp01((0.9 - u) / 0.3)) : 1);
  const phase = fx.rand.range(-0.18, 0.18);
  const zPhase = fx.rand.range(-0.35, 0.35);
  const zDir = fx.rand.sign();
  const zAmp = 0.95 * bend + 0.12 * length;

  // A fixed thin 3D curve: only the ends sweep along it, so what is drawn never swims.
  const at = (s: number): Vec3 => [
    (s - 0.5) * length,
    bend * Math.sin((s - 0.5) * Math.PI * turns + phase) * (0.6 + 0.4 * Math.sin(s * Math.PI)),
    zDir * zAmp * Math.cos((s - 0.5) * Math.PI * Math.max(0.8, turns * 0.85) + zPhase) * (0.45 + 0.55 * Math.sin(s * Math.PI)),
  ];
  const path = (s: number): Vec3 => at(s);
  // Bright and fat at the head, thinning to a hair toward the dark tail.
  const taper = (s: number) => Math.pow(clamp01(s), 0.85) * (1 - 0.35 * Math.pow(s, 10));
  const line = {
    path, taper, segments: 64, dur: 1.5,
    head: calm ? 1 : grow, tail: calm ? () => 0.0 : chase,
  };
  fx.ribbon({
    ...line, name: 'halo', color: ['secondary', 'secondary', 'primary'], glow: soft ? 0.8 : 0,
    width: u => width * bloom * (soft ? 2 : 1.25) * strength(u), alpha: soft ? 0.36 : 1,
  });
  fx.ribbon({
    ...line, name: 'line', color: ['secondary', 'primary', 'accent'], glow: 0.4,
    width: u => width * 1.5 * strength(u),
  });
  fx.ribbon({
    ...line, name: 'core', color: ['secondary', 'core', 'core'], glow: 0.2,
    width: u => width * 0.8 * strength(u),
  });
  // Beads of light run off the curve and fall from its exact 3D position as the head passes each one.
  if (drips > 0) {
    DRIP_AT.forEach((s, i) => {
      const [x, y, z] = at(s);
      fx.sprites({
        name: 'drips', sprite: 'mote', at: (calm ? 0.1 : drawTime * s * 1.5 * 0.9) + i * 0.03, dur: 1.2,
        count: drips * fx.intensity * 0.75, emit: 0.2, life: [0.5, 0.9],
        from: { shape: 'box', w: 0.05, h: 0.02, at: [x, y] },
        depthOffset: pt => z + (pt.r[3]! - 0.5) * 0.28 * pt.u,
        dir: -Math.PI / 2, spread: 0.3, speed: [0.2, 0.7], gravity: 2.6, drag: 0.4,
        size: [0.05, 0.1], sizeOver: ease.out, aspect: [1, 1.8], rot: 'velocity',
        color: ['core', 'primary', 'secondary'], glow: 0.7,
      });
    });
  }
  fx.sound('sweep', { volume: 0.25, pitch: 1.5 });
}

export default defineEffect({
  id: 'light.fading-arc-trace',
  title: 'Fading arc trace',
  category: 'light',
  use: 'Place its midpoint over a spell gesture, a glint or a clue to draw a thin curve of light that fades into the dark.',
  find: {
    en: ['thin light curve fading dark', 'thin silver slime curve', 'fading light arc', 'thin glowing curve', 'dimming thread of light'],
    zh: ['渐暗的细光弧', '细银色黏液曲线', '渐隐的光线'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: 1.5,
  extent: 2.5,
  extentMax: 3.6,
  kind: 'trace',
  objects: [],
  elemental: true,
  params: {
    length: { default: 4.4, min: 2.8, max: 6, about: 'Distance between the ends of the curve.' },
    width: { default: 0.14, min: 0.08, max: 0.24, about: 'Thickness of the thin line at its bright end.' },
    bend: { default: 0.8, min: 0.25, max: 1.2, about: 'How far the curve swings above and below its axis.' },
    turns: { default: 1.5, min: 0.8, max: 2.2, about: 'How many bows the curve has along its length.' },
    drawTime: { default: 0.42, min: 0.2, max: 0.65, about: 'Share of the play spent drawing the curve.' },
    linger: { default: 0.5, min: 0, max: 1, about: 'How long the dark tail hangs on before it is eaten.' },
    bloom: { default: 2.4, min: 1.6, max: 3.2, about: 'Breadth of the soft glow around the line.' },
    drips: { default: 4, min: 0, max: 8, about: 'Beads that run off the curve and fall; 0 for none.' },
  },
  variants: {
    silverSlime: {
      about: 'A thin silver slime strand that stretches out and sags, shedding heavy droplets.',
      colors: { primary: '#8c99a6', secondary: '#4a5663', accent: '#b9c4cf', core: '#e4edf5' },
      glow: 0.6, speed: 0.8,
      params: { bend: 0.5, turns: 0.9, width: 0.2, drips: 8, drawTime: 0.55, linger: 0.9, bloom: 2.2 },
    },
    dimEmber: {
      about: 'A warm orange curve that gutters out quickly into dark red.',
      colors: ['#ff9b3a', '#5a1208', '#ffe2a0'], speed: 1.35,
      params: { drawTime: 0.28, linger: 0, drips: 0, bend: 1, turns: 1.9 },
    },
    moonHair: {
      about: 'A long, very thin pale-blue hairline that hangs in the air and fades slowly.',
      colors: ['#a9c8ff', '#2a3c78', '#f2f8ff'], speed: 0.7, intensity: 1.1,
      params: { length: 5.8, width: 0.1, bend: 0.4, turns: 1, linger: 1, bloom: 3.1, drips: 0 },
    },
    tightCoil: {
      about: 'A short, quick, tightly wavy green curl.',
      colors: ['#58ff9a', '#0b5a3a', '#e6ffe8'], scale: 0.8, speed: 1.2,
      params: { length: 3, turns: 2.2, bend: 1.1, width: 0.19, drips: 0 },
    },
    underwaterArc: {
      about: 'Pale cyan arcs sweep slowly through water like a glowing wake, shedding bubbles that rise off the line.',
      colors: { primary: '#35d6ff', secondary: '#0b5f8f', accent: '#a8f4ff', core: '#eaffff' },
      glow: 0.85, speed: 0.75, intensity: 1.1, gravity: -0.6, particleSize: 1.25,
      params: { length: 5.2, width: 0.17, bend: 1.15, turns: 1.3, drawTime: 0.5, linger: 0.85, bloom: 3.1, drips: 5 },
    },
  },
  build(fx) { trace(fx, false); },
  reduced(fx) { trace(fx, true); },
});
