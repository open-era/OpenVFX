import { defineEffect, ease } from '../../core/index.ts';
import { burst, disc } from '../../shapes/basic.ts';
import { jarLid, pantryShelf, preservingJar } from '../../shapes/jar-shelf-slide.ts';

const unit = (v: number): number => Math.max(0, Math.min(1, v));

export default defineEffect({
  id: 'ambient.jar-shelf-slide',
  title: 'Glass jar sliding into shelf',
  category: 'ambient',
  use: 'Play at the middle of a shelf surface when a player slides a jar of preserves into its place on the right.',
  find: {
    en: ['glass jar sliding into shelf', 'slide a jar onto a shelf', 'put away preserves', 'pantry restock', 'jam jar gliding into place', 'stock a kitchen shelf'],
    zh: ['玻璃罐滑入架子', '果酱罐滑上置物架', '厨房货架补货', '收好玻璃瓶'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.6,
  extent: 2.12, extentMax: 2.36, center: [0, 1.46],
  kind: 'sweep', objects: ['shelf', 'glass', 'lid'],
  params: {
    width: { default: 0.81, min: 0.63, max: 0.94, about: 'Half-width of the jar mould in shelf units.' },
    height: { default: 1.04, min: 0.8, max: 1.23, about: 'Half-height of the jar mould from foot to lid.' },
    travel: { default: 1.8, min: 1.16, max: 2.13, about: 'Distance the jar slides along the board.' },
    glide: { default: 0.52, min: 0.37, max: 0.61, about: 'Share of the play before the jar meets the stop.' },
    fill: { default: 0.48, min: 0.22, max: 0.82, about: 'Fraction of the rounded body filled with preserves.' },
    wall: { default: 0.086, min: 0.052, max: 0.145, about: 'Thickness of the pressed glass rim.' },
    lip: { default: 0.14, min: 0.09, max: 0.195, about: 'Thickness of the shelf front.' },
    stop: { default: 0.69, min: 0.36, max: 1.08, about: 'Height of the upright at the end of the shelf.' },
    ribs: { default: 10, min: 5, max: 17, about: 'Number of vertical flutes around the cap face.' },
    glint: { default: 0.26, min: 0.14, max: 0.42, about: 'Size of the reflection when the glass settles.' },
  },
  variants: {
    strawberry: { about: 'A squat, full jar of red jam with a broad gold lid.', colors: ['#9edcde', '#743641', '#ee4157', '#fff7cb'], parts: { lid: { colors: '#ffb646' } }, params: { width: 0.94, height: 0.82, fill: 0.79, ribs: 7 } },
    apothecary: { about: 'A tall slender vial of violet extract on a high-backed shelf.', colors: ['#7fefdc', '#574387', '#b36cff', '#ffffec'], params: { width: 0.64, height: 1.21, fill: 0.29, stop: 1.08, glide: 0.61 } },
    quickStock: { about: 'A small jar slides a short way and slots into place quickly.', scale: 0.78, speed: 1.35, params: { travel: 1.18, glide: 0.38, lip: 0.1, height: 0.9, glint: 0.39 } },
  },
  build(fx) {
    const { width, height, travel, glide, fill, wall, lip, stop, ribs, glint } = fx.p as Record<
      'width' | 'height' | 'travel' | 'glide' | 'fill' | 'wall' | 'lip' | 'stop' | 'ribs' | 'glint', number>;
    const calm = fx.reduced;
    const phase = fx.rand.next();
    const run = travel * (calm ? 0.28 : 1);
    const rest = 1.44 - width * 0.825;
    // Extend the feed end for wide jars without moving the face of the stop.
    const extra = Math.max(0, travel + 1.65 * width + 0.045 - 3.13) / 1.779;
    const span = fx.duration;
    const dock = glide * span;
    // Contract the assembled silhouette around the contact plane, not each layer's centre.
    const scale = (u: number) => 1 - ease.smooth(unit((u - 0.75) / 0.21));
    const slide = (u: number) => ease.smooth(unit((u - 0.04) / (glide - 0.04)));
    const recoil = (u: number) => Math.sin(Math.PI * unit((u - glide) / 0.105));
    const x = (u: number) => scale(u) * (rest - run * (1 - slide(u)) - (calm ? 0 : 0.052) * recoil(u));
    const sway = (u: number) => {
      const t = Math.max(0, u - glide);
      return calm ? 0 : -0.106 * Math.sin(2 * Math.PI * slide(u)) + 0.19 * Math.sin(48 * t) * Math.exp(-12 * t);
    };
    // The shelf top is the shared shrink pivot. Its depth keeps the 30-degree
    // flat mesh projection aligned with the painted front of the plank.
    const top = 0.72;
    const away = (2 - Math.sqrt(3)) * top;
    const board = 0.96 * (1.76 + extra);
    const front = width * 0.87;
    fx.mesh({ name: 'shelf', dur: span, size: scale, pos: [0, away, top],
      radius: u => -0.819 * extra * scale(u),
      geometry: { kind: 'extrude', depth: 2 * front, bevel: lip * 0.14,
        outline: [[-board, 0], [-board, -1.8 * lip], [board, -1.8 * lip], [board, 0]] },
      color: 'secondary', color2: 'primary', color3: 'core', rim: 0.1, emissive: 0, fallback: 'none' });
    fx.mesh({ name: 'shelf', dur: span, size: scale, pos: [0, away, top],
      radius: u => (1.76 * 0.873 + 0.054 * extra) * scale(u),
      geometry: { kind: 'extrude', depth: 1.6 * front, bevel: 0.018,
        outline: [[-0.09, 0], [0.09, 0], [0.09, 1.8 * stop], [-0.09, 1.8 * stop]] },
      color: 'secondary', color2: 'primary', color3: 'core', rim: 0.1, emissive: 0, fallback: 'none' });
    fx.shape(pantryShelf, {
      name: 'shelf', dur: span, facing: 'upright',
      pos: u => [-0.819 * extra * scale(u), top + 1.008 * scale(u), front * scale(u) - away],
      size: [u => (1.76 + extra) * scale(u), u => 1.8 * scale(u)],
      color: 'secondary', color2: 'primary', color3: 'core', p: { lip, stop }, glow: 0,
    });
    fx.shape(disc, {
      name: 'contact', dur: span, facing: 'floor', pos: u => [x(u), top + 0.006 * scale(u), -away],
      size: [u => width * 1.02 * scale(u), u => 0.085 * scale(u)], color: 'secondary', color2: 'dark',
      p: { radius: 0.83, hole: -0.1, bloom: 0 }, glow: 0,
    });
    const vessel = { dur: span, pos: [0, away, top] as const, size: scale, radius: x, emissive: 0, fallback: 'none' as const };
    const turn = (profile: [number, number][]) => ({ kind: 'lathe' as const, segments: 18,
      profile: profile.map(([r, h]): [number, number] => [r * width, h * height]) });
    const inner = 0.825 - wall - 0.038;
    const level = 0.18 + 1.27 * fill;
    fx.mesh({ ...vessel, name: 'glass', color: 'accent', color2: 'accent', color3: 'core', rim: 0.13,
      geometry: turn([[inner - 0.12, 0.165], [inner, 0.235], [inner, level - 0.025], [inner - 0.035, level]]) });
    // Opaque styles describe clear glass by the rolled foot and neck, leaving the window empty.
    const opaque = fx.look.solid > 0;
    if (opaque) {
      fx.mesh({ ...vessel, name: 'glass', color: 'primary', color2: 'primary', color3: 'core', rim: 0.35,
        geometry: turn([[0.61, 0], [0.755, 0.052], [0.79, 0.11], [0.72, 0.14]]) });
      fx.mesh({ ...vessel, name: 'glass', color: 'primary', color2: 'primary', color3: 'core', rim: 0.35,
        geometry: turn([[0.61, 1.49], [0.592, 1.51], [0.592, 1.65]]) });
    } else {
      fx.mesh({ ...vessel, name: 'glass', color: 'primary', color2: 'primary', color3: 'core', alpha: 0.19, rim: 0.65,
        geometry: turn([[0.61, 0], [0.755, 0.052], [0.825, 0.215], [0.825, 1.275], [0.762, 1.427],
          [0.61, 1.49], [0.592, 1.51], [0.592, 1.65]]) });
    }
    fx.mesh({ ...vessel, name: 'lid', color: 'accent', color2: 'secondary', color3: 'core', rim: 0.36, alpha: opaque ? 1 : 0.72,
      geometry: turn([[0.59, 1.64], [0.71, 1.67], [0.71, 1.772], [0.66, 1.805]]) });
    fx.shape(preservingJar, {
      name: 'glass', dur: span, pos: u => [x(u), top + 0.9 * height * scale(u), -away],
      size: [u => width * scale(u), u => height * scale(u)], color: 'primary', color2: 'accent', color3: 'core', glow: 0,
      p: { level: -0.72 + 1.27 * fill, tilt: sway, gleam: u => -0.57 + phase * 0.13 + (calm ? 0 : 0.24 * slide(u)), wall },
    });
    fx.shape(jarLid, {
      name: 'lid', dur: span, pos: u => [x(u), top + 1.69 * height * scale(u), -away],
      size: [u => width * 0.81 * scale(u), u => height * 0.163 * scale(u)],
      color: 'accent', color2: 'secondary', color3: 'core', p: { ribs: Math.round(ribs) }, glow: 0,
    });
    fx.shape(burst, {
      name: 'gleam', at: dock, dur: span * 0.18,
      pos: u => [x(glide + 0.18 * u) - 0.68 * width * scale(glide + 0.18 * u), top + 1.43 * height * scale(glide + 0.18 * u), -away + width * 0.36 * scale(glide + 0.18 * u)],
      size: u => glint * (calm ? 0.55 : Math.sqrt(fx.intensity)) * Math.sin(Math.PI * u) ** 2,
      rot: 0.2 * (phase - 0.5), color: 'core', color2: 'primary', glow: 0.6,
      p: { spikes: 4, inner: 0.23, sharp: 1.9, radius: 0.95, jitter: 0.035 },
    });
    fx.signal('shelved', dock);
    fx.sound('hit', { at: dock, volume: 0.22, pitch: 1.65 });
  },
});
