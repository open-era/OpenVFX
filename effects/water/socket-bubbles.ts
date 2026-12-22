import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import { looseSocket, socketAir } from '../../shapes/water-socket-bubbles.ts';

export default defineEffect({
  id: 'water.socket-bubbles', category: 'water', title: 'Bubbles from loose metal sockets',
  use: 'Place between two submerged fittings when trapped air rocks them loose and leaks out in little gulps.',
  find: {
    en: ['bubbles escaping wobbling metal sockets', 'air leaking from loose fittings', 'underwater threaded couplings shaking', 'bubbles from rocking metal valves'],
    zh: ['晃动的金属套筒冒泡', '松动接头漏气', '水下螺纹接口摇晃', '气泡从金属插座逸出'],
  },
  events: ['water.splash'], kind: 'bubbles', objects: ['sockets'], elemental: true,
  timing: 'loop', duration: 3, release: 0.6, center: [0, 1.02], extent: 1.89, extentMax: 2.52,
  params: {
    socket: { default: 0.68, min: 0.48, max: 0.84, about: 'Size of the hollow threaded fittings.' },
    spacing: { default: 0.85, min: 0.73, max: 1.18, about: 'Distance from the centre to each mounting point.' },
    wobble: { default: 0.32, min: 0.07, max: 0.48, about: 'Angle in radians the metal can rock around its foot.' },
    bore: { default: 0.44, min: 0.3, max: 0.55, about: 'Opening radius as a fraction of the socket size.' },
    count: { default: 6, min: 3, max: 7, about: 'Air pockets released per socket in one cycle.' },
    radius: { default: 0.215, min: 0.12, max: 0.26, about: 'Radius of the largest free bubbles.' },
    rise: { default: 2.47, min: 1.8, max: 3.06, about: 'Distance a bubble floats in one cycle at normal buoyancy.' },
    drift: { default: 0.26, min: 0.08, max: 0.48, about: 'Lateral sway in the rising streams.' },
  },
  variants: {
    pinhole: { about: 'A fine stream of tiny air beads leaks through nearly still steel fittings.',
      params: { wobble: 0.09, bore: 0.31, radius: 0.12, count: 7, drift: 0.1 }, colors: ['#7bb8d0', '#254366', '#cafffa'] },
    brass: { about: 'Big slow gulps shake a pair of heavy brass collars.', speed: 0.76,
      params: { socket: 0.8, count: 4, radius: 0.26, wobble: 0.45, bore: 0.53, spacing: 1.03 },
      parts: { sockets: { colors: ['#e29437', '#64312b', '#ffe69b'] } } },
    coolant: { about: 'A fast green coolant leak rattles the fittings and fans out in the current.', speed: 1.32,
      params: { drift: 0.46, count: 7, rise: 2.96, socket: 0.53, wobble: 0.48 }, colors: ['#49e39f', '#086875', '#dffa64'] },
    stuckValve: { about: 'A rusted valve seized tight rocks hard underwater and only a few tiny bubbles seep out.', speed: 0.68,
      params: { socket: 0.82, spacing: 1.14, wobble: 0.48, bore: 0.32, count: 4, radius: 0.16, rise: 2.3, drift: 0.08 },
      colors: ['#9aa3ad', '#5c2a1e', '#ffb45e'] },
  },
  build(fx) {
    const { socket, spacing, wobble, bore, count, radius, rise, drift } = fx.p as Record<
      'socket' | 'spacing' | 'wobble' | 'bore' | 'count' | 'radius' | 'rise' | 'drift', number>;
    const { gravity, wind, lift } = fx.look;
    const k = Math.sqrt(fx.intensity);
    const n = Math.min(7, Math.max(3, Math.round(count * k)));
    const bubbleScale = Math.min(radius*k, Math.sqrt(0.54*rise*radius*k/n));
    const clock = (u: number) => fx.reduced ? 0 : u;
    const close = { size: keys([0, 1], [0.24, 0.92], [0.74, 0]) };
    const beat = fx.rand.next();
    for (const side of [-1, 1]) {
      const phase = beat + (side > 0 ? 0.105 + 0.06*fx.rand.next() : 0);
      const s = socket * (side < 0 ? 1 : 0.88);
      const base = Math.max(spacing, 1.12 * socket) * side;
      const level = side < 0 ? 0 : 0.1;
      const rock = (t: number) => {
        const a = TAU * (t + phase);
        return wobble * (0.71 * Math.sin(3*a) + 0.29 * Math.sin(5*a + side));
      };
      // Pivot about the thread, not the centre of the face.
      fx.shape(looseSocket, {
        name: 'sockets', size: s, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        rot: u => rock(clock(u)), pos: u => [base - 0.52*s*Math.sin(rock(clock(u))), level],
        p: { bore, shine: u => 0.48 * rock(clock(u)) },
        close: { size: keys([0, 1], [0.18, 0.92], [0.6, 0]) },
      });
      for (let i = 0; i < n; i++) {
        const small = i % 2 === 1;
        const start = (phase + (i + 0.24 * fx.rand.next()) / n) % 1;
        // Track the turning lip during inflation and keep its last position after detachment.
        const releaseAngle = rock(clock(start + 0.085));
        const age = (u: number) => (clock(u) + 1 - start) % 1;
        const size = bubbleScale * (small ? 0.56 : 1) * (0.84 + 0.25*fx.rand.next());
        const angle = TAU * fx.rand.next();
        const grow = (a: number) => 1.38 * size * ease.smooth(Math.min(1, a*10, (1-a)*6)) / 0.86;
        const flex = (a: number) => 0.08 * Math.sin(angle + TAU*3*a) - 0.23*Math.max(0,1-8*a);
        fx.shape(socketAir, {
          name: small ? 'beads' : 'bubbles', close, color: small ? 'accent' : 'primary', color2: 'secondary', color3: 'core',
          glow: 0.24, p: { wall: small ? 0.38 : 0.28 },
          pos: u => {
            const a = age(u);
            const tilt = a < 0.085 ? rock(clock(u)) : releaseAngle;
            const x = base - 0.91*s*Math.sin(tilt);
            const y = level + 0.39*s*Math.cos(tilt);
            const sway = drift * Math.sin(angle + 10*a) * ease.smooth(Math.min(1, Math.max(0, 3.4*(a-0.085))));
            return [x + sway + 0.12*wind*a*a, y + rise*gravity*a*(0.8+0.2*a) + 0.14*lift*a*a];
          },
          size: [u => grow(age(u)) * (1+flex(age(u))), u => grow(age(u)) * (1-flex(age(u)))],
        });
      }
    }
    fx.sound('bubble', { loop: true, volume: 0.24, pitch: 0.93 });
    fx.sound('pop', { when: 'stop', volume: 0.16, pitch: 1.2 });
  },
});
