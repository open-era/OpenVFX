import { defineEffect } from '../../core/index.ts';
import { dewLens } from '../../shapes/flask-dew-lens.ts';

const smooth = (v: number) => {
  const t = Math.max(0, Math.min(1, v));
  return t * t * (3 - 2 * t);
};

export default defineEffect({
  id: 'water.flask-neck-condensation',
  title: 'Flask neck condensation',
  category: 'water',
  use: 'Centre on the neck of a hot flask as steam fogs the glass and collects into drops on the inside.',
  find: {
    en: ['steam condensing inside flask neck', 'water beads on inner glass', 'bottle condensation', 'laboratory vapour cooling into droplets'],
    zh: ['烧瓶颈内水蒸气凝结', '玻璃内壁凝露', '瓶口水珠', '蒸汽冷凝成水滴'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 3, extent: 1.65, extentMax: 1.94,
  kind: 'drops', objects: ['glass', 'rim'], elemental: true,
  params: {
    radius: { default: 0.67, min: 0.49, max: 0.86, about: 'Inside radius of the cylindrical neck.' },
    height: { default: 1.22, min: 0.98, max: 1.48, about: 'Distance from the centre to the rolled lip.' },
    count: { default: 23, min: 10, max: 34, about: 'Number of condensation sites around the glass.' },
    bead: { default: 0.088, min: 0.061, max: 0.119, about: 'Radius of a mature pearl of water.' },
    mist: { default: 30, min: 14, max: 48, about: 'Number of steam puffs rising through the throat.' },
    curl: { default: 0.24, min: 0.06, max: 0.42, about: 'Strength of the eddies in the rising steam.' },
    settle: { default: 0.63, min: 0.38, max: 0.94, about: 'Seconds for a wet spot to swell into a full drop.' },
    runoff: { default: 1, min: 0.3, max: 1.5, about: 'How freely the largest drops slide down wet glass.' },
  },
  variants: {
    retort: { about: 'A long narrow throat clouds up in a fast burst of fine dew.', speed: 1.32, params: { radius: 0.5, height: 1.43, count: 31, bead: 0.065, mist: 44 } },
    coldGlass: { about: 'Large blue beads gather and run together on a broad chilled mouth.', colors: ['#64cef3', '#3051a3', '#b9fff4'], params: { radius: 0.82, count: 15, bead: 0.119, runoff: 1.48, settle: 0.41 } },
    faintBreath: { about: 'A thin breath leaves a few slow, nearly stationary beads.', speed: 0.76, params: { mist: 15, curl: 0.09, count: 12, settle: 0.91, runoff: 0.33 }, parts: { glass: { opacity: 0.6 } } },
  },
  build(fx) {
    const { radius: r, height: h, count, bead, mist, curl, settle, runoff } = fx.p as Record<'radius' | 'height' | 'count' | 'bead' | 'mist' | 'curl' | 'settle' | 'runoff', number>;
    const phase = fx.rand.angle();
    const glass = (u: number) => smooth(u * 11) * smooth((0.98 - u) * 5);
    const shoulder = (s: number) => Math.max(0, (s - 0.66) / 0.34) ** 2;
    for (const side of [-1, 1]) {
      fx.ribbon({ dur: 2.9, alpha: glass, name: 'glass', segments: 26,
        path: s => [side * (r + 0.065 + 0.68 * shoulder(s)), h * (0.97 - 2.02 * s)],
        width: u => 0.089 * glass(u), taper: s => 1 - smooth((s - 0.82) * 5.56),
        color: ['accent', 'primary', 'secondary', 'primary'], glow: 0.13 });
      fx.ribbon({ dur: 2.9, alpha: glass, name: 'glass', segments: 22,
        path: s => [side * (r - 0.028 + 0.61 * shoulder(s)), h * (0.94 - 1.98 * s)],
        width: u => 0.034 * glass(u), taper: s => Math.sin(Math.PI * s) ** 0.5,
        color: ['core', 'accent', 'secondary'], glow: 0.19 });
      fx.ribbon({ dur: 2.9, alpha: glass, name: 'glass', segments: 10,
        path: s => [side * (r - 0.105 + 0.018 * s), h * (0.8 - 0.73 * s - (side + 1) * 0.24)],
        width: u => 0.046 * glass(u), taper: s => Math.sin(Math.PI * s), color: 'core', glow: 0.28 });
    }
    // A rolled lip with the rear and front arcs at different projected heights.
    for (const side of [-1, 1]) {
      fx.ribbon({ dur: 2.9, alpha: glass, name: 'rim', segments: 32,
        path: s => [(r + 0.14) * Math.cos(Math.PI * s), h + side * 0.24 * r * Math.sin(Math.PI * s)],
        width: u => (side === 1 ? 0.059 : 0.106) * glass(u), taper: () => 1,
        color: side === 1 ? ['primary', 'secondary', 'accent'] : ['accent', 'primary', 'core', 'primary'], glow: 0.16 });
    }
    fx.ribbon({ dur: 2.9, alpha: glass, name: 'rim', segments: 26,
      path: s => [(r + 0.09) * Math.cos(Math.PI * s), h - 0.095 - 0.24 * r * Math.sin(Math.PI * s)],
      width: u => 0.044 * glass(u), taper: s => Math.sin(Math.PI * s) ** 0.35, color: 'secondary' });

    // The vapour starts in the shoulder. Its two lobes roll towards opposite walls.
    for (const sign of [-1, 1]) {
      fx.field({ name: 'steam', sprite: 'puff', at: sign < 0 ? 0.04 : 0.23, emit: 1.26,
        count: mist * 0.5 * fx.intensity, life: [0.72, 0.88],
        from3d: { shape: 'box', at: [sign * 0.19 * r, -0.76 * h, sign * 0.16 * r], w: 0.42 * r, h: 0.29 * h, d: 0.82 * r },
        gravity: -4.35 * h, speed: 0.035, flow: { strength: curl, z: curl * 0.65, scale: 0.55, scroll: 1.35 },
        size: [r * 0.4, r * 0.73], sizeOver: u => smooth(u * 3.4) * (1 - smooth((u - 0.68) / 0.32)),
        alpha: fx.look.solid > 0 ? 0.4 : 0.74, alphaOver: u => 1 - u * 0.49, spin: [-1.8, 1.8],
        color: ['secondary', 'primary', 'accent', 'core'], material: 'steam', glow: 0.09 });
    }

    // Surface tension pins small drops. Large ones leave a wet track as they slide along the cylinder.
    const n = Math.max(1, Math.round(count * Math.sqrt(fx.intensity)));
    const placed: [number, number][] = [];
    const sites = Array.from({ length: n }, (_, i) => {
      // Keep a little dry glass between neighbours in the front projection.
      let angle = phase, y = 0, best = -1;
      for (let j = 0; j < 7; j++) {
        const azimuth = phase + fx.rand.angle();
        const x = 0.84 * r * Math.sin(azimuth);
        const level = h * fx.rand.range(-0.36, 0.66);
        let clearance = 1;
        for (const [px, py] of placed) clearance = Math.min(clearance, (x - px) ** 2 + (level - py) ** 2);
        if (clearance > best) {
          best = clearance;
          angle = azimuth;
          y = level;
        }
      }
      placed.push([0.84 * r * Math.sin(angle), y]);
      const size = bead * (i % 4 === 0 ? 1.34 : fx.rand.range(0.65, 1.07));
      const start = 0.34 + (y / h + 0.36) * 0.29 + fx.rand.range(0, 0.54);
      return { angle, y, size, start, release: start + settle + fx.rand.range(0.02, 0.24) };
    });
    // Only the broadest lenses need individual refraction. Batch the pinpoints and runoff.
    const lenses = sites.filter((_, i) => i % 4 === 0).slice(0, 9);
    for (const d of lenses) {
      const face = Math.cos(d.angle);
      const a = d.size * (1.28 + 0.2 * face);
      const grow = (u: number) => a * smooth((3 * u - d.start) / settle) * smooth((2.85 - 3 * u) / 0.48);
      fx.shape(dewLens, { name: 'dew', pos: [(r - a * 1.25) * Math.sin(d.angle), d.y],
        size: [u => grow(u) * (0.86 + 0.14 * Math.abs(face)), u => grow(u) * 1.14],
        color: face > 0 ? 'primary' : 'accent', color2: 'secondary', color3: 'core',
        p: { tilt: Math.sin(d.angle), pull: u => 0.21 * smooth((3 * u - d.start) / settle) } });
    }
    fx.sim({ name: 'beads',
      init: () => sites.map(site => ({ ...site, origin: site.y, vy: 0, turn: 0 })),
      step(drops, dt, t, _rng, io) {
        for (const drop of drops) {
          if (t >= drop.release && drop.size >= bead && Math.abs(drop.y - drop.origin) <= 0.68 * h) {
            drop.vy -= 2.6 * runoff * io.gravity * dt;
            drop.y += drop.vy * dt;
            drop.turn += io.wind * dt * 0.013;
            if (io.floor && drop.y < io.floor.y && drop.origin >= io.floor.y) {
              drop.y = io.floor.y;
              drop.vy = Math.abs(drop.vy) * io.floor.bounce;
            }
          }
        }
      },
      draw(drops, pen, t, io) {
        for (const d of drops.slice(0, Math.round(drops.length * io.density))) {
          const wet = smooth((t - d.start) / settle);
          const travel = Math.abs(d.y - d.origin) / h;
          const a = d.size * wet * smooth((2.88 - t) / 0.49) * smooth((0.68 - travel) / 0.22);
          if (a > 0) {
            const angle = d.angle + d.turn;
            const x = (r - a) * Math.sin(angle), z = (r - a) * Math.cos(angle);
            const stretch = 1 + Math.min(0.64, travel * 2.6);
            pen.mark({ x, y: d.y, z, sprite: 'disc', size: a, aspect: stretch, rot: Math.PI / 2, color: 'secondary' });
            pen.mark({ x: x + a * 0.11, y: d.y - a * 0.15, z, sprite: 'disc', size: a * 0.76, aspect: stretch, rot: Math.PI / 2, color: 'primary' });
            pen.mark({ x: x - a * 0.29, y: d.y + a * 0.34, z, sprite: 'disc', size: a * 0.29, color: 'core', glow: 0.24 });
            if (travel > 0.02) {
              pen.mark({ x, y: (d.y + d.origin) / 2, z, sprite: 'streak', size: a * 0.22, aspect: Math.min(12, travel * h / (0.44 * a)), rot: Math.PI / 2, color: 'accent' });
            }
          }
        }
      },
    });
    fx.sound('whoosh', { at: 0.13, volume: 0.12, pitch: 1.37 });
    fx.sound('pop', { at: sites[0]?.release ?? 1.6, volume: 0.1, pitch: 1.58 });
  },
});
