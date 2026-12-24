import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { drumEcho, drumImprint, lacedDrum } from '../../shapes/stacked-drum-glow.ts';

const dur = 1.8;
const smooth = (v: number) => ease.smooth(clamp01(v));

export default defineEffect({
  id: 'light.stacked-drum-glow',
  title: 'Stacked drum glow',
  category: 'light',
  use: 'Centre on a stack of drums to mark a beat as the struck skin lights up and the hoops dim in sequence.',
  find: {
    en: ['fading glow on stacked drums', 'drumhead afterglow', 'resonating percussion', 'drum strike', 'glowing handprint fading on drum'],
    zh: ['鼓堆余辉', '鼓面发光', '鼓缘光波', '击鼓', '鼓面手印渐隐'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: dur,
  extent: 1.85,
  extentMax: 3.08,
  kind: 'glow',
  objects: ['drums'],
  params: {
    count: { default: 3, min: 1, max: 3, about: 'Number of drums in the stack.' },
    radius: { default: 1.12, min: 0.78, max: 1.4, about: 'Radius of each hoop.' },
    depth: { default: 0.26, min: 0.19, max: 0.31, about: 'Depth of the laced shell relative to its width.' },
    tilt: { default: 0.32, min: 0.22, max: 0.51, about: 'How much of the top skin faces the viewer.' },
    ties: { default: 5, min: 3, max: 8, about: 'Number of visible cord pairs around each drum.' },
    decay: { default: 0.57, min: 0.32, max: 0.72, about: 'Fraction of the beat for which each rim glows.' },
    stamp: { default: 0, min: 0, max: 1, about: 'Use a palm print above halfway or a round strike at zero.' },
  },
  variants: {
    handprint: {
      about: 'A ghostly handprint fades on the tilted skin of a single drum.',
      params: { count: 1, tilt: 0.51, radius: 1.38, depth: 0.21, stamp: 1, decay: 0.71 },
      colors: ['#48b8ce', '#372157', '#ffae77', '#cdfff6'],
    },
    festival: {
      about: 'Two wide scarlet drums echo a quick festival beat.',
      params: { count: 2, ties: 7, radius: 1.3, decay: 0.34 },
      colors: ['#e53b38', '#632154', '#ffba39', '#fffdd6'], speed: 1.3,
    },
    moonlit: {
      about: 'A slender tower of silver hoops holds the light of a slow beat.',
      params: { radius: 0.84, ties: 3, decay: 0.72, depth: 0.31 },
      colors: ['#8d83ff', '#1e306a', '#85e8fa', '#ffffff'], speed: 0.78,
    },
    hoopGhost: {
      about: 'A single ghostly glowing hoop lingers and fades in the air.',
      params: { count: 1, radius: 1.25, tilt: 0.42, decay: 0.72 },
      colors: ['#7be8ff', '#2a4d69', '#a8f0ff', '#eefcff'],
      glow: 1.3, speed: 0.75,
      parts: { drums: { off: true }, strike: { off: true } },
    },
    violetDecay: {
      about: 'Three stacked violet glow rings dim in a stepped vertical cascade.',
      params: { count: 3, radius: 1.15, depth: 0.3, tilt: 0.34, decay: 0.52 },
      colors: ['#9b4dff', '#3c1361', '#d28eff', '#f5e6ff'],
      glow: 1.2,
      parts: { drums: { off: true }, strike: { off: true } },
    },
    blueIngots: {
      about: 'A bright blue pulse travels down three wide, low metal bands stacked like ingots.',
      params: { count: 3, radius: 1.4, depth: 0.19, tilt: 0.5, ties: 3, decay: 0.4 },
      colors: ['#0080ff', '#0a2a52', '#2a7ab8', '#f0fbff'],
      glow: 1.15, speed: 1.4,
    },
    warmCascade: {
      about: 'A tall stack of three drums glows warm amber and fades from the top drum down.',
      params: { count: 3, radius: 1.08, depth: 0.31, tilt: 0.28, ties: 4, decay: 0.72 },
      colors: ['#ff8a3d', '#6b2a12', '#ffd166', '#fff2d0'],
      glow: 1.25, speed: 0.72,
      parts: { strike: { off: true } },
    },
    coolEcho: {
      about: 'Three blue drums echo a slow beat whose glow fades progressively softer and cooler.',
      params: { count: 3, radius: 1.02, depth: 0.27, tilt: 0.36, ties: 6, decay: 0.72 },
      colors: ['#5fa8e0', '#16305a', '#9bd8f5', '#d6f0ff'],
      glow: 0.76, saturation: 0.88, speed: 0.58,
    },
  },
  build(fx) {
    const { radius, depth, tilt, ties, decay, stamp } = fx.p;
    const count = Math.round(fx.p.count);
    const unit = radius / 0.72 * Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const close = (u: number) => 1 - smooth((u - 0.69) / 0.28);
    const scale = (u: number) => unit * (flat ? close(u) : 1);
    const alpha = (u: number) => flat ? 1 : close(u);
    const hot = fx.recoloured('strike', true) ? 'primary' : 'core';
    const barrel = {
      kind: 'lathe' as const, segments: 24,
      profile: [[0.69, -depth], [0.71, -depth * 0.6], [0.71, depth * 0.6], [0.69, depth]] as const,
    };
    const hoopRing = {
      kind: 'lathe' as const, segments: 24,
      profile: [[0.715, -0.028], [0.745, -0.012], [0.745, 0.012], [0.715, 0.028]] as const,
    };
    for (let i = 0; i < count; i++) {
      const y = (2*i-count+1)*depth;
      const delay = (count-1-i)*0.075;
      const heat = (u: number) => smooth((u-delay+0.025)/0.095) * (1-smooth((u-delay-0.07)/decay));
      const phase = fx.rand.range(-0.35, 0.35);
      // 3D cylindrical drum barrel behind the laced skin profile, centred on the play point.
      fx.mesh({
        name: 'drums', dur, geometry: barrel, pos: [0, 0, y * unit], size: u => scale(u) * 0.99,
        alpha: u => flat ? (close(u) > 0.05 ? 1 : 0) : 0.72 * close(u),
        color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.45, emissive: 0.14,
        fallback: 'none',
      });
      fx.shape(lacedDrum, {
        name: 'drums', dur, pos: u => [0, y*scale(u)], size: [scale, u => scale(u)*(tilt+depth+0.05)], alpha,
        color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
        p: { depth, tilt, ties: Math.round(ties), phase, warmth: heat },
      });
      // 3D glowing hoop ring encircling the base of each drum (also carries hoopGhost/violetDecay).
      fx.mesh({
        name: 'hoops', dur, geometry: hoopRing, pos: [0, 0, (y - depth) * unit],
        size: u => scale(u) * (0.98 + 0.03 * heat(u)),
        alpha: u => flat ? (heat(u) > 0.08 && close(u) > 0.05 ? 1 : 0) : 0.78 * heat(u) * close(u),
        color: 'primary', color2: 'core', rim: 0.65, emissive: 0.9,
        fallback: 'none',
      });
      fx.shape(drumEcho, {
        name: 'hoops', dur, pos: u => [0, (y-depth)*scale(u)], size: [scale, u => scale(u)*(tilt+0.23)], alpha,
        color: 'primary', color2: 'core', glow: 0.65, p: { tilt, strength: heat },
      });
      if (i === count-1) {
        fx.shape(drumImprint, {
          name: 'strike', dur, pos: u => [0, (y+depth)*scale(u)],
          size: [u => scale(u)*0.68, u => scale(u)*tilt*0.94],
          color: 'accent', color2: hot, glow: 0.45, alpha,
          p: { stamp, heat, wave: u => ease.outCubic(clamp01(u/decay)) },
        });
      }
    }
    fx.sound('hit', { volume: 0.55, pitch: 0.72 });
    fx.sound('pop', { at: 0.09, volume: 0.38, pitch: 0.65 });
  },
});
