import { clamp01, defineEffect, ease, fall, keys, ramp, type Fx, type Vec3 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { scorePanel, scoreTile } from '../../shapes/scoreboard-tile.ts';

type Parameter = 'gap' | 'height' | 'tileSize' | 'trailWidth' | 'airtime' | 'sparks' | 'panelSize';

function transfer(fx: Fx<Parameter>, reduced: boolean) {
  const { gap, height, tileSize, trailWidth, airtime, sparks, panelSize } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const launch = 0.14;
  const arrival = launch + airtime;
  const end = arrival + 0.34;
  // The two counters stand at different depths, and the tile's arc bows out toward the viewer between them.
  const zA = -0.09 * gap, zB = 0.09 * gap, bow = 0.28 * height;
  const target: Vec3 = [gap / 2, 0, zB];
  const path = (s: number): Vec3 => [gap * (s - 0.5), height * 4 * s * (1 - s), zA + (zB - zA) * s + bow * 4 * s * (1 - s)];
  const progress = (u: number) => clamp01((end * u - launch) / airtime);
  const pos = (u: number): Vec3 => path(reduced ? 0.5 : progress(u));
  const scale = keys([0, 0], [launch, 0.45], [launch + airtime * 0.22, 1],
    [arrival - airtime * 0.18, 1], [arrival, 0.8], [arrival + 0.13, 0]);
  const size = (u: number) => tileSize * k * scale(end * u);

  for (const side of [-1, 1]) {
    const hit = side < 0 ? launch : arrival;
    const pop = keys([0, 0], [0.09, 1], [hit, 1], [hit + 0.06, reduced ? 1 : 1.16],
      [hit + 0.18, 1], [end - 0.13, 1], [end - 0.025, 0]);
    const width = (u: number) => panelSize * pop(end * u);
    fx.shape(scorePanel, {
      name: 'scoreboards', dur: end, pos: [side * gap / 2, 0, side < 0 ? zA : zB], facing: 'upright',
      size: [width, u => width(u) * 0.73],
      color: side < 0 ? 'primary' : 'accent', color2: 'secondary', color3: 'core',
      p: { digit: u => end * u < hit ? (side < 0 ? 9 : 8) : (side < 0 ? 8 : 9) },
    });
  }

  const head = (u: number) => reduced ? 1 : progress(u);
  const tail = (u: number) => reduced ? 0 : clamp01((end * u - launch - 0.39 * airtime) / (0.61 * airtime + 0.19));
  const band = keys([0, 0], [launch, 0], [launch + 0.12, 1], [arrival, 1], [arrival + 0.19, 0]);
  for (const stripe of [1, 0.34]) {
    fx.ribbon({
      name: 'trail', dur: end, path, head, tail, segments: 32,
      width: u => stripe * trailWidth * k * band(end * u),
      taper: s => 0.35 + 0.65 * s, color: stripe === 1 ? ['secondary', 'primary', 'accent'] : 'core',
      glow: 0.4,
    });
  }
  if (fx.look.solid === 0) {
    fx.shape(glow, { name: 'tile', dur: end, pos, size: u => size(u) * 2.3,
      color: 'primary', color2: 'accent', glow: 0.85, alpha: 0.85 });
  }
  fx.shape(scoreTile, {
    name: 'tile', dur: end, pos, size,
    rot: u => reduced ? 0 : 0.38 * Math.sin(2 * Math.PI * progress(u)),
    color: 'primary', color2: 'secondary', color3: 'core',
    p: { shine: u => 3 * progress(u) - 1.5 },
  });

  fx.shape(ring, {
    name: 'pulse', pos: target, facing: 'upright', at: arrival, dur: 0.28, size: panelSize * 1.5 * k,
    color: 'accent', color2: 'primary', glow: 0.35,
    p: { radius: ramp(reduced ? 0.72 : 0.3, 0.88, ease.outCubic), width: ramp(0.16, 0, ease.out) },
    alpha: fall(0.7),
  });
  if (!reduced) {
    fx.sprites({
      name: 'sparks', at: arrival, from: { shape: 'ring', at: [target[0], target[1]], r: 0.76 * panelSize },
      depthOffset: p => zB + (p.r[3] - 0.5) * 1.4 * panelSize,
      count: sparks * fx.intensity, life: [0.16, 0.32], speed: [2.8, 5.3], drag: 5,
      sprite: 'spark', aspect: 2.2, size: [0.055, 0.085], sizeOver: fall(0.3),
      color: ['core', 'accent', 'primary'], glow: 0.6,
    });
  }
  fx.signal('arrived', arrival);
  fx.sound('sweep', { at: launch, volume: 0.34 });
  fx.sound('coin', { at: arrival, volume: 0.64 });
}

export default defineEffect({
  id: 'ui.scoreboard-tile-arc',
  title: 'Scoreboard tile arc',
  category: 'ui',
  use: 'Place midway between two score counters to pass a glowing point tile from left to right and update the score on arrived.',
  find: {
    en: ['arcing glowing tile between scoreboards', 'point transfer', 'flying score bonus', 'HUD counter arc'],
    zh: ['计分板间的发光方块', '分数转移', '奖励飞入', '弧线加分'],
  },
  events: ['score.gain'],
  timing: 'once',
  duration: 1.24,
  extent: 3.25,
  extentMax: 4.2,
  center: [0, 0.66],
  kind: 'trail',
  objects: ['scoreboards'],
  params: {
    gap: { default: 4, min: 3, max: 5.6, about: 'Distance between the two counter centres.' },
    panelSize: { default: 0.74, min: 0.48, max: 0.88, about: 'Half width of each score panel and size of its pulse.' },
    height: { default: 1.68, min: 0.78, max: 2.45, about: 'Height of the arc above the score line.' },
    tileSize: { default: 0.57, min: 0.36, max: 0.75, about: 'Half width of the glowing point tile.' },
    trailWidth: { default: 0.34, min: 0.15, max: 0.5, about: 'Thickness of the curved light trail.' },
    airtime: { default: 0.69, min: 0.46, max: 0.76, about: 'Seconds between takeoff and the score change.' },
    sparks: { default: 11, min: 4, max: 22, about: 'How many sparks fan out on arrival.' },
  },
  variants: {
    steal: { about: 'A low, quick transfer for a stolen point.', params: { height: 0.78, airtime: 0.46, trailWidth: 0.16 }, hue: 135 },
    jackpot: { about: 'A large high lob showers the winning panel with sparks.', params: { height: 2.4, tileSize: 0.75, sparks: 22 }, hue: -95 },
    overlay: { about: 'A broad streak carries a tile between counters already drawn by the game.', parts: { scoreboards: { off: true } }, params: { trailWidth: 0.42 } },
    palmPass: {
      about: 'A glowing arc passes between hands drawn by the game and scatters sparks at the receiving palm.',
      parts: { scoreboards: { off: true }, tile: { off: true }, pulse: { off: true } },
      params: { gap: 4.5, height: 1.85, trailWidth: 0.5, airtime: 0.72, panelSize: 0.48, sparks: 8 },
      scale: 1.32, intensity: 1.6, glow: 1.8, hue: 25,
    },
  },
  build(fx) { transfer(fx, false); },
  reduced(fx) { transfer(fx, true); },
});
