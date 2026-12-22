import { defineEffect, keys } from '../../core/index.ts';
import { spineBlade, spineBladeSolid, spineChannel, spineHoopSolid, spineHoops } from '../../shapes/spine-rings.ts';

type Builder = Parameters<typeof defineEffect>[0]['build'];

function illuminate(fx: Parameters<Builder>[0], calm: boolean) {
  const p = fx.p;
  const size = p.length! * Math.sqrt(fx.intensity);
  const beats = calm ? 1 : Math.round(p.beats!);
  const start = fx.rand.range(0, 0.32);
  const clock = (u: number) => start + u * beats;
  const motion = calm ? 0.16 : 1;
  const close = { size: keys([0, 1], [0.22, 0.92], [0.68, 0.18], [0.84, 0]) };
  const ringCount = Math.round(p.count!);
  const hoops = {
    count: ringCount, radius: p.radius!, depth: p.depth!, width: p.width!, motion, clock,
  };
  const ridge = 0.036;
  const hoopSolid = spineHoopSolid(Math.min(0.11, (p.width! / p.radius!) * 1.15));
  const hoopAt = (i: number) => {
    const s = ringCount > 1 ? i / (ringCount - 1) : 0.5;
    const y = -0.59 + 1.14 * s;
    const rScale = (u: number) => {
      const cycle = 0.5 + 0.5 * Math.cos(6.2831853 * (clock(u) - 0.82 * s));
      const beat = 0.36 + (cycle * cycle * cycle - 0.36) * motion;
      return size * p.radius! * (0.76 + 0.24 * Math.sin(3.141593 * s)) * (0.77 + 0.38 * beat);
    };
    return { y, rScale };
  };
  const backFallback = {
    shape: spineHoops,
    spec: {
      size, dur: 3, close, color: 'secondary', color2: 'accent', color3: 'primary',
      p: { ...hoops, front: 0 }, glow: 0.45,
    },
  } as const;
  const frontFallback = {
    shape: spineHoops,
    spec: {
      size, dur: 3, close, color: 'primary', color2: 'accent', color3: 'core',
      p: { ...hoops, front: 1 }, glow: 0.58,
    },
  } as const;
  const emptyFallback = {
    shape: spineHoops,
    spec: {
      size, dur: 3, close, color: 'primary', color2: 'accent', color3: 'core',
      p: { ...hoops, count: 0, front: 1 }, glow: 0.58,
    },
  } as const;
  const h0 = hoopAt(0);
  fx.mesh({
    name: 'rings', space: 'view', dur: 3, close, geometry: hoopSolid,
    size: h0.rScale, pos: [0, h0.y * size, 0],
    color: 'primary', color2: 'accent', color3: 'core', rim: 0.65, emissive: 0.68,
    fallback: backFallback,
  });
  fx.mesh({
    name: 'blade', space: 'view', dur: 3, close, geometry: spineBladeSolid(p.breadth!, ridge),
    size, color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.45, emissive: 0,
    fallback: {
      shape: spineBlade,
      spec: { size, dur: 3, close, color: 'secondary', color2: 'primary', color3: 'accent', p: { breadth: p.breadth! }, glow: 0 },
    },
  });
  fx.shape(spineChannel, {
    name: 'spine', size, dur: 3, close, pos: [0, 0, ridge * 1.08 * size], facing: 'upright',
    color: 'primary', color2: 'accent', color3: 'core', glow: 0.3,
    p: { breadth: p.breadth!, width: p.channel!, motion, clock },
  });
  for (let i = 1; i < ringCount; i++) {
    const h = hoopAt(i);
    fx.mesh({
      name: 'rings', space: 'view', dur: 3, close, geometry: hoopSolid,
      size: h.rScale, pos: [0, h.y * size, 0],
      color: 'primary', color2: 'accent', color3: 'core', rim: 0.65, emissive: 0.68,
      fallback: i === 1 ? frontFallback : emptyFallback,
    });
  }
  fx.sound('sparkle', { volume: 0.28 });
}

export default defineEffect({
  id: 'arcane.spine-rings',
  title: 'Pulsing glowing spine rings',
  category: 'arcane',
  use: 'Centre on an upright enchanted blade to send waves of light up its spine and through the rings around it.',
  find: {
    en: ['pulsing glowing spine rings', 'luminous hoops around a blade', 'rippling spine halos', 'enchanted blade pulse'],
    zh: ['脊柱脉冲光环', '剑脊发光环', '环绕剑身的光圈', '剑刃能量脉动'],
  },
  events: ['buff.attack'],
  timing: 'sustained', duration: 3, release: 0.52, elemental: true,
  extent: 2, extentMax: 2.65,
  kind: 'pathpulse', objects: ['blade'],
  params: {
    length: { default: 2, min: 1.4, max: 2.65, about: 'Half-length of the field around the blade in units.' },
    count: { default: 5, min: 3, max: 7, about: 'Number of rings stacked along the spine, rounded to a whole ring.' },
    radius: { default: 0.56, min: 0.38, max: 0.72, about: 'Radius of the central hoop relative to the field half-length.' },
    depth: { default: 0.23, min: 0.13, max: 0.35, about: 'Tilt of each hoop, from a shallow ellipse to an open loop.' },
    width: { default: 0.033, min: 0.023, max: 0.047, about: 'Thickness of the luminous hoop rims relative to the field.' },
    breadth: { default: 0.135, min: 0.09, max: 0.22, about: 'Width of the faceted blade relative to the field.' },
    channel: { default: 0.04, min: 0.023, max: 0.065, about: 'Width of the pulsing line inside the blade.' },
    beats: { default: 3, min: 1, max: 5, about: 'Whole waves of light passing up the spine every three seconds.' },
  },
  variants: {
    toyRingStack: {
      about: 'Four brightly colored toy hoops light up in turn from the bottom of the stack to the top.',
      colors: ['#00baff', '#ff3043', '#ffae00', '#fffc56'], glow: 0.58,
      params: { count: 4, radius: 0.53, depth: 0.35, width: 0.047, beats: 2, channel: 0.024 },
      parts: { blade: { off: true } }, objects: false,
    },
    paleBlade: {
      about: 'A pale blue-white pulse travels inside a steel blade without external rings.',
      colors: ['#649ac9', '#23335d', '#bdeaff', '#fffdfa'],
      params: { breadth: 0.205, channel: 0.061, beats: 2 }, parts: { rings: { off: true } },
    },
    solarCoils: {
      about: 'Three broad amber hoops swell slowly around a golden lance.',
      colors: ['#ff983a', '#ae4023', '#ffe26e', '#fffad4'],
      params: { count: 3, depth: 0.33, radius: 0.69, width: 0.044, beats: 2 },
    },
    spectralLadder: {
      about: 'Seven tight violet rings chase one another along a disembodied filament of light.',
      colors: ['#9761ff', '#663db8', '#fa9bff', '#f8f4ff'],
      params: { count: 7, radius: 0.42, depth: 0.15, width: 0.027, beats: 4 }, objects: false,
    },
    goldSpinePulse: {
      about: 'A bright golden pulse of light runs down a bare glowing spine with no blade or rings around it.',
      colors: ['#ffd700', '#b07300', '#ffc233', '#fff3b8'], glow: 1.6,
      params: { length: 2.6, breadth: 0.14, channel: 0.034, beats: 3 },
      parts: { blade: { off: true }, rings: { off: true }, spine: { rotation: 3.141592653589793 } },
    },
  },
  build(fx) { illuminate(fx, false); },
  reduced(fx) { illuminate(fx, true); },
});
