import { defineEffect, fade } from '../../core/index.ts';
import type { Vec2, Vec3 } from '../../core/types.ts';

// Control points in pen order. A stroke can carry on through several cubics.
const strokes: { begin: number; span: number; weight: number; knots: Vec2[] }[] = [
  { begin: 0, span: .23, weight: 1, knots: [
    [-1.83, .71], [-1.78, 1.32], [-.86, 1.56], [-1.02, .98],
    [-1.13, .55], [-1.58, -.77], [-1.62, -.92],
  ] },
  { begin: .24, span: .16, weight: .82, knots: [
    [-1.95, -.04], [-1.39, .22], [-.55, .03], [.35, .37],
  ] },
  { begin: .41, span: .36, weight: 1, knots: [
    [.34, 1.38], [.15, 1.04], [-.18, .04], [-.34, -.58],
    [-.54, -1.38], [.44, -.5], [.81, .18],
    [.5, -.65], [.35, -1.39], [1.81, -.14],
  ] },
  { begin: .79, span: .05, weight: 1.12, knots: [
    [.96, .78], [1.16, .9], [1.1, .59], [.94, .68],
  ] },
  { begin: .85, span: .15, weight: .6, knots: [
    [1.93, -.89], [.6, -1.29], [-.81, -1.06], [-1.85, -1.56],
  ] },
];

const unit = (v: number) => Math.max(0, Math.min(1, v));
function pen(knots: Vec2[], s: number): Vec2 {
  const n = (knots.length - 1) / 3;
  const i = Math.min(n - 1, Math.floor(unit(s) * n));
  const t = unit(s) * n - i, q = 1 - t;
  const a = knots[3 * i]!, b = knots[3 * i + 1]!, c = knots[3 * i + 2]!, d = knots[3 * i + 3]!;
  const axis = (k: 0 | 1) => q ** 3 * a[k] + 3 * q * t * (q * b[k] + t * c[k]) + t ** 3 * d[k];
  return [axis(0), axis(1)];
}

