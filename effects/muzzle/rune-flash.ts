import { defineEffect, ease, fall, keys, TAU } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';

// Each inscription is a small set of chisel cuts in tangent/radial coordinates.
const cuts = [
  [[0,-1,0,1], [-0.65,0.25,0,1], [0,1,0.65,0.25], [-0.52,-0.36,0.52,-0.36]],
  [[-0.46,-1,-0.46,1], [-0.46,1,0.61,0.4], [0.61,0.4,-0.46,-0.12], [-0.46,-0.12,0.57,-0.86]],
  [[0,-1,0,0.21], [0,0.21,-0.68,0.96], [0,0.21,0.68,0.96], [-0.58,-0.16,0.58,-0.16]],
  [[0,-1,-0.66,0.12], [-0.66,0.12,0,1], [0,1,0.66,0.12], [0.66,0.12,0,-1]],
  [[-0.54,1,-0.54,-0.97], [-0.54,0.1,0.56,0.88], [-0.54,0.1,0.56,-0.83], [0.56,0.88,0.56,0.25]],
  [[-0.55,0.53,0.47,1], [0.47,1,-0.43,-0.14], [-0.43,-0.14,0.53,0.15], [0.53,0.15,0,-1]],
] as const;

export default defineEffect({
  id: 'muzzle.rune-flash', category: 'muzzle', title: 'Spinning rune muzzle flash',
  use: 'Place at an enchanted barrel tip and aim +x along the shot to send a flash through a wheel of turning runes.',
  find: {
    en: ['spinning runes around muzzle flash', 'magic gunshot', 'rotating glyphs at barrel tip', 'arcane muzzle blast', 'spell pistol flash'],
    zh: ['枪口火光周围旋转的符文', '魔法枪口焰', '符文射击', '旋转法阵枪火'],
  },
  events: ['attack.shoot'], timing: 'once', duration: 0.52, elemental: true,
  extent: 1.58, extentMax: 2.15, center: [0.48, 0], kind: 'orbit', objects: [],
  params: {
    count: { default: 7, min: 4, max: 10, about: 'Number of inscriptions around the bore.' },
    radius: { default: 0.94, min: 0.66, max: 1.22, about: 'Radius of the open rune wheel.' },
    glyphSize: { default: 1, min: 0.72, max: 1.24, about: 'Length and weight of each carved sign.' },
    spin: { default: 0.68, min: 0.18, max: 1.15, about: 'Turns as the wheel spins down after firing.' },
    reach: { default: 1.8, min: 1.12, max: 2.48, about: 'Length of the central muzzle spike.' },
    flare: { default: 0.44, min: 0.25, max: 0.66, about: 'Spread of the side tongues and hot powder cone.' },
    sparks: { default: 14, min: 5, max: 27, about: 'Number of escaping sparks in the forward fan.' },
    burn: { default: 0.19, min: 0.13, max: 0.27, about: 'Seconds before the forward flash contracts into the barrel.' },
  },
  variants: {
    duelist: { about: 'A quick narrow shot in a four-sign seal for a duelling pistol.', speed: 1.3, params: { count: 4, radius: 0.71, flare: 0.26, sparks: 6, spin: 0.34 } },
    sunCannon: { about: 'A broad gold discharge with a crowded outer wheel for a heavy gun.', colors: ['#ffad25', '#e65319', '#ffe680'], params: { count: 9, radius: 1.19, reach: 2.33, flare: 0.63, burn: 0.26, sparks: 24 } },
    frostSigil: { about: 'A slow icy seal with large sparse runes around a short flash.', colors: ['#56d7ff', '#5156e4', '#a3fff4'], speed: 0.8, params: { count: 5, glyphSize: 1.22, spin: 0.22, reach: 1.25, radius: 1.08 } },
  },
  build(fx) {
    const { count, radius, glyphSize, spin, reach, flare, sparks, burn } = fx.p as Record<'count' | 'radius' | 'glyphSize' | 'spin' | 'reach' | 'flare' | 'sparks' | 'burn', number>;
    const calm = fx.reduced;
    const phase = fx.rand.angle();
    const k = Math.sqrt(fx.intensity);
    const soft = fx.look.edge > 0.2;
    const inscriptions = Math.round(count);
    const r = radius * k;
    const length = reach * k * (calm ? 0.78 : 1);
    const width = flare * k;
    const life = 0.44;

    // Pressure springs the seal open. The engraved face stays legible while
    // the segmented inner race and outer points turn about an inclined axis.
    fx.sim({
      name: 'runes',
      init: () => ({ open: calm ? 1 : 0.62, speed: calm ? 0 : 6 }),
      step(state, dt) {
        state.speed += ((1 - state.open) * 460 - state.speed * 29) * dt;
        state.open += state.speed * dt;
      },
      draw(state, pen, t, io) {
        if (t >= life || io.density <= 0) return;
        const n = Math.max(3, Math.round(inscriptions * io.density));
        const u = t / life;
        const angle = phase + (calm ? 0 : TAU * spin * u * (1.6 - 0.6 * u));
        const close = fall(0.54)(u);
        const ring = r * state.open * (0.8 + 0.2 * close);
        const size = ring * Math.min(0.235, 1.68 / n) * glyphSize * close;
        const stroke = size * (soft ? 0.204 : 0.16);
        const cx = 0.16 * k;
        for (let i = 0; i < n; i++) {
          const a = angle + i * TAU / n;
          const c = Math.cos(a), s = Math.sin(a);
          const x = cx + 0.72 * ring * c, y = ring * s;
          const rot = Math.atan2(s, 0.72 * c);
          const dx = Math.cos(rot) * size, dy = Math.sin(rot) * size;
          const color = i % 3 === 0 ? 'accent' : i % 3 === 1 ? 'primary' : 'secondary';
          for (const [x0,y0,x1,y1] of cuts[i % cuts.length]!) {
            const tx = (x0 + x1) / 2, ty = (y0 + y1) / 2;
            const aspect = (soft ? 1.25 : 0.66) + Math.hypot(x1 - x0, y1 - y0) / (soft ? 0.35 : 0.32);
            const turn = rot + Math.atan2(x0 - x1, y1 - y0);
            pen.mark({ x: x + dy * tx + dx * ty, y: y - dx * tx + dy * ty,
              sprite: 'square', size: stroke, aspect, rot: turn, color, glow: 0.55 });
            // The smaller cut on the inside of the bore travels in depth with
            // its matching sign, halfway between the breaks in the inner race.
            if (!calm) pen.mark({ x: cx + 0.55 * (x - cx + dy * tx + dx * ty), y: 0.55 * (y - dx * tx + dy * ty),
              z: -0.55 * 0.69 * ring * c, sprite: 'square', size: stroke * 0.55,
              aspect, rot: turn, color: i % 2 ? 'primary' : 'accent', glow: 0.65 });
          }
          const b = a + Math.PI / n;
          const track = ring * 0.64;
          for (let j = -1; j <= 1; j++) {
            const q = b + j * 1.4 / n;
            const vx = -0.72 * Math.sin(q), vy = Math.cos(q);
            pen.mark({ x: cx + 0.72 * track * vy, y: track * Math.sin(q), z: -0.69 * track * vy,
              sprite: 'square', size: 0.021 * ring * close, aspect: 38 * Math.hypot(vx, vy) / n,
              rot: Math.atan2(vy, vx), color: i % 2 ? 'secondary' : 'primary', glow: 0.6 });
          }
          pen.mark({ x: cx + 0.72 * ring * Math.cos(b), y: ring * Math.sin(b), z: -0.69 * ring * Math.cos(b),
            size: size * 0.18, aspect: 1.65, sprite: 'diamond', color: 'accent', rot: b, glow: 0.85 });
        }
      },
    });

    // A short cone of incandescent gas surrounds the white-hot spear.
    fx.field({ name: 'plume', sprite: 'puff', count: 22 * fx.intensity, life: [burn * 0.45, burn * 0.86], emit: burn * 0.22,
      from3d: { shape: 'cone', h: length * 0.32, r: width * 0.55 }, dir: 0, spread: 0.05,
      speed: [length * 1.4, length * 3.1], drag: 7, dragZ: 7, size: [width * 0.16, width * 0.37],
      sizeOver: keys([0, 0.62], [0.27, 1], [1, 0]), color: ['accent', 'primary', 'secondary'], glow: 0.62 });
    if (soft) fx.shape(glow, { name: 'flash', dur: burn, size: width * 1.68, pos: [length * 0.16, 0],
      color: 'primary', glow: 0.86, alpha: u => (calm ? 0.32 : 0.7) * (1 - u) });
    const kick = keys([0, 0.58], [0.17, 1], [0.46, 0.84], [1, 0]);
    for (const side of [-1, 1, 0]) {
      const far = side === 0 ? 1 : fx.rand.range(0.4, 0.62);
      const tip = side * width * fx.rand.range(0.78, 1.19);
      for (const inner of [false, true]) {
        fx.ribbon({ name: 'flash', dur: burn, segments: 12,
          path: (s, u) => [length * far * s * kick(u) * (inner ? 0.83 : 1), tip * s * kick(u)],
          taper: s => (1 - s) * (0.49 + 0.97 * ease.outCubic(Math.min(1, s * 4))),
          width: u => width * (side ? 0.42 : 0.91) * (inner ? 0.5 : 1) * kick(u),
          color: inner ? ['core', 'core', 'accent'] : ['accent', 'primary', 'secondary'], glow: inner ? 0.9 : 0.42 });
      }
    }
    fx.shape(burst, { name: 'ignition', dur: burn * 0.85, size: u => width * 1.16 * kick(u), rot: phase,
      color: 'core', color2: 'accent', color3: 'primary', glow: 0.8, p: { spikes: 7, inner: 0.32 } });
    fx.light({ name: 'ignition', color: 'primary', dur: burn, radius: 2.25 * k, intensity: u => (calm ? 0.5 : 1.6) * (1 - u) ** 2 });
    fx.sprites({ name: 'sparks', sprite: 'spark', at: 0.035, emit: 0.054, count: sparks * fx.intensity,
      from: { shape: 'disc', r: 0.09 * k, at: [length * 0.22, 0] },
      flight: { from3d: { shape: 'sphere', r: width * 0.3, at: [length * 0.22, 0, 0] }, dragZ: 4, flowZ: 0.52 },
      dir: 0, spread: 2.7 * flare, speed: [length * 2.25, length * 4.75], gravity: 3.8 * k, drag: 5.6,
      life: [0.17, 0.36], size: [0.036 * k, 0.064 * k], sizeOver: fall(0.28), aspect: [1.8, 4.2], rot: 'velocity',
      color: ['core', 'accent', 'primary', 'secondary'], glow: 0.9 });
    fx.sound('shoot', { volume: 0.8 });
    if (!calm) fx.feel({ shake: 0.11 });
  },
});
