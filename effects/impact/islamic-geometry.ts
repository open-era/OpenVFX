import { clamp01, defineEffect, ease, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { girihDraft } from '../../shapes/impact-girih.ts';

type Params = 'radius' | 'lineWeight' | 'sides' | 'pitch' | 'reach' | 'guide' | 'glint' | 'fillGlow' | 'shavings';

const D = 1.7;
/** Half-width of the quad over the tile's circle: room for the compass pivot, the pencil tip and a soft halo. */
const ROOM = 0.77;

const COMPASS_PIN_LATHE = {
  kind: 'lathe' as const,
  segments: 10,
  profile: [
    [0, 0],
    [0.16, 0],
    [0.09, 0.24],
    [0.08, 0.72],
    [0.18, 0.86],
    [0.12, 0.98],
    [0, 1.05],
  ] as const,
};

export default defineEffect({
  id: 'impact.islamic-geometry',
  title: 'Islamic geometry',
  kind: 'trace',
  objects: ['compass'],
  category: 'impact',
  use: 'A ten-sided tile is drafted in pencil on the spot: a compass swings round a centre, the tile is traced and strapwork lines grow to meet at the edge midpoints. Play it where a pattern, a seal or a ward is drawn.',
  find: {
    en: ['islamic geometry', 'girih', 'decagon', 'compass', 'strapwork', 'star pattern', 'geometric tile', 'drafting', 'ward seal'],
    zh: ['伊斯兰几何', '几何图案', '十边形', '圆规', '星形图案', '绘制法阵'],
  },
  events: ['spell.cast', 'ui.confirm'],
  timing: 'once',
  duration: D,
  extent: 1.6,
  // At radius 2 the shine ring spreads to 2 * 1.2 * 1.4 = 3.4 units, and the tile stays inside it.
  extentMax: 3.5,
  params: {
    radius: { default: 1.1, min: 0.6, max: 2, about: 'Radius of the compass circle and of the tile inscribed in it, in units.' },
    lineWeight: { default: 1, min: 0.4, max: 2.5, about: 'Thickness of every pencil line: 0.4 a hairline, 2.5 a marker.' },
    sides: { default: 10, min: 8, max: 12, about: 'Number of sides of the tile: 8 an octagon, 10 the decagon, 12 a dodecagon.' },
    pitch: { default: 1, min: 0.5, max: 1.5, about: 'Angle the strapwork lines leave each edge midpoint at: low runs them deep toward the centre, high keeps the star shallow and wide.' },
    reach: { default: 1, min: 0.5, max: 1, about: 'How far each strapwork line runs toward its meeting point: 1 closes the star, 0.5 stops half way.' },
    guide: { default: 0.7, min: 0.1, max: 1, about: 'How long the scribed compass circle stays on the sheet before it is rubbed out: 1 keeps it to the end.' },
    glint: { default: 1.1, min: 0.9, max: 1.4, about: 'Radius of the closing ring of light, as a multiple of the tile radius.' },
    fillGlow: { default: 0.5, min: 0.15, max: 1, about: 'How brightly the finished tile is lit from inside.' },
    shavings: { default: 10, min: 0, max: 24, about: 'How many motes of pencil dust drift off as the strapwork is drawn; 0 for none.' },
  },
  variants: {
    lapis: {
      about: 'Deep lapis blue and gold leaf: a heavier line and a richly lit tile.',
      colors: { primary: '#2a5cff', secondary: '#1a2f9c', accent: '#ffc83d', core: '#fff3c4' },
      params: { lineWeight: 1.6, fillGlow: 0.9 },
    },
    fine: {
      about: 'A fine pencil drawing: hairlines, a twelve-sided tile, a pale lit face and a lingering compass circle.',
      colors: ['#cfd6e4', '#7e8aa6', '#ffffff'],
      params: { lineWeight: 0.45, sides: 12, guide: 1, fillGlow: 0.2, shavings: 4 },
    },
    octagon: {
      about: 'An eight-sided tile with shallow, wide strapwork and a big ring of light, in warm terracotta.',
      colors: ['#e8743b', '#a63d1d', '#ffd9a0'],
      params: { sides: 8, pitch: 1.4, glint: 1.35, shavings: 18 },
    },
    quick: {
      about: 'A quick sketch at twice the speed, drawn small with no pencil dust and no scribed circle left.',
      speed: 2, scale: 0.7, params: { guide: 0.1, shavings: 0, reach: 0.7 },
    },
  },
  build(fx) {
    const {
      radius: R,
      lineWeight,
      sides: rawSides,
      pitch,
      reach,
      guide: rawGuide,
      glint,
      fillGlow,
      shavings,
    } = fx.p as Record<Params, number>;
    const k = Math.sqrt(fx.intensity);
    const K = (R / ROOM) * k;
    const w = (0.06 * lineWeight) / K;
    const sides = Math.round(rawSides);
    const rot = Math.PI / 2;
    const guideEnd = 0.3 + 0.42 * rawGuide;
    const guide = (u: number): number => 1 - ease.smooth(clamp01((u - guideEnd) / 0.14));
    // A flat style has no see-through paint, so a faint full-size face would be a solid slab over the drawing: there the
    // lit face is a small bright tile at the centre instead.
    const flat = fx.look.solid > 0;
    // The pencil lines thin and fade over the last stretch. A flat style turns the fade into thinning itself, so it
    // gets the fade alone: thinning twice breaks a line into dashes.
    const thin = flat ? () => 1 : keys([0, 1], [0.82, 1], [1, 0.25]);
    const lineAlpha = keys([0, 1], [0.8, 1], [1, 0]);
    const shared = { dur: D, space: 'ground' as const, size: K, rot, p: { sides, radius: ROOM } };

    // A turned compass pivot pin stands at the centre of the floor seal while the pattern is drafted.
    fx.mesh({
      name: 'compass',
      dur: D,
      pos: [0, 0, 0],
      geometry: COMPASS_PIN_LATHE,
      size: (u) => 0.28 * R * k * (1 - clamp01((u - 0.34) / 0.14)),
      variation: 0,
      color: 'accent',
      color2: 'secondary',
      color3: 'core',
      rim: 0.55,
      emissive: flat ? 0.06 : 0.2,
      fallback: 'none',
    });

    // The compass: arm, pivot and pencil point swing round a full turn on the floor, scribing the circle, then fold away.
    fx.shape(girihDraft, {
      name: 'compass', ...shared, pos: [0, 0, 0.015], color: 'accent', color2: 'core', color3: 'accent', alpha: lineAlpha, glow: 0.7,
      p: {
        ...shared.p, mode: 0, width: (u) => w * thin(u),
        sweep: (u) => ease.smooth(clamp01(u / 0.34)), arm: (u) => 1 - clamp01((u - 0.34) / 0.1), guide,
      },
    });
    // Raised 3D trace ribbon following the scribed circle just above the floor seal.
    fx.ribbon({
      name: 'compass',
      space: 'ground',
      dur: D,
      path: (s): Vec3 => {
        const a = rot + s * TAU;
        return [Math.cos(a) * R * k, Math.sin(a) * R * k, 0.018 + 0.012 * Math.sin(Math.PI * s)];
      },
      head: (u) => ease.smooth(clamp01(u / 0.34)),
      tail: () => 0,
      width: Math.max(0.025, 0.042 * lineWeight * k),
      color: ['accent', 'core'],
      alpha: (u) => guide(u) * lineAlpha(u) * 0.75,
      glow: flat ? 0 : 0.55,
      segments: 32,
    });

    // The tile, traced edge by edge behind the swinging point on the floor.
    fx.shape(girihDraft, {
      name: 'tile', ...shared, pos: [0, 0, 0.02], color: 'primary', color2: 'core', alpha: lineAlpha, glow: 0.8,
      p: { ...shared.p, mode: 1, width: (u) => w * 1.25 * thin(u), tile: (u) => ease.inOut(clamp01((u - 0.12) / 0.4)) },
    });

    // Strapwork growing from every edge midpoint, one after another round the tile.
    fx.shape(girihDraft, {
      name: 'strapwork', ...shared, pos: [0, 0, 0.028], color: 'secondary', color2: 'core', color3: 'accent', alpha: lineAlpha, glow: 0.8,
      p: {
        ...shared.p, mode: 2, width: (u) => w * 1.1 * thin(u), pitch, reach,
        strap: (u) => ease.outCubic(clamp01((u - 0.44) / 0.36)),
      },
    });

    // The finished tile lit from inside, which then drains away with the drawing.
    fx.shape(girihDraft, {
      name: 'face', ...shared, pos: [0, 0, 0.01], size: flat ? K * 0.4 : K, color: 'secondary', color2: 'core', glow: 0.9,
      alpha: keys([0, 0], [0.74, 0], [0.84, (flat ? 1 : 0.55) * fillGlow], [0.93, (flat ? 0.8 : 0.3) * fillGlow], [1, 0]),
      p: { ...shared.p, mode: 3 },
    });

    // The closing flare: a ring of light leaves the tile on the floor and a soft pinpoint hovers at the centre.
    fx.shape(ring, {
      name: 'shine', space: 'ground', pos: [0, 0, 0.032], at: 0.74 * D, dur: 0.26 * D, size: 1.2 * R * glint * k, color: 'primary', color2: 'core',
      alpha: fall(0.2, ease.out), glow: 0.8, p: { radius: ramp(0.45, 0.95, ease.outCubic), width: ramp(0.1, 0.02, ease.out) },
    });
    fx.shape(glow, {
      name: 'shine', space: 'ground', facing: 'camera', pos: [0, 0, 0.08], at: 0.7 * D, dur: 0.3 * D, size: ramp(0.35 * R * k, 0.7 * R * k, ease.outCubic), color: 'accent', color2: 'core',
      alpha: keys([0, 0], [0.3, 0.8], [1, 0]), glow: 1, p: { power: 1.8 },
    });

    // Graphite dust shed along the edge midpoints, drifting upward off the floor seal while the strapwork is drawn.
    if (shavings >= 1) {
      fx.sprites({
        name: 'dust', space: 'ground', sprite: 'mote', at: 0.48 * D, count: shavings * fx.intensity, emit: 0.34 * D, life: [0.3, 0.5],
        from: { shape: 'ring', r: R * 0.9 * Math.cos(Math.PI / sides) },
        depthOffset: (p) => 0.04 + p.r[3] * 0.65 * p.u,
        speed: [0.1, 0.5], drag: 2, gravity: 1.2,
        size: [0.04, 0.075], sizeOver: fall(0.3), alphaOver: fall(0.5), color: ['core', 'primary', 'accent'], glow: 0.8,
      });
    }

    fx.sound('sweep');
    fx.sound('sparkle', { at: 0.74 * D, volume: 0.8 });
  },
});
