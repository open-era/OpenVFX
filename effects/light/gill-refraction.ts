import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { gillSpectrum } from '../../shapes/gill-refraction.ts';

export default defineEffect({
  id: 'light.gill-refraction',
  title: 'Rainbow through gills',
  category: 'light',
  use: 'Place on the gills of a swimming creature as a shaft of light catches the folds and splits into a rainbow.',
  find: {
    en: ['rainbow light bending through gills', 'prismatic fish gills', 'refracted underwater sunbeam', 'iridescent gill slits'],
    zh: ['彩虹光穿过鱼鳃折射', '鱼鳃虹彩', '水下七彩折射光', '鳃裂分光'],
  },
  events: ['spell.cast', 'pickup.powerup'],
  timing: 'once', duration: 1.5, extent: 2.25, extentMax: 2.95,
  kind: 'sweep', objects: ['gills'], elemental: true,
  params: {
    count: { default: 4, min: 3, max: 6, about: 'Number of curved gill folds.' },
    height: { default: 1.13, min: 0.75, max: 1.5, about: 'Half-height of the first gill arch in units.' },
    spacing: { default: 0.29, min: 0.22, max: 0.36, about: 'Distance between neighbouring gill slits.' },
    reach: { default: 2.12, min: 1.5, max: 2.77, about: 'Length of the outgoing spectrum in units.' },
    spread: { default: 0.53, min: 0.31, max: 0.68, about: 'How widely the wavelengths separate at the tips.' },
    bend: { default: 0.53, min: 0.2, max: 0.72, about: 'Curvature of the beam leaving the last slit.' },
    travel: { default: 0.34, min: 0.2, max: 0.55, about: 'Fraction of the ray lifetime spent extending the fan.' },
  },
  variants: {
    reef: { about: 'A short, wide flash through three broad reef fish gills.', params: { count: 3, reach: 1.55, spread: 0.68, spacing: 0.36 }, speed: 1.35 },
    moonlit: { about: 'A slowly emerging blue and violet shaft in deep water.', colors: ['#55cbff', '#7851df', '#95ffeb', '#effaff'], params: { spread: 0.33, reach: 2.7, bend: 0.24, travel: 0.52 } },
    frilled: { about: 'Six tall, closely spaced folds send an arcing fan high over the fin.', params: { height: 1.48, count: 6, spacing: 0.23, bend: 0.72, travel: 0.23 } },
  },
  build(fx) {
    const { count, height, spacing, reach, spread, bend, travel } = fx.p as Record<'count' | 'height' | 'spacing' | 'reach' | 'spread' | 'bend' | 'travel', number>;
    const n = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const tilt = (fx.rand.next() - 0.5) * 0.19;
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const inlet = -spacing * (n - 1);
    const start = Math.min(-2.03, inlet - 0.63);
    const envelope = fade(0.14, 0.32);
    const openFan = fade(0.18, 0.38);
    const glitter = keys([0, 0], [0.16, 1], [0.42, 0.61], [1, 0]);
    const firstSlit = 1 - inlet / start;
    const bow = (s: number) => Math.sin(Math.PI * s);

    // A single unbroken ray enters diagonally through 3D water and threads the gill windows.
    for (const rim of [false, true]) {
      fx.ribbon({
        name: 'sunbeam', dur: 1.14, segments: 14,
        path: (s): [number, number, number] => {
          const x = start * (1 - s);
          const z = x < inlet ? (inlet - x) * -0.34 : (rim ? 0.04 : 0);
          return [x, Math.max(0, inlet - x) * (0.54 + tilt), z];
        },
        head: u => u < 0.1 ? firstSlit * (calm ? 1 : ease.out(u / 0.1))
          : firstSlit + (1 - firstSlit) * ease.smooth(Math.min(1, (u - 0.1) / 0.14)),
        tail: u => calm ? 0 : ease.inOut(Math.max(0, (u - 0.58) / 0.42)),
        width: u => (rim ? 0.06 : 0.17) * k * envelope(u), taper: s => 0.3 + 0.7 * Math.sin(s * 2.2),
        color: rim ? 'core' : ['secondary', 'primary', 'accent'], glow: rim ? 0.7 : 0.18,
      });
    }

    for (let i = 0; i < n; i++) {
      const f = i / (n - 1);
      const h = height * (1 - 0.3 * f) * (0.97 + 0.06 * fx.rand.next());
      const x = inlet + i * spacing;
      const aperture = (u: number) => calm ? 1 : 0.75 + 0.25 * Math.sin(Math.PI * u);
      const arch = (s: number, u: number) => x + 0.39 * h * (bow(s) - 1) * aperture(u) + (s - 0.5) * 0.16;
      // Each gill fold curves back around the flank so both 0° and 45° show deep curved arches.
      const archZ = (s: number, u: number) => (0.85 - bow(s)) * (0.26 - 0.05 * f) * (0.85 + 0.15 * aperture(u)) + (0.06 - 0.1 * f);
      const at = 0.035 + 0.15 * f;
      const dur = 1.37 - at;
      const width = spacing * 0.68 * Math.pow(fx.intensity, 0.2);
      for (const lip of [false, true]) {
        fx.ribbon({
          name: 'gills', at, dur, segments: 16,
          path: (s, u): [number, number, number] => [
            arch(s, u) + (lip ? width * 0.33 * bow(s) : 0),
            h * (2 * s - 1),
            archZ(s, u) + (lip ? 0.055 * bow(s) : 0),
          ],
          width: u => width * (lip ? 0.28 : 1) * ease.smooth(envelope(u)),
          taper: s => Math.pow(Math.max(0, bow(s)), 0.72),
          color: lip ? ['primary', 'core', 'accent'] : ['secondary', 'accent', 'secondary'], glow: lip ? 0.35 : 0,
        });
      }
      // Short combs flare back in depth from the outer edge, leaving a clear window for the incoming shaft.
      for (const side of [-1, 1]) {
        for (let j = 0; j < 4; j++) {
          const s = 0.5 + side * (0.11 + 0.077 * j);
          const length = spacing * (0.76 - j * 0.1);
          fx.ribbon({
            name: 'gills', at, dur, segments: 2,
            path: (v, u): [number, number, number] => [
              arch(s, u) - v * length,
              h * (2 * s - 1) + side * length * v * (0.96 - 0.42 * v),
              archZ(s, u) - v * length * 0.75,
            ],
            width: u => width * 0.42 * ease.smooth(envelope(u)), taper: v => 1 - v * v,
            color: ['accent', 'secondary', 'primary'], glow: 0.12,
          });
        }
      }
      fx.shape(burst, {
        name: 'glints', at: 0.17 + f * 0.15, dur: calm ? 0.78 : 0.55 + f * 0.28,
        facing: 'upright', pos: [x, 0, archZ(0.5, 0.5) + 0.04],
        size: u => k * (0.21 + f * 0.23) * glitter(u),
        color: 'accent', color2: 'core', rot: tilt, glow: 0.65,
        p: { spikes: 4, sharp: 3, inner: 0.19, jitter: 0 },
      });
    }

    const fan = reach / 1.88;
    fx.shape(gillSpectrum, {
      name: 'spectrum', at: 0.26, dur: 1.17, facing: 'upright', pos: [reach / 2, 0, 0], size: [1.22 * fan, 1.22 * 1.63 * Math.pow(fx.intensity, 0.17)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: flat ? 0 : 0.22,
      p: {
        bend, spread, dispersion: fx.recoloured('spectrum') ? 0 : 1,
        phase: u => tilt + (calm ? 0 : 0.09 * Math.sin(5.4 * u)),
        open: u => ease.smooth(openFan(u)),
        head: u => calm ? 1 : ease.outCubic(Math.min(1, u / travel)),
        tail: u => calm ? 0 : ease.inOut(Math.max(0, (u - 0.6) / 0.4)),
      },
      alpha: u => Math.min(1, (1 - u) * 6),
    });
    fx.sound('hit', { at: 0.21, volume: 0.12, pitch: 1.7 });
  },
});
