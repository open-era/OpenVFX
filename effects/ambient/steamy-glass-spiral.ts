import { defineEffect, keys } from '../../core/index.ts';
import { spiralPool } from '../../shapes/ambient-steamy-glass-spiral-depth.ts';
import { fingerMist } from '../../shapes/finger-mist.ts';

const duration = 3.6;
// Share of the patch's half-size that the fogged body hangs below the pane's centre: lifting the card by this
// stands the fogged pane on the floor through the effect origin, and the declared centre rises with it so the 2D
// framing and projection are unchanged.
const FOOT = 0.82;
// Middle of the framed square at default parameters: the fogged pane's foot on the floor and its wet pool below it.
const CENTER_Y = 1.5;
function smooth(t: number) {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
}

export default defineEffect({
  id: 'ambient.steamy-glass-spiral',
  title: 'Finger spiral in steamy glass',
  category: 'ambient',
  use: 'Play over a fogged window or mirror as a fingertip draws a spiral to reveal the view beneath.',
  find: {
    en: ['finger spiral in steamy glass', 'wipe a spiral in condensation', 'swirl drawn on a foggy window', 'fingertip doodle on misted mirror', 'wet glass spiral'],
    zh: ['手指在雾玻璃上画螺旋', '水汽玻璃', '雾窗涂鸦', '镜面水珠', '擦出漩涡'],
  },
  events: ['ui.confirm', 'checkpoint'],
  timing: 'once', duration, extent: 2.15, extentMax: 3.3, center: [0, CENTER_Y],
  kind: 'trace', objects: [],
  params: {
    radius: { default: 2, min: 1.3, max: 2.6, about: 'Half-size of the patch of condensation in scene units.' },
    turns: { default: 2.18, min: 1.35, max: 2.85, about: 'Number of turns from the centre out to the lifted fingertip.' },
    width: { default: 0.074, min: 0.046, max: 0.094, about: 'Half-width of the cleared track relative to the patch radius.' },
    drawTime: { default: 1.72, min: 0.9, max: 2.27, about: 'Seconds spent tracing the spiral before the finger lifts.' },
    beads: { default: 7.5, min: 5, max: 15, about: 'Number of droplet cells per radius of the fogged patch.' },
    beadSize: { default: 1, min: 0.68, max: 1.38, about: 'Size of individual beads relative to their spacing.' },
    angle: { default: 0.7, min: -2.5, max: 3, about: 'Direction of the first stroke in radians.' },
  },
  variants: {
    thumb: { about: 'A broad thumb clears one loose curl in a quick gesture.', params: { width: 0.094, turns: 1.4, drawTime: 1.1, angle: -1.6 } },
    fineCoil: { about: 'A fine, tightly wound spiral for a frosty mirror.', colors: ['#94deff', '#45719e', '#caf7fe', '#ffffff'], params: { width: 0.048, turns: 2.8, beads: 15, drawTime: 2.17 } },
    shower: { about: 'Large droplets glisten on a warm, freshly steamed shower door.', colors: ['#ffc6a2', '#976059', '#ffdcb4', '#fff6ea'], params: { beads: 6, beadSize: 1.36, angle: 2.4, turns: 1.85 } },
  },
  build(fx) {
    const { radius, turns, width, drawTime, beads, beadSize, angle } = fx.p as Record<
      'radius' | 'turns' | 'width' | 'drawTime' | 'beads' | 'beadSize' | 'angle', number>;
    const size = radius * Math.sqrt(fx.intensity);
    const soft = fx.look.edge > 0.2;
    const lift = FOOT * size;
    const at: [number, number] = [0, lift];
    const grain = fx.rand.range(1, 35);
    const start = angle + fx.rand.range(-0.15, 0.15);
    // Approximate uniform travel along the length of the coil, easing off as the hand lifts.
    const head = (u: number) => {
      if (fx.reduced) return 1;
      const t = Math.min(1, Math.max(0, (u * duration - 0.24) / drawTime));
      return t * (1.7 - 0.7 * t);
    };
    const cover = (u: number) => smooth(u / 0.095) * (1 - smooth((u - 0.724) / 0.286));
    const pressure = (u: number) => smooth((u - 0.042) / 0.05) * (1 - 0.52 * smooth((u - 0.72) / 0.23));
    const alpha = (u: number) => smooth(u / 0.07) * (1 - smooth((u - 0.85) / 0.138));

    // ---- 3D-first: the condensation patch is an upright pane standing on the floor through the effect origin,
    // over a shallow wet pool that catches the run-off and the drops that fall from its foot. ----
    // 1. Wet pool and run-off ripples on the floor beneath the pane (ground contact mark, lying flat). It belongs
    //    to the condensation beads: water that ran down the pane and gathered at its foot, receding with the fog.
    fx.shape(spiralPool, {
      name: 'beads', space: 'ground', pos: [0, 0],
      size: [1.0 * size, 0.32 * size],
      color: 'primary', color2: 'secondary', color3: 'core',
      glow: soft ? 0.24 : 0.05,
      alpha: (u: number) => alpha(u) * cover(u) * 0.95,
      p: { ripple: (u: number) => (fx.reduced ? 0.32 : u * 2.2), wet: 1, seed: grain },
    });
    // 2. The three condensation passes, unchanged in artwork, colour roles, size and timing, standing upright on
    //    the floor above the wet pool.
    const shared = { head, turns, width, angle: start, grain, beads, sizeDrop: beadSize, cover, pressure };
    fx.shape(fingerMist, { name: 'mist', pos: at, size, alpha, glow: 0, color: 'primary', color2: 'secondary', color3: 'accent', p: { ...shared, layer: 0 } });
    fx.shape(fingerMist, { name: 'waterline', pos: at, size, alpha, glow: 0, color: 'accent', color2: 'secondary', color3: 'core', p: { ...shared, layer: 1 } });
    fx.shape(fingerMist, { name: 'beads', pos: at, size, alpha, glow: 0, color: 'primary', color2: 'secondary', color3: 'core', p: { ...shared, layer: 2 } });
    // 3. Condensation beads on the glass in real depth: world-fixed droplets beading over the pane's face in a
    //    thin slab against the glass, sliding slowly down under gravity and drifting with flow, wind and the
    //    scene's gravity. The callback only masks and swells drops; it never writes a position.
    const TAU = Math.PI * 2;
    // Distance in patch coordinates (the artwork's uv, +-1 over the card) to the traced spiral track.
    const coil = (ux: number, uy: number): number => {
      const r = Math.hypot(ux, uy);
      const raw = (start - Math.atan2(uy, ux + 0.00001)) / TAU;
      const a = raw - Math.floor(raw);
      const spacing = 0.675 / turns;
      const slope = spacing / TAU;
      let d = Infinity;
      for (let i = 0; i < 3; i++) {
        const t = a + i;
        const rr = 0.028 + t * spacing;
        const offset = (r - rr) * slope / Math.max(rr * r + slope * slope, 0.001);
        const near = Math.min(turns, Math.max(0, t + Math.max(-0.9, Math.min(0.9, offset)) / TAU));
        const theta = start - TAU * near;
        d = Math.min(d, Math.hypot(ux - (0.028 + near * spacing) * Math.cos(theta), uy - (0.028 + near * spacing) * Math.sin(theta)));
      }
      return d;
    };
    fx.sprites({
      name: 'beads', sprite: 'drop',
      at: 0.16,
      count: Math.max(1, Math.round(beads * (soft ? 55 : 32) * fx.intensity)),
      emit: 0.9, life: [1.4, 2.35],
      from: { shape: 'box', w: 1.76 * size, h: 1.56 * size, at: [0, lift] },
      flight: { from3d: { shape: 'sphere', at: [0, lift, 0.06 * size], r: 1.14 * size }, tilt: 0.3, dragZ: 1.5, flowZ: 0.02 * size },
      dir: -Math.PI / 2, spread: 0.45,
      speed: [0.015 * size, 0.07 * size],
      gravity: 0.1 * size, drag: 1.1,
      size: [0.016 * size * beadSize, 0.036 * size * beadSize],
      sizeOver: keys([0, 0.7], [0.2, 1], [1, 0.85]),
      alphaOver: keys([0, 0], [0.1, 1], [0.74, 0.85], [1, 0]),
      color: 'core', glow: 0.68,
      each: (p) => {
        const lz = p.z - 0.06 * size;
        const ux = p.x / size;
        const uy = (p.y - lift) / size;
        const edge = Math.min(0.9 - Math.abs(ux), 0.84 - Math.abs(uy));
        const gap = coil(ux * 0.98, uy * 1.04) - width * 1.2;
        if (edge <= 0 || gap <= 0 || Math.abs(lz) >= 0.16 * size) { p.alpha = 0; return; }
        const mask = Math.min(1, edge / 0.08) * Math.min(1, gap / 0.06) * Math.min(1, (0.16 * size - Math.abs(lz)) / (0.04 * size));
        p.alpha *= mask * Math.min(1, p.age / 0.18);
        // Droplets swell and brighten where run-off gathers just outside the wet track.
        const pile = Math.max(0, 1 - gap / 0.26);
        p.size *= 0.7 + 0.5 * pile + 0.35 * p.r[3];
        p.alpha *= 0.5 + 0.5 * Math.max(0.4, pile);
      },
    });
    // 4. Steam lifting off the warm wiped pane into the air in front of it: in soft styles, feathery puffs emitted
    //    through a box in front of the glass, rising (buoyant gravity), curled by flow and pushed by scene wind
    //    and gravity. Flat styles paint solid inked marks, which would hide the wiped coil, so they skip them.
    if (soft) {
      fx.field({
        name: 'mist', sprite: 'puff',
        count: Math.max(1, Math.round(20 * fx.intensity)),
        emit: Math.min(1.3, drawTime * 0.7),
        life: [1.25, 1.95],
        from3d: { shape: 'box', at: [0, lift, 0.12 * size], w: 1.5 * size, h: 1.15 * size, d: 0.7 * size },
        dir: Math.PI / 2, spread: 0.8, tilt: 0.28,
        speed: [0.05 * size, 0.18 * size],
        gravity: -0.11 * size, drag: 0.85, dragZ: 1.2,
        flow: { strength: 0.045 * size, scale: 0.7 * size, scroll: 0.9, z: 0.04 * size },
        size: [0.13 * size, 0.28 * size],
        sizeOver: keys([0, 0.45], [0.32, 0.9], [1, 1.3]),
        alphaOver: keys([0, 0], [0.16, 0.6], [0.6, 0.45], [1, 0]),
        color: ['accent', 'primary', 'secondary'], glow: 0.4,
      });
    }
    // 5. Cool light of the fogged pane around it, breathing with the finger's pressure.
    fx.light({
      name: 'mist', color: 'primary', pos: [0, lift * 0.9], radius: 2.4 * size,
      intensity: (u: number) => (0.3 + 0.55 * pressure(u)) * smooth(u / 0.14) * (1 - smooth((u - 0.82) / 0.17)),
    });
    fx.sound('pop', { at: 0.23, volume: 0.11, pitch: 0.84 });
    fx.sound('pop', { at: 0.24 + drawTime, volume: 0.15, pitch: 1.35 });
  },
});
