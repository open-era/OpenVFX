import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { wickingGrain } from '../../shapes/wicking-grain.ts';

type Parameter = 'width' | 'height' | 'fibres' | 'knot' | 'soak' | 'reach' | 'thickness' | 'pulse';

function draw(fx: Fx<Parameter>, quiet: boolean) {
  const { width, height, fibres, knot, soak, reach, thickness, pulse } = fx.p;
  const scale = Math.sqrt(fx.intensity);
  const open = keys([0, 0], [0.065, 1], [0.77, 1], [0.88, 0.63], [0.96, 0]);
  const bend = fx.rand.range(-0.32, 0.32);
  const eye = fx.rand.range(-0.17, 0.4);
  const flat = fx.look.solid > 0;
  const beat = (u: number) => quiet ? 0 : pulse * (0.5 - 0.5 * Math.cos(6 * Math.PI * u));
  // Stand the solid timber plank cleanly on y = 0 because fx.mesh marks the play grounded.
  const liftY = 0.91 * height * scale + 0.02;
  const plankDepth = 0.34 * scale;
  const halfDepth = plankDepth * 0.5;
  const hw = 0.84 * width * scale;
  const hh = 0.87 * height * scale;
  const plank = {
    kind: 'extrude' as const,
    outline: [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]] as [number, number][],
    depth: plankDepth,
    bevel: Math.min(0.032 * scale, plankDepth * 0.25),
  };
  fx.mesh({
    name: 'timber',
    geometry: plank,
    dur: fx.duration,
    pos: [0, 0, liftY],
    size: u => (open(u) < 0.52 ? 0 : open(u)),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.62,
    emissive: 0.14,
    alpha: u => (flat ? (open(u) < 0.52 ? 0 : 1) : 1),
    fallback: 'none',
  });
  for (const [pass, name] of ['timber', 'damp', 'water', 'beads'].entries()) {
    const zOff = pass === 0 ? 0.015 : pass === 1 ? 0.03 : pass === 2 ? 0.046 : 0.068;
    fx.shape(wickingGrain, {
      name, dur: fx.duration,
      pos: u => [0, liftY, halfDepth * open(u) + zOff],
      facing: 'upright',
      size: [u => width * scale * open(u), u => height * scale * open(u)],
      color: pass === 0 ? 'primary' : pass === 1 ? 'secondary' : 'accent',
      color2: pass === 0 ? 'secondary' : 'primary',
      color3: pass === 0 ? 'accent' : 'core',
      glow: pass === 3 ? 0.42 : 0,
      p: {
        pass, fibres: Math.round(fibres), knot, bend, eye, thickness, reach, beat,
        rise: u => quiet ? 0.72 + 0.23 * u : Math.sqrt(Math.min(1, u / soak)),
        dry: keys([0, 0], [0.69, 0], [0.79, 0.34], [0.92, 1]),
      },
    });
  }
  fx.sound('pop', { at: 0.12, volume: 0.12, pitch: 0.72 });
  fx.sound('sparkle', { at: fx.duration * soak * 0.7, volume: 0.075, pitch: 0.78 });
}

export default defineEffect({
  id: 'ambient.wicking-grain',
  title: 'Moisture climbing wood grain',
  category: 'ambient',
  use: 'Centre on upright timber when water starts seeping up the grain from its lower edge.',
  find: {
    en: ['moisture climbing wood grain lines', 'water wicking up timber', 'damp plank', 'capillary action', 'wet wood fibres'],
    zh: ['水分沿木纹上升', '木板吸水', '毛细现象', '潮湿木材'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: 3.2,
  center: [0, 2.02],
  extent: 2.25,
  extentMax: 2.8,
  kind: 'creep',
  objects: ['timber'],
  params: {
    width: { default: 1.4, min: 0.86, max: 2.15, about: 'Half the span across the grain.' },
    height: { default: 2.2, min: 1.45, max: 2.75, about: 'Half the length of the wood fibres.' },
    fibres: { default: 7, min: 1, max: 11, about: 'Number of channels carrying water.' },
    knot: { default: 0.24, min: 0.1, max: 0.38, about: 'Radius of the knot that bends the fibres.' },
    soak: { default: 0.64, min: 0.26, max: 0.76, about: 'Fraction of the play spent drawing water up.' },
    reach: { default: 0.94, min: 0.42, max: 1, about: 'Fraction of the grain that can turn wet.' },
    thickness: { default: 0.047, min: 0.025, max: 0.079, about: 'Width of the wet trails relative to the plank.' },
    pulse: { default: 0.16, min: 0, max: 1, about: 'Strength of the pulsing light along each line, 0 for none.' },
  },
  variants: {
    dampLine: {
      about: 'A bead of moisture creeps upward, drawing a white line behind it.',
      colors: ['#bbd1db', '#7497a8', '#f8fdff', '#ffffff'],
      params: { width: 1.75, height: 2.5, fibres: 1, knot: 0.1, soak: 0.75, reach: 1, thickness: 0.075, pulse: 0 },
      parts: { timber: { off: true }, damp: { off: true } },
    },
    lightPulse: {
      about: 'A single line of gold pulses up the grain of a magic wooden door.',
      colors: ['#975427', '#39162b', '#ffc631', '#fffac1'],
      params: { fibres: 1, pulse: 1, soak: 0.26, thickness: 0.072, reach: 1 },
      parts: { damp: { off: true }, beads: { off: true } },
    },
    flood: {
      about: 'Many narrow streaks race up a wide board exposed to floodwater.',
      colors: ['#cb9164', '#432c3a', '#30bbdc', '#d4ffff'],
      params: { width: 2, fibres: 11, thickness: 0.034, soak: 0.34, knot: 0.16 },
    },
    sap: {
      about: 'Thick drops of resin gather low in the bark around a large knot.',
      colors: ['#994730', '#431923', '#ff8421', '#ffe491'],
      params: { fibres: 4, thickness: 0.078, knot: 0.38, reach: 0.57, height: 1.65 },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
