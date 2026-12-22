import { defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { rollingCase } from '../../shapes/rolling-case.ts';

const duration = 0.92;
const clamp = (v: number): number => Math.max(0, Math.min(1, v));

function roll(fx: Fx, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const radius = p.caseSize! * k;
  const run = p.travel! * k;
  const count = calm ? 2 : Math.max(1, Math.round(p.count! * k));
  const lag = calm ? 0.025 : p.persistence!;
  const phase = fx.rand.next() * Math.PI * 2;
  const travelTime = 0.76;
  const progress = (u: number) => clamp(u / travelTime);
  const x = (u: number) => run * (calm ? 0.12 : (ease.out(progress(u)) + progress(u) - 1) * 0.5);
  const y = (u: number) => calm ? 0 : radius * 0.044 * Math.sin(phase + 14 * u) * (1 - progress(u));
  const lean = (u: number) => -p.tilt! * (calm ? 0.45 : 0.25 + 0.75 * Math.sin(Math.PI * progress(u)));
  const open = (u: number) => ease.out(clamp(u / 0.12)) * ease.smooth(clamp((0.96 - u) / 0.21));

  // Each speed line spans two samples of the same wheel path, trailing back in Z with the afterimage cascade.
  for (let i = 0; i < 3; i++) {
    const lane = (i - 1) * 0.365 + 0.09 * (fx.rand.next() - 0.5) - 0.17;
    const length = lag * (1.05 + fx.rand.next() * 0.52);
    const laneZ = (i - 1) * 0.24 * radius;
    fx.ribbon({
      name: 'slipstream', dur: duration * travelTime,
      path: (s, u) => {
        const t = u * travelTime - (1 - s) * length;
        const z = (0.26 - 1.08 * (1 - s)) * radius + laneZ;
        return [calm ? x(t) - radius * (1 - s) * 1.72 : x(t), y(t) + lane * radius, z];
      },
      width: u => radius * p.streakWidth! * open(u * travelTime) * (calm ? 0.6 : 1) * (1 - u ** 4),
      taper: s => Math.sin(Math.PI * s) ** 0.55,
      color: ['secondary', i === 1 ? 'accent' : 'primary', 'core'], glow: 0.32,
    });
  }

  // Sample the suitcase at successively older times, fanned backward in Z as upright 3D echoes.
  for (let i = count; i >= 0; i--) {
    const fraction = i / count;
    const delay = fraction * lag;
    const visibility = (u: number) => ease.out(clamp((u - delay) / 0.12)) * ease.smooth(clamp((0.97 - fraction * 0.18 - u) / 0.27));
    const strength = i === 0 ? 1 : 0.85 - 0.43 * fraction;
    const zOff = (0.26 - 1.15 * fraction) * radius;
    fx.shape(rollingCase, {
      name: i === 0 ? 'suitcase' : 'afterimages', dur: duration,
      pos: u => [x(u - delay) - (calm ? radius * fraction * 1.25 : 0), y(u - delay), zOff],
      facing: 'upright',
      rot: u => lean(u - delay),
      size: u => radius * (1 - 0.14 * fraction) * visibility(u),
      alpha: fx.look.solid > 0 ? 1 : strength,
      color: i === 0 ? 'primary' : 'secondary', color2: i === 0 ? 'secondary' : 'primary', color3: 'accent',
      glow: i === 0 ? 0.04 : 0.22,
      p: { rim: i === 0 ? 1 : 0.21 - 0.088 * fraction, handle: p.handle! },
    });
  }
  fx.sound('whoosh');
}

export default defineEffect({
  id: 'trail.luggage-afterimages',
  title: 'Luggage motion afterimages',
  category: 'trail', kind: 'echo', objects: ['suitcase'],
  use: 'Place midway along a quick baggage transfer and point toward the destination for a rolling suitcase with trailing ghost copies.',
  find: {
    en: ['luggage motion afterimages', 'suitcase speed trail', 'rolling baggage blur', 'carry-on ghost copies'],
    zh: ['行李箱运动残影', '拉杆箱拖影', '旅行箱速度线', '行李移动模糊'],
  },
  events: ['pickup.item'], timing: 'once', duration, extent: 2.25, extentMax: 3,
  params: {
    count: { default: 3, min: 2, max: 5, about: 'Number of trailing suitcase outlines.' },
    caseSize: { default: 1.06, min: 0.76, max: 1.32, about: 'Half-size of the rolling luggage including its wheels and grip.' },
    travel: { default: 3, min: 2.1, max: 4, about: 'Distance covered by the case in one pass.' },
    persistence: { default: 0.32, min: 0.2, max: 0.43, about: 'Fraction of the play held in the trail of earlier poses.' },
    tilt: { default: 0.29, min: 0.06, max: 0.54, about: 'Forward lean of the handle at full speed in radians.' },
    handle: { default: 0.39, min: 0.19, max: 0.5, about: 'Extension of the telescoping grip above the shell.' },
    streakWidth: { default: 0.065, min: 0.032, max: 0.135, about: 'Thickness of the speed lines linking the afterimages.' },
  },
  variants: {
    express: { about: 'A fast airport dash with a long train of amber outlines.', speed: 1.3, colors: ['#ffa533', '#c7463d', '#fff2ae'], params: { travel: 3.85, count: 5, persistence: 0.42, tilt: 0.49 } },
    carryOn: { about: 'A compact cabin bag makes a short hop with two close echoes.', params: { caseSize: 0.78, travel: 2.25, handle: 0.48, count: 2, persistence: 0.23 }, parts: { slipstream: { off: true } } },
    freight: { about: 'A heavy blue trunk glides upright with thick streaks on a baggage belt.', speed: 0.76, colors: ['#639afa', '#413189', '#76ffdd'], params: { caseSize: 1.29, tilt: 0.08, handle: 0.2, streakWidth: 0.128 } },
  },
  build(fx) { roll(fx, false); },
  reduced(fx) { roll(fx, true); },
});
