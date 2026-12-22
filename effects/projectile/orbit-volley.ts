import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { disc } from '../../shapes/basic.ts';

const tau = 2 * Math.PI;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));

function volley(calm: boolean) {
  return function build(fx: Fx) {
    const { count, radius, size, turns, reach, spread, trail, stagger } = fx.p as
      Record<'count' | 'radius' | 'size' | 'turns' | 'reach' | 'spread' | 'trail' | 'stagger', number>;
    const n = Math.max(3, Math.min(8, Math.round(count * fx.intensity ** 0.3)));
    const bead = size * fx.intensity ** 0.22;
    const phase = fx.rand.range(0.15, 0.85);
    const spin = turns * tau * (calm ? 0.08 : 1);
    const release = 0.43;
    const flight = 0.35;
    const arc = (u: number) => {
      const t = clamp(u / release);
      return spin * (1 - t) * (1 + 0.36 * t);
    };
    for (let i = 0; i < n; i++) {
      const angle = (i + phase) * tau / n;
      const front = Math.cos(angle);
      const side = Math.sin(angle);
      const launch = release + stagger * (1 - front) / 2;
      const rad = radius * fx.rand.range(0.96, 1.04);
      const paint = i % 3 === 0 ? 'accent' : i % 3 === 1 ? 'primary' : 'secondary';
      const position = (u: number): [number, number, number] => {
        const a = angle - arc(u);
        const r = rad * (calm ? 1 : 0.66 + 0.34 * smooth(u / 0.19) - 0.12 * smooth((u - 0.33) / 0.1));
        const t = clamp((u - launch) / flight);
        const x = r * Math.cos(a);
        const y = r * Math.sin(a);
        const z = r * (0.24 * Math.sin(a) - 0.62 * Math.cos(a));
        const progress = t * t * (2 - t);
        return [x + progress * (calm ? 0.7 : reach - x + 0.26 * front),
          y + smooth(t) * (calm ? 0 : side * spread - 0.33 * y + front * 0.14),
          z + smooth(t) * (calm ? 0 : -front * (spread * 0.7 + 0.3) - 0.33 * z - side * 0.1)];
      };
      const weight = (u: number) => smooth((u + 0.015) / 0.12) * (1 - smooth((u - launch - flight + 0.12) / 0.12))
        * (1 + 0.22 * Math.exp(-(((u - launch) / 0.055) ** 2)));
      // Keep a gap before the next bead, then let the tail stretch out in flight.
      const orbitTail = Math.min(trail, release * 0.74 / (turns * n));
      const echo = (s: number, u: number) => {
        const span = orbitTail + (trail - orbitTail) * smooth((u - launch) / 0.12);
        return position(Math.max(0, u - (1 - s) * span * Math.min(1, weight(u)) * (calm ? 0.45 : 1)));
      };
      const end = launch + flight;
      fx.ribbon({ name: 'tails', dur: end * fx.duration, path: (s, u) => echo(s, u * end),
        segments: 18, color: ['secondary', paint, 'primary'],
        width: u => bead * weight(u * end) * (0.62 + 0.42 * smooth((u * end - launch) / 0.1)),
        taper: s => s ** 0.8, glow: 0.48 });
      fx.shape(disc, { name: front > 0 ? 'frontDots' : 'rearDots', pos: position,
        size: u => bead * 1.48 * weight(u), p: { hole: -0.3, radius: 0.56, bloom: 0.42 },
        color: paint, color2: 'core', glow: 0.46 });
    }
    fx.sound('hit', { at: release * fx.duration, pitch: 1.45, volume: 0.46 });
  };
}

export default defineEffect({
  id: 'projectile.orbit-volley',
  title: 'Orbiting dot volley',
  category: 'projectile',
  use: 'Place at the caster to spin a ring of dots around them and fire the dots forward in quick succession.',
  find: {
    en: ['orbiting dots shooting forward', 'orbit volley', 'circling orbs launch', 'satellite bullets', 'spinning dots fire ahead'],
    zh: ['环绕光点向前发射', '环形弹幕齐射', '旋转光球连发', '环绕飞弹'],
  },
  events: ['projectile.fire', 'attack.shoot'],
  kind: 'orbit', objects: [], elemental: true,
  timing: 'once', duration: 1.45, center: [1.2, 0], extent: 2.65, extentMax: 3.55,
  params: {
    count: { default: 6, min: 3, max: 8, about: 'How many dots orbit and fire.' },
    radius: { default: 1.08, min: 0.78, max: 1.48, about: 'Radius of the ring before launch.' },
    size: { default: 0.21, min: 0.14, max: 0.26, about: 'Radius of each glowing bead.' },
    turns: { default: 0.88, min: 0.42, max: 1.24, about: 'Revolutions before the front pair breaks away.' },
    reach: { default: 3.45, min: 2.4, max: 4.35, about: 'Forward distance from the caster to the end of the volley.' },
    spread: { default: 0.35, min: 0.05, max: 1.05, about: 'Extra sideways spacing between the outer shots.' },
    trail: { default: 0.1, min: 0.045, max: 0.16, about: 'Fraction of the flight sequence traced behind each dot.' },
    stagger: { default: 0.13, min: 0.025, max: 0.16, about: 'Delay between front and rear launches as a fraction of the play.' },
  },
  variants: {
    trident: { about: 'Three heavy beads open into a wide fork for a spread shot.', params: { count: 3, size: 0.26, spread: 1, stagger: 0.04 } },
    needleStorm: { about: 'A tight flurry of small, long-tailed shots for rapid fire.', speed: 1.28, params: { count: 8, size: 0.14, trail: 0.14, spread: 0.08, turns: 1.12 } },
    slowBloom: { about: 'A broad, slow orbit releases a short volley of amber lights.', speed: 0.78, colors: ['#ffad39', '#eb5744', '#ffdf70'], params: { radius: 1.44, reach: 2.56, turns: 0.52, size: 0.22 } },
  },
  build: volley(false),
  reduced: volley(true),
});
