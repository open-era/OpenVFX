import { clamp01, defineEffect, fall, keys } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

type Controls = 'radius' | 'divisions' | 'needleWidth' | 'sweepTime' | 'travel' | 'count' | 'drift' | 'life' | 'sparkSize';
const duration = 1.5;
const angle = (s: number) => Math.PI / 2 + 1.83 * (1 - 2 * s);
const polar = (a: number, r: number): Vec2 => [Math.cos(a) * r, Math.sin(a) * r];
// Spatial staging: the gauge is a physical instrument face leaning back to face the elevated floor view
// (the 2.15 / 4.55 camera elevation), so its dial, ticks, wake, hand and hub sit on a fixed tilted plane in
// space with separate relief depths and sparks fanned in depth. The flat view projects the same x/y drawing
// as before.
const TILT = 2.15 / 4.55;
const FACE: Vec3 = [0, TILT, 1];

function build(calm: boolean) {
  return (fx: Fx<Controls>) => {
    const { radius, divisions, needleWidth, sweepTime, travel, count, drift, life, sparkSize } = fx.p as Record<Controls, number>;
    const weight = Math.sqrt(fx.intensity);
    const start = 0.09;
    const swing = calm ? 0.94 : sweepTime;
    const span = travel * (calm ? 0.19 : 1);
    const progress = (t: number) => {
      const x = clamp01((t - start) / swing);
      return travel - span * (1 - x * x * (3 - 2 * x));
    };
    const pointer = (u: number) => angle(progress(duration * u));
    const show = keys([0, 0], [0.075, 1], [0.76, 1], [0.95, 0], [1, 0]);
    const flat = fx.look.solid > 0;
    const solid = () => 1;
    const shut = (u: number) => clamp01((0.95 - u) / 0.055);
    const ticks = Math.round(divisions) * 3;
    // Relief depths above the leaning dial face (negative behind it), proportional to the dial radius.
    const dialLift = -0.03 * radius;
    const tickLift = 0.012 * radius;
    const wakeLift = 0.052 * radius;
    const needleLift = 0.095 * radius;
    const lifted = (p: Vec2, lift: number): Vec3 => [p[0], p[1], -TILT * p[1] + lift];
    // Split the outer track at the warning sector, leaving a notch between the two metals.
    for (const [lo, hi, width, color] of [[0, 0.783, 0.038, 'secondary'], [0.8, 1, 0.074, 'accent']] as const) {
      fx.ribbon({ alpha: shut, name: 'dial', path: s => lifted(polar(angle(lo + (hi - lo) * s), radius), dialLift),
        width: u => width * radius * show(u), taper: solid, segments: 36, color, glow: 0.15 });
    }
    for (let i = 0; i <= ticks; i++) {
      const major = i % 3 === 0;
      const a = angle(i / ticks);
      fx.ribbon({ alpha: shut, name: 'ticks', segments: 2, path: s => lifted(polar(a, radius * (0.932 - s * (major ? 0.155 : 0.072))), tickLift),
        width: u => radius * (major ? 0.04 : 0.022) * show(u), taper: solid,
        color: i / ticks >= 0.8 ? 'accent' : major ? 'primary' : 'secondary', glow: 0.22 });
    }

    // Two hot filaments trace the actual recent angles, closing on the hand as it stops.
    for (const [r, delay, width, color] of [[0.743, 0.52, 0.052, 'primary'], [0.56, 0.31, 0.028, 'accent']] as const) {
      fx.ribbon({ alpha: shut, name: 'wake', segments: 22, color: ['secondary', color, 'core'], glow: 0.8,
        path: (s, u) => lifted(polar(angle(progress(u * duration - delay * life * (1 - s))), radius * r), wakeLift),
        width: u => width * radius * show(u) * weight, taper: s => s * (2 - s) });
    }

    // Each release samples the hand at its own birth time. The oldest flecks peel off
    // tangentially while the newest ones still form a bright seam from hub to tip.
    const fleck = sparkSize * (fx.look.theme.pixel > 0 ? 1 : flat ? 1.35 : 1.52);
    const releases = 24;
    const phase = fx.rand.range(0.15, 0.85);
    for (let i = 0; i < releases; i++) {
      const f = (i + phase) / releases;
      const at = start + swing * f;
      const a = angle(progress(at));
      const reach = fx.rand.range(0.63, 0.8);
      const velocity = drift * (calm ? 0.24 : 1) * fx.rand.range(0.66, 1);
      const from = polar(a, radius * (i % 3 === 0 ? 0.2 : 0.46));
      const to = polar(a, radius * reach);
      const mid: Vec2 = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
      const halfLen = Math.hypot(to[0] - from[0], to[1] - from[1]) / 2;
      fx.sprites({ name: 'sparks', at, count: count * fx.intensity / releases, sprite: 'spark',
        from: { shape: 'line', from, to },
        // Spatial cloud at the peeling point on the raised hand, fanning out over the dial face in depth.
        flight: {
          from3d: { shape: 'sphere', at: [mid[0], mid[1], -TILT * mid[1] + needleLift + 0.13 * radius],
            r: Math.min(0.17 * radius, halfLen * 0.72 + 0.02 * radius) },
          tilt: 0.42, dragZ: 2.6,
        },
        depthOffset: p => (0.1 + (p.r[3] - 0.3) * 0.42) * radius * (0.3 + 0.7 * p.u),
        dir: a + Math.PI / 2 + fx.rand.range(-0.32, 0.32), spread: 0.95,
        speed: [velocity * 0.34, velocity], drag: 3.8, gravity: calm ? 0.4 : 2.4,
        life: [life * 0.61, life], size: [fleck * 0.62, fleck], aspect: [1.55, 3.15],
        color: ['core', i % 3 ? 'accent' : 'primary', 'secondary'], sizeOver: fall(0.27), glow: 0.75 });
    }

    // A tapered two-tone hand and a short counterweight on the opposite side of the axle.
    for (const [base, tip, w, color] of [[-0.21, 0.03, 1.16, 'secondary'], [0, 0.92, 1, 'primary'], [0.1, 0.905, 0.42, 'core']] as const) {
      fx.ribbon({ alpha: shut, name: 'needle', segments: 4, path: (s, u) => lifted(polar(pointer(u), radius * (base + s * (tip - base))), needleLift),
        width: u => needleWidth * w * radius * show(u), taper: base < 0 ? solid : s => 1 - s * 0.88,
        color, glow: color === 'core' ? 0.7 : 0.18 });
    }
    for (const [size, color] of [[0.156, 'secondary'], [0.108, 'accent'], [0.054, 'core']] as const) {
      fx.shape(disc, { name: 'hub', pos: [0, 0, needleLift], facing: FACE, size: u => 1.4 * radius * size * show(u), color, color2: color, p: { hole: -0.1, radius: 0.57, bloom: 0.32 }, glow: 0.2 });
    }
    fx.shape(disc, { name: 'contact', pos: u => { const p = polar(pointer(u), radius * 0.743); return [p[0], p[1], -TILT * p[1] + needleLift] as Vec3; }, facing: FACE,
      size: u => radius * (flat ? 0.056 : 0.075) * weight * show(u), p: { hole: -0.1, radius: 0.57, bloom: 0.32 }, color: 'core', glow: 0.9 });
    fx.sound('sweep', { at: start, volume: 0.36, pitch: 1 / swing });
    fx.sound('hit', { at: start + swing, volume: 0.2, pitch: 1.65 });
  };
}

