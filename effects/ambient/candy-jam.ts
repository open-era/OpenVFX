import { defineEffect, TAU } from '../../core/index.ts';
import { boiledSweet, candyGlass } from '../../shapes/candy-jam.ts';

export default defineEffect({
  id: 'ambient.candy-jam', category: 'ambient', title: 'Orange candies wedged in glass',
  use: 'Centre on a jammed sweet dispenser to show striped hard candies rocking into a tight wedge inside a tumbler.',
  find: {
    en: ['orange candies wedged in glass', 'striped sweets stuck in a tumbler', 'jammed candy dispenser', 'orange swirl hard candy', 'boiled sweets packed in a glass'],
    zh: ['卡在玻璃杯里的橙色糖果', '橘子硬糖', '螺旋花纹糖果', '糖果挤在玻璃杯中'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 2.2, extent: 2.3, extentMax: 3,
  kind: 'figure', objects: ['glass', 'rim'],
  params: {
    radius: { default: 2.3, min: 1.6, max: 3, about: 'Half size of the glass and the sweets together.' },
    mouth: { default: 0.74, min: 0.65, max: 0.84, about: 'Breadth of the opening relative to the height.' },
    taper: { default: 0.2, min: 0.11, max: 0.26, about: 'How far the sides narrow towards the base.' },
    wall: { default: 0.034, min: 0.022, max: 0.053, about: 'Thickness of the lip and glass walls.' },
    flutes: { default: 6, min: 3, max: 9, about: 'Number of sugar stripes rolled into each sweet.' },
    twist: { default: 1.1, min: 0.32, max: 1.85, about: 'Curl of the stripes around the centre.' },
    lock: { default: 0.38, min: 0.25, max: 0.58, about: 'Fraction of the play before the centre candy locks in place.' },
    rock: { default: 0.64, min: 0.18, max: 1.18, about: 'Angle the sweets roll through as they catch on the walls.' },
  },
  variants: {
    tangerine: { about: 'Wide orange drops with creamy spirals jam in a thick juice glass.',
      colors: ['#ff8616', '#d8450a', '#ffe995', '#fffce1'], params: { mouth: 0.83, wall: 0.05, flutes: 4, twist: 1.6 } },
    peppermint: { about: 'Red and white peppermints turn slowly in a narrow glass.',
      colors: ['#ec2649', '#ac103e', '#fff5ed', '#fffefe'], speed: 0.79, params: { mouth: 0.66, twist: 0.55, flutes: 8, rock: 1.1 } },
    sherbet: { about: 'Three broad ribbons of lime sugar wind around each sweet in a small tumbler.',
      colors: ['#bdf645', '#009988', '#fcff95', '#ecfffa'], scale: 0.76, params: { taper: 0.12, flutes: 3, lock: 0.26 } },
  },
  build(fx) {
    const { radius, mouth, taper, wall, flutes, twist, lock, rock } = fx.p as Record<
      'radius' | 'mouth' | 'taper' | 'wall' | 'flutes' | 'twist' | 'lock' | 'rock', number>;
    const calm = fx.reduced ? 0.16 : 1;
    const span = radius * Math.sqrt(fx.intensity);
    const frame = (u: number) => {
      const t = Math.max(0, Math.min(1, u / 0.12, (0.975 - u) / 0.19));
      return span * t*t*(3-2*t);
    };
    const alpha = (u: number) => fx.look.solid > 0 ? 1 : Math.min(1, frame(u) / Math.max(0.001, 0.64 * span));
    const phase = fx.rand.range(0, TAU);
    // Depth in space: the tumbler is drawn as two upright glass planes, a rear wall and a front rim, set apart
    // in z. The candies sit between them at their own depths, banking their striped faces out from the glass.
    const glassDepth = span * 0.32;
    const glass = { mouth, taper, wall, sweep: (u: number) => 0.054 * calm * Math.sin(TAU*u + phase) };
    fx.shape(candyGlass, { name: 'glass', dur: fx.duration, alpha, size: frame, pos: [0, 0, -glassDepth], facing: 'upright',
      color: 'primary', color2: 'secondary', color3: 'core', p: { ...glass, back: 1 }, glow: 0 });

    // Each pair spans the inside width at its contact height. The fifth sweet presses into the gap last.
    // Depths run front (+z, toward the viewer) to back (-z): lower-left and upper-right candies sit forward,
    // lower-right and upper-left sit behind, and the keystone rides between them.
    const depthSlot = [0.22, -0.15, -0.20, 0.17, 0.04];
    const pitchSlot = [0.28, 0.18, 0.02, 0.10, 0.22];
    for (let i = 0; i < 5; i++) {
      const centre = i === 4;
      const name = centre ? 'keystone' : 'candies';
      const side = i % 2 ? 1 : -1;
      const row = Math.min(0.338, (mouth - taper * 0.5 - wall) * 0.55);
      const y = centre ? 0.008 : (i < 2 ? -row : row) + side * fx.rand.range(0.016, 0.055);
      const inner = mouth - taper * (0.75-y)/1.51 - wall;
      const x = centre ? fx.rand.range(-0.04, 0.04) : side * inner * 0.495;
      const w = centre ? inner * 0.49 : inner * 0.51;
      const h = centre ? 0.27 : Math.min(0.298, w * 0.97);
      const angle = fx.rand.range(0, TAU);
      const contact = lock * (0.55 + 0.1125 * i);
      const strain = (u: number) => {
        const v = (u - contact) / contact;
        return calm * (v < 0 ? 1 - (1+v)**3 : -0.22 * Math.sin(15*v) * Math.exp(-5*v));
      };
      const styled = fx.recoloured(name);
      const zBase = depthSlot[i]!;
      // Faces turn out toward the wall the candy rests against, with a slight upward or downward tilt.
      const facing: [number, number, number] = [centre ? 0.02 : side * 0.20, pitchSlot[i]!, 1];
      fx.shape(boiledSweet, { name, dur: fx.duration, alpha, glow: 0,
        pos: u => [frame(u) * (x - side * 0.045 * strain(u)), frame(u) * (y + (centre ? 0.36 : 0.095) * strain(u)),
          frame(u) * (zBase + 0.06 * strain(u))],
        facing,
        size: [u => frame(u) * w / 0.74, u => frame(u) * h / 0.74],
        color: styled ? 'primary' : 'gold', color2: styled ? 'secondary' : 'bad', color3: styled ? 'accent' : 'core',
        p: { flutes: Math.round(flutes), twist: side * twist, turn: u => angle + side * rock * strain(u),
          gloss: u => 0.8 + 0.18 * calm * Math.sin(TAU*u + angle) } });
    }
    fx.shape(candyGlass, { name: 'rim', dur: fx.duration, alpha, size: frame, pos: [0, 0, glassDepth], facing: 'upright',
      color: 'primary', color2: 'accent', color3: 'core', p: glass, glow: 0 });
    fx.sound('pop', { at: lock * fx.duration * 0.55, volume: 0.16, pitch: 1.35 });
    fx.sound('pop', { at: lock * fx.duration, volume: 0.25, pitch: 1.02 });
  },
});
