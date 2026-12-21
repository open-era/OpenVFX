import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { hoofMoss, hoofWall } from '../../shapes/moss-hoofprints.ts';

export default defineEffect({
  id: 'footstep.moss-hoofprints', category: 'footstep', title: 'Fading hoof prints in moss',
  use: 'Centre on a forest trail to show where a horse passed as the moss springs back into its tracks.',
  find: {
    en: ['fading hoof prints in moss', 'horse hoofprints disappearing', 'horseshoe tracks in moss', 'forest floor recovering after hoofbeats'],
    zh: ['苔藓上逐渐消失的马蹄印', '青苔上的蹄迹', '马蹄踏过苔藓', '渐隐的马蹄足迹'],
  },
  events: ['footstep'], timing: 'once', duration: 2.6, extent: 2.34, extentMax: 3.86,
  kind: 'creep', objects: ['moss'], elemental: true,
  params: {
    count: { default: 4, min: 2, max: 6, about: 'Number of successive hoof impressions.' },
    stride: { default: 1.03, min: 0.8, max: 1.26, about: 'Forward distance between hoofbeats.' },
    stance: { default: 0.32, min: 0.17, max: 0.48, about: 'Distance to either side of the track centre.' },
    radius: { default: 0.61, min: 0.43, max: 0.75, about: 'Half size of each hoof before pressing into the moss.' },
    wall: { default: 0.245, min: 0.15, max: 0.34, about: 'Thickness of the curved hoof wall relative to the print radius.' },
    grain: { default: 6, min: 3, max: 10, about: 'Density of the soft clumps of moss around a track.' },
    walk: { default: 0.95, min: 0.54, max: 1.28, about: 'Seconds from the first impact to the last.' },
    hold: { default: 0.48, min: 0.18, max: 0.68, about: 'Fraction of each impression’s life before the moss fills it.' },
    flecks: { default: 7, min: 3, max: 14, about: 'Loose tips of moss kicked out by each step.' },
  },
  variants: {
    deepForest: { about: 'A heavy horse leaves two broad, deep tracks in cushions of green moss.',
      colors: ['#75af48', '#20433a', '#cde765'], params: { count: 2, stride: 1.22, radius: 0.75, wall: 0.32, grain: 4, hold: 0.66, walk: 0.57 } },
    quickTrot: { about: 'Six narrow, closely spaced hoofbeats brush the moss and disappear quickly.',
      speed: 1.36, params: { count: 6, stride: 0.81, radius: 0.46, stance: 0.2, wall: 0.17, flecks: 4, hold: 0.22 } },
    autumn: { about: 'Golden fragments fly wide from a slow walk through rusty autumn moss.',
      colors: ['#db822f', '#622d29', '#ffe674'], params: { count: 3, walk: 1.24, stance: 0.47, grain: 9, flecks: 14 } },
    trampledGrass: { about: 'A worn strip of yellow-green grass fades away from the oldest step to the newest.',
      colors: ['#919448', '#787e3f', '#a5a857'], parts: { prints: { off: true }, moss: { size: 1.62 } },
      params: { count: 6, stride: 0.81, stance: 0.17, grain: 10, walk: 0.62, hold: 0.46, flecks: 5 } },
    wetRiverbed: { about: 'Wet hoofprints darken the river stones one by one and slowly dry away.',
      colors: ['#68757b', '#12232d', '#a5c4ce'], parts: { moss: { size: 0.88 }, flecks: { off: true } },
      params: { stride: 1.12, radius: 0.65, wall: 0.31, grain: 5, walk: 0.86, hold: 0.65 } },
    wetGrass: { about: 'Damp dark impressions in wet grass fill back in quickly as blades spring upright.',
      colors: ['#346f4c', '#0f2a24', '#9fd9b6'], speed: 0.9,
      parts: { prints: { off: true }, moss: { size: 1.56 } },
      params: { count: 5, stride: 0.94, stance: 0.29, radius: 0.56, grain: 9, walk: 1.02, hold: 0.22, flecks: 3 } },
  },
  build(fx) {
    const { count, stride, stance, radius, wall, grain, walk, hold, flecks } = fx.p as Record<
      'count' | 'stride' | 'stance' | 'radius' | 'wall' | 'grain' | 'walk' | 'hold' | 'flecks', number>;
    const n = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const angle = Math.PI / 4 + fx.rand.range(-0.065, 0.065);
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const steps = [];
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1;
      const t = i / (n - 1);
      const forward = (i - (n - 1) / 2) * stride;
      const lateral = side * stance * fx.rand.range(0.9, 1.1);
      const x = (dx * forward - dy * lateral) * k;
      const y = (dy * forward + dx * lateral) * k;
      const rot = angle - Math.PI / 2 + side * fx.rand.range(0.05, 0.18);
      const r = Math.min(radius, Math.hypot(stride, stance * 2) * 0.55) * k * fx.rand.range(0.95, 1.04);
      const at = t * walk, dur = 1.66 + 0.82 * t - at;
      const phase = fx.rand.range(0, 23);
      const recover = (u: number) => ease.smooth(clamp01((u - hold) / (1 - hold)));
      const press = (u: number) => ease.outCubic(clamp01(u * dur / 0.13));
      const fade = (u: number) => 1 - recover(u) ** 2;
      fx.shape(hoofMoss, {
        name: 'moss', space: 'ground', pos: [x, y], rot, at, dur, glow: 0,
        size: u => r * 1.52 * (1 - 0.25 * recover(u) ** 3), alpha: fade,
        color: fx.recoloured('moss') ? 'primary' : 'good', color2: 'secondary', color3: 'accent',
        p: { grain, phase, grow: u => 0.7 + 0.3 * press(u), recede: u => recover(u) ** 1.55 },
      });
      steps.push({ x, y, rot, at, dur, r, phase, side, press, recover, fade });
    }
    for (const { x, y, rot, at, dur, r, phase, side, press, recover, fade } of steps) {
      fx.shape(hoofWall, {
        name: 'prints', space: 'ground', pos: [x, y], rot, at, dur, glow: 0,
        size: u => r * (1 - 0.25 * recover(u) ** 3), alpha: fade,
        color: 'primary', color2: 'secondary', color3: 'accent',
        p: { depth: wall, phase, press, wear: u => recover(u) ** 1.65 },
      });
      const scatter = r * (fx.reduced ? 0.32 : 1);
      fx.sprites({
        name: 'flecks', sprite: 'shard', space: 'ground', at: at + 0.035,
        count: flecks * fx.intensity, from: { shape: 'ring', r: r * 0.66, at: [x, y] },
        speed: [scatter * 1.6, scatter * 4.3], drag: 5.5, life: [0.2, 0.44],
        size: [r * 0.075, r * 0.14], aspect: [1.2, 1.8], spin: [-6, 6],
        sizeOver: u => 1 - u * u, color: ['accent', 'primary', 'secondary'], glow: 0,
      });
      fx.sound('step', { at, pitch: side < 0 ? 0.74 : 0.83, volume: 0.28 });
    }
  },
});
