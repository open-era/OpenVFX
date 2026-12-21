import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import { wagonCast, wagonFace, wagonLight } from '../../shapes/wagon-wheel-lift.ts';

export default defineEffect({
  id: 'shadow.wagon-wheel-lift',
  title: 'Wagon wheel rising above its shadow',
  category: 'shadow',
  use: 'Place at the tyre contact point when a wagon wheel lifts straight up and leaves its spoked shadow on the ground.',
  find: {
    en: ['wagon wheel rises above shadow', 'cart wheel lifting off the ground', 'levitating spoked wheel', 'wheel separates from its cast shadow', 'floating carriage wheel'],
    zh: ['马车轮升到影子上方', '木车轮离地', '辐条车轮悬浮', '车轮和地面投影分离', '车轮升起'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 2.2, center: [0, 1.38], extent: 2.04, extentMax: 2.95,
  kind: 'shadow', objects: ['wheel'], elemental: true,
  params: {
    radius: { default: 1.04, min: 0.76, max: 1.23, about: 'Outside radius of the upright wheel.' },
    spokes: { default: 10, min: 6, max: 14, about: 'Number of wooden spokes around the axle.' },
    beam: { default: 0.052, min: 0.036, max: 0.073, about: 'Half thickness of the spokes relative to the wheel face.' },
    rim: { default: 0.17, min: 0.125, max: 0.235, about: 'Width of the iron tyre and the wood beneath it.' },
    height: { default: 1.12, min: 0.68, max: 1.63, about: 'Gap between the raised tyre and the ground.' },
    rise: { default: 0.95, min: 0.55, max: 1.3, about: 'Seconds from the first tug to full lift.' },
    depth: { default: 0.31, min: 0.21, max: 0.43, about: 'Front to back reach of the ground projection in wheel radii.' },
    grit: { default: 12, min: 5, max: 24, about: 'Loose grains kicked out from under the tyre.' },
  },
  variants: {
    freight: { about: 'A heavy iron-bound freight wheel lifts just clear of the road.', colors: ['#b67544', '#3b2932', '#f4c775'], params: { radius: 1.22, rim: 0.23, beam: 0.07, spokes: 8, height: 0.72, rise: 1.28, grit: 23 } },
    buggy: { about: 'A slim carriage wheel with many fine spokes springs high off the road.', colors: ['#5dc9be', '#243e69', '#ffec99'], params: { radius: 0.89, spokes: 14, beam: 0.037, rim: 0.13, height: 1.5, rise: 0.6, grit: 6 }, speed: 1.16 },
    handcart: { about: 'A small six-spoke handcart wheel hangs above a broad shadow.', colors: ['#e56d4f', '#6e3441', '#ffc790'], params: { radius: 0.78, spokes: 6, beam: 0.068, depth: 0.43, rise: 0.83, height: 0.97 } },
  },
  build(fx) {
    const { radius, spokes, beam, rim, height, rise, depth, grit } = fx.p as Record<
      'radius' | 'spokes' | 'beam' | 'rim' | 'height' | 'rise' | 'depth' | 'grit', number>;
    const dur = fx.duration;
    const start = 0.32;
    const calm = !!fx.reduced;
    const count = Math.round(spokes);
    const angle = fx.rand.range(0, TAU / count);
    const yaw = fx.rand.range(0.26, 0.48);
    const profile = { angle, count, beam, rim };
    const lift = (u: number) => ease.smooth(clamp01((u * dur - start) / (calm ? 1.33 : rise)));
    const open = (u: number) => ease.outCubic(clamp01(u / 0.1)) * ease.smooth(clamp01((0.98 - u) / 0.2));
    const span = (u: number) => radius * open(u);
    const cast = (u: number) => span(u) * (1 - 0.16 * lift(u));
    const floorAlpha = (u: number) => fx.look.solid > 0 ? 1 : ease.smooth(clamp01((0.96 - u) / 0.15));
    const gap = (u: number) => height * lift(u) * (calm ? 0.6 : 1);

    // The ground stays at the play origin. A patch of sidelight reveals the cutouts on dark floors.
    fx.shape(wagonLight, {
      name: 'groundLight', space: 'ground', dur, alpha: floorAlpha, size: [u => 1.48 * cast(u), u => 1.62 * depth * cast(u)],
      color: 'dark', color2: 'primary', glow: 0, p: { grain: fx.rand.range(0, 12) },
    });
    fx.shape(wagonCast, {
      name: 'shadow', space: 'ground', dur, alpha: floorAlpha, size: [u => 1.44 * cast(u), u => 1.46 * depth * cast(u)],
      color: fx.recoloured('shadow', true) ? 'primary' : 'dark', color2: 'secondary', glow: 0,
      p: { ...profile, beam: beam * (1 - 0.25 * (count - 6) / 8), lift },
    });
    fx.shape(wagonFace, {
      name: 'wheel', dur, pos: u => [0, radius * ease.outCubic(clamp01(u / 0.1)) + gap(u)],
      size: [u => Math.cos(yaw) * span(u) / 0.9, u => span(u) / 0.9],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { ...profile, depth: 0.19 * Math.sin(yaw) },
    });
    fx.field({
      name: 'grit', sprite: 'shard', at: start + 0.05, count: grit * fx.intensity, emit: 0.18 * rise,
      from3d: { shape: 'box', at: [0, 0.045, 0], w: 0.46 * radius, h: 0.07, d: 0.22 * radius },
      dir: TAU / 4, spread: 2.55, tilt: 0.24, speed: calm ? [0.65, 1.25] : [1.35, 2.4],
      gravity: 6.4, drag: 1.3, life: [0.22, 0.44], spin: [-5, 5], size: [0.042, 0.073],
      sizeOver: u => 1 - u * u, color: ['accent', 'primary', 'secondary'], glow: 0,
    });
    fx.sound('hit', { at: start, pitch: 0.77, volume: 0.42 });
  },
});
