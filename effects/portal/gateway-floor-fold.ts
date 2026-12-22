import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

const duration = 2.15;
const smooth = (t: number) => ease.smooth(clamp01(t));

// Walk from the left hinge over the semicircular head and down to the right hinge.
function arch(s: number, radius: number, rise: number): [number, number] {
  const stem = rise - radius;
  const length = 2 * stem + Math.PI * radius;
  const along = s * length;
  if (along < stem) return [-radius, along];
  if (along > length - stem) return [radius, length - along];
  const a = (along - stem) / radius;
  return [-radius * Math.cos(a), stem + radius * Math.sin(a)];
}

export default defineEffect({
  id: 'portal.gateway-floor-fold', category: 'portal', title: 'Gateway folds into the floor',
  use: 'Place at the midpoint of the threshold when an upright portal swings down on its foot hinges and locks flush into the floor.',
  find: {
    en: ['gateway folds into floor', 'portal folds down', 'hinged archway closes', 'gate swings flat into ground', 'retractable doorway', 'floor portal seal'],
    zh: ['传送门折入地板', '拱门向下翻倒', '门框收进地面', '传送门关闭', '铰链门折平'],
  },
  events: ['teleport.out'], timing: 'once', duration, elemental: true,
  kind: 'deform', objects: ['socket', 'arch', 'hinges'],
  center: [0.58, 0.7], extent: 2.4, extentMax: 3.1,
  params: {
    height: { default: 2.78, min: 2.25, max: 3.35, about: 'Distance from the hinge axis to the crown in world units.' },
    span: { default: 0.96, min: 0.66, max: 1.19, about: 'Half the opening between the two hinge pins.' },
    rail: { default: 0.21, min: 0.14, max: 0.3, about: 'Width of the arch moulding and its recessed floor track.' },
    depth: { default: 0.46, min: 0.31, max: 0.58, about: 'Foreshortening of the arch along the floor.' },
    swing: { default: 0.49, min: 0.34, max: 0.57, about: 'Fraction of the play spent turning the arch through a quarter circle.' },
    spokes: { default: 5, min: 3, max: 8, about: 'Number of points in the turning seal inside the gateway.' },
    seal: { default: 0.54, min: 0.32, max: 0.73, about: 'Radius of the seal as a fraction of the half opening.' },
  },
  variants: {
    sunVault: { about: 'A weighty golden arch folds slowly around an eight-pointed sun.', colors: ['#f9ac49', '#63384c', '#ffe99b'], params: { rail: 0.29, span: 1.15, swing: 0.56, spokes: 8, seal: 0.71 }, speed: 0.83 },
    slipway: { about: 'A narrow blue passage snaps shut with a small triangular seal.', colors: ['#40d7ff', '#264d98', '#b4ffc8'], params: { span: 0.69, height: 3.2, swing: 0.35, rail: 0.15, spokes: 3 }, speed: 1.25 },
    crypt: { about: 'A low violet crypt door seats in a deep recess without the central seal.', colors: ['#af7aff', '#493266', '#ff9ac7'], params: { height: 2.29, depth: 0.57, span: 1.12 }, parts: { seal: { off: true } } },
  },
  build(fx) {
    const { height, span, rail, depth, swing, spokes, seal } = fx.p as Record<
      'height' | 'span' | 'rail' | 'depth' | 'swing' | 'spokes' | 'seal', number>;
    const phase = fx.rand.next() * TAU;
    const skew = fx.rand.range(0.42, 0.53);
    const calm = fx.reduced;
    const start = calm ? 0.025 : 0.12;
    const land = 0.12 + swing;
    const power = Math.sqrt(fx.intensity);
    const turn = (u: number) => {
      const t = clamp01((u - start) / (land - start));
      return Math.PI * 0.5 * (calm ? smooth(t) : t * t * (2 - t));
    };
    // Project upright and floor axes into 3D space; 2D hosts drop z and preserve the original oblique view.
    const project = (x: number, y: number, a: number): [number, number, number] => {
      const z = y * Math.sin(a);
      return [x + skew * z, 0.17 * x + y * Math.cos(a) - depth * z, z * 0.72];
    };
    const flat = Math.PI * 0.5;
    const close = (u: number) => 1 - smooth((u - 0.75) / 0.18);
    const thickness = (u: number) => rail * power * close(u);
    const pin = (u: number) => rail * power * (1 - smooth((u - 0.71) / 0.105));
    const band = { dur: duration, taper: () => 1, segments: 40 };
    const retract = (u: number) => 0.5 * smooth((u - 0.75) / 0.16);
    const rails = { ...band, tail: retract, head: (u: number) => 1 - retract(u) };
    const outline = (s: number, a: number, inset = 0) => {
      const [x, y] = arch(s, span - inset, height - inset);
      return project(x, y, a);
    };
    fx.ribbon({ ...rails, name: 'socket', path: s => outline(s, flat),
      width: u => thickness(u) * 1.32, color: 'secondary', glow: 0 });
    // Broken paving joints sit outside the socket, never crossing the opening.
    for (const side of [-1, 1]) {
      for (const fraction of [0.05, 0.48, 0.88]) {
        const y = height * fraction;
        const x = Math.sqrt(span ** 2 - Math.max(0, y - height + span) ** 2);
        fx.ribbon({ name: 'socket', dur: duration, segments: 2, head: close,
          path: s => project(side * (x + rail * 0.64 + s * span * 0.59), y, flat),
          width: u => thickness(u) * 0.48 * close(u), taper: s => 1 - 0.65 * s,
          color: ['secondary', 'primary'], glow: 0 });
      }
    }
    fx.ribbon({ ...rails, name: 'socket', path: s => outline(s, flat),
      width: u => thickness(u) * 0.31, color: 'accent', glow: 0.05 });
    fx.ribbon({ ...rails, name: 'hinges', path: s => project(span * (2 * s - 1), 0, 0),
      width: u => thickness(u) * 0.8, color: ['secondary', 'primary', 'secondary'], segments: 8 });

    const points = Math.round(spokes);
    const sealLife = (u: number) => 1 - smooth((u - land - 0.055) / 0.18);
    const radius = (u: number) => span * seal * sealLife(u);
    const glyph = (s: number, u: number, r: number) => {
      const angle = TAU * s + phase + (calm ? 0 : 1.8 * smooth(u / land));
      return project(Math.cos(angle) * r, height * 0.49 + Math.sin(angle) * r, turn(u));
    };
    fx.ribbon({ ...band, name: 'seal', head: sealLife, path: (s, u) => glyph(s, u, radius(u)),
      width: u => radius(u) * 0.21 * power, color: 'accent', glow: 0.4 });
    fx.ribbon({ ...band, name: 'seal', head: sealLife, segments: 2 * points,
      path: (s, u) => glyph(s, u, radius(u) * (0.59 + 0.27 * Math.cos(points * TAU * s))),
      width: u => radius(u) * 0.24 * power, color: 'primary', glow: 0.32 });

    fx.ribbon({ ...rails, name: 'arch', path: (s, u) => outline(s, turn(u)),
      width: u => thickness(u) * 1.23, color: 'secondary', glow: 0 });
    fx.ribbon({ ...rails, name: 'arch', path: (s, u) => outline(s, turn(u)),
      width: u => thickness(u) * 0.78, color: 'primary', glow: 0.14 });
    fx.ribbon({ ...rails, name: 'inlay', path: (s, u) => outline(s, turn(u), rail * 0.78),
      width: u => thickness(u) * 0.32, color: ['accent', 'core', 'accent'], glow: 0.52 });
    for (const side of [-1, 1]) {
      // Two pulses race up the jambs, meeting at the keystone as it seats.
      const progress = (u: number) => smooth((u - start) / (land - start));
      fx.ribbon({ ...band, name: 'inlay', segments: 32,
        path: (s, u) => outline(0.5 + side * (0.5 - s * 0.5), turn(u)),
        head: u => 0.23 + 0.77 * progress(u), tail: u => progress(u) * 0.78 + 0.22 * smooth((u - land) / 0.15),
        width: u => thickness(u) * 0.53, color: ['primary', 'accent', 'core'], glow: 0.65 });
      fx.shape(disc, { name: 'hinges', dur: duration, pos: project(side * span, 0, 0),
        size: u => pin(u) * 1.23, color: 'secondary', color2: 'accent', glow: 0,
        p: { radius: 0.87, hole: -0.1, bloom: 0 } });
      fx.shape(disc, { name: 'hinges', dur: duration, pos: project(side * span, 0, 0),
        size: u => pin(u) * 0.54, color: 'accent', color2: 'core', glow: 0.35,
        p: { radius: 0.84, hole: -0.1, bloom: 0 } });
    }
    fx.ribbon({ name: 'contact', at: land * duration, dur: 0.47, segments: 64, taper: () => 1,
      path: (s, u) => outline(s, flat, -rail * (0.55 + 1.35 * ease.outCubic(u))),
      width: u => rail * power * (calm ? 0.31 : 0.57) * (1 - u) ** 2, color: ['accent', 'core', 'accent'], glow: 0.52 });
    fx.signal('seated', land * duration);
    fx.sound('whoosh', { at: start * duration, volume: 0.43, pitch: 0.82 });
    fx.sound('hit', { at: land * duration, volume: 0.54, pitch: 0.73 });
  },
});
