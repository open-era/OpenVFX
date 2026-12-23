import { defineEffect, keys } from '../../core/index.ts';
import { oiledArm, oilFilm, oilRuns } from '../../shapes/arm-oil-trickle.ts';

// The forearm is an organic subject: keep the drawn arm and stand it upright in space as a fixed vertical card
// in the effect's xy plane. The wet film lies just off the skin and the raised rivulets sit proud of it, each
// at its own depth in front of the arm, so orbiting the camera shows the limb and its oil layers in parallax.
const ARM_Z = 0;
const FILM_Z = 0.04;
const RUN_Z = 0.095;

export default defineEffect({
  id: 'liquid.arm-oil-trickle', category: 'liquid', title: 'Glistening oil trickling down an arm',
  use: 'Centre on a forearm as oil runs from elbow to wrist, or hide the arm to coat a character sprite.',
  find: {
    en: ['glistening oil trickling down arms', 'shiny oil on skin', 'oiled forearm', 'glossy rivulets down a wrist', 'body oil droplets'],
    zh: ['油珠沿手臂流下', '皮肤上的油光', '前臂油滴', '手腕上流淌的亮油'],
  },
  events: ['pickup.health'], kind: 'drops', objects: ['arm'],
  timing: 'once', duration: 3.2, extent: 2.1, extentMax: 2.85,
  params: {
    radius: { default: 2.1, min: 1.35, max: 2.85, about: 'Half-size of the arm and its coating together.' },
    count: { default: 4, min: 2, max: 6, about: 'Number of separate runs along the skin.' },
    width: { default: 1, min: 0.68, max: 1.38, about: 'Thickness of the wet tracks and their leading beads.' },
    reach: { default: 1.03, min: 0.56, max: 1.2, about: 'Distance the longest bead travels towards the hand in arm radii.' },
    spread: { default: 0.63, min: 0.34, max: 0.78, about: 'Share of the forearm covered by the tracks.' },
    flow: { default: 1, min: 0.68, max: 1.6, about: 'Speed at which the oil loosens and slides.' },
    gloss: { default: 0.78, min: 0.22, max: 1, about: 'Strength of the moving reflections on the wet skin.' },
    bend: { default: 0.018, min: 0.004, max: 0.035, about: 'Amount the oil winds around the muscles.' },
  },
  variants: {
    massage: { about: 'Two broad honey-coloured runs move slowly over warm skin.', params: { count: 2, width: 1.36, flow: 0.7, spread: 0.37 },
      parts: { arm: { colors: ['#c5774f', '#642f2e', '#ffbb87'] }, rivulets: { colors: ['#ee9b32', '#813b19', '#fff9c3'] }, sheen: { colors: ['#ffc66e', '#ffeeb1', '#fffada'] } } },
    fineSweat: { about: 'Fine, widely scattered silver beads race down to the wrist.', params: { count: 6, width: 0.72, spread: 0.76, flow: 1.55, reach: 1.18, gloss: 1 },
      colors: ['#81b9d6', '#304160', '#beefff', '#f4ffff'] },
    lacquer: { about: 'A short, dark lacquer dribble catches a narrow red reflection.', params: { count: 3, reach: 0.64, width: 1.26, bend: 0.034, gloss: 0.36 },
      colors: ['#a23d49', '#311631', '#ff8260', '#ffe3bb'] },
    oilStream: { about: 'A broad continuous stream of amber oil flows to the wrist with bright travelling highlights.',
      params: { radius: 2.85, count: 6, width: 1.34, reach: 1.2, spread: 0.78, flow: 1.6, gloss: 1, bend: 0.03 },
      parts: { arm: { off: true }, rivulets: { colors: ['#b86a16', '#2a1406', '#fff3b8'] }, sheen: { colors: ['#a35c12', '#f2b23c', '#fff8d0'] } } },
  },
  build(fx) {
    const { radius, count, width, reach, spread, flow, gloss, bend } = fx.p as Record<
      'radius' | 'count' | 'width' | 'reach' | 'spread' | 'flow' | 'gloss' | 'bend', number>;
    const phase = fx.rand.range(0, 6.28);
    const angle = fx.rand.range(0.39, 0.56);
    const calm = fx.reduced;
    const envelope = keys([0, calm ? 0.88 : 0.38], [0.065, 0.96], [0.11, 1], [0.78, 1], [0.87, 0.8], [0.96, 0]);
    const size = (u: number) => radius * Math.sqrt(fx.intensity) * envelope(u);
    const time = (u: number) => calm ? 0.52 + 0.1 * u : u;
    const common = { size: [(u: number) => 0.36 * size(u), size] as const, rot: angle, dur: fx.duration, glow: 0 };
    const pull = Math.min(1.6, Math.sqrt(Math.abs(fx.look.gravity)));
    const reverse = fx.look.gravity < 0 ? -1 : 1;
    const drift = 0.045 * Math.tanh(fx.look.wind / 20);
    fx.shape(oiledArm, { ...common, name: 'arm', pos: [0, 0, ARM_Z], facing: 'upright',
      color: fx.recoloured('arm') ? 'primary' : 'gold',
      color2: 'secondary', color3: 'accent', p: { phase } });
    fx.shape(oilFilm, { ...common, name: 'sheen',
      pos: (u: number): [number, number, number] => [0, 0, FILM_Z + 0.012 * Math.sin(Math.PI * u)],
      facing: 'upright',
      color: 'primary', color2: 'accent', color3: 'core',
      p: { phase, time, gloss, spread, reach, pull, reverse, flow } });
    fx.shape(oilRuns, { ...common, name: 'rivulets',
      pos: (u: number): [number, number, number] => [0, 0, RUN_Z + 0.02 * Math.sin(Math.PI * u)],
      facing: 'upright',
      color: 'primary', color2: 'secondary', color3: 'core',
      p: { phase, time, gloss, spread, reach, pull, reverse, flow, drift, bend, width, count: Math.round(count) } });
    fx.sound('pop', { at: 0.23 / flow, volume: 0.12, pitch: 0.76 });
  },
});
