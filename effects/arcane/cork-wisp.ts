import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Vec2, Vec3 } from '../../core/types.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';
import { spiritJar } from '../../shapes/spirit-jar.ts';

const unit = (v: number) => Math.min(1, Math.max(0, v));

export default defineEffect({
  id: 'arcane.cork-wisp',
  title: 'Silver wisp enters a jar cork',
  category: 'arcane',
  use: 'Play at the top of a cork to catch a wandering soul; hide the jar when the game already draws it.',
  find: {
    en: ['silver wisp enters jar cork', 'spirit drawn into stopper', 'bottle a soul', 'jar spirit capture', 'ghost spirals down into cork'],
    zh: ['银色魂火钻入瓶塞', '灵魂吸入罐子', '封魂瓶', '幽灵旋入软木塞'],
  },
  events: ['death.enemy'],
  timing: 'once', duration: 2.2, extent: 2.26, center: [0, 0.42], extentMax: 2.98,
  kind: 'trail', objects: ['jar'],
  params: {
    jarSize: { default: 0.96, min: 0.7, max: 1.23, about: 'Half-height of the glass and cork, anchored at the stopper.' },
    height: { default: 2.12, min: 1.45, max: 2.7, about: 'Height of the upper tip of the spiral above the jar.' },
    radius: { default: 1.18, min: 0.48, max: 1.64, about: 'Radius of the first sweep before it curves inward.' },
    turns: { default: 1.27, min: 0.72, max: 1.8, about: 'Turns of the spirit about the vertical axis.' },
    width: { default: 0.19, min: 0.115, max: 0.28, about: 'Radius of the bright head and thickness of its threads.' },
    travel: { default: 1.28, min: 0.92, max: 1.48, about: 'Seconds until the head touches the cork.' },
    count: { default: 24, min: 8, max: 52, about: 'Loose pinpoints of light shed on the descent.' },
    glint: { default: 0.52, min: 0.26, max: 0.82, about: 'Reach of the four-point glint where the cork catches the wisp.' },
  },
  variants: {
    moonlight: { about: 'A broad, slow curl of silver over blue glass for a moonlit capture.', colors: ['#bbd3ed', '#51658e', '#e0edff', '#ffffff'], params: { radius: 1.54, travel: 1.47, turns: 0.91 } },
    firefly: { about: 'A small golden spark slips into a pocket vial with a short tail.', colors: ['#ffd253', '#b45225', '#fff0a5'], params: { width: 0.12, jarSize: 0.72, travel: 0.96, radius: 0.62, count: 12 } },
    haunted: { about: 'A dense green ghost winds twice around the seal of a large jar.', colors: ['#67ffca', '#395494', '#c0ff80'], params: { turns: 1.8, width: 0.26, jarSize: 1.2, count: 48, glint: 0.73 } },
  },
  build(fx) {
    const { jarSize, height, radius, turns, width, travel, count, glint } = fx.p as Record<'jarSize' | 'height' | 'radius' | 'turns' | 'width' | 'travel' | 'count' | 'glint', number>;
    const phase = fx.rand.range(-0.46, 0.46);
    const side = fx.rand.next() < 0.5 ? -1 : 1;
    const calm = fx.reduced;
    const w = width * Math.sqrt(fx.intensity);
    const flight = travel + 0.24;
    const soft = fx.look.edge > 0.2;
    const life = fx.duration;
    const jar = (u: number) => jarSize * ease.outCubic(unit(u * 10)) * ease.smooth(unit((0.976 - u) / 0.18));
    fx.shape(spiritJar, {
      name: 'jar', dur: life, size: jar, pos: u => [0, -0.81 * jar(u)],
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { gleam: u => Math.max(0, 1 - Math.abs(u * life - travel - 0.09) / 0.28) },
    });

    // The head and both filaments follow one shrinking helix. The tail keeps feeding
    // through the stationary head for a quarter second after it reaches the stopper.
    const track = (t: number): Vec3 => {
      const a = phase + TAU * turns * t * (calm ? 0.36 : 1);
      const r = radius * (1 - t) * (1 + 0.38 * Math.sin(Math.PI * t)) * (calm ? 0.38 : 1);
      return [side * r * Math.cos(a), height * (1 - t) * (calm ? 0.64 : 1), r * Math.sin(a)];
    };
    const progress = (u: number) => unit(0.19 + 0.81 * (u * 0.55 + u * u * 0.45));
    const project = (t: number): Vec2 => {
      const [x, y] = track(t);
      return [x, y];
    };
    const head = (u: number) => project(progress(u));
    const headSize = (u: number) => w * ease.outCubic(unit(u * 8)) * (1 - 0.74 * ease.smooth(unit((u - 0.87) / 0.13)));
    for (let i = -1; i <= 1; i++) {
      fx.ribbon({
        name: i === 0 ? 'plume' : 'threads', dur: flight, segments: 48,
        path: (s, u) => {
          const sec = u * flight;
          const front = progress(sec / travel);
          const back = Math.max(0, front - 0.49) + 0.49 * ease.in(unit((sec - travel) / 0.24));
          const t = back + (front - back) * s;
          const [x, y, z] = track(t);
          const split = i * w * Math.sin(Math.PI * s) * (1.28 + 0.42 * z) * unit((1 - u) * 6);
          const twist = TAU * (1.5 * t - 0.38 * u) + phase;
          return [x + split * Math.cos(twist), y + split * 0.55 * Math.sin(twist)];
        },
        width: u => w * (i === 0 ? 1.48 : 0.29) * ease.outCubic(unit(u * 9)) * ease.smooth(unit((1 - u) * 6)),
        taper: s => s * (1.32 - 0.48 * s),
        color: i === 0 ? ['secondary', 'primary', 'core', 'core'] : ['secondary', 'accent', 'core'], glow: 0.62,
      });
    }
    if (soft) fx.shape(glow, { name: 'wisp', dur: travel, size: u => 3.15 * headSize(u), pos: head, color: 'primary', color2: 'core', glow: 0.8, alpha: 0.58 });
    fx.shape(disc, { name: 'wisp', dur: travel, size: u => 2.84 * headSize(u), pos: head, color: 'primary', color2: 'core', p: { radius: 0.4, hole: -0.35, bloom: 0 }, glow: 0.6 });
    fx.shape(disc, { name: 'wisp', dur: travel, size: u => 1.9 * headSize(u), pos: head, color: 'core', color2: 'core', p: { radius: 0.4, hole: -0.35, bloom: 0 }, glow: 0.35 });
    for (let i = 0; i < 6; i++) {
      const age = (i + 0.6) / 6;
      fx.field({
        name: 'dust', at: age * travel, count: Math.round(count * fx.intensity / 6), emit: 0.075,
        from3d: { shape: 'sphere', at: track(progress(age)), r: w * 0.8 }, sprite: 'mote',
        speed: calm ? 0.18 : [0.24, 1.18], gravity: 0.82, drag: 2, life: [0.22, 0.46], size: [0.034, 0.073],
        sizeOver: u => 1 - u * u, color: ['core', 'accent', 'primary'], glow: 0.76,
      });
    }
    const catchSize = keys([0, 0], [0.18, 1], [0.36, 0.92], [0.68, 0.46], [1, 0]);
    fx.shape(disc, {
      name: 'seal', at: travel, dur: 0.5, pos: [0, -0.095 * jarSize],
      size: [u => jarSize * 0.68 * catchSize(u), u => jarSize * 0.294 * catchSize(u)],
      color: 'primary', color2: 'core', p: { radius: 0.4, hole: -0.35, bloom: 0 }, glow: 0.68,
    });
    fx.shape(burst, {
      name: 'seal', at: travel - 0.05, dur: 0.48, size: u => glint * catchSize(u),
      color: 'accent', color2: 'core', p: { spikes: 4, sharp: 1.75, inner: 0.32, jitter: 0 }, glow: 0.85,
    });
    fx.field({ name: 'seal', at: travel, count: Math.ceil(count * 0.58 * fx.intensity), sprite: 'spark',
      from3d: { shape: 'sphere', r: 0.054 }, speed: [glint * 2, glint * 5], life: [0.19, 0.42],
      drag: 3, gravity: 2.1, size: [0.036, 0.063], sizeOver: u => 1 - u, color: ['core', 'primary', 'secondary'], glow: 0.7 });
    fx.signal('captured', travel);
    fx.sound('sparkle', { at: travel, volume: 0.52, pitch: 1.18 });
  },
});
