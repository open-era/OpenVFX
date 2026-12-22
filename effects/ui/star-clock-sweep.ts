import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { disc } from '../../shapes/basic.ts';
import { jeweledHand, minuteTrack, starHours, windingLight } from '../../shapes/star-clock-sweep.ts';

function build(fx: Fx) {
  const { radius, count, starSize, weight, rim, sweepTime, linger, hub } = fx.p as Record<
    'radius' | 'count' | 'starSize' | 'weight' | 'rim' | 'sweepTime' | 'linger' | 'hub', number>;
  const hours = Math.round(count);
  const phase = fx.rand.range(0, TAU);
  const shine = fx.rand.range(0, Math.PI);
  const reach = radius * Math.sqrt(fx.intensity);
  const open = keys([0, 0], [0.08, 1], [0.84, 1], [0.967, 0], [1, 0]);
  const size = (u: number) => reach * (u < 0.08 ? ease.outCubic(open(u)) : ease.smooth(open(u)));
  const progress = (u: number) => Math.max(0, (u - 0.075) / sweepTime);
  const angle = (u: number) => fx.reduced ? 0 : TAU * Math.min(1, progress(u));

  // Upright horological stack: extruded dial housing, winding wake, solid hand, star ring, and domed pivot jewel.
  for (const z of [-0.1, -0.05, 0]) {
    fx.shape(minuteTrack, {
      name: 'dial', size, pos: [0, 0, z], facing: 'upright',
      color: 'secondary', color2: 'primary', color3: 'accent', glow: z === 0 ? 0.05 : 0,
      p: { count: hours, rim, shine },
    });
  }
  fx.shape(windingLight, {
    name: 'wake', size, pos: [0, 0, 0.035], facing: 'upright',
    color: 'accent', color2: 'core', glow: 0.4,
    p: { sweep: progress, wake: linger * 1.25 },
  });
  for (const z of [0.06, 0.09]) {
    fx.shape(jeweledHand, {
      name: 'hand', size, pos: [0, 0, z], facing: 'upright',
      color: 'primary', color2: 'accent', color3: 'core', glow: z === 0.09 ? 0.12 : 0,
      p: { angle, weight },
    });
  }
  fx.shape(starHours, {
    name: 'stars', size: u => size(u) * 1.2, pos: [0, 0, 0.12], facing: 'upright',
    color: 'secondary', color2: 'primary', color3: 'core', glow: 0.46,
    p: { count: hours, radius: starSize, phase, sweep: progress, linger, flash: fx.reduced ? 0.12 : 1 },
  });
  fx.shape(disc, {
    name: 'pivot', size: u => size(u) * hub * 1.3, pos: [0, 0, 0.15], facing: 'upright',
    color: 'secondary', color2: 'accent', glow: 0.1,
    p: { radius: 0.68, hole: -0.1, bloom: 0 },
  });
  fx.shape(disc, {
    name: 'pivot', size: u => size(u) * hub * 0.73, pos: [0, 0, 0.18], facing: 'upright',
    color: 'primary', color2: 'core', glow: 0.35,
    p: { radius: 0.6, hole: -0.1, bloom: 0.35 },
  });
  for (let i = 1; i <= hours; i++) {
    const at = (0.075 + sweepTime * i / hours) * fx.duration;
    fx.sound('sparkle', { at, pitch: 0.84 + 0.7 * i / hours, volume: i === hours ? 0.3 : 0.09 });
  }
}

export default defineEffect({
  id: 'ui.star-clock-sweep', title: 'Star clock sweep', category: 'ui',
  use: 'Centre on a timer or reward badge to light a tiny star at each hour as the hand sweeps back to twelve.',
  find: {
    en: ['clock hand brightening tiny stars', 'stars light up one by one', 'clockwise star timer', 'sparkling hour markers', 'celestial clock hand'],
    zh: ['时钟指针依次点亮小星星', '星光钟盘', '顺时针倒计时', '星星刻度', '指针扫过星星'],
  },
  events: ['ui.ready', 'reward.big'], timing: 'once', duration: 3,
  extent: 1.9, extentMax: 2.5, kind: 'sweep', objects: ['dial', 'hand', 'pivot'],
  params: {
    radius: { default: 1.9, min: 1.2, max: 2.5, about: 'Half-size of the clock including the star tips.' },
    count: { default: 12, min: 6, max: 16, about: 'Number of star stations in one turn.' },
    starSize: { default: 0.108, min: 0.074, max: 0.132, about: 'Length of the star points relative to the face.' },
    weight: { default: 0.056, min: 0.035, max: 0.081, about: 'Width of the hand and its counterweight.' },
    rim: { default: 0.042, min: 0.023, max: 0.064, about: 'Width of the polished ring under the stars.' },
    sweepTime: { default: 0.7, min: 0.48, max: 0.76, about: 'Fraction of the play the hand takes for one revolution.' },
    linger: { default: 0.15, min: 0.08, max: 0.32, about: 'Fraction of a turn each star shines at extra brightness.' },
    hub: { default: 0.133, min: 0.09, max: 0.17, about: 'Size of the central jewel relative to the dial.' },
  },
  variants: {
    pocketWatch: { about: 'A small gold watch with a broad rim and six large stars.', scale: 0.76,
      colors: ['#ffbf43', '#a44c27', '#ffeb99'], params: { count: 6, starSize: 0.13, rim: 0.062, weight: 0.076 } },
    nightSky: { about: 'A slow blue sweep across a dense ring of lingering starlight.', speed: 0.72,
      colors: ['#80ddff', '#5b53ca', '#df9aff'], params: { count: 16, linger: 0.3, weight: 0.038, rim: 0.024 } },
    quickCharge: { about: 'A quick bare pointer lights eight stars around a charging skill.', speed: 1.45,
      parts: { dial: { off: true } }, params: { count: 8, sweepTime: 0.56, hub: 0.16, linger: 0.1 } },
  },
  build, reduced: build,
});
