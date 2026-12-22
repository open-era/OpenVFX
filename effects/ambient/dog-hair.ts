import { defineEffect, ease, fade } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

type Params = 'amount' | 'spread' | 'drift' | 'settle' | 'tumble' | 'length' | 'curl' | 'fluff' | 'sleek';

function shed(fx: Fx<Params>, calm: boolean) {
  const { amount, spread, drift, settle, tumble, length, curl, fluff, sleek } = fx.p;
  const flat = fx.look.solid > 0;
  const pace = calm ? 0.32 : 1;
  const envelope = fade(0.17, 0.38);
  const roles = ['primary', 'secondary', 'accent'] as const;
  const k = Math.sqrt(fx.intensity);
  const zTilt = (fx.rand.next() - 0.5) * 0.35;

  for (const name of ['undercoat', 'locks', 'flyaways'] as const) {
    const down = name === 'undercoat';
    const lock = name === 'locks';
    const count = Math.ceil((down ? 20 : lock ? 11 : 24) * amount * Math.sqrt(fx.intensity));
    const reach = spread * (down ? 0.66 : lock ? 0.86 : 1.12);
    // Each lock shares a root and an air current. As the lock rolls, the exposed
    // side catches more air and the hairs fan out, then fold together edge-on.
    fx.sim({
      name,
      init(rng) {
        return Array.from({ length: count }, (_, i) => {
          const a = rng.angle();
          const r = Math.sqrt(rng.next());
          const x = Math.cos(a) * r;
          const y = Math.sin(a) * r;
          const phase = rng.angle();
          return {
            x: x * reach, y: y * reach * 0.7,
            vx: (0.58 * x + 0.42 * drift) * pace, vy: y * 0.59 * pace,
            phase, spin: rng.range(-1.5, 1.5), angle: rng.range(-2.9, 2.9),
            size: rng.range(0.65, 1.23), drag: rng.range(1.15, 1.9),
            born: rng.range(0, down ? 0.25 : lock ? 0.42 : 0.61),
            life: rng.range(down ? 1.65 : 2.1, down ? 2.55 : 3.08),
            shade: i % 3, seed: rng.next(),
          };
        });
      },
      step(hairs, dt, t, _rng, io) {
        hairs.forEach(h => {
          const age = t - h.born;
          if (age < 0 || age >= h.life) return;
          const eddy = Math.sin(h.phase + 3.4 * age * pace + h.x);
          const roll = tumble * pace * (1 - sleek);
          h.angle += dt * roll * (h.spin + eddy);
          const sail = 0.8 + 0.22 * Math.cos(h.angle);
          h.vx += dt * (io.wind + h.drag * (drift * pace * sail - h.vx) - 0.45 * roll * eddy);
          h.vy += dt * (roll * 0.64 * eddy - settle * pace * io.gravity - h.drag * h.vy);
          h.x += h.vx * dt;
          h.y += h.vy * dt;
          if (io.floor && h.y < io.floor.y) {
            h.y = io.floor.y;
            h.vy = Math.abs(h.vy) * io.floor.bounce;
            h.vx *= 1 - io.floor.friction;
          }
        });
      },
      draw(hairs, pen, t, io) {
        const n = Math.ceil(hairs.length * io.density);
        hairs.forEach((h, i) => {
          const u = (t - h.born) / h.life;
          if (i >= n || u <= 0 || u >= 1) return;
          const weight = ease.smooth(envelope(u));
          const scale = h.size * (flat ? weight : Math.sqrt(weight));
          const alpha = flat ? Math.min(1, weight * 5) : weight;
          if (alpha < 0.01) return;
          const angle = h.angle * (1 - sleek);
          const color = roles[h.shade] ?? 'primary';
          if (down) {
            pen.mark({
              sprite: 'puff', x: h.x, y: h.y, rand: h.seed, rot: angle * 0.46,
              size: fluff * scale * (flat ? 0.079 + 0.06 * sleek : 0.31) * (1 + 0.38 * u),
              aspect: 1.6 + 2.5 * sleek, color, glow: 0,
              alpha: flat ? alpha : (0.37 + 0.32 * sleek) * weight,
            });
            return;
          }
          const bend = Math.sin(h.phase + u * 5 * pace);
          const span = length * scale * (lock ? 0.56 : 0.38);
          const dx = Math.cos(angle), dy = Math.sin(angle);
          const fan = (0.095 + 0.065 * bend) * (1 - sleek);
          for (let j = lock ? -2 : 0; j <= (lock ? 2 : 0); j++) {
            const len = span * (1 - 0.13 * Math.abs(j) + 0.17 * Math.sin(2.3 * j + h.phase));
            const arch = curl * (0.16 * Math.cos(h.phase) + 0.074 * bend + j * 0.022);
            // A quadratic centreline sampled at segment midpoints, with a fine tip.
            for (let k = 0; k < 4; k++) {
              const s = (k + 0.5) / 4;
              const along = len * (s - 0.5);
              const across = len * (4 * s * (1 - s) * arch + j * fan * s);
              const slope = 4 * (1 - 2 * s) * arch + j * fan;
              const size = scale * (flat ? 0.032 : 0.057) * (1 - 0.48 * s);
              pen.mark({
                sprite: 'disc', x: h.x + along * dx - across * dy, y: h.y + along * dy + across * dx,
                rot: angle + Math.atan(slope), size, aspect: len * (flat ? 0.18 : 0.235 + 0.041 * fx.look.edge) * Math.hypot(1, slope) / size,
                color: j === 0 && lock ? 'core' : j < 0 ? (roles[(h.shade + 1) % 3] ?? 'secondary') : color,
                alpha, glow: 0,
              });
            }
          }
        });
      },
    });
  }
  // Spatial depthOffset sprites and 3D tumbling ribbon locks give real depth in three.js without clipping gl2 ortho2d.
  fx.sprites({
    name: 'undercoat',
    sprite: 'puff',
    count: Math.ceil(16 * amount * k),
    emit: 0.4,
    life: [1.65, 2.55],
    from: { shape: 'disc', r: spread * 0.66 },
    dir: 0,
    spread: 0.85,
    speed: [drift * 0.35 * pace, drift * 0.85 * pace],
    gravity: settle * pace,
    drag: 1.4,
    size: [fluff * (flat ? 0.07 : 0.22), fluff * (flat ? 0.105 : 0.31)],
    sizeOver: (u) => ease.smooth(envelope(u)) * (1 + 0.32 * u),
    alphaOver: flat ? 1 : (u) => (0.34 + 0.24 * sleek) * ease.smooth(envelope(u)),
    depthOffset: (p) => (p.r[3] - 0.5) * spread * 2.4 * (0.25 + 0.75 * p.u) + zTilt * p.u,
    color: roles,
    glow: 0,
  });
  fx.sprites({
    name: 'flyaways',
    sprite: 'disc',
    aspect: 3.4,
    count: Math.ceil(16 * amount * k),
    emit: 0.55,
    life: [2.0, 2.9],
    from: { shape: 'disc', r: spread * 1.02 },
    dir: 0,
    spread: 1.0,
    speed: [drift * 0.45 * pace, drift * 1.1 * pace],
    gravity: settle * pace,
    drag: 1.35,
    rot: [-2.8, 2.8],
    spin: [-1.4, 1.4],
    size: [0.028 * length, 0.044 * length],
    sizeOver: (u) => ease.smooth(envelope(u)),
    alphaOver: flat ? 1 : (u) => 0.82 * ease.smooth(envelope(u)),
    depthOffset: (p) => (p.r[3] - 0.5) * spread * 2.8 * (0.2 + 0.8 * p.u),
    color: roles,
    glow: 0,
  });
  const lockCount = 6;
  for (let i = 0; i < lockCount; i++) {
    const a = fx.rand.angle();
    const rr = Math.sqrt(fx.rand.next()) * spread * 0.82;
    const x0 = Math.cos(a) * rr;
    const y0 = Math.sin(a) * rr * 0.65;
    const z0 = ((i / (lockCount - 1)) - 0.5) * spread * 2.1;
    const ph = fx.rand.angle();
    const baseAng = fx.rand.range(-2.6, 2.6);
    const spin = fx.rand.range(-1.3, 1.3);
    const len = length * fx.rand.range(0.42, 0.62);
    const role = roles[i % 3] ?? 'primary';
    const life = fx.rand.range(2.2, 3.0);
    const born = fx.rand.range(0.08, 0.45);
    fx.ribbon({
      name: 'locks',
      at: born,
      dur: life,
      segments: 10,
      width: (u) => (flat ? 0.048 : 0.072) * Math.sqrt(fx.intensity) * ease.smooth(envelope(u)),
      taper: (s) => Math.sin(Math.PI * Math.min(1, Math.max(0.04, s))) ** 0.55 * (1 - 0.45 * s),
      color: [role, i % 2 ? 'core' : 'accent'],
      alpha: (u) => (flat ? 1 : ease.smooth(envelope(u))),
      glow: 0,
      path: (s, u) => {
        const age = u * life;
        const eddy = Math.sin(ph + 3.2 * age * pace);
        const ang = (baseAng + spin * age * tumble * pace * 0.55) * (1 - sleek);
        const dx = Math.cos(ang);
        const dy = Math.sin(ang);
        const along = len * (s - 0.5);
        const bend = len * curl * 0.24 * Math.sin(Math.PI * s) * (0.7 + 0.3 * eddy);
        const cx = x0 + drift * pace * age * 0.45 + fx.look.wind * age * age * 0.1;
        let cy = y0 - settle * pace * fx.look.gravity * age * 0.42 + eddy * 0.08 * tumble * pace * (1 - sleek);
        if (fx.look.floor && cy < fx.look.floor.y) cy = fx.look.floor.y;
        const cz = z0 + Math.sin(ph + age * pace * 1.6) * 0.22 * spread + len * 0.38 * Math.sin(Math.PI * s) * (i % 2 ? 1 : -1);
        return [cx + along * dx - bend * dy, cy + along * dy + bend * dx, cz];
      },
    });
  }
  fx.sound('sweep', { volume: 0.13, pitch: 1.32 });
}

