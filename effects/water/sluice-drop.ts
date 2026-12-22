import { defineEffect, ease, fall } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { sluiceBlade, sluiceFrame, sluiceRun } from '../../shapes/sluice-drop.ts';

const duration = 2.4;
const unit = (n: number) => Math.min(1, Math.max(0, n));

function build(calm: boolean) {
  return (fx: Fx) => {
    const { span, rail, descent, gap, reach, current, chop, spray } = fx.p as Record<
      'span' | 'rail' | 'descent' | 'gap' | 'reach' | 'current' | 'chop' | 'spray', number>;
    const phase = fx.rand.range(0, 6.28);
    const k = 2 * Math.sqrt(fx.intensity);
    const start = 0.29;
    const seat = start + descent;
    const travel = (u: number) => unit((duration * u - start) / descent);
    const lip = (u: number) => 0.22 - (0.42 - gap * 0.18) * ease.smooth(travel(u));
    const flow = (u: number) => 1 - (1 - gap) * ease.smooth(travel(u - 0.047));
    // Integrate the closing stroke: the streaks coast to a crawl without ever reversing.
    const distance = (u: number) => {
      const t = duration * u;
      const r = travel(u);
      const lost = descent * r ** 3 * (1 - r * 0.5) + Math.max(0, t - seat);
      return phase + (t - (1 - gap) * lost) * current * (calm ? 0.24 : 1);
    };
    const size = (u: number) => k * (1 - ease.smooth(unit((u - 0.79) / 0.19)));
    const width = (u: number) => size(u) * span;
    const flat = fx.look.solid > 0;
    fx.shape(sluiceRun, {
      name: 'outflow', size: [width, size], dur: duration,
      color: flat ? 'accent' : 'primary', color2: flat ? 'core' : 'secondary', color3: 'core',
      p: { lip, flow, travel: distance, chop: chop * (calm ? 0.35 : 1), reach, phase },
    });
    fx.shape(sluiceBlade, {
      name: 'shutter', size: [width, size], dur: duration,
      color: 'secondary', color2: 'accent', color3: 'core', p: { lip },
    });
    fx.shape(sluiceFrame, {
      name: 'guides', size: [width, size], dur: duration,
      color: 'secondary', color2: 'primary', color3: 'core', p: { rail },
    });
    // Whitewater peels off the broad tongue, then one short spit escapes the sill.
    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'spray', sprite: 'mote', at: 0.03, count: Math.ceil(spray * fx.intensity),
        emit: start + descent * 0.42, life: [0.19, 0.38],
        from: { shape: 'line', from: [side * 0.42 * span * k, -(0.17 + reach * 0.93) * k],
          to: [side * 0.59 * span * k, -(0.17 + reach * 0.83) * k] },
        dir: side > 0 ? 0.76 : Math.PI - 0.76, spread: 0.48,
        speed: [0.56 * k, (calm ? 0.65 : 1.1) * k], gravity: 3.4 * k,
        size: [0.025 * k, 0.05 * k], sizeOver: fall(0.27), color: ['core', flat ? 'accent' : 'primary'],
      });
    }
    fx.sprites({
      name: 'spray', sprite: 'mote', at: seat - 0.08, count: Math.ceil(spray * 0.65 * fx.intensity),
      emit: 0.1, life: [0.14, 0.31], from: { shape: 'line', from: [-0.18 * span * k, -0.22 * k], to: [0.18 * span * k, -0.22 * k] },
      dir: Math.PI / 2, spread: 1.5, speed: [0.29 * k, (calm ? 0.4 : 0.75) * k], gravity: 4.4 * k,
      size: [0.021 * k, 0.037 * k], sizeOver: fall(0.24), color: flat ? ['core', 'accent'] : ['core', 'primary', 'secondary'],
    });
    fx.sound('rain', { volume: 0.45, pitch: 0.82 });
    fx.sound('heavy', { at: seat, volume: 0.53, pitch: 0.79 });
    fx.feel({ at: seat, shake: 0.09 });
    fx.signal('seated', seat);
  };
}

export default defineEffect({
  id: 'water.sluice-drop',
  title: 'Sluice gate closing',
  category: 'water',
  use: 'Place at the center of a canal gate when its shutter drops and a fast spill dwindles to a trickle.',
  find: {
    en: ['water gate dropping slowing flow', 'sluice gate closing', 'lower floodgate', 'dam cutting off water', 'canal flow slows to a trickle'],
    zh: ['水闸落下水流减缓', '关闭泄洪闸', '闸门下落', '渠道限流', '水流变细'],
  },
  events: ['water.splash'],
  timing: 'once', duration, extent: 2.1, extentMax: 2.6,
  elemental: true, kind: 'liquid', objects: ['shutter', 'guides'],
  params: {
    span: { default: 1.06, min: 0.68, max: 1.32, about: 'Width of the gate and its downstream channel.' },
    rail: { default: 0.108, min: 0.076, max: 0.149, about: 'Thickness of the paired metal guides.' },
    descent: { default: 0.93, min: 0.51, max: 1.24, about: 'Seconds for the gate to slide down its guides.' },
    gap: { default: 0.17, min: 0.05, max: 0.48, about: 'Fraction of the current left running below the lowered blade.' },
    reach: { default: 0.59, min: 0.36, max: 0.69, about: 'Length of the whitewater fan before the gate drops.' },
    current: { default: 15, min: 7, max: 24, about: 'Speed of the streaks in freely running water.' },
    chop: { default: 1, min: 0.35, max: 1.55, about: 'Height of the little waves along the foam line.' },
    spray: { default: 19, min: 7, max: 36, about: 'Droplets thrown from each shoulder of the spill.' },
  },
  variants: {
    emergency: { about: 'A wide red barrier slams nearly shut with a kick of spray.', params: { span: 1.28, descent: 0.52, gap: 0.06, spray: 34 }, parts: { shutter: { colors: ['#ee5c32', '#782944', '#ffbb46'] } } },
    millrace: { about: 'A narrow mill gate leaves a steady stream to drive the wheel.', params: { span: 0.72, rail: 0.142, gap: 0.46, reach: 0.66, chop: 0.52 }, colors: ['#58c6bb', '#23455a', '#c08547'] },
    seep: { about: 'A slow descent leaves a silver thread of water close to the sill.', params: { descent: 1.23, gap: 0.05, reach: 0.38, current: 8, spray: 8 }, colors: ['#93c5fb', '#334480', '#afb8cf'] },
    glowTrickle: { about: 'A thin luminous thread slows to a few bright drops with the gate hidden.', speed: 0.74, scale: 0.76, glow: 2.5, colors: ['#7ff5ff', '#146b8f', '#ffffff'], params: { span: 0.68, descent: 1.24, gap: 0.05, reach: 0.36, current: 7, chop: 0.35, spray: 13 }, parts: { shutter: { off: true }, guides: { off: true } } },
    dockFoam: { about: 'Pale foam churns and gathers around a damp dock gate as it sinks slowly to the sill.', intensity: 1.28, density: 1.6, particleSize: 1.6, colors: ['#e6f4f7', '#5f8f9c', '#ffffff'], params: { span: 1.26, rail: 0.132, descent: 1.24, gap: 0.06, reach: 0.69, current: 9, chop: 1.5, spray: 36 }, parts: { shutter: { colors: ['#5c655c', '#2b3a37', '#aebaa9'] }, guides: { colors: ['#6b6252', '#37322a', '#c4b89c'] } } },
  },
  build: build(false),
  reduced: build(true),
});
