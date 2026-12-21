import { defineEffect, TAU } from '../../core/index.ts';
import { floatingFilm } from '../../shapes/floating-film.ts';
import type { Role, Sprite, Vec2, Vec3 } from '../../core/index.ts';

type Params = 'count' | 'radius' | 'spread' | 'bob' | 'sway' | 'cycles' | 'rim' | 'focus' | 'shine';

/** One suspended bubble with its resting place in the 3D pocket and its own bob. */
interface Bubble {
  x: number;
  y: number;
  z: number;
  r: number;
  phase: number;
  drift: number;
  lift: number;
  rate: number;
  end: number;
}

type MarkAlpha = number | ((u: number) => number);

export default defineEffect({
  id: 'ambient.bobbing-bubbles',
  title: 'Bobbing bubbles',
  category: 'ambient',
  use: 'Place at the centre of a pocket of suspended bubbles that float up and down without drifting away.',
  find: {
    en: ['bubbles floating up and down', 'bobbing bubbles', 'hovering soap bubbles', 'suspended bubbles changing focus'],
    zh: ['上下浮动的气泡', '悬浮泡泡', '上下起伏的肥皂泡', '变焦气泡'],
  },
  kind: 'bubbles', objects: [], elemental: true, events: ['ambient.dust'],
  timing: 'loop', duration: 6, release: 0.55, extent: 2.45, extentMax: 3.45,
  params: {
    count: { default: 12, min: 6, max: 15, about: 'Number of bubbles across the three depth planes.' },
    radius: { default: 0.42, min: 0.28, max: 0.55, about: 'Radius of the largest bubbles in units.' },
    spread: { default: 1.65, min: 1.25, max: 2.22, about: 'Half-width of the pocket at rest.' },
    bob: { default: 0.64, min: 0.18, max: 1, about: 'Vertical excursion either side of the resting height.' },
    sway: { default: 0.2, min: 0.04, max: 0.46, about: 'Sideways drift as the bubbles reverse direction.' },
    cycles: { default: 2, min: 1, max: 4, about: 'Whole bobs per loop for the foreground bubbles.' },
    rim: { default: 0.074, min: 0.042, max: 0.115, about: 'Thickness of the coloured skin relative to the bubble.' },
    focus: { default: 0.8, min: 0.1, max: 1, about: 'How strongly a retreating bubble softens and shrinks.' },
    shine: { default: 1, min: 0.6, max: 1.45, about: 'Size of the reflected light on each bubble.' },
  },
  variants: {
    lullaby: { about: 'A few large bubbles barely move in a calm pool.', params: { count: 6, cycles: 1, radius: 0.54, bob: 0.26, sway: 0.1 } },
    fizz: { about: 'Small lively beads bob quickly over a broad area.', params: { count: 15, radius: 0.29, cycles: 4, spread: 2, rim: 0.104 } },
    swell: { about: 'A loose cluster rolls with a deep cross-current.', params: { bob: 1, sway: 0.46, spread: 1.28, count: 9, focus: 1 }, hue: 75 },
  },
  build(fx) {
    const { count, radius, spread, bob, sway, cycles, rim, focus, shine } = fx.p as Record<Params, number>;
    const calm = fx.reduced;
    const motion = calm ? 0.17 : 1;
    const total = Math.min(15, Math.max(3, Math.round(count * Math.sqrt(fx.intensity))));
    const turn = fx.rand.range(0, TAU);
    const period = fx.duration;
    const soft = fx.look.edge > 0.2;
    const inked = fx.look.outline > 0;
    const roles: readonly (readonly [Role, Role, Role])[] = [
      ['secondary', 'accent', 'core'],
      ['primary', 'secondary', 'core'],
      ['accent', 'primary', 'core'],
    ];
    // Resting depth of each plane along the view axis: distant behind, foreground in front.
    const planeZ = [-1.15, 0, 1.15];
    // Sprite layers receive the scene's wind, lift and gravity; the original shape layers did not, and over a 6 s
    // suspended loop those forces would blow the bubbles out of the pocket. Set the sprite's own gravity vector to
    // cancel them in the effect's axes, so the pocket stays suspended while the game's forces still reach it.
    const gScale = fx.look.gravity;
    const gravity: Vec2 | undefined = gScale !== 0 && (fx.look.wind !== 0 || fx.look.lift !== 0)
      ? [-fx.look.wind / gScale, -fx.look.lift / gScale] : undefined;
    // Distribute the resting points on a flattened spiral, then paint from the back plane forward.
    for (let plane = 0; plane < 3; plane++) {
      const bubbles: Bubble[] = [];
      for (let i = plane; i < total; i += 3) {
        const angle = turn + i * 2.39996 + fx.rand.range(-0.13, 0.13);
        const reach = spread * Math.sqrt((i + 0.45) / total);
        // Keep the widest bubbles in separate lanes so two rims cannot stay nested for a whole bob.
        const lane = (Math.floor(i / 3) + 0.5) / Math.floor(total / 3);
        const x = plane === 2 ? spread * (lane * 2 - 1) : reach * Math.cos(angle);
        const y = 0.72 * reach * Math.sin(angle);
        const phase = fx.rand.range(0, TAU);
        const drift = fx.rand.range(0, TAU);
        const lift = bob * motion * fx.rand.range(0.67, 1);
        const r = radius * (0.51 + 0.24 * plane) * fx.rand.range(0.8, 1.04) * 1.24 / 0.83;
        const rate = calm ? 1 : Math.round(cycles) + (plane === 0 ? 1 : 0);
        const end = fx.rand.range(0.58, 0.84);
        // Spread each bubble a little within its plane, derived from its own phase so the random stream is unchanged.
        const z = planeZ[plane]! + Math.sin(phase * 3.7 + drift * 1.9 + i * 1.3) * 0.17;
        bubbles.push({ x, y, z, r, phase, drift, lift, rate, end });
      }
      const [rimRole, skinRole, glintRole] = roles[plane]!;
      const name = plane === 0 ? 'distant' : 'foreground';
      // Each bubble is built from a handful of perfectly aligned marks: the translucent film body, halo, rim,
      // lower-lip light, caustic arc and window reflection. One-particle sprite layers share the same resting
      // point and deterministic pull curve, so every mark of a bubble moves as one, and flight.from3d places the
      // whole bubble at its plane depth in three.js while the planar `from` keeps the 2D projection intact.
      bubbles.forEach(b => {
        const wave = (u: number) => b.phase + TAU * b.rate * u + 0.26 * Math.sin(TAU * u + b.drift);
        const depth = (u: number) => 0.5 + 0.5 * Math.cos(TAU * u + b.drift);
        const blur = (u: number) => focus * (0.14 * (2 - plane) + 0.7 * depth(u) * motion);
        const sizeAt = (u: number) => b.r * (1 - 0.21 * blur(u));
        const squeeze = (u: number) => 0.044 * motion * Math.cos(2 * wave(u));
        const radY = (u: number) => sizeAt(u) * 0.669 * (1 + squeeze(u));
        const radX = (u: number) => sizeAt(u) * 0.669 * (1 - squeeze(u));
        const aspect = (u: number) => radX(u) / radY(u);
        const tilt = (u: number) => 0.22 * motion * Math.sin(wave(u) + b.drift);
        const halo = (u: number) => 1 + 0.42 * blur(u);
        const calmBlur = (u: number) => 1 - 0.5 * Math.min(1, blur(u));
        const swing = (u: number) => Math.sin(wave(u));
        const dx = sway * motion;
        const dy = b.lift;
        // Reference visible radius for the fixed mark offsets: the film's own 0.669 of its half-size.
        const R = 0.669 * b.r;
        const rimScale = 0.86 + 1.9 * rim;
        const shrink = (t: number) => Math.max(0, 1 - (t / b.end) ** 2) ** 2;
        // At the focal plane draw the continuous film, including its refracted lower edge.
        // The outer planes use spatial marks since a shape has no independent Z offset.
        if (plane === 1) {
          fx.shape(floatingFilm, {
            name: 'middle',
            pos: u => [b.x + dx * Math.sin(TAU * u + b.drift), b.y + dy * swing(u)],
            size: [u => sizeAt(u) * (1 - squeeze(u)), u => sizeAt(u) * (1 + squeeze(u))],
            color: rimRole, color2: skinRole, color3: glintRole, glow: 0.24,
            p: { rim: rim * (fx.look.solid > 0 ? 1.66 : 1.08), blur, shine, tilt },
            close: { size: shrink },
          });
          return;
        }
        const addMark = (
          sprite: Sprite, color: Role, glow: number, ox: number, oy: number,
          alpha: MarkAlpha, size: (u: number) => number,
          shape: { aspect?: (u: number) => number; rot?: (u: number) => number } = {},
        ): void => {
          const x0 = b.x + ox;
          const y0 = b.y + oy;
          const at3: Vec3 = [x0, y0, b.z];
          const to: Vec2 = [x0 + dx, y0 + dy];
          fx.sprites({
            name, sprite, count: 1, life: period, emit: 0, speed: 0,
            from: { shape: 'point', at: [x0, y0] },
            flight: { from3d: { shape: 'sphere', at: at3, r: 0 }, tilt: 0, dragZ: 0 },
            pull: { to, over: swing },
            ...(gravity ? { gravity } : {}),
            size: 0.8, aspect: 1, rot: 0, alpha: 1, alphaOver: 1,
            color, glow,
            close: { size: shrink, alpha: ox || oy ? t => Math.max(0, 1 - 3 * t / b.end) ** 2 : 1 },
            each(p) {
              const u = p.u;
              p.size = size(u);
              p.aspect = shape.aspect ? shape.aspect(u) : aspect(u);
              p.rot = shape.rot ? shape.rot(u) : 0;
              p.alpha = typeof alpha === 'number' ? alpha : alpha(u);
            },
          });
        };
        // 1. Translucent film body and the soft halo it spreads into as it leaves focus.
        if (soft) {
          addMark('glow', skinRole, 0.35, 0, 0,
            (u) => (0.10 + 1.6 * rim) * (1 - 0.35 * Math.min(1, blur(u))),
            (u) => radY(u) * 0.98);
          if (!calm) addMark('glow', rimRole, 0.5, 0, 0,
            (u) => 0.08 + 0.34 * Math.min(1, blur(u)),
            (u) => radY(u) * halo(u));
        }
        // 2. Coloured rim: thicker skin reaches farther out around the bubble. In an inked flat theme a ring's ink
        // outline would consume its whole band, so the rim is an outlined disc around a soft inner skin; other
        // themes use a coloured ring, doubled with the skin colour in flat themes so the rim carries both skin tones.
        if (soft) {
          addMark('ring', rimRole, 0.45, 0, 0,
            (u) => 0.9 * calmBlur(u), (u) => radY(u) * rimScale / 0.86);
        } else if (inked) {
          addMark('disc', rimRole, 0.06, 0, 0, 1, (u) => radY(u) * rimScale / 0.86);
          addMark('glow', skinRole, 0.15, 0, 0,
            (u) => 0.62 + 0.2 * Math.min(1, blur(u)), (u) => radY(u) * 0.64);
        } else {
          addMark('ring', rimRole, 0.08, 0, 0, 1, (u) => radY(u) * rimScale / 0.86);
          addMark('ring', skinRole, 0.08, 0, 0, 1, (u) => radY(u) * rimScale * 0.75 / 0.86);
        }
        // 3. Band of light in the lower lip, and the arc of caustic above it.
        if (soft) {
          if (!calm) addMark('glow', skinRole, 0.55, 0.05 * R, -0.30 * R,
            (u) => 0.30 * (1 - 0.4 * Math.min(1, blur(u))),
            (u) => radY(u) * 0.44, { aspect: (u) => aspect(u) * 1.7 });
          addMark('glow', glintRole, 0.55, 0.06 * R, -0.54 * R,
            (u) => 0.30 * (1 - 0.4 * Math.min(1, blur(u))),
            (u) => radY(u) * 0.30, { aspect: (u) => aspect(u) * 2.0 });
        } else {
          if (!calm) addMark('disc', skinRole, 0.06, 0.05 * R, -0.40 * R,
            1, (u) => radY(u) * 0.14, { aspect: (u) => aspect(u) * 2.4 });
          addMark('disc', glintRole, 0.06, 0.04 * R, -0.52 * R,
            1, (u) => radY(u) * 0.16, { aspect: (u) => aspect(u) * 2.1 });
        }
        // Place short tangent strokes along the reflected window and the lower caustic.
        // Each stroke follows the same tilt, squeeze and sway as its parent film.
        const arc = (angle: number, span: number, distance: number, thickness: number, steps: number, role: Role) => {
          fx.sprites({
            name, sprite: 'disc', count: steps, life: period, emit: 0, speed: 0,
            from: { shape: 'point', at: [b.x, b.y] },
            flight: { from3d: { shape: 'sphere', at: [b.x, b.y, b.z], r: 0 } },
            pull: { to: [b.x + dx, b.y + dy], over: swing },
            ...(gravity ? { gravity } : {}),
            size: 0.8, alphaOver: 1, color: role, glow: soft ? 0.56 : 0.15,
            close: { size: shrink, alpha: t => Math.max(0, 1 - 3 * t / b.end) ** 2 },
            each(p) {
              const u = p.u;
              const a = angle + span * ((p.i + 0.5) / p.n - 0.5) + tilt(u);
              p.x += distance * radX(u) * Math.cos(a);
              p.y += distance * radY(u) * Math.sin(a);
              p.rot = a + Math.PI / 2;
              p.size = radY(u) * thickness;
              p.aspect = Math.max(1, distance * span / (p.n * thickness));
              p.alpha *= soft ? calmBlur(u) : 1;
            },
          });
        };
        arc(2.25, 0.88, 0.67, 0.12 * shine, 5, glintRole);
        if (!calm) arc(-1.14, 1.18, 0.72, 0.08, 7, skinRole);
        if (!calm) addMark('disc', glintRole, soft ? 0.85 : 0.35, -0.42 * R, 0.02 * R,
          soft ? 0.88 : 1, (u) => radY(u) * 0.06 * shine / 0.86,
          { aspect: () => 1, rot: (u) => tilt(u) });
      });
    }
    fx.sound('rise', { loop: true, volume: 0.08, pitch: 0.55 });
  },
});