export default defineEffect({
  id: 'ambient.dog-hair',
  title: 'Drifting cloud of dog hair',
  category: 'ambient', kind: 'motes', objects: [],
  use: 'Play at a dog’s coat or a grooming brush to send loose tufts of fur tumbling away in a breeze.',
  find: {
    en: ['drifting cloud of dog hair', 'shedding pet fur', 'floating tufts of undercoat', 'loose hairs in the air', 'dog grooming fluff'],
    zh: ['狗毛满天飞', '宠物掉毛', '飘浮的毛团', '梳毛飞絮', '空中飘散的狗毛'],
  },
  events: ['dash'], timing: 'once', duration: 3.8,
  extent: 2.35, extentMax: 4.2, center: [0.58, -0.18],
  params: {
    amount: { default: 1, min: 0.55, max: 1.45, about: 'Density of the tufts and loose strands.' },
    spread: { default: 0.76, min: 0.32, max: 1.16, about: 'Radius of the patch of fur as it comes loose.' },
    drift: { default: 0.53, min: 0.12, max: 0.91, about: 'Speed of the cross breeze carrying the hair.' },
    settle: { default: 0.33, min: 0.06, max: 0.95, about: 'Weight pulling the clumps down as they drift.' },
    tumble: { default: 1, min: 0.15, max: 1.5, about: 'How much the passing eddies turn the locks.' },
    length: { default: 1, min: 0.65, max: 1.4, about: 'Length of the guard hairs and the stray strands.' },
    curl: { default: 1, min: 0.15, max: 1.45, about: 'Bend from root to tip of each hair.' },
    fluff: { default: 1, min: 0.55, max: 1.45, about: 'Thickness of the soft down behind the strands.' },
    sleek: { default: 0.08, min: 0, max: 1, about: 'Alignment with the breeze, from free curls to combed horizontal streaks.' },
  },
  variants: {
    goldenCoat: {
      about: 'Long honey and cream locks tumble off a freshly brushed dog.',
      colors: ['#e8a051', '#ab5e2f', '#ffe5ab', '#fffae4'], params: { length: 1.39, curl: 1.31, amount: 1.26, drift: 0.34 },
    },
    shortCoat: {
      about: 'A sparse spray of short silver hairs settles quickly after a shake.',
      colors: ['#a8bac8', '#646880', '#e3ecee'], params: { length: 0.68, curl: 0.31, amount: 0.73, settle: 0.88, spread: 1.12, fluff: 0.6 },
    },
    darkClouds: {
      about: 'Low streaks of dark cloud drift across an overcast sky.',
      colors: ['#454961', '#28293e', '#676879'], speed: 0.58,
      parts: { locks: { off: true }, flyaways: { off: true } },
      params: { sleek: 0.97, spread: 1.14, settle: 0.08, drift: 0.82, amount: 1.4, fluff: 1.22 },
    },
    clippings: {
      about: 'Short cut clippings swirl in a tight floating cloud instead of trailing away.',
      colors: ['#a9784d', '#6b4a34', '#d9b48d', '#f2e3c8'],
      params: { length: 0.72, curl: 1.2, spread: 0.34, drift: 0.12, settle: 0.06, tumble: 1.45, amount: 1.42, fluff: 0.68, sleek: 0 },
    },
  },
  build(fx) { shed(fx, false); },
  reduced(fx) { shed(fx, true); },
});
