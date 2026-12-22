import { defineEffect, ease, keys } from '../../core/index.ts';

export default defineEffect({
  id: 'light.fender-contact-glint',
  title: 'Fender contact glint',
  category: 'light',
  use: 'Place at the point where a ship presses a dock tire, with the hull above and the rubber below the seam.',
  find: {
    en: ['ship pressing tire contact glint', 'hull squeezing a rubber dock fender', 'mooring tire glint', 'wet fender reflection', 'boat berthing against a tyre'],
    zh: ['船体挤压轮胎反光', '靠岸护舷微光', '码头轮胎接触闪光', '湿橡胶反光'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: 0.56,
  extent: 1.02,
  extentMax: 1.45,
  kind: 'glints',
  objects: [],
  params: {
    span: { default: 0.94, min: 0.6, max: 1.36, about: 'Half length of the reflection on the hull.' },
    width: { default: 0.105, min: 0.07, max: 0.16, about: 'Thickness of the wet edges along the seam.' },
    bend: { default: 0.38, min: 0.18, max: 0.62, about: 'Depth of the tire shoulders below the flattened patch.' },
    squeeze: { default: 0.33, min: 0.1, max: 0.54, about: 'Fraction of the rubber edge pressed flat at full contact.' },
    peak: { default: 0.34, min: 0.23, max: 0.5, about: 'Fraction of the play before the hull bears down fully.' },
    glint: { default: 0.36, min: 0.16, max: 0.49, about: 'Height of the short highlight across the seam.' },
    count: { default: 3, min: 1, max: 5, about: 'Number of broken reflections just inside the tire lip.' },
  },
  variants: {
    softTouch: { about: 'A tiny quick wink when a skiff barely grazes the tire.', scale: 0.76, speed: 1.3, params: { span: 0.65, squeeze: 0.12, glint: 0.16, count: 1 } },
    deepPress: { about: 'A slow broad contact patch as a heavy hull settles against the dock.', speed: 0.76, params: { width: 0.15, squeeze: 0.53, peak: 0.48, span: 1.22, bend: 0.54 } },
    wetRubber: { about: 'A high silver glint and broken blue reflections on a rain-soaked fender.', colors: ['#74dbe5', '#3971a3', '#b1f7ff'], params: { count: 5, glint: 0.42, bend: 0.6, span: 0.85 } },
  },
  build(fx) {
    const { span, width, bend, squeeze, peak, glint, count } = fx.p as Record<
      'span' | 'width' | 'bend' | 'squeeze' | 'peak' | 'glint' | 'count', number>;
    const k = Math.sqrt(fx.intensity);
    const length = span * k;
    const edge = width * k;
    const bias = (fx.rand.next() - 0.5) * 0.15;
    const slip = fx.reduced ? 0 : 0.12 + fx.rand.next() * 0.08;
    const load = keys([0, 0], [peak, 1], [0.72, 0.68], [1, 0.4]);
    const sheen = keys([0, 0], [peak * 0.52, 0.76], [peak, 1], [0.69, 0.5], [0.93, 0]);
    const shine = keys([0, 0], [peak * 0.53, 0], [peak, 1], [peak + 0.1, 0.52], [peak + 0.23, 0]);
    const release = keys([0, 1], [0.72, 1], [0.93, 0]);
    const contact = (u: number) => edge * 0.52 * (1 - shine(u));
    const center = (u: number) => length * (bias + slip * (ease.out(u) - ease.out(peak)));
    const taper = (s: number) => Math.sin(Math.PI * s) ** 0.7;
    // A straight upper reflection meets a round shoulder. Pressure grows the flat
    // chord, but the far ends still curve away from the hull on both sides.
    const lip = (t: number, u: number) => {
      const flat = squeeze * load(u);
      const shoulder = Math.max(0, Math.abs(t) - flat) / (1 - flat);
      return -edge * (0.52 + 0.95 * (1 - load(u))) - k * bend * shoulder ** 2;
    };
    const lipZ = (t: number, u: number) => {
      const flat = squeeze * load(u);
      const shoulder = Math.max(0, Math.abs(t) - flat) / (1 - flat);
      return 0.04 * k + 0.56 * length * shoulder ** 2;
    };
    fx.ribbon({
      name: 'tireRim', dur: fx.duration, alpha: release, segments: 40,
      path: (s, u) => {
        const t = (2 * s - 1) * (0.46 + 0.54 * sheen(u));
        return [0.86 * length * t, lip(t, u), lipZ(t, u)];
      },
      width: u => 1.22 * edge * sheen(u), taper,
      color: ['secondary', 'primary', 'accent', 'primary', 'secondary'], glow: 0.24,
    });
    const facets = Math.round(count);
    const wet = keys([0, 0], [peak * 0.5, 0], [peak + 0.07, 1], [0.84, 0]);
    for (let i = 0; i < facets; i++) {
      const spot = ((i + 0.5) / facets - 0.5) * 1.52 + bias;
      const half = (0.4 + fx.rand.next() * 0.2) / (facets + 0.6);
      fx.ribbon({
        name: 'wetEdges', dur: fx.duration, alpha: release, segments: 10,
        path: (s, u) => {
          const t = (spot + (2 * s - 1) * half * wet(u)) * (0.46 + 0.54 * sheen(u));
          return [0.86 * length * t, lip(t, u) - edge * (0.25 + 0.82 * sheen(u)), lipZ(t, u) + 0.06 * k];
        },
        width: u => 0.6 * edge * wet(u), taper, color: ['secondary', 'accent', 'primary'], glow: 0.42,
      });
    }
    fx.ribbon({
      name: 'hullSheen', dur: fx.duration, alpha: release, segments: 32,
      path: (s, u) => {
        const t = (2 * s - 1) * Math.sqrt(sheen(u));
        return [length * t, edge * 0.52, 0.04 * k];
      },
      width: u => edge * sheen(u), taper,
      color: ['secondary', 'primary', 'core', 'primary', 'secondary'], glow: 0.55,
    });
    // The catch slides a short way along the painted steel, never off the seam.
    const point = (s: number) => (1 - Math.abs(2 * s - 1)) ** 1.85;
    fx.ribbon({
      name: 'glint', dur: fx.duration, alpha: release, segments: 24,
      path: (s, u) => [
        center(u) + (s - 0.5) * 0.32 * k * glint * shine(u),
        contact(u) + (2 * s - 1) * k * glint * shine(u),
        0.06 * k + (s - 0.5) * 0.18 * k * glint * shine(u),
      ],
      width: u => 2.15 * edge * shine(u), taper: point, color: ['accent', 'core', 'core', 'accent'], glow: 0.85,
    });
    fx.ribbon({
      name: 'glint', dur: fx.duration, alpha: release, segments: 24,
      path: (s, u) => {
        const x = (2 * s - 1) * length * 0.63 * shine(u);
        return [center(u) + x, contact(u), 0.06 * k];
      },
      width: u => 1.15 * edge * shine(u), taper: point, color: ['accent', 'core', 'accent'], glow: 0.9,
    });
    fx.sound('hit', { at: peak * fx.duration, pitch: 0.62, volume: 0.1 });
  },
});
