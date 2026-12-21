import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { raceBoat, timingStripe } from '../../shapes/water-checkpoint-boats.ts';

const run = 1.48;
const duration = 2.1;

function build(fx: Fx) {
  const { hull, spacing, gap, wake, spread, beam, buoys, flecks } = fx.p as Record<
    'hull' | 'spacing' | 'gap' | 'wake' | 'spread' | 'beam' | 'buoys' | 'flecks', number>;
  const calm = fx.reduced;
  const k = Math.sqrt(fx.intensity);
  const lane = spacing * k;
  const reach = lane + 1.65 * k;
  const length = hull * k;
  const travel = 6.2 * k;
  const crossing = (3.05 * k - 0.94 * length) / travel;
  const open = keys([0, 0], [0.1, 1], [0.79, 1], [0.95, 0]);
  const ping = (u: number) => {
    const t = duration * u - crossing * run;
    return Math.max(0, 1 - Math.min(Math.abs(t), Math.abs(t - gap)) / 0.19) ** 2;
  };
  const phase = fx.rand.angle();

  // Short wavelets catch the reflection to either side of the floating timing line.
  for (let i = 0; i < Math.round(flecks * fx.intensity); i++) {
    const x = fx.rand.range(-2.75, 2.75) * k;
    const y = fx.rand.range(-0.94, 0.94) * reach;
    const w = fx.rand.range(0.11, 0.36) * k;
    const offset = fx.rand.angle();
    fx.ribbon({ name: 'water', space: 'ground', segments: 6, dur: duration * 0.95,
      alpha: fx.look.solid > 0 ? 1 : fade(0.08, 0.18),
      path: (s, u) => [x + (2 * s - 1) * w + (calm ? 0 : 0.18 * k * Math.sin(offset + 5 * u)),
        y + 0.034 * k * Math.sin(s * 6 + offset)],
      width: u => open(u) * k * (0.087 + 0.035 * Math.sin(offset + (calm ? 0 : 9 * u))),
      taper: s => Math.sin(Math.PI * s), color: i % 3 ? 'secondary' : 'primary', glow: 0.13 });
  }

  fx.shape(timingStripe, { name: 'line', space: 'ground',
    size: [u => beam * k * open(u) * (1 + (calm ? 0 : 0.45 * ping(u))), u => (reach / 0.9) * ease.out(open(u))],
    color: 'secondary', color2: 'primary', color3: 'core', glow: 0.45,
    p: { cells: 2 * Math.round(reach / (beam * k * 0.52)), pulse: ping } });
  for (const side of [-1, 1]) {
    const buoy = (u: number) => buoys * k * open(u) * (1 + (calm ? 0 : 0.24 * ping(u)));
    const pos = (u: number) => [0, side * reach * ease.out(open(u))] as const;
    fx.shape(ring, { name: 'ripples', space: 'ground', pos,
      size: u => 1.25 * buoy(u) * (1.75 + 0.15 * Math.sin(phase + (calm ? 0 : 9 * u))),
      p: { radius: 0.64, width: 0.072 }, color: 'primary', color2: 'secondary', glow: 0.28 });
    fx.shape(disc, { name: 'buoys', space: 'ground', pos, size: u => 1.4 * buoy(u),
      color: 'accent', color2: 'core', p: { radius: 0.65, hole: -0.1 }, glow: 0.3 });
  }

  for (const side of [1, -1]) {
    const at = side > 0 ? 0 : gap;
    const hit = at + crossing * run;
    const y = side * lane;
    const sway = fx.rand.range(-0.08, 0.08) * k;
    const x = (u: number) => (u - crossing) * travel * (calm ? 0.46 : 1) - 0.94 * length;
    const track = (u: number) => y + (calm ? 0 : sway * Math.sin((u - crossing) * 7));
    const show = fade(0.13, 0.16);
    const size = (u: number) => length * ease.out(show(u));
    const behind = (u: number) => Math.min((calm ? 0.65 : 1) * wake * k, u * travel * 0.93)
      * ease.out(fade(0, 0.22)(u));
    const drift = fx.rand.angle();
    const paint = side > 0 ? 'accent' : 'primary';

    // The fan opens from the bow shoulders, not a fixed point in the water.
    for (const bank of [-1, 1]) {
      fx.ribbon({ name: 'wake', at, dur: run, space: 'ground', segments: 30,
        path: (s, u) => {
          const f = 1 - s;
          const d = behind(u) * f;
          const chop = Math.sin(23 * f + drift - (calm ? 0 : 17 * u));
          return [x(u) + 0.39 * size(u) - d,
            track(u - d / travel) + bank * (size(u) * 0.22 + d * spread + 0.034 * k * f * chop)];
        },
        width: u => 0.26 * size(u), taper: s => Math.sqrt(s) * (1 + 0.31 * Math.sin(31 * s + drift)),
        color: ['secondary', 'primary', 'core', 'primary'], glow: 0.4 });
    }
    fx.ribbon({ name: 'wake', at, dur: run, space: 'ground', segments: 25,
      path: (s, u) => [x(u) - 0.7 * size(u) - (1 - s) * behind(u) * 0.74,
        track(u) + k * 0.035 * Math.sin(21 * s + drift - (calm ? 0 : 23 * u))],
      width: u => 0.34 * size(u), taper: s => Math.sqrt(s) * (0.7 + 0.29 * Math.cos(s * 39)),
      color: ['secondary', 'primary', 'core'], glow: 0.24 });

    fx.shape(ring, { name: 'ripples', at: hit, dur: 0.49, space: 'ground', pos: [0, y],
      size: (calm ? 0.96 : 1.52) * k, p: { radius: ramp(0.09, 0.68, ease.outCubic), width: ramp(0.13, 0.008) },
      color: paint, color2: 'core', glow: 0.7, alpha: fade(0.06, 0.55) });
    fx.shape(raceBoat, { name: side > 0 ? 'leader' : 'chaser', at, dur: run, space: 'ground',
      pos: u => [x(u), track(u)], size: [u => 1.2 * size(u), u => 0.588 * size(u)],
      color: paint, color2: side > 0 ? 'secondary' : 'accent', color3: 'core', glow: 0 });
    fx.signal(side > 0 ? 'leaderCrossed' : 'chaserCrossed', hit);
    fx.sound('hit', { at: hit, volume: 0.32, pitch: side > 0 ? 1.35 : 1.65 });
  }
}

