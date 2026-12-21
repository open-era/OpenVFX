import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { clayPiece, clayPrint } from '../../shapes/clay-fingerprint.ts';

export default defineEffect({
  id: 'earth.clay-fingerprint',
  title: 'Fingerprint drying in clay',
  category: 'earth',
  use: 'Place at the centre of wet clay when a thumb leaves a print that dries and cracks around the edges.',
  find: {
    en: ['fingerprint in clay dries', 'thumbprint drying in mud', 'finger ridges pressed into soft clay', 'pottery imprint hardens', 'dry clay fingerprint'],
    zh: ['陶泥上的指纹干了', '黏土指印干裂', '泥上拇指印', '陶土指纹硬化'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: 2.6,
  extent: 2.25,
  extentMax: 2.85,
  kind: 'creep',
  objects: ['clay'],
  params: {
    radius: { default: 2.2, min: 1.5, max: 2.8, about: 'Half-size of the piece of clay and the print in units.' },
    breadth: { default: 0.49, min: 0.37, max: 0.58, about: 'Width of the fingertip relative to the clay.' },
    tilt: { default: 0.24, min: -0.8, max: 0.8, about: 'Angle of the finger across the clay in radians.' },
    ridges: { default: 6.5, min: 5, max: 8, about: 'Number of grooves from the inner loop to the side of the fingertip.' },
    depth: { default: 0.93, min: 0.52, max: 1, about: 'Depth of the shadows and highlights in the grooves.' },
    curl: { default: 0.52, min: 0.12, max: 0.76, about: 'Bend of the returning ridges towards the heel.' },
    dryTime: { default: 1.25, min: 0.68, max: 1.6, about: 'Seconds for the wet sheen to retreat from the edge to the centre.' },
    grain: { default: 1, min: 0.2, max: 1.7, about: 'Roughness of the dried clay surface.' },
    cracks: { default: 5, min: 2, max: 8, about: 'Number of small splits opening in the drying clay.' },
  },
  variants: {
    terracotta: { about: 'A wide deep thumbprint sets quickly in warm red potting clay.', colors: ['#c56843', '#71331f', '#ffce96'], params: { breadth: 0.57, ridges: 5, dryTime: 0.82, cracks: 7 } },
    porcelain: { about: 'Fine shallow whorls dry slowly on smooth white porcelain.', colors: ['#bbd2db', '#527995', '#fff9e5'], params: { tilt: -0.54, grain: 0.24, ridges: 8, depth: 0.65, cracks: 2, dryTime: 1.58 } },
    littleFinger: { about: 'A small narrow print with a sharply curved loop marks an existing surface.', scale: 0.78, parts: { clay: { off: true } }, params: { breadth: 0.38, curl: 0.76, tilt: 0.66, cracks: 3 } },
    wetSoft: { about: 'A dark damp slab holds its wet sheen while shallow finger ridges blur and soften.', colors: ['#645a50', '#342c26', '#e8dcc4'], params: { dryTime: 1.6, grain: 0.22, cracks: 2, depth: 0.62, ridges: 5, curl: 0.4, breadth: 0.54 } },
  },
  build(fx) {
    const { radius, breadth, tilt, ridges, depth, curl, dryTime, grain, cracks } = fx.p as Record<
      'radius' | 'breadth' | 'tilt' | 'ridges' | 'depth' | 'curl' | 'dryTime' | 'grain' | 'cracks', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const dry = (u: number) => clamp01((u * 2.6 - 0.38) / dryTime);
    const size = (u: number) => r * ease.outCubic(clamp01(u / 0.1)) * (1 - 0.055 * dry(u))
      * (1 - ease.smooth(clamp01((u - 0.77) / 0.2)));
    const press = (u: number) => ease.outCubic(clamp01((u * 2.6 - 0.14) / 0.32));
    const angle = tilt + fx.rand.range(-0.11, 0.11);
    fx.shape(clayPiece, {
      name: 'clay', space: 'ground', pos: [0, 0, 0.02], size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: { dry, grain },
    });
    fx.shape(clayPrint, {
      name: 'fingerprint', space: 'ground', pos: [0, 0, 0.045], size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { press, dry, breadth, tilt: angle, ridges, depth, curl },
    });

    // Brittle slits open from the outer margin as it lightens, before the centre dries.
    const n = Math.round(cracks);
    const phase = fx.rand.range(0, Math.PI * 2);
    for (let i = 0; i < n; i++) {
      const a = phase + (i + fx.rand.range(-0.19, 0.19)) * 2 * Math.PI / n;
      const start = fx.rand.range(0.26, 0.56);
      const length = fx.rand.range(0.19, 0.37);
      const knots = Array.from({ length: 7 }, () => fx.rand.range(-0.037, 0.037));
      const open = (u: number) => ease.outCubic(clamp01((dry(u) - start) / 0.25));
      const retreat = (u: number) => ease.smooth(clamp01((u - 0.77) / 0.15));
      for (const lip of [true, false]) {
        fx.ribbon({
          name: 'cracks', space: 'ground', segments: 12, glow: 0, color: lip ? 'accent' : 'secondary',
          head: u => open(u) * (1 - retreat(u)), alpha: u => 1 - retreat(u),
          width: u => (lip ? 0.042 : 0.032) * size(u) * open(u), taper: s => 1 - s * s,
          path(s, u) {
            const j = Math.min(5, Math.floor(s * 6));
            const cross = knots[j]! + (knots[j + 1]! - knots[j]!) * (s * 6 - j);
            const along = 0.76 - length * s;
            const bevel = lip ? 0.012 * (1 - s) : 0;
            return [size(u) * (along * Math.cos(a) - cross * Math.sin(a) + bevel),
              size(u) * ((along * Math.sin(a) + cross * Math.cos(a)) * 0.92 - bevel),
              lip ? 0.062 : 0.052];
          },
        });
      }
    }
    fx.sound('hit', { at: 0.15, volume: 0.32, pitch: 0.72 });
  },
});