export default defineEffect({
  id: 'smoke.skywriting', title: 'Smoke writing in air', category: 'smoke',
  use: 'Place above a greeting or arrival to write a looping “Hi” in smoke that unravels into the air.',
  find: {
    en: ['smoke writing in air', 'skywriting', 'handwritten smoke letters', 'vapour trail greeting', 'smoky cursive hi', 'contrail message'],
    zh: ['烟雾写字', '空中写字', '天空烟字', '烟雾问候', '飞机拉烟写字'],
  },
  events: ['ui.confirm'], timing: 'once', duration: 3.2, extent: 2.5, extentMax: 3.25,
  kind: 'trace', objects: [], elemental: true,
  params: {
    span: { default: 1, min: .8, max: 1.25, about: 'Horizontal stretch of the hand lettering.' },
    width: { default: .25, min: .17, max: .33, about: 'Thickness of a fresh downstroke in units.' },
    pace: { default: 1.42, min: .88, max: 1.84, about: 'Seconds to write the greeting and its flourish.' },
    curl: { default: .17, min: .05, max: .3, about: 'Size of the eddies that pull the old strokes apart.' },
    count: { default: 38, min: 18, max: 56, about: 'Number of smoke tufts shed by the pen.' },
    buoyancy: { default: 1.5, min: .4, max: 2.6, about: 'Upward acceleration of the loose vapour.' },
    slant: { default: .04, min: -.14, max: .24, about: 'Sideways lean of the letters per unit of height.' },
  },
  variants: {
    whisper: { about: 'Thin, slow strokes for a quiet greeting.', params: { width: .17, pace: 1.8, count: 21, curl: .08 }, speed: .85 },
    airshow: { about: 'A broad, dense contrail for a flypast.', params: { span: 1.24, width: .32, count: 55, pace: 1.1 }, colors: ['#e4f4ff', '#6582a5', '#adcfe8'] },
    genie: { about: 'A slanted violet message that curls away quickly.', params: { slant: .22, buoyancy: 2.5, curl: .29 }, colors: ['#bd94ff', '#6948ac', '#ffd996'], speed: 1.23 },
  },
  build(fx) {
    const { span, width, pace, curl, count, buoyancy, slant } = fx.p as Record<
      'span' | 'width' | 'pace' | 'curl' | 'count' | 'buoyancy' | 'slant', number>;
    const calm = fx.reduced, flat = fx.look.solid > 0;
    const writing = calm ? pace * .26 : pace;
    const pressure = width * Math.sqrt(fx.intensity);
    const flow = curl * (calm ? .16 : 1);
    const lean = slant + fx.rand.range(-.045, .045);
    for (const { begin, span: fraction, weight, knots } of strokes) {
      const phase = fx.rand.angle();
      const start = begin * writing;
      const time = fraction * writing;
      const end = 2.78 + .26 * begin;
      const dur = end - start;
      const w = pressure * weight;
      const head = (u: number) => unit(u * dur / time);
      const dissolve = (u: number) => unit(1 - (1 - u) * dur / .86);
      const track = (s: number, u: number, ridge: number): Vec3 => {
        const [x, y] = pen(knots, s);
        const age = unit((u * dur - time * s) / dur);
        const roll = phase + s * fraction * 94 + age * (calm ? .3 : 3);
        const drift = flow * (.1 + .22 * age + 1.35 * dissolve(u) ** 2);
        const offset = ridge * w * (1 - dissolve(u) ** 1.5);
        // The smoke is written in space: each stroke undulates toward and away from the viewer,
        // and the three ridges wind around its centreline like a twisting rope of vapour.
        const depthWave = .30 * Math.sin(s * fraction * 38 + phase * 1.7) + .10 * Math.sin(phase * 2.3);
        const z = depthWave + drift * .75 * Math.sin(roll * .69 + 1.4) + offset * .58 * Math.sin(roll + .3);
        return [span * x + lean * y + drift * Math.cos(roll * .69) + offset * .13 * Math.cos(roll),
          y + drift * Math.sin(roll) + offset * (.19 + .1 * Math.sin(roll * 1.8)),
          z];
      };
      // Low shadow, rolling body and a thin edge of sunlit vapour.
      for (const ridge of [-1, 0, 1]) {
        const scale = ridge < 0 ? 1.23 : ridge === 0 ? .92 : .49;
        fx.ribbon({
          name: ridge < 0 ? 'haze' : ridge === 0 ? 'letters' : 'silverLining',
          at: start, dur, head, tail: u => unit((dissolve(u) - .32) / .55) ** 2,
          segments: Math.ceil(5 + 78 * fraction),
          path: (s, u) => track(s, u, ridge),
          width: u => w * scale * (1 + .24 * u) * (1 - dissolve(u) ** 1.5),
          taper: s => (.83 + .16 * Math.sin(phase + 123 * fraction * s) + .09 * Math.cos(phase + 210 * fraction * s))
            * (.36 + .64 * unit(Math.min(s, 1 - s) * 24)),
          color: ridge < 0 ? 'secondary' : ridge === 0 ? 'primary' : 'accent', material: 'smoke',
          alpha: flat ? 1 : u => (ridge < 0 ? .48 : ridge === 0 ? .88 : .65) * (1 - dissolve(u)), glow: 0,
        });
      }
      if (!flat) {
        fx.ribbon({
          name: 'haze', at: start, dur, head, segments: Math.ceil(4 + 56 * fraction),
          path: (s, u) => track(s, u, 1.7 + .65 * Math.sin(s * fraction * 60 + phase)),
          width: u => w * (1.8 + 2.2 * u) * (1 - dissolve(u) ** 3),
          taper: s => (.72 + .24 * Math.sin(phase + 119 * fraction * s)) * unit(Math.min(s, 1 - s) * 12),
          color: ['secondary', 'primary', 'accent'], material: 'smoke', alpha: u => .29 * (1 - dissolve(u)), glow: 0,
        });
      }
      const tufts = Math.max(1, Math.round(count * fraction));
      for (let i = 0; i < tufts; i++) {
        const s = (i + fx.rand.range(.1, .9)) / tufts;
        const at = start + time * s + (i % 3 === 1 ? .56 * (dur - time * s) : 0);
        const life = Math.min(1.38, 3.08 - at);
        const [bx, by, bz] = track(s, (at - start) / dur, 0);
        fx.sprites({
          name: 'wisps', at, from: { shape: 'point', at: [bx, by] },
          count: 2 * fx.intensity, sprite: 'puff', life: [.65 * life, life], speed: [.05, .42], drag: 1.6,
          gravity: -buoyancy * (calm ? .2 : 1), spin: [-1.4, 1.4],
          size: [w * .7, w * (flat ? 1.14 : 1.96) * Math.min(1, .25 / width)],
          sizeOver: u => .6 + 1.22 * u, alpha: flat ? .34 : .68, alphaOver: fade(.16, .72),
          depthOffset: p => bz + (p.r[3] - .5) * w * (1.2 + 2.6 * p.u)
            + flow * 1.5 * p.u * Math.sin(p.r[0] * 6.283 + p.u * 2.4),
          color: ['secondary', 'primary', 'accent'], material: 'smoke', glow: 0,
        });
      }
    }
    fx.sound('whoosh', { volume: .32, pitch: .83 });
  },
});
