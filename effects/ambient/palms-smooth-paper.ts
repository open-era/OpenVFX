import { defineEffect } from '../../core/index.ts';
import { creasedLetter, flagstoneSlab, flagstoneSlabTop, pressingHand, rubbingStone } from '../../shapes/paper-rubbing.ts';

function smooth(u: number, start: number, end: number): number {
  const t = Math.max(0, Math.min(1, (u - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'ambient.palms-smooth-paper',
  title: 'Palms smooth paper against stone',
  category: 'ambient',
  use: 'Center on a stone work surface when two hands press a curled letter flat before reading it.',
  find: {
    en: ['palms smooth paper against stone', 'flatten a creased letter', 'hands press paper flat', 'smooth wrinkles out of parchment', 'spread a sheet on a stone slab'],
    zh: ['双手在石板上抚平纸张', '手掌压平信纸', '抹平纸上的折痕', '摊平羊皮纸'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: 2.4, extent: 2.55, extentMax: 3.15,
  kind: 'figure', objects: ['stone', 'paper'],
  params: {
    radius: { default: 2.45, min: 1.75, max: 3, about: 'Half-width of the work area in scene units.' },
    height: { default: 0.49, min: 0.36, max: 0.54, about: 'Half-height of the letter relative to the work area.' },
    curl: { default: 1, min: 0.32, max: 1.34, about: 'Height of the loose edges and ridges before the palms reach them.' },
    lines: { default: 5, min: 2, max: 8, about: 'Number of handwritten lines on the page.' },
    grain: { default: 22, min: 9, max: 43, about: 'Number of mineral flecks across a stone radius.' },
    handSize: { default: 0.46, min: 0.37, max: 0.51, about: 'Length of each hand relative to the stone.' },
    fan: { default: 1, min: 0.42, max: 1.55, about: 'How far the fingers splay under pressure.' },
    stroke: { default: 0.4, min: 0.26, max: 0.49, about: 'Fraction of the play spent pressing outwards.' },
  },
  variants: {
    fieldNote: { about: 'A quick stroke opens a small, sparsely written note on coarse stone.', scale: 0.8, speed: 1.25, params: { height: 0.36, lines: 2, grain: 11, stroke: 0.28 } },
    archive: { about: 'Two careful hands work the deep curls of a tall, densely written letter flat.', colors: ['#d79865', '#53586d', '#be5444', '#ffe2a2'], speed: 0.8, params: { height: 0.54, curl: 1.32, lines: 8, stroke: 0.49, handSize: 0.41 } },
    firmPress: { about: 'Broad, spread fingers press a shallow fold firmly against polished slate.', params: { handSize: 0.51, fan: 1.55, curl: 0.45, grain: 38 }, colors: ['#f5b786', '#28475b', '#167572', '#fff3d9'] },
  },
  build(fx) {
    const { radius, height, curl, lines, grain, handSize, fan, stroke } = fx.p as Record<
      'radius' | 'height' | 'curl' | 'lines' | 'grain' | 'handSize' | 'fan' | 'stroke', number>;
    const salt = fx.rand.range(0.1, 13);
    const lead = fx.rand.range(-0.023, 0.023);
    const calm = fx.reduced ? 0.48 : 1;
    const size = radius * Math.sqrt(fx.intensity);
    const frame = (u: number) => size * smooth(u, 0, 0.115) * (1 - smooth(u, 0.82, 0.975));
    const finish = 0.21 + stroke;
    const sweep = (u: number) => smooth(u, 0.21, finish);
    // 3D: the work surface is a solid flagstone slab on the floor, the hand-written letter lies on
    // its top face and settles flat as the palms smooth it, and the hands come down and press above
    // the page. Ground space puts the drawing's screen y along the floor and the lift in height z,
    // so the 2D projection keeps the exact x/y picture while the three.js floor view gets real depth.
    const slab = (u: number) => frame(u) * flagstoneSlabTop;
    const paperTop = (u: number) => frame(u) * (flagstoneSlabTop + 0.025 + 0.11 * (1 - sweep(u)));
    fx.mesh({
      name: 'stone', geometry: flagstoneSlab, size: u => frame(u) * smooth(u, 0.004, 0.03), pos: [0, 0, 0],
      color: 'secondary', color2: 'accent', color3: 'primary', rim: 0.45, emissive: 0, fallback: 'none',
    });
    fx.shape(rubbingStone, {
      name: 'stone', space: 'ground', facing: 'floor',
      pos: u => [0, 0, slab(u) + frame(u) * 0.006],
      size: frame, color: 'secondary', color2: 'accent', color3: 'primary', glow: 0,
      p: { grain, salt },
    });
    fx.shape(creasedLetter, {
      name: 'paper', space: 'ground', facing: 'floor',
      pos: u => [0, 0, paperTop(u) + frame(u) * 0.006],
      size: u => frame(u) * smooth(u, 0.038, 0.15),
      color: 'core', color2: 'primary', color3: 'secondary', glow: 0,
      p: { salt, height, lines: Math.round(lines), reach: u => 0.30 + 0.45 * sweep(u),
        curl: u => curl * calm * (1 - smooth(sweep(u), 0.58, 1)) },
    });
    for (const side of [-1, 1]) {
      const phase = (u: number) => u + side * lead;
      const press = (u: number) => smooth(phase(u), 0.134, 0.222) * (1 - smooth(phase(u), finish + 0.035, finish + 0.12));
      const release = Math.min(finish + 0.213, 0.80);
      const show = (u: number) => smooth(phase(u), 0.075, 0.18) * (1 - smooth(phase(u), finish + 0.028, release));
      const spread = (u: number) => 1 - calm * (1 - sweep(phase(u)));
      fx.shape(pressingHand, {
        name: side < 0 ? 'leftHand' : 'rightHand', space: 'ground', facing: [0, -0.07, 0.99754],
        color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
        size: u => frame(u) * handSize * show(u) * (1.08 - press(u) * 0.08),
        pos: u => {
          const x = 0.665 * handSize;
          const travel = spread(u);
          const lift = smooth(phase(u), finish + 0.016, release - 0.01);
          const y = -0.126 + 0.14 * Math.sin(2.2 * travel) - calm * (0.33 * (1 - show(u)) + 0.27 * lift);
          const z = paperTop(phase(u)) + frame(u) * (0.035 + 0.42 * (1 - show(u)) + 0.36 * lift + 0.045 * (1 - press(u))) + frame(u) * 0.012;
          return [side * frame(u) * (x + (0.564 - x) * travel + 0.078 * lift * calm), frame(u) * (y + lead * side), z];
        },
        rot: u => side * (0.09 - 0.35 * spread(u)),
        p: { side, press, fan },
      });
    }
    fx.sound('hit', { at: 0.2 * fx.duration, volume: 0.17, pitch: 0.78 });
    fx.signal('flattened', finish * fx.duration);
  },
});