export default defineEffect({
  id: 'ui.gauge-needle-sparks', title: 'Gauge needle sparks', category: 'ui',
  use: 'Anchor at the dial pivot when a boost meter charges and sparks stream off the sweeping needle.',
  find: {
    en: ['sparks trailing along gauge needle', 'speedometer spark trail', 'tachometer redline sparks', 'boost dial sweep', 'sparking meter pointer'],
    zh: ['仪表盘指针火花拖尾', '转速表指针冒火花', '加速表扫动', '速度表指针火星', '仪表指针划过红区'],
  },
  events: ['ui.ready', 'ui.confirm'], timing: 'once', duration, elemental: true,
  extent: 2.22, extentMax: 3.05, center: [0, 0.58], kind: 'sweep', objects: ['dial', 'ticks', 'needle', 'hub'],
  params: {
    radius: { default: 1.96, min: 1.45, max: 2.55, about: 'Outer radius of the graduated dial.' },
    divisions: { default: 8, min: 5, max: 11, about: 'Major divisions, each split into three steps.' },
    needleWidth: { default: 0.106, min: 0.068, max: 0.16, about: 'Width of the needle base relative to the dial radius.' },
    sweepTime: { default: 0.8, min: 0.5, max: 0.94, about: 'Seconds spent sweeping to the final reading.' },
    travel: { default: 0.94, min: 0.51, max: 1, about: 'Final reading as a fraction of the dial.' },
    count: { default: 120, min: 48, max: 192, about: 'Number of sparks shed over the sweep.' },
    drift: { default: 1.9, min: 0.65, max: 3.1, about: 'Top launch speed of sparks peeling back from the hand.' },
    life: { default: 0.31, min: 0.18, max: 0.39, about: 'Seconds that the longest sparks survive, also setting the wake length.' },
    sparkSize: { default: 0.061, min: 0.041, max: 0.082, about: 'Half-width of the largest spark in the fan.' },
  },
  variants: {
    redline: { about: 'A fast amber sweep throws a dense shower into the red zone.', colors: ['#ff8026', '#ab2930', '#ffdf41', '#fff8cb'], params: { travel: 1, count: 180, sweepTime: 0.56, drift: 2.65 } },
    charge: { about: 'A wide ice-blue hand stops midway through a slow charge.', colors: ['#4adfff', '#465cdf', '#79ffc6'], params: { travel: 0.58, needleWidth: 0.15, sweepTime: 0.93, divisions: 6, life: 0.38 } },
    overlay: { about: 'A dense fan of long sparks traces the needle over an existing instrument.', objects: false, params: { count: 168, sparkSize: 0.076, life: 0.38, drift: 2.35, sweepTime: 0.91 } },
  },
  build: build(false), reduced: build(true),
});
