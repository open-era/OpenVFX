import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import { screwSpindle } from '../../shapes/screw-spindle.ts';

export default defineEffect({
  id: 'tech.screw-pulse',
  title: 'Turning screw pulse along a rod',
  category: 'tech',
  use: 'Centre on a powered lead screw to show a pulse running from the drive head to the tip along +x.',
  find: {
    en: ['turning screw pulsing along rod', 'rotating lead screw', 'threaded shaft power pulse', 'spiral travelling down a bolt'],
    zh: ['螺杆旋转脉冲', '沿丝杆传递的光波', '旋转螺纹轴', '螺栓螺旋光效'],
  },
  events: ['hit.light'], timing: 'once', duration: 2,
  extent: 2.35, extentMax: 3.05,
  kind: 'pathpulse', objects: ['rod'],
  params: {
    length: { default: 4.2, min: 3.3, max: 5.4, about: 'Overall length of the screw in units.' },
    gauge: { default: 0.38, min: 0.26, max: 0.48, about: 'Shank radius relative to the head.' },
    turns: { default: 4.5, min: 3, max: 6, about: 'Number of helical turns cut along the rod.' },
    spin: { default: 2.4, min: 1, max: 3.5, about: 'Revolutions of the drive during the stroke.' },
    width: { default: 0.116, min: 0.085, max: 0.16, about: 'Thickness of the thread crest relative to the head.' },
    swell: { default: 0.45, min: 0.18, max: 0.68, about: 'Extra radial lift at the passing pulse.' },
    counterflow: { default: 0, min: 0, max: 1, about: 'At half or above, reverse the drive and pulse; 0 runs towards the tip.' },
    span: { default: 0.22, min: 0.14, max: 0.35, about: 'Fraction of the shaft reached on either side of the pulse.' },
  },
  variants: {
    auger: { about: 'A slow gold auger with deep, widely spaced flights.', speed: 0.76, colors: ['#ffbf49', '#824322', '#ff7029'], params: { turns: 3, spin: 1.3, gauge: 0.31, width: 0.16, swell: 0.65 } },
    precision: { about: 'A long, fine blue machine screw carrying a tight pulse.', colors: ['#69ddff', '#3855aa', '#b2ffde'], params: { length: 5.25, turns: 6, span: 0.15, width: 0.09, swell: 0.23 } },
    unwind: { about: 'A short violet spindle sends a broad pulse back towards the head.', colors: ['#cf91ff', '#534597', '#ff69be'], params: { counterflow: 1, length: 3.4, turns: 3.6, span: 0.34, spin: 3.2 } },
  },
  build(fx) {
    const { length, gauge, turns, spin, width, swell, span, counterflow } = fx.p as Record<'length' | 'gauge' | 'turns' | 'spin' | 'width' | 'swell' | 'span' | 'counterflow', number>;
    const phase = fx.rand.angle();
    const unit = length / 6.36;
    const calm = fx.reduced;
    const open = keys([0, 0], [0.09, 1], [0.8, 1], [0.95, 0]);
    const scale = (u: number) => unit * ease.smooth(open(u));
    const clock = (u: number) => counterflow >= 0.5 ? 1 - u : u;
    const angle = (u: number) => phase + TAU * spin * (calm ? 0.09 : 1) * (clock(u) - 0.04 * Math.sin(TAU * clock(u)));
    const travel = (u: number) => calm ? 0.5 - 0.14 * Math.cos(TAU * u) : (clock(u) - 0.13) / 0.63;
    const shaftX = (s: number) => -1.94 + 4.61 * s;
    const weight = width * Math.pow(fx.intensity, 0.3);

    // Project a helical flight around +x. The far face runs behind the solid shaft;
    // each near half-turn enters at the drive and is trimmed at the pointed end.
    const coil = (s: number, u: number): [number, number, number] => {
      const a = TAU * turns * s - angle(u);
      const crest = ease.smooth(Math.max(0, 1 - Math.abs(s - travel(u)) / span));
      const runout = ease.smooth(Math.min(1, Math.min(s, 1 - s) * turns * 3));
      const radius = gauge * 0.86 + runout * (0.14 * gauge + 0.22 + swell * crest * (calm ? 0.33 : 1));
      const z = radius * Math.cos(a);
      const k = scale(u);
      return [k * (shaftX(s) - 0.075 * z), k * radius * Math.sin(a), k * z];
    };
    fx.ribbon({
      name: 'returnThread', segments: Math.ceil(turns * 24), taper: () => 1, head: open,
      path(s, u) { const [x, y] = coil(s, u); return [x, y]; },
      width: u => scale(u) * weight * 2, color: 'secondary', glow: 0,
    });
    fx.shape(screwSpindle, {
      name: 'rod', size: [u => 3.5 * scale(u), scale], color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { turn: angle, gauge, travel: u => shaftX(travel(u)) },
    });
    for (let j = -Math.ceil(spin) - 1; j <= Math.ceil(turns); j++) {
      const mid = (u: number) => (j + angle(u) / TAU) / turns;
      const half = 0.25 / turns;
      const active = (u: number) => mid(u) + half > 0 && mid(u) - half < 1;
      const head = (u: number) => active(u) ? open(u) : 0;
      const path = (v: number, u: number): [number, number] => {
        const lo = Math.min(1, Math.max(0, mid(u) - half));
        const hi = Math.max(0, Math.min(1, mid(u) + half));
        const [x, y] = coil(lo + v * (hi - lo), u);
        return [x, y];
      };
      const crest = (u: number) => ease.smooth(Math.max(0, 1 - Math.abs(mid(u) - travel(u)) / (span + half)));
      fx.ribbon({ name: 'thread', segments: 12, path, head, taper: () => 1,
        width: u => active(u) ? scale(u) * weight * (2 + crest(u)) : 0,
        color: ['primary', 'accent', 'accent', 'primary'], glow: 0 });
      fx.ribbon({ name: 'pulse', segments: 12, path, head, taper: s => Math.sin(Math.PI * s) ** 0.45,
        width: u => active(u) ? scale(u) * weight * 1.95 * crest(u) : 0,
        color: ['accent', 'core', 'core', 'accent'], glow: 0.35 });
    }
    fx.sim({
      name: 'pulse', init: () => null, step() {},
      draw(_, pen, t, io) {
        const u = t / fx.duration;
        const k = scale(u);
        const center = travel(u);
        if (k <= 0) return;
        const count = Math.round(12 * io.density * fx.intensity);
        for (let i = 0; i < count; i++) {
          const offset = (i + 0.5) * 2 / count - 1;
          const s = center + span * offset;
          if (s >= 0 && s <= 1) {
            const [x, y, z] = coil(s, u);
            if (z >= 0 || Math.abs(y) >= k * (gauge + weight)) {
              pen.mark({ x, y, z, sprite: 'flare', size: k * weight * 1.4 * (1 - Math.abs(offset)),
                color: 'core', glow: 0.6 });
            }
          }
        }
      },
    });
    fx.sound('hit', { at: 0.16, volume: 0.16, pitch: 1.24 });
    fx.sound('hit', { at: 1.53, volume: 0.22, pitch: 1.6 });
  },
});
