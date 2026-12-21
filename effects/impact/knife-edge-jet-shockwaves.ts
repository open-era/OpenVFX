import { defineEffect, ease, fall, keys } from '../../core/index.ts';

export default defineEffect({
  id: 'impact.knife-edge-jet-shockwaves',
  title: 'Knife-edge jet shockwaves',
  category: 'impact',
  use: 'Anchor the point at a jet nose facing along the flight path as it breaks the sound barrier.',
  find: {
    en: ['knife edge jet shockwaves', 'supersonic jet bow shock', 'sonic boom vapor cone', 'razor sharp Mach waves', 'aircraft compression wake'],
    zh: ['喷气机刀锋冲击波', '超音速激波', '音爆云', '马赫锥', '突破音障'],
  },
  events: ['dash', 'projectile.fire'],
  timing: 'once', duration: 0.72,
  center: [-1.65, 0], extent: 2.12, extentMax: 3.3,
  kind: 'sweep', objects: [], elemental: true,
  params: {
    length: { default: 3, min: 2.1, max: 3.9, about: 'Distance from the nose to the broad end of the shock cone.' },
    radius: { default: 1.7, min: 0.85, max: 2.4, about: 'Half-span of the open pressure front.' },
    width: { default: 0.23, min: 0.14, max: 0.32, about: 'Thickness of the compressed air along each blade.' },
    fronts: { default: 3, min: 2, max: 5, about: 'Number of sharp successive Mach fronts.' },
    spacing: { default: 1.15, min: 0.65, max: 1.55, about: 'Distance between the first and last wave tips.' },
    opening: { default: 0.31, min: 0.19, max: 0.45, about: 'Seconds for the leading cone to reach full span.' },
    roll: { default: 0.34, min: 0.14, max: 0.53, about: 'Depth of the curved lip around the vapor cone.' },
    streaks: { default: 10, min: 4, max: 16, about: 'Number of fine vapor trails sheared off the two flanks.' },
  },
  variants: {
    interceptor: {
      about: 'A narrow double crack with a long slipstream for a high speed pass.',
      params: { radius: 0.95, length: 3.7, fronts: 2, opening: 0.21, width: 0.15, streaks: 6 }, speed: 1.2,
    },
    thunderhead: {
      about: 'A broad, slow compression cloud with a heavy rolled rim for a large aircraft.',
      params: { radius: 2.35, length: 2.55, roll: 0.51, width: 0.25, opening: 0.42, streaks: 15 }, speed: 0.84,
    },
    shockTrain: {
      about: 'Five close-cut amber fronts with no stray vapor trails for a powered launch.',
      colors: ['#ff932d', '#db3621', '#ffe77c', '#fffde1'],
      params: { fronts: 5, spacing: 1.55, width: 0.14, roll: 0.18 }, parts: { slipstream: { off: true } },
    },
  },
  build(fx) {
    const { length, radius, width, fronts, spacing, opening, roll, streaks } = fx.p as Record<
      'length' | 'radius' | 'width' | 'fronts' | 'spacing' | 'opening' | 'roll' | 'streaks', number>;
    const calm = fx.reduced;
    const thick = width * Math.sqrt(fx.intensity) * (fx.look.solid > 0 ? 1.12 : 1);
    const n = Math.round(fronts);
    const tilt = (fx.rand.next() - 0.5) * 0.09;
    const life = 0.53;
    const open = (u: number) => calm ? 0.85 : 0.08 + 0.92 * ease.outCubic(Math.min(1, u * life / opening));
    const pulse = keys([0, 0.06], [0.14, 1], [0.36, 0.95], [0.67, 0.59], [0.91, 0.06], [0.96, 0]);
    const peel = (u: number) => calm ? 0 : 0.34 * ease.in(u);
    const fade = fx.look.solid > 0 ? 1 : fall(0.42, ease.out);

    // Looking slightly into the mouth of the cone, the far lip passes behind the flanks.
    for (const half of [-1, 1]) {
      fx.ribbon({
        name: 'vaporLip', dur: life, segments: 40,
        path: (s, u) => {
          const a = Math.PI * (s - 0.5);
          const y = Math.sin(a);
          return [open(u) * (-length + tilt * y + half * roll * Math.cos(a)) - peel(u), radius * y * open(u)];
        },
        width: u => thick * (half > 0 ? 0.64 : 0.4) * pulse(u),
        taper: s => 0.28 + 0.72 * Math.sin(Math.PI * s),
        color: half > 0 ? ['primary', 'accent', 'primary'] : 'secondary', alpha: fade, glow: 0.35,
      });
    }

    // Each successive front leaves the axis farther aft, and intersects a smaller cross section.
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1);
      const at = f * 0.135;
      const reach = length - f * spacing;
      const span = radius * (1 - 0.52 * f);
      const weight = (i === 0 ? 1 : 0.7 - 0.23 * f) * thick;
      for (const side of [-1, 1]) {
        const edge = (s: number, u: number): [number, number] => {
          const r = open(u);
          const bow = i === 0 ? 0.18 : 0.88 - 0.26 * f;
          const offset = i === 0 || calm ? 0 : u * u * 0.52 * f * (1 - s);
          const x = -f * spacing - peel(u) - offset - r * (reach - side * tilt) * s;
          return [x, side * r * span * s * (1 + bow * (1 - s))];
        };
        if (i === 0) {
          // The leading edge stays straight while the condensation tears away toward the lip.
          const phase = fx.rand.angle();
          const flat = fx.look.solid > 0;
          fx.ribbon({
            name: 'condensation', dur: life, segments: 48,
            path: (s, u) => {
              const [x, y] = edge(s, u);
              const billow = 0.93 + 0.14 * Math.sin(31 * s + phase - (calm ? 0 : 7 * u));
              return [x, y - side * Math.sin(Math.PI * s) * s * weight * 1.5 * billow * pulse(u)];
            },
            width: u => weight * (flat ? 1.25 : 2.8) * pulse(u) * open(u),
            taper: s => Math.sin(Math.PI * s) * s * (1.2 + 0.23 * Math.sin(39 * s + phase)),
            color: ['accent', 'secondary', 'primary'], alpha: flat ? 1 : u => 0.42 * fall(0.3)(u), glow: 0.16,
          });
        }
        fx.ribbon({
          name: i === 0 ? 'bowWave' : 'echoes', at, dur: life, path: edge, segments: 12,
          width: u => weight * pulse(u), taper: s => 0.07 + 0.93 * Math.sin(Math.PI * s) ** 0.68,
          color: i === 0 ? ['core', 'primary', 'primary', 'accent'] : ['accent', 'secondary', 'secondary', 'primary'],
          glow: 0.52, alpha: fade,
        });
        if (i === 0) {
          fx.ribbon({
            name: 'knifeEdge', dur: life, segments: 12,
            path: (s, u) => {
              const [x, y] = edge(s, u);
              return [x, y + side * weight * pulse(u) * 0.47 * Math.sin(Math.PI * s)];
            },
            width: u => weight * 0.33 * pulse(u), taper: s => (1 - s) ** 0.48,
            color: ['core', 'core', 'accent'], glow: 0.85, alpha: fade,
          });
        }
      }
    }

    // Short, parallel tails detach from different points of the swept edge.
    const count = Math.round(streaks * Math.sqrt(fx.intensity));
    for (let j = 0; j < count; j++) {
      const side = j % 2 === 0 ? 1 : -1;
      const q = 0.24 + 0.7 * fx.rand.next();
      const at = 0.055 + 0.17 * fx.rand.next();
      const dur = 0.31 + 0.15 * fx.rand.next();
      const trail = 0.36 + 0.57 * fx.rand.next();
      const thickness = thick * (0.17 + 0.22 * fx.rand.next());
      fx.ribbon({
        name: 'slipstream', at, dur, segments: 4,
        path: (s, u) => {
          const r = open((at + dur * u) / life);
          const drift = calm ? 0.04 : 0.38 * u;
          return [-r * q * length - drift - s * trail, side * radius * q * (r * (1 + 0.18 * (1 - q)) + drift * 0.24 + 0.035 * s)];
        },
        width: u => thickness * pulse(u), taper: s => Math.sin(Math.PI * s),
        color: j % 3 === 0 ? 'secondary' : 'accent', glow: 0.45, alpha: fade,
      });
    }
    fx.sound('hit', { pitch: 0.58, volume: 0.78 });
    fx.feel({ shake: 0.13 });
  },
});
