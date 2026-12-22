import { defineEffect } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';

function smooth(x: number) {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'light.searchlight-beacon-lock',
  title: 'Searchlight locks onto a distant beacon',
  category: 'light',
  use: 'Place at the search lamp when a patrol spots a blinking signal off to the right and holds the beam on it.',
  find: {
    en: ['searchlight locking onto distant beacon', 'spotlight finds a signal', 'patrol beam target acquisition', 'search beam stops on a blinking light'],
    zh: ['探照灯锁定远处的信标', '搜索光束对准信号灯', '聚光灯扫过后锁定目标'],
  },
  events: ['enemy.alert'],
  timing: 'once', duration: 2.6, kind: 'lightcast', objects: ['lamp'],
  center: [2.4, 0.45], extent: 3.65, extentMax: 5.45,
  params: {
    reach: { default: 5.25, min: 4.1, max: 6.25, about: 'Distance from the lamp to the stationary beacon.' },
    spread: { default: 0.78, min: 0.52, max: 1.05, about: 'Half-width of the searching cone at its far end.' },
    sweep: { default: 0.78, min: 0.45, max: 0.98, about: 'Initial angle below the beacon in radians.' },
    acquire: { default: 0.53, min: 0.36, max: 0.65, about: 'Fraction of the play spent finding the light.' },
    focus: { default: 0.51, min: 0.34, max: 0.8, about: 'Fraction of cone width left after the iris tightens.' },
    beacon: { default: 0.25, min: 0.17, max: 0.34, about: 'Radius of the beacon before it answers the beam.' },
    pulses: { default: 2, min: 1, max: 3, about: 'Number of beacon pulses during the search.' },
    lens: { default: 0.26, min: 0.18, max: 0.36, about: 'Radius of the search lamp aperture.' },
  },
  variants: {
    rescue: { about: 'A broad amber floodlight finds a large maritime signal after a long scan.',
      colors: ['#ffbe42', '#c55620', '#fff285'], params: { spread: 1.05, focus: 0.76, beacon: 0.34, acquire: 0.64 } },
    sentry: { about: 'A narrow red sentry beam snaps to a fast blinking contact.',
      colors: ['#ff4754', '#a11a62', '#ffac70'], speed: 1.35, params: { spread: 0.56, acquire: 0.36, sweep: 0.48, pulses: 3 } },
    longRange: { about: 'A large cold lens sweeps out to a small, remote signal and pinches to a tight focus.',
      colors: ['#62daff', '#4654bf', '#b7ffed'], params: { reach: 6.25, lens: 0.36, focus: 0.34, beacon: 0.18, sweep: 0.95 } },
  },
  build(fx) {
    const { reach, spread, sweep, acquire, focus, beacon, pulses, lens } = fx.p as Record<
      'reach' | 'spread' | 'sweep' | 'acquire' | 'focus' | 'beacon' | 'pulses' | 'lens', number>;
    // Leave a blank interval after the last stepped drawing, including the beacon afterglow.
    const dur = fx.duration - 0.12;
    const flat = fx.look.solid > 0;
    const calm = fx.reduced;
    const k = Math.pow(fx.intensity, 0.32);
    const bearing = 0.38;
    const lampZ = 0.28;
    const beaconZ = -0.52;
    const target: [number, number] = [reach * Math.cos(bearing), reach * Math.sin(bearing)];
    const target3: [number, number, number] = [target[0], target[1], beaconZ];
    const over = fx.rand.range(0.23, 0.32);
    const phase = fx.rand.range(0, Math.PI);
    const aperture = lens * k;
    const exit = (u: number) => 1 - smooth((u - 0.84) / 0.13);
    const lit = (u: number) => smooth(u / 0.055) * exit(u);
    const lock = (u: number) => smooth((u - acquire + 0.085) / 0.1);
    const answer = (u: number) => smooth((u - acquire + 0.03) / 0.055) * (1 - smooth((u - acquire - 0.025) / 0.11));
    // One broad pass, a short correction, then a mechanical stop. No drift during the hold.
    const angle = (u: number) => {
      const t = u / acquire;
      if (calm) return bearing - 0.1 * sweep * (1 - smooth(t));
      return bearing + sweep * (-1 + (1 + over) * smooth((t - 0.07) / 0.53)
        - (over + 0.045) * smooth((t - 0.60) / 0.29) + 0.045 * smooth((t - 0.89) / 0.11));
    };
    const radius = (u: number) => k * spread * (1 - (1 - focus) * lock(u)) * lit(u);
    const length = (u: number) => reach * (calm ? 1 : smooth(u / 0.095) * (1 - smooth((u - 0.855) / 0.078)));
    const point = (u: number, along: number, side = 0, zOff = 0): [number, number, number] => {
      const a = angle(u);
      const frac = along / Math.max(0.1, reach);
      const sweepZ = calm ? 0 : 0.32 * Math.sin(a - bearing) * (1 - lock(u));
      const z = lampZ + (beaconZ + sweepZ - lampZ) * frac + zOff;
      return [along * Math.cos(a) - side * Math.sin(a), along * Math.sin(a) + side * Math.cos(a), z];
    };
    const end = (u: number) => point(u, length(u));
    const blink = (u: number) => calm ? 1 : 1 + 0.28 * Math.cos(phase + 2 * Math.PI * Math.round(pulses) * u / acquire) * (1 - lock(u));
    const light = (u: number) => beacon * k * blink(u) * (1 + 0.24 * lock(u) + (calm ? 0 : 0.65 * answer(u)))
      * smooth(u / 0.04) * (1 - smooth((u - 0.9) / 0.085));

    // The outer volume, inner fan and two grazing rays share the rotating aperture.
    fx.ribbon({ name: 'cone', dur, segments: 12, path: (s, u) => point(u, length(u) * s),
      width: u => 2 * radius(u), taper: s => 0.17 + 0.83 * s,
      color: ['primary', 'secondary', 'secondary'], alpha: flat ? 1 : 0.38, glow: 0.3 });
    fx.ribbon({ name: 'shaft', dur, segments: 12, path: (s, u) => point(u, length(u) * s, 0, 0.03 * s),
      width: u => radius(u) * (1.05 + 0.18 * lock(u)), taper: s => 0.21 + 0.79 * s,
      color: ['core', 'primary', 'accent'], alpha: flat ? 1 : 0.65, glow: 0.55 });
    for (const sign of [-1, 1]) {
      const slope = fx.rand.range(0.77, 0.94) * sign;
      fx.ribbon({ name: 'rays', dur, segments: 8,
        path: (s, u) => point(u, length(u) * s, slope * radius(u) * (0.17 + 0.83 * s), sign * 0.16 * s),
        width: u => 0.062 * lit(u) * k, taper: s => 0.45 + s,
        color: ['core', 'primary', 'accent'], alpha: flat ? 1 : 0.6, glow: 0.65 });
    }
    fx.shape(disc, { name: 'spot', pos: end, dur, rot: angle, facing: 'upright', size: [u => 0.48 * radius(u), u => 1.46 * radius(u)],
      color: 'primary', color2: 'accent', p: { radius: 0.68, hole: -0.1, bloom: 0.22 }, alpha: flat ? 1 : 0.46, glow: 0.5 });
    fx.shape(ring, { name: 'spot', pos: end, dur, rot: angle, facing: 'upright', size: [u => 0.46 * radius(u), u => 1.46 * radius(u)],
      color: 'accent', color2: 'primary', p: { radius: 0.65, width: 0.1, bloom: 0.2 }, glow: 0.55 });

    // A flared housing turns with the light, around a fixed pivot behind the glass.
    fx.ribbon({ name: 'lamp', dur, segments: 4, path: (s, u) => point(u, (s - 1) * 2.45 * aperture * lit(u)),
      width: u => 3.05 * aperture * lit(u), taper: s => 0.56 + 0.44 * s, color: ['secondary', 'primary', 'secondary'] });
    fx.shape(disc, { name: 'lamp', dur, pos: u => point(u, -1.8 * aperture * lit(u)),
      size: u => aperture * 1.33 * lit(u), color: 'secondary', color2: 'primary', p: { radius: 0.73, hole: -0.1, bloom: 0.1 } });
    fx.shape(disc, { name: 'lamp', dur, pos: u => point(u, -1.8 * aperture * lit(u), 0, 0.02),
      size: u => aperture * 0.66 * lit(u), color: 'accent', color2: 'primary', p: { radius: 0.72, hole: -0.1, bloom: 0.1 } });
    fx.shape(disc, { name: 'lamp', dur, pos: [0, 0, lampZ], rot: angle, facing: 'upright', size: [u => 0.96 * aperture * lit(u), u => 2.4 * aperture * lit(u)],
      color: 'secondary', color2: 'primary', p: { radius: 0.73, hole: -0.1, bloom: 0.1 } });
    fx.shape(disc, { name: 'lens', dur, pos: [0, 0, lampZ + 0.02], rot: angle, facing: 'upright', size: [u => 0.48 * aperture * lit(u), u => 1.23 * aperture * lit(u)],
      color: 'core', color2: 'primary', p: { radius: 0.73, hole: -0.1, bloom: 0.15 }, glow: 0.8 });
    if (!flat) fx.shape(glow, { name: 'lens', dur, pos: [0, 0, lampZ + 0.04], size: u => 3.6 * aperture * lit(u), color: 'primary', glow: 1 });

    if (!flat) fx.shape(glow, { name: 'beacon', pos: target3, dur, size: u => 3.45 * light(u), color: 'accent', alpha: 0.76, glow: 0.8 });
    fx.shape(disc, { name: 'beacon', pos: [target[0], target[1], beaconZ + 0.02], dur, size: u => 1.28 * light(u),
      color: 'accent', color2: 'primary', p: { radius: 0.73, hole: -0.1, bloom: 0.15 }, glow: 0.52 });
    for (const axis of [0, Math.PI / 2]) {
      fx.ribbon({ name: 'beacon', dur, segments: 8, path: (s, u) => {
        const r = (2 * s - 1) * light(u) * (axis === 0 ? 2.35 : 1.78);
        return [target[0] + r * Math.cos(axis), target[1] + r * Math.sin(axis), beaconZ + 0.04];
      }, width: u => light(u) * 1.1, taper: s => 1 - Math.abs(s * 2 - 1), color: ['accent', 'core', 'accent'], glow: 0.8 });
    }
    // Four broken arcs close around the answering signal and stay concentric with it.
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2;
      fx.ribbon({ name: 'lock', dur, segments: 10, path: (s, u) => {
        const r = (beacon * 1.65 + 0.34 + (calm ? 0 : 0.56 * (1 - lock(u)))) * k * exit(u);
        const theta = a + 0.36 + 0.85 * s;
        const z = beaconZ + 0.08 + (calm ? 0 : 0.22 * (1 - lock(u)));
        return [target[0] + r * Math.cos(theta), target[1] + r * Math.sin(theta), z];
      }, width: u => k * ((flat ? 0.17 : 0.125) + 0.06 * answer(u)) * smooth((u - acquire + 0.1) / 0.055) * exit(u),
      color: ['primary', 'core', 'primary'], glow: 0.48 });
    }
    fx.signal('locked', acquire * dur);
    fx.sound('hit', { at: acquire * dur, volume: 0.26, pitch: 1.6 });
  },
});
