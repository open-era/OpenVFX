import { defineEffect, fall } from '../../core/index.ts';
import { packedSnow, rimeFern } from '../../shapes/growing-snowball.ts';

function smooth(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'ice.growing-snowball', title: 'Growing snowball leaving a frost trail', category: 'ice',
  use: 'Place at the start of a rolling snow hazard that gathers powder and lays a widening frost trail along +x.',
  find: {
    en: ['growing snowball leaving frost trail', 'rolling snowball', 'snowball gathering snow', 'icy snowball tracks', 'snow boulder'],
    zh: ['越滚越大的雪球', '滚雪球', '雪球留下冰霜轨迹', '雪球碾过雪地'],
  },
  kind: 'growth', objects: [], elemental: true, events: ['hit.heavy'],
  timing: 'once', duration: 2.2, center: [2.35, 0.72], extent: 2.98, extentMax: 4.05,
  params: {
    distance: { default: 4.1, min: 3.1, max: 4.9, about: 'How far the ball rolls from the starting point.' },
    radius: { default: 0.29, min: 0.19, max: 0.43, about: 'Radius of the first clump of snow.' },
    growth: { default: 0.66, min: 0.36, max: 0.89, about: 'Extra radius packed on during the roll.' },
    rollTime: { default: 1.58, min: 1.14, max: 1.72, about: 'Seconds until the roll reaches its full size.' },
    crust: { default: 1, min: 0.5, max: 1.45, about: 'Roughness of the turning crust and its packed patches.' },
    width: { default: 0.34, min: 0.18, max: 0.54, about: 'Width of the pressed frost at the end of the track.' },
    crystals: { default: 8, min: 4, max: 12, about: 'Number of branching ice crystals on the track.' },
    powder: { default: 4, min: 2, max: 8, about: 'Loose grains thrown behind each turn.' },
  },
  variants: {
    avalanche: { about: 'A slow heavy roller that scoops up a deep bank of loose powder.',
      params: { radius: 0.43, growth: 0.89, powder: 8, width: 0.54, crust: 1.38 }, speed: 0.84 },
    skitter: { about: 'A small fast roller with a fine, short track.',
      params: { radius: 0.2, growth: 0.39, distance: 3.35, width: 0.19, crystals: 4, rollTime: 1.17 }, speed: 1.2 },
    hoarfrost: { about: 'A smooth ball leaves violet ice thick with branching crystals.',
      colors: ['#99ddff', '#6652bb', '#debcff', '#f5ffff'], params: { crystals: 12, crust: 0.52, width: 0.49, powder: 2 } },
  },
  build(fx) {
    const { distance, radius, growth, rollTime, crust, width, crystals, powder } = fx.p as
      Record<'distance' | 'radius' | 'growth' | 'rollTime' | 'crust' | 'width' | 'crystals' | 'powder', number>;
    const calm = fx.reduced;
    const D = fx.duration;
    const k = Math.sqrt(fx.intensity);
    const run = distance * (calm ? 0.42 : 1);
    const start = calm ? distance * 0.33 : 0;
    const x = (s: number) => start + s * run;
    const progress = (u: number) => {
      const t = Math.min(1, u * D / rollTime);
      return t * (1.5 - 0.5 * t);
    };
    // Invert the roll curve: each footprint belongs to the instant it crossed that point.
    const arrival = (s: number) => rollTime * (1.5 - Math.sqrt(2.25 - 2 * s));
    const fadeOut = (u: number) => 1 - smooth((u * D - 1.78) / 0.34);
    const ball = (u: number) => k * (radius + growth * progress(u)) * fadeOut(u);
    const phase = fx.rand.angle();
    const grooves = (s: number) => 0.52 + 0.48 * s + 0.09 * Math.sin(42 * s + phase) + 0.07 * Math.sin(77 * s);
    for (const bank of [-1, 0, 1]) {
      fx.ribbon({ name: 'frost', space: 'ground', dur: D, segments: 56,
        path: s => [x(s), k * width * (bank * 0.42 * grooves(s) + 0.03 * Math.sin(18 * s + phase))],
        head: progress, tail: u => smooth((u * D - 1.54) / 0.57),
        width: u => k * width * (bank === 0 ? 0.84 : 0.24) * fadeOut(u), taper: grooves,
        color: bank === 0 ? ['secondary', 'primary', 'accent'] : bank > 0 ? 'accent' : 'secondary', glow: 0.08,
      });
    }
    const count = Math.round(crystals);
    for (let i = 0; i < count; i++) {
      const s = (i + 0.45 + 0.19 * Math.sin(fx.rand.angle())) / count;
      const at = arrival(s);
      const span = 1.68 + 0.41 * s - at;
      const r = k * (0.21 + 0.45 * width) * (0.66 + 0.5 * s + 0.14 * Math.sin(fx.rand.angle()));
      fx.shape(rimeFern, { name: 'crystals', at, dur: span,
        pos: [x(s), (i % 2 ? -0.47 : 0.63) * width * k], rot: fx.rand.angle(), p: { stem: 0.106 },
        size: u => r * smooth(u * span / 0.18) * (1 - smooth((u - 0.73) / 0.27)),
        color: 'core', color2: 'accent', glow: 0.18,
      });
    }
    for (let i = 0; i < 7; i++) {
      const s = (i + 0.55) / 7;
      const r = k * (radius + s * growth);
      fx.sprites({ name: 'powder', at: arrival(s), from: { shape: 'point', at: [x(s) - r * 0.42, r * 0.1] },
        count: powder * fx.intensity, life: [0.21, 0.38], sprite: 'mote', size: [0.047 * k, 0.1 * k],
        dir: 2.15, spread: 1.06, speed: [1.1 * r, (calm ? 1.6 : 3.2) * r], gravity: 7 * r,
        sizeOver: fall(0.25), color: ['core', 'accent', 'primary'], glow: 0.3,
      });
    }
    fx.shape(packedSnow, { name: 'snowball', dur: D, size: u => ball(u) / 0.9,
      pos: u => [x(progress(u)), ball(u) * 0.96], color: 'core', color2: 'primary', color3: 'secondary',
      // Integrate travel / radius so the crust turns more slowly as the ball gains mass.
      p: { grain: crust, angle: u => phase + (calm ? 0.16 : 1) * run / (k * growth) * Math.log(1 + growth * progress(u) / radius) },
    });
    fx.sound('hit', { at: rollTime, volume: 0.42, pitch: 0.68 });
  },
});
