import { defineEffect } from '../../core/index.ts';
import { focusStep } from '../../shapes/stair-focus.ts';

const duration = 2.6;
function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'arcane.stair-focus',
  title: 'Stairs coming into focus',
  category: 'arcane',
  use: 'Place at the centre of a hidden staircase as its hazy steps sharpen one after another from the foot to the landing.',
  find: {
    en: ['blurry stairs sharpening in order', 'staircase coming into focus', 'magic steps resolving one by one', 'reveal hidden staircase', 'sequential stair focus pull'],
    zh: ['模糊的楼梯逐级变清晰', '阶梯依次对焦', '魔法台阶显形', '隐藏楼梯浮现'],
  },
  events: ['spell.cast'],
  timing: 'once', duration, extent: 3.2, extentMax: 4.3,
  kind: 'wave', objects: ['stairs'], elemental: true,
  params: {
    count: { default: 6, min: 4, max: 8, about: 'Number of steps that resolve in sequence.' },
    width: { default: 2.45, min: 1.65, max: 3, about: 'Width across the front of each tread.' },
    run: { default: 0.48, min: 0.28, max: 0.56, about: 'Horizontal advance of each step to the right.' },
    rise: { default: 0.38, min: 0.29, max: 0.53, about: 'Height of the front face of each step.' },
    blur: { default: 0.25, min: 0.09, max: 0.38, about: 'Softness of the unresolved silhouettes.' },
    sweep: { default: 1.24, min: 0.65, max: 1.46, about: 'Seconds between the first and last steps coming into focus.' },
    settle: { default: 0.33, min: 0.2, max: 0.48, about: 'Time each tread takes to sharpen and catch the light.' },
  },
  variants: {
    shrine: { about: 'Four broad amber steps resolve quickly at a shrine entrance.', params: { count: 4, width: 3, sweep: 0.72, rise: 0.45 }, colors: ['#ffc35e', '#983d34', '#fff5a5'] },
    skyway: { about: 'A narrow flight of eight icy steps climbs slowly into the sky.', params: { count: 8, width: 1.72, rise: 0.49, run: 0.33, sweep: 1.46 }, colors: ['#56d5ff', '#454abd', '#bcfff8'], speed: 0.85 },
    mirage: { about: 'A violet stairway emerges from deep haze without the star glints.', params: { blur: 0.38, run: 0.55, rise: 0.29, settle: 0.46 }, parts: { glint: { off: true } }, colors: ['#c587ff', '#743ccd', '#ffb3df'] },
    undercurrent: {
      about: 'Turquoise light wells up beneath the dark treads of a submerged staircase.',
      colors: ['#021538', '#28ffed', '#035291'], glow: 2.6, intensity: 2, speed: 0.78,
      params: { count: 6, width: 2.9, rise: 0.41, run: 0.42, blur: 0.35, sweep: 1.36, settle: 0.48 },
      parts: { glint: { off: true }, edge: { off: true } },
    },
  },
  build(fx) {
    const { count, width, run, rise, blur, sweep, settle } = fx.p as Record<'count' | 'width' | 'run' | 'rise' | 'blur' | 'sweep' | 'settle', number>;
    const n = Math.round(count);
    const back = 0.26;
    const tilt = 0.17;
    const half = width * 0.5;
    const k = Math.sqrt(fx.intensity);
    const boxX = half + run * 0.5 + 1.7 * blur;
    const boxY = Math.max(rise, back) + tilt * half + 1.7 * blur;
    // Back to front so a focused lip masks the haze of the step behind it.
    for (let i = n - 1; i >= 0; --i) {
      const t = i / (n - 1);
      const start = 0.14 + t * sweep;
      const end = duration - 0.1 - 0.31 * (1 - t);
      const offset = i - (n - 1) / 2;
      const z = -offset * 0.42;
      const pos: [number, number, number] = [offset * run, offset * (rise + back) + 0.5 * (rise - back) + tilt * run * 0.5, z];
      const fleck = fx.rand.range(-0.76, 0.76);
      const focus = (u: number) => smooth((u * end - start) / settle);
      const visible = (u: number) => smooth(u * end / 0.17) * smooth((1 - u) * end / 0.37);
      const shine = (u: number) => Math.sin(Math.PI * smooth(u));
      const gleamTime = Math.min(settle + 0.18, 2.3 * sweep / (n - 1));
      const gleamAt = start + 0.76 * settle - 0.42 * gleamTime;
      const size: [number, number] = [boxX, boxY];
      const block = { facing: 'upright' as const, pos, dur: end, size };
      const p = { half, run, back, rise, tilt, blur, focus, fleck };
      fx.shape(focusStep, {
        ...block, name: 'stairs', color: 'primary', color2: 'secondary', color3: 'accent',
        alpha: visible, glow: 0.08 * k, p: { ...p, layer: 0 },
      });
      const gleam = { facing: 'upright' as const, size, at: gleamAt, dur: gleamTime, alpha: fx.look.solid > 0 ? 1 : shine };
      fx.shape(focusStep, {
        ...gleam, pos: [pos[0], pos[1], z + 0.025], name: 'edge', color: 'core', color2: 'accent',
        glow: 0.52 * k, p: { ...p, layer: 1, shine },
      });
      fx.shape(focusStep, {
        ...gleam, pos: [pos[0], pos[1], z + 0.045], name: 'glint', color: 'core', color2: 'primary',
        glow: 0.74 * k, p: { ...p, layer: 2, shine },
      });
      fx.sound('sparkle', { at: start + settle * 0.76, volume: 0.18, pitch: 0.72 + 0.62 * t });
    }
  },
});
