import { defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { boxShadow, rockMarks, whiteBox } from '../../shapes/rocking-white-boxes.ts';

type Param = 'count' | 'size' | 'spacing' | 'rock' | 'tempo' | 'slide' | 'stretch' | 'slant' | 'softness';

function build(fx: Fx<Param>) {
  const { count, size, spacing, rock, tempo, slide, stretch, slant, softness } = fx.p as Record<Param, number>;
  const n = Math.round(count);
  const s = size * Math.sqrt(fx.intensity);
  const pitch = spacing * s;
  const turns = Math.max(1, Math.round(tempo));
  const motion = fx.reduced ? 0.22 : 1;
  const close = { size: (u: number) => Math.max(0, 1 - ease.smooth(Math.min(1, u * 1.5))) };
  // Softness widens the shadow a touch in every style, as well as feathering it in soft ones.
  const softGrow = 0.95 + 0.10 * softness;
  const boxes = Array.from({ length: n }, (_, i) => {
    const x = (i - (n - 1) / 2) * pitch;
    const phase = 1.7 * i + fx.rand.range(-0.35, 0.35);
    const wave = (u: number) => motion * Math.sin(phase + turns * TAU * u);
    const lean = (u: number) => rock * wave(u);
    // The box rolls onto the bottom corner it tips toward; local uv of the box layer.
    const sideOf = (u: number) => Math.tanh(5 * wave(u));
    const pos = (u: number): [number, number] => {
      const px = -0.11 + 0.42 * sideOf(u);
      const a = lean(u);
      const vx = -px * s;
      const vy = 0.68 * s;
      return [x + vx * Math.cos(a) + vy * Math.sin(a), -vx * Math.sin(a) + vy * Math.cos(a)];
    };
    const shadowPos = (u: number): [number, number] => [x - slide * wave(u), -0.08 * s];
    return { x, phase, wave, lean, pos, shadowPos };
  });

  // Ground shadows first, then the boxes, then the motion strokes beside their tops.
  for (const b of boxes) {
    fx.shape(boxShadow, {
      name: 'shadows', pos: b.shadowPos, close,
      size: [(u: number) => s * softGrow * (1.20 + 1.0 * stretch * Math.abs(b.wave(u))), s * softGrow * 0.46],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { skew: slant, soft: 0.02 + 0.12 * softness },
    });
  }
  for (const b of boxes) {
    fx.shape(whiteBox, {
      name: 'boxes', pos: b.pos, rot: (u) => -b.lean(u), size: s, close,
      color: 'core', color2: 'primary', color3: 'accent', glow: 0,
      p: { shine: b.wave },
    });
  }
  for (const b of boxes) {
    fx.shape(rockMarks, {
      name: 'swayMarks', pos: b.pos, rot: (u) => -b.lean(u), size: s * 1.15, close,
      color: 'accent', color2: 'primary', color3: 'secondary', glow: 0,
      p: { lean: b.wave },
    });
  }
  fx.sound('tick', { volume: 0.18, pitch: 1.15 });
}

export default defineEffect({
  id: 'shadow.rocking-white-boxes',
  title: 'Rocking white boxes',
  category: 'shadow',
  use: 'Place at the centre of a shelf while a luck bonus is active to show a row of white boxes rocking gently as their cast shadows slide beneath them.',
  find: {
    en: ['rocking white boxes', 'white blocks swaying with sliding shadows', 'tilting white cubes cast shadow slide', 'white boxes rocking shadow slide'],
    zh: ['摇摆的白色方块', '白色盒子晃动影子滑动', '白色方块左右摇摆', '滑动的盒子影子'],
  },
  events: ['buff.luck'],
  timing: 'loop',
  duration: 4,
  release: 0.6,
  extent: 3.0,
  extentMax: 6.3,
  center: [0, 0.56],
  kind: 'shadow',
  objects: ['boxes'],
  params: {
    count: { default: 3, min: 1, max: 5, about: 'Number of white boxes standing side by side.' },
    size: { default: 0.74, min: 0.55, max: 0.92, about: 'Half-height of a box in units; spacing and shadows grow with it.' },
    spacing: { default: 1.62, min: 1.38, max: 2.0, about: 'Centre-to-centre distance between boxes in box half-heights.' },
    rock: { default: 0.26, min: 0.08, max: 0.4, about: 'Peak lean of each box in radians on either side of upright.' },
    tempo: { default: 2, min: 1, max: 4, about: 'Whole rocks each box makes in one four-second loop.' },
    slide: { default: 0.62, min: 0.15, max: 1.1, about: 'Distance each cast shadow slides across the floor to either side.' },
    stretch: { default: 0.42, min: 0, max: 0.8, about: 'How much longer a shadow grows when it slides out; 0 keeps one length.' },
    slant: { default: 0.35, min: 0, max: 0.85, about: 'Shear of the cast shadow from the light angle; 0 stands upright.' },
    softness: { default: 0.65, min: 0.2, max: 1.1, about: 'Width of the shadow penumbra and a slight growth of the shadow.' },
  },
  variants: {
    ivoryTower: {
      about: 'A single tall white box sways slowly while its long, soft shadow slides far across the floor.',
      params: { count: 1, size: 0.92, rock: 0.33, tempo: 1, slide: 1.05, stretch: 0.62, slant: 0.5, softness: 0.95 },
      speed: 0.75,
    },
    choir: {
      about: 'Five small white boxes rock quickly in a close row with short, crisp shadows.',
      params: { count: 5, size: 0.6, spacing: 1.42, rock: 0.19, tempo: 3, slide: 0.35, stretch: 0.2, slant: 0.2, softness: 0.28 },
      speed: 1.15,
    },
    dusk: {
      about: 'Three big boxes cast long, slanted plum shadows as they rock slowly in low warm light.',
      colors: ['#e8a44e', '#7a3d58', '#ffd9a0', '#fff8ea'],
      params: { rock: 0.3, tempo: 1, slide: 0.95, stretch: 0.7, slant: 0.72, softness: 0.9 },
      speed: 0.78,
    },
  },
  build,
  reduced: build,
});
