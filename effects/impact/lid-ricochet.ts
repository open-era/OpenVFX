import { defineEffect, keys } from '../../core/index.ts';
import { kettleLid, lidWall } from '../../shapes/lid-ricochet.ts';

export default defineEffect({
  id: 'impact.lid-ricochet',
  title: 'Heavy lid bouncing off a wall',
  category: 'impact',
  use: 'Place at the contact point on a right-hand wall when a loose metal lid strikes it rim first and tumbles back.',
  find: {
    en: ['heavy lid bouncing off wall', 'metal pot lid ricochet', 'cast iron cover rebounds', 'pan lid clanging against brickwork'],
    zh: ['厚重锅盖撞墙反弹', '金属盖弹回', '锅盖撞墙翻滚', '铁盖碰撞火花'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.08,
  center: [-1.12, 0], extent: 2.05, extentMax: 2.78,
  kind: 'jolt', objects: ['lid', 'wall'],
  params: {
    radius: { default: 0.82, min: 0.58, max: 1.02, about: 'Half the span of the cover, in units.' },
    dome: { default: 0.43, min: 0.28, max: 0.57, about: 'Height of the rounded crown relative to its half span.' },
    lip: { default: 0.105, min: 0.065, max: 0.155, about: 'Thickness of the rolled edge.' },
    travel: { default: 1.56, min: 0.88, max: 2.02, about: 'Distance the lid travels back away from the wall.' },
    tumble: { default: 2.55, min: 0.55, max: 4.6, about: 'Rotation in radians after the rim catches.' },
    contact: { default: 0.29, min: 0.21, max: 0.41, about: 'Seconds from the throw to the clang.' },
    courses: { default: 7, min: 5, max: 9, about: 'Number of exposed brick courses at the impact site.' },
    sparks: { default: 15, min: 6, max: 30, about: 'Number of hot filings kicked back at contact.' },
    reach: { default: 0.92, min: 0.55, max: 1.34, about: 'Height reached by the paired ringing strokes along the wall.' },
  },
  variants: {
    dutchOven: { about: 'A broad iron lid with a deep rim and a short, slow recoil.',
      colors: ['#718698', '#26354c', '#d7eeff'], speed: 0.84, params: { radius: 1, travel: 0.95, lip: 0.15, tumble: 1, sparks: 26 } },
    copper: { about: 'A small copper lid spins away in a high shower of filings.',
      colors: ['#e68045', '#882941', '#ffe89c'], params: { radius: 0.66, dome: 0.54, travel: 1.92, tumble: 4.45, reach: 1.29 } },
    glancing: { about: 'A shallow cap skims the surface with a brisk flick and just a few sparks.',
      speed: 1.24, params: { dome: 0.29, lip: 0.07, tumble: 0.66, contact: 0.22, sparks: 6, reach: 0.56 } },
  },
  build(fx) {
    const { radius, dome, lip, travel, tumble, contact, courses, sparks, reach } = fx.p as Record<
      'radius' | 'dome' | 'lip' | 'travel' | 'tumble' | 'contact' | 'courses' | 'sparks' | 'reach', number>;
    const quiet = fx.reduced;
    const motion = quiet ? 0.18 : 1;
    const lean = fx.rand.range(0.22, 0.46);
    const glint = fx.rand.range(-0.52, -0.22);
    const hit = contact / fx.duration;
    const height = fx.rand.range(0.95, 1.27);
    const pop = keys([0, 0.42], [0.1, 1], [0.69, 1], [0.96, 0]);
    const rows = Math.round(courses);
    const wall = keys([0, 0.28], [hit * 0.7, 1], [0.57, 1], [0.89, 0]);
    // Keep the front face at x = 0 and reserve padding for the softened silhouette.
    fx.shape(lidWall, { name: 'wall', color: 'primary', color2: 'secondary', color3: 'accent',
      pos: u => [0.91 * 0.384 * wall(u), 0], size: [u => 1.2 * 0.384 * wall(u), u => 1.2 * 0.195 * rows * wall(u)],
      p: { rows, offset: fx.rand.angle() } });
    // Two bent sound fronts peel away from the strike, one delayed like a metal ring.
    for (let i = 0; i < 2; i++) {
      fx.ribbon({ name: 'clang', at: contact + i * 0.084, dur: 0.36,
        color: ['accent', 'core', 'primary'], segments: 22,
        path: (s, u) => {
          const a = (s - 0.5) * 2.55;
          const r = reach * (0.13 + (quiet ? 0.36 : 1) * (1 - (1-u)**3)) * (1 - i * 0.22);
          return [0.04 - 0.53 * r * Math.cos(a), r * Math.sin(a)];
        },
        width: u => (0.118 - i * 0.024) * (1 - u * u), taper: s => Math.sin(Math.PI * s), glow: 0.32 });
    }
    // A few long splinters of light clear the lip before the small filings separate.
    for (const side of [-1, 1]) {
      for (let n = 0; n < 3; n++) {
        const angle = 0.31 + n * 0.48 + fx.rand.range(-0.11, 0.11);
        const length = reach * fx.rand.range(0.64, 1.06) * (quiet ? 0.45 : 1);
        fx.ribbon({ name: 'strike', at: contact, dur: 0.18, color: ['core', 'accent'],
          path: (s, u) => {
            const r = length * (0.68 * u * u + s * (1 - u) * (0.42 + 1.4 * u));
            return [-r * Math.cos(angle), side * r * Math.sin(angle)];
          },
          width: u => 0.116 * (1 - u * u), taper: s => 1 - s, segments: 4, glow: 0.52 });
      }
    }
    // The two rim edges shed filings along the wall, above and below the contact.
    for (const side of [-1, 1]) {
      fx.sprites({ name: 'sparks', sprite: 'spark', at: contact, emit: 0.038,
        count: (side < 0 ? Math.floor(sparks / 2) : Math.ceil(sparks / 2)) * fx.intensity,
        life: [0.19, 0.4], dir: Math.PI + side * 0.99, spread: 1.04,
        speed: quiet ? [0.8, 1.6] : [2.7, 5.8], drag: 3.8, gravity: 6,
        size: [0.035, 0.068], aspect: [1.6, 3.4], sizeOver: u => 1 - u * u,
        color: ['core', 'accent', 'primary', 'secondary'], glow: 0.72 });
    }
    const before = (u: number) => Math.max(0, 1 - u / hit);
    const after = (u: number) => Math.max(0, (u - hit - 0.024) / (0.976 - hit));
    fx.shape(kettleLid, {
      name: 'lid', color: 'primary', color2: 'secondary', color3: 'accent',
      size: u => radius * pop(u) / 0.9,
      pos: u => {
        const b = before(u), t = after(u);
        return [-radius - motion * travel * (0.84 * b + t * (1.46 - 0.46 * t)),
          motion * (0.32 * b + t * (height - 2.38 * t))];
      },
      rot: u => motion * (-lean * before(u) + tumble * after(u) * (1.22 - 0.22 * after(u))),
      p: { dome, lip, gleam: u => glint + 0.38 * Math.sin(3.7 * u) },
    });
    fx.signal('bounce', contact);
    fx.feel({ at: contact, hitstop: 42, shake: 0.25 });
    fx.sound('hit', { at: contact, pitch: 0.65 });
    fx.sound('hit', { at: contact + 0.075, pitch: 1.58, volume: 0.43 });
  },
});
