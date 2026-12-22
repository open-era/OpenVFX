import { defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

/** Seconds the whole effect lasts: the longest a ripple may take to fade (the `fade` parameter's top) plus the last echo's delay. */
const DURATION = 1.15;
/** Quads are this much bigger than the ripple's radius, so the ring's soft glow is not cut off at the quad's edge. */
const ROOM = 1.25;
/** The ring reaches this share of its quad. */
const REACH = 0.8;
/** The delay between one echo ring and the next, in seconds. */
const STAGGER = 0.09;

export default defineEffect({
  id: 'ambient.micro-interactions',
  title: 'Ink ripple',
  category: 'ambient',
  use: 'A finger or cursor lands on a button, card or tile. Play it at the touch point; give the game a `clip` area shaped like the control so the ripple is cut cleanly at its edge.',
  find: {
    en: ['ripple', 'ink ripple', 'touch ripple', 'button press', 'tap feedback', 'click ripple', 'material ripple', 'micro interaction', 'ui tap'],
    zh: ['水波纹', '点击涟漪', '按钮点击', '触摸反馈', '墨水涟漪', '点击反馈'],
  },
  events: ['pickup.item', 'spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 2.4,
  extentMax: 5.6,
  kind: 'rings',
  source: 'micro-interactions/material-ink-ripple',
  params: {
    radius: { default: 1.8, min: 0.7, max: 4, about: 'How far the leading ring spreads from the touch point, in units.' },
    fade: { default: 0.7, min: 0.35, max: 1.1, about: 'Seconds the ripple takes to spread and fade away.' },
    rings: { default: 2, min: 2, max: 5, about: 'Rings in all, counting the leading one: 2 is the leading ring and one echo. Rounded to a whole number.' },
    thickness: { default: 0.1, min: 0.04, max: 0.24, about: 'Width of each ring when it starts, in units.' },
    wash: { default: 0.5, min: 0.15, max: 1, about: 'How strong the pale ink wash behind the leading ring is; the flat styles draw none.' },
    drift: { default: 0.5, min: 0, max: 1.6, about: 'How far the centre of the ripple drifts along the x axis from the touch point as it spreads, in units; 0 for a ripple that stays put.' },
    motes: { default: 10, min: 3, max: 24, about: 'Tiny motes thrown out along with the leading ring.' },
    touch: { default: 1, min: 0.5, max: 2, about: 'Size of the bright dot where the finger lands.' },
  },
  variants: {
    wide: {
      about: 'A slow, wide splash that rolls across a large panel: a big radius and a long fade.',
      params: { radius: 3.6, fade: 1, rings: 3, thickness: 0.16 }, speed: 0.9,
    },
    tap: {
      about: 'A quick light tap: a small ring and one echo with a few motes, over almost at once.',
      params: { radius: 1.2, fade: 0.5, rings: 2, thickness: 0.1, motes: 3, drift: 0 },
    },
    ink: {
      about: 'A dark ink drop: deep violet rings with a heavy wash and many splashes.',
      colors: ['#3b1d8f', '#7a4dff', '#ffb04a', '#fff2d6'], params: { wash: 1, thickness: 0.2, motes: 22, rings: 3 },
    },
    glass: {
      about: 'A glassy cyan touch: a hairline ring and one echo that drift across the surface, with no wash and no motes.',
      colors: ['#7ff3ff', '#39b7ff', '#ffffff', '#e8fdff'], params: { rings: 2, thickness: 0.05, drift: 1.4 },
      parts: { wash: { off: true }, motes: { off: true } },
    },
    gold: {
      about: 'A reward tap: golden rings in a rich spread of motes.',
      colors: ['#ffc83a', '#ff9d1c', '#fff0a8', '#ffffff'], params: { motes: 24, rings: 3, touch: 1.6 },
    },
  },
  build(fx) {
    const { radius: R, fade: F, thickness, drift } = fx.p;
    const rings = Math.round(fx.p.rings);
    const n = fx.intensity;
    const soft = fx.look.edge > 0.2;
    const chunk = fx.look.chunk;
    const Q = R * ROOM;
    // The centre slides along x on the receiving surface as the ripple spreads, with staggered height off the floor.
    const ground = { space: 'ground' as const, facing: 'floor' as const };
    const centre = (life: number, z = 0) => (u: number): [number, number, number] => [drift * ease.outCubic(u) * life, 0, z];

    // One ring of the ripple: its radius runs out fast and slow, its band thins from `thickness` to a hairline, and it
    // is gone by its end. In flat themes there is no see-through paint: the band thins to nothing instead.
    const flatBand = keys([0, 1], [0.7, 0.5], [1, 0]);
    const band = (w: number) => {
      if (soft) return ramp(w * 1.3, w * 0.3, ease.out);
      // Flat themes: a solid band that holds most of its width and closes at the very end; pixel art keeps it at least
      // as wide as three art pixels, or the band would be gone.
      const base = Math.max(w * chunk * 1.5, fx.look.theme.pixel > 0 ? 0.2 : 0);
      return (u: number) => base * flatBand(u);
    };
    const ripple = (name: string, i: number): void => {
      const life = F * (1 - 0.1 * i);
      const at = i * STAGGER;
      const w = thickness * (1 - 0.18 * i);
      const lead = i === 0;
      const paint = lead ? 'primary' : 'accent';
      const size = Q * (1 - 0.08 * i);
      const reach = (REACH * (1 - 0.08 * i)) / ROOM;
      const width = band(w / size);
      if (soft) {
        fx.shape(ring, {
          ...ground, name, at, dur: life, pos: centre(life, lead ? 0.05 : 0.08 + i * 0.02), size: R * (1 - 0.08 * i) * ROOM, color: paint, color2: 'secondary', glow: 1,
          alpha: keys([0, 0], [0.06, 1], [0.55, lead ? 1 : 0.8], [1, 0]),
          p: { radius: (u) => (0.05 + (reach - 0.05) * ease.outCubic(u)), width, bloom: 0.8 },
        });
      } else {
        fx.shape(solidRing, {
          ...ground, name, at, dur: life, pos: centre(life, lead ? 0.05 : 0.08 + i * 0.02), size, color: paint, color2: 'secondary', glow: 0,
          p: { radius: (u) => 0.05 + (reach - 0.05) * ease.outCubic(u), width },
        });
      }
    };
    ripple('ripple', 0);
    for (let i = 1; i < rings; i++) ripple('echo', i);

    // ---- the ink wash: a pale band just behind the leading ring. See-through paint, so only soft styles draw it.
    if (soft) {
      const wash = fx.p.wash;
      fx.shape(disc, {
        ...ground, name: 'wash', dur: F, pos: centre(F, 0.015), size: Q, color: 'secondary', color2: 'secondary', glow: 0.6,
        alpha: (u) => wash * 0.45 * (1 - u) * Math.min(1, u * 8),
        p: { radius: (u) => (0.05 + (REACH / ROOM - 0.05) * ease.outCubic(u)) * 0.96, hole: (u) => (0.05 + (REACH / ROOM - 0.05) * ease.outCubic(u)) * 0.45, bloom: 0.5 },
      });
    }

    // ---- the touch: a bright dot where the finger lands, which squashes quickly out of sight
    const dot = 0.32 * fx.p.touch * chunk;
    fx.shape(disc, {
      ...ground, name: 'touch', dur: 0.22, pos: [0, 0, 0.12], size: dot * 1.6, color: 'core', color2: 'core', glow: 0.8,
      alpha: fall(0.6, ease.out), p: { radius: ramp(0.6, 0.35, ease.out), bloom: 0.5 },
    });

    // ---- motes thrown out with the leading ring across 3D space above the surface
    fx.sprites({
      name: 'motes', space: 'ground', sprite: 'mote', count: Math.round(fx.p.motes * n), emit: 0.06, life: [0.5 * F, 0.9 * F],
      from: { shape: 'ring', r: 0.12 },
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0.08], r: 0.14 }, tilt: 0.32, dragZ: 2.2, flowZ: 0.16 },
      speed: [R * 1.8, R * 3], drag: 3,
      size: [0.04, 0.08], sizeOver: fall(0.15), alphaOver: fx.look.theme.pixel > 0 ? undefined : fall(0.5, ease.out),
      color: ['accent', 'primary', 'core'], glow: 1,
    });

    fx.sound('pop', { volume: 0.5 });
  },
});
