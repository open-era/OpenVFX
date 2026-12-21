import { defineEffect, ease, fade, fall, keys } from '../../core/index.ts';
import { burst, disc, glow, screenTint } from '../../shapes/basic.ts';
import { weldFilter } from '../../shapes/weld-filter.ts';

export default defineEffect({
  id: 'transition.weld-blackout',
  title: 'Welding flash fading to black',
  category: 'transition',
  use: 'Place at the weld seam as the arc strikes, swap scenes on covered in the blackout, then let the new scene fade in.',
  find: {
    en: ['welding flash fading to black', 'arc weld blackout', 'welding sparks fade to black', 'welder visor transition', 'weld flash scene change'],
    zh: ['焊接闪光渐黑', '电焊弧光转场', '焊花淡出至黑屏', '焊接面罩变暗'],
  },
  events: ['scene.change', 'level.complete'],
  timing: 'transition', duration: 1.6, extent: 3.4, extentMax: 4.6,
  kind: 'transition', objects: [],
  params: {
    radius: { default: 1.25, min: 0.7, max: 1.9, about: 'Radius of the arc flare and its reflection in the filter.' },
    count: { default: 48, min: 16, max: 86, about: 'Number of streaks thrown from the weld pool.' },
    speed: { default: 10, min: 6, max: 14, about: 'Launch speed of the fastest molten flecks in units per second.' },
    spread: { default: 2.85, min: 1.4, max: 3.5, about: 'Width of the upward spray in radians.' },
    length: { default: 3.8, min: 1.6, max: 6, about: 'Length of the fastest streaks relative to their width.' },
    strike: { default: 0.29, min: 0.19, max: 0.39, about: 'Seconds the arc stays alight before pinching out.' },
    close: { default: 0.55, min: 0.45, max: 0.64, about: 'Fraction of the transition spent reaching full black.' },
    hold: { default: 0.18, min: 0.09, max: 0.23, about: 'Fraction of the transition held fully covered for a scene change.' },
  },
  variants: {
    tack: { about: 'A quick spot weld with a tight fan and a short blackout.', speed: 1.3, params: { count: 22, radius: 0.82, spread: 1.6, strike: 0.2, hold: 0.1 } },
    foundry: { about: 'A broad shower of copper spatter for a heavy industrial cut.', parts: { sparks: { colors: ['#ffb445', '#ed551b', '#fff5b0'] } }, params: { count: 80, speed: 13, length: 5.5, spread: 3.4, radius: 1.7 } },
    visor: { about: 'A slow darkening helmet lens with a violet arc and a long covered pause.', speed: 0.82, params: { hold: 0.23, strike: 0.38, speed: 7 }, parts: { arc: { colors: ['#9582ff', '#633cd2', '#e8ebff'] }, flash: { off: true } } },
  },
  build(fx) {
    const { radius, count, speed, spread, length, strike, close, hold } = fx.p as Record<'radius' | 'count' | 'speed' | 'spread' | 'length' | 'strike' | 'close' | 'hold', number>;
    const size = radius * Math.sqrt(fx.intensity);
    const tilt = 0.18 * Math.sin(fx.rand.angle());
    const start = 0.085;
    const arc = keys([0, 0], [0.18, 1], [0.44, 0.86], [0.62, 0.9], [1, 0]);
    const cool = keys([0, 0], [0.12, 1], [0.42, 0.74], [1, 0]);
    const poolLife = strike + 0.31;
    const flat = fx.look.solid > 0;
    const reflection = (u: number) => size * cool(u);
    fx.shape(flat ? disc : glow, {
      name: 'reflection', space: 'ground', at: start, dur: poolLife,
      size: flat ? [u => reflection(u) * 0.82, u => reflection(u) * 0.21] : [size * 1.85, size * 0.82],
      color: 'secondary', color2: 'primary', alpha: flat ? 1 : cool, glow: 0.85,
      p: flat ? { hole: -0.1, bloom: 0 } : {},
    });
    fx.mesh({
      name: 'pool', geometry: 'dome', at: start, dur: poolLife, size: u => 0.24 * size * cool(u),
      color: 'accent', color2: 'secondary', color3: 'core', emissive: 0.9, rim: 0.5,
      fallback: { shape: disc, spec: { at: start, dur: poolLife, space: 'ground', size: u => 0.31 * size * cool(u), color: 'accent', color2: 'core', p: { hole: -0.1 } } },
    });
    // Two jets lean to opposite sides of the joint and part in depth as they rise.
    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'sparks', sprite: 'spark', at: start + (side + 1) * 0.016, count: count * 0.5 * fx.intensity,
        from: { shape: 'disc', at: [0, 0.09], r: 0.05 },
        flight: { from3d: { shape: 'sphere', at: [0, 0.09, 0], r: 0.05 }, tilt: side * 0.43, dragZ: 2.8, flowZ: 0.22 },
        dir: Math.PI / 2 + tilt + side * spread * 0.27, spread: spread * 0.55,
        emit: strike * (side < 0 ? 0.36 : 0.82), life: [0.32, 0.57], speed: [speed * 0.54, speed], drag: 2.3, gravity: 15,
        size: [0.052, 0.084], aspect: [length * 0.65, length], velocityStretch: { amount: 0.38, max: 5.5 },
        sizeOver: fall(0.38), alphaOver: fade(0.025, 0.29),
        color: ['core', 'accent', 'primary', 'secondary'], glow: 0.95,
      });
    }
    fx.field({
      name: 'spatter', sprite: 'mote', at: start, count: count * 1.5 * fx.intensity, emit: strike * 0.8,
      from3d: { shape: 'cone', h: 0.08, r: 0.14 }, dir: Math.PI / 2 + tilt, speed: [1.2, speed * 0.64],
      gravity: 12, drag: 2.4, dragZ: 2, life: [0.21, 0.46], size: [0.027, 0.062], sizeOver: fall(0.32),
      color: ['accent', 'primary', 'secondary'], glow: 0.9,
    });
    // A narrow plasma bridge kinks toward the incoming electrode and breaks at the hot end.
    const lean = 0.52 + tilt;
    for (const sheath of [true, false]) {
      fx.ribbon({
        name: 'arc', at: start, dur: strike, segments: 18,
        path: (s, u) => {
          const kink = Math.sin(s * 17 + tilt * 9 + u * 4) * Math.sin(Math.PI * s);
          return [size * (lean * s + 0.085 * kink), size * (0.08 + 0.78 * s - 0.03 * kink)];
        },
        width: u => size * (sheath ? 0.155 : 0.065) * arc(u), taper: s => 1 - 0.48 * s,
        head: keys([0, 0], [0.16, 1], [0.63, 1], [1, 0]),
        color: sheath ? ['primary', 'secondary'] : ['core', 'accent'], glow: 1,
      });
    }
    fx.shape(burst, {
      name: 'arc', at: start, dur: strike, pos: [0, 0.12], rot: tilt, size: u => size * arc(u),
      color: 'primary', color2: 'core', glow: 1, p: { spikes: 9, sharp: 3.4, inner: 0.16, jitter: 0.5 },
    });
    fx.shape(flat ? disc : glow, {
      name: 'arc', at: start, dur: strike, pos: [0, 0.12],
      size: flat ? [u => size * arc(u) * 0.57, u => size * arc(u) * 0.12] : [size * 1.6, size * 0.42],
      color: 'primary', color2: 'core', glow: 1, alpha: flat ? 1 : arc,
      p: flat ? { hole: -0.1, bloom: 0 } : {},
    });
    fx.light({ name: 'arc', at: start, dur: strike, color: 'primary', intensity: arc, radius: size * 2 });
    fx.post(screenTint, { name: 'flash', at: start, dur: 0.14, flash: true, color: 'core', alpha: keys([0, 0], [0.3, 0.24], [1, 0]) });

    // Hold an opaque frame either side of the cue, including in stepped styles.
    const open = close + hold;
    const shade = (u: number) => u < close ? ease.inOut(Math.max(0, (u - 0.1) / (close - 0.1)))
      : u < open ? 1 : 1 - ease.inOut(Math.min(1, (u - open) / (0.98 - open)));
    fx.post(weldFilter, {
      name: 'blackout', anchored: true, color: 'primary', color2: 'secondary', color3: 'accent',
      p: { shade, heat: keys([0, 0], [0.19, 0.72], [close * 0.77, 0.13], [close, 0]), radius: radius * 0.56, tinted: fx.recoloured('blackout') ? 1 : 0 },
    });
    fx.signal('covered', (close + hold / 2) * fx.duration);
    fx.sound('hit', { at: start, pitch: 1.65, volume: 0.65 });
    fx.sound('sweep', { at: start + strike, pitch: 0.72, volume: 0.42 });
  },
});