export default defineEffect({
  id: 'water.checkpoint-boats', title: 'Boats crossing a glowing checkpoint line', category: 'water',
  use: 'Place at the middle of a water race checkpoint and aim along the course as two speedboats cross in succession.',
  find: {
    en: ['boats crossing glowing checkpoint line', 'speedboat race', 'boat wakes', 'regatta finish line', 'water race buoys', 'powerboat checkpoint'],
    zh: ['快艇穿过发光检查线', '赛艇冲线', '水上竞速', '快艇尾浪', '终点浮标'],
  },
  events: ['checkpoint'], timing: 'once', duration, extent: 3.85, extentMax: 4.35,
  kind: 'trail', objects: ['leader', 'chaser', 'buoys'], elemental: true,
  params: {
    hull: { default: 0.85, min: 0.65, max: 1.04, about: 'Half the length of each powerboat in units.' },
    spacing: { default: 1.12, min: 0.92, max: 1.55, about: 'Distance from each racing lane to the course centre.' },
    gap: { default: 0.32, min: 0.08, max: 0.49, about: 'Seconds separating the boats at the line.' },
    wake: { default: 2.65, min: 1.65, max: 3.3, about: 'Length of the two trailing wave crests in units.' },
    spread: { default: 0.25, min: 0.14, max: 0.32, about: 'How far each wake opens per unit behind the bow.' },
    beam: { default: 0.34, min: 0.22, max: 0.52, about: 'Half-width of the timing stripe including its glow.' },
    buoys: { default: 0.31, min: 0.21, max: 0.45, about: 'Radius of the floating lights at the ends of the line.' },
    flecks: { default: 21, min: 8, max: 32, about: 'Number of short reflections on the water.' },
  },
  variants: {
    photoFinish: { about: 'Two large boats race almost neck and neck through a wide gold line.',
      params: { gap: 0.08, beam: 0.51, hull: 1, spacing: 1.33 }, parts: { line: { colors: '#ffbf28' } } },
    sprint: { about: 'Small fast craft skim through a narrow course with long foamy wakes.',
      speed: 1.32, params: { hull: 0.66, wake: 3.3, spread: 0.16, spacing: 0.93, flecks: 30 } },
    lagoon: { about: 'A leisurely pass through widely spaced turquoise lights with short wakes.',
      speed: 0.8, colors: ['#28dfcd', '#1261ac', '#ff743b', '#eeffff'],
      params: { spacing: 1.5, wake: 1.8, gap: 0.47, buoys: 0.42, flecks: 12 } },
  },
  build, reduced: build,
});
