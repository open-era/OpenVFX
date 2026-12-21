import { clamp01, defineEffect, keys } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { coatedPipe, inspectionHammer, oxide } from '../../shapes/pipe-rust-reveal.ts';

type Control = 'radius' | 'hammer' | 'lift' | 'interval' | 'patch' | 'count' | 'speed' | 'gravity';

export default defineEffect({
  id: 'impact.pipe-rust-reveal', category: 'impact', title: 'Hammer blows reveal pipe rust',
  use: 'Play at the crown of a painted pipe when inspection blows knock the enamel off two corroded spots.',
  find: {
    en: ['hammer strikes reveal pipe rust', 'tap rusty pipe', 'hammer blows chip paint off corroded steel', 'expose rust patches', 'pipeline corrosion inspection'],
    zh: ['锤击管道露出锈斑', '敲掉漆皮', '铁管锈蚀检查', '锤子敲击金属管'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 1.85, extent: 2.1, extentMax: 2.55, center: [0, 0.24],
  kind: 'spray', objects: ['pipe', 'hammer'],
  params: {
    radius: { default: 0.43, min: 0.29, max: 0.57, about: 'Radius of the pipe between its couplings.' },
    hammer: { default: 0.99, min: 0.76, max: 1.18, about: 'Size of the club head and its handle.' },
    lift: { default: 0.98, min: 0.54, max: 1.26, about: 'Height of the hammer backswing above the pipe.' },
    interval: { default: 0.5, min: 0.37, max: 0.64, about: 'Seconds between the two strikes.' },
    patch: { default: 1, min: 0.56, max: 1.37, about: 'Width of each exposed patch of oxide.' },
    count: { default: 14, min: 6, max: 25, about: 'Paint chips dislodged by each blow.' },
    speed: { default: 3.9, min: 2.5, max: 5, about: 'Launch speed of loosened chips.' },
    gravity: { default: 10, min: 6, max: 14, about: 'Downward acceleration of paint fragments.' },
  },
  variants: {
    probe: { about: 'Use a small hammer and short taps to test a narrow tube.', params: { radius: 0.3, hammer: 0.78, lift: 0.56, patch: 0.6, count: 7, interval: 0.38 } },
    scaling: { about: 'Knock broad sheets of paint off a heavily corroded main.', params: { radius: 0.56, hammer: 1.14, patch: 1.35, count: 24, speed: 4.6, interval: 0.6 } },
    verdigris: { about: 'Expose green patina beneath a copper finish.', parts: { pipe: { colors: ['#cd7944', '#582b30', '#ffe598'] }, rust: { colors: ['#6bffd1', '#117b72', '#eefda5'] } }, params: { patch: 1.22, gravity: 7 } },
  },
  build(fx) {
    const { radius, hammer, lift, interval, patch, count, speed, gravity } = fx.p as Record<Control, number>;
    const calm = fx.reduced;
    const strength = Math.sqrt(fx.intensity);
    const first = 0.32, second = first + interval;
    const left = -0.55 * 2 / 3.1, right = 0.53 * 2 / 3.1;
    const pits = fx.rand.range(1, 29);
    const dur = 1.79;
    const reveal = keys([0, 0.32], [0.065, 1], [0.79, 1], [0.97, 0], [1, 0]);
    const kick = (t: number) => t < 0 ? 0 : Math.sin(t * 53) * Math.exp(-18 * t);
    const surface = (t: number) => calm ? 0 : -0.072 * (kick(t-first) + kick(t-second));
    const height = (u: number) => radius * reveal(u);
    const pipe = {
      dur, size: [(u: number) => 2 * reveal(u), (u: number) => height(u) / 0.65] as const,
      pos: (u: number) => [0, surface(u*dur) - height(u)] as const, glow: 0,
    };
    fx.shape(coatedPipe, {
      ...pipe, name: 'pipe', color: 'primary', color2: 'secondary', color3: 'accent', p: { wear: pits },
    });
    const exposed = (at: number) => (u: number) => 1 - (1 - clamp01((u*dur-at)/0.14)) ** 3;
    const tinted = fx.recoloured('rust');
    fx.shape(oxide, {
      ...pipe, name: 'rust', color: tinted ? 'primary' : 'gold', color2: tinted ? 'secondary' : 'bad', color3: 'accent',
      p: { first: exposed(first), second: exposed(second), pits, width: patch },
    });

    // Move the head between blows only while it is clear of the pipe.
    const end = second + 0.39;
    const step = (u: number) => clamp01((u*end - first - 0.045) / (interval - 0.14));
    const travel = (u: number) => left + (right-left) * step(u)**2 * (3-2*step(u));
    const rise = (u: number) => {
      const t = u*end;
      if (t < first) return 1 - (t/first)**3;
      const contact = 0.063;
      if (t < second) {
        const s = clamp01((t-first-contact)/(interval-contact));
        return 4*s*(1-s);
      }
      return 0.88*(1-(1-clamp01((t-second-contact)/0.31))**3);
    };
    const tool = (u: number) => hammer * clamp01(u*12) * clamp01((1-u)*6);
    const angle = (u: number) => -(calm ? 0.14 : 0.57)*rise(u);
    fx.shape(inspectionHammer, {
      name: 'hammer', dur: end, size: tool, rot: angle, glow: 0,
      pos: u => [travel(u)+0.54*tool(u)*Math.cos(angle(u)),
        surface(u*end) + (0.475+0.54*Math.sin(angle(u)))*tool(u) + rise(u)*lift*(calm ? 0.24 : 1)],
      color: 'accent', color2: 'secondary', color3: 'core',
    });

    for (const [at, x] of [[first, left], [second, right]] as const) {
      const reach = hammer * strength * (calm ? 0.36 : 0.68);
      const spike = keys([0, 0.4], [0.16, 1], [0.55, 0.62], [1, 0]);
      fx.shape(burst, {
        name: 'contact', at, dur: 0.18, pos: [x, 0], size: [u => reach*spike(u), u => reach*0.57*spike(u)],
        color: 'accent', color2: 'core', glow: 0.4, p: { spikes: 9, jitter: 0.35, inner: 0.24 },
      });
      for (const side of [-1, 1]) {
        const launch = speed*(calm ? 0.34 : 1);
        const flake = 0.071*hammer*strength / Math.sqrt(fx.look.chunk);
        fx.sprites({
          name: 'chips', at, from: { shape: 'point', at: [x + side*0.12*hammer, 0] },
          sprite: 'shard', count: count*fx.intensity/2, emit: 0.055, life: [0.34, 0.57],
          dir: Math.PI/2 + side*0.99, spread: 1.45, speed: [0.46*launch, launch],
          gravity: gravity*(calm ? 0.38 : 1), drag: 1.95, rot: [-3, 3], spin: calm ? [-2, 2] : [-12, 12],
          size: [0.65*flake, 1.28*flake], sizeOver: keys([0, 0.55], [0.1, 1], [0.52, 0.92], [1, 0]),
          aspect: [1.18, 2.15], glow: 0, color: ['core', 'accent', 'primary', 'secondary'],
          each(p) {
            // Enamel flashes edge-on as a flake tumbles away from the hammer face.
            p.aspect *= 0.26 + 0.74*Math.abs(Math.sin(p.r[0]*3.14+p.u*(calm ? 1 : 9)));
          },
        });
      }
      fx.feel({ at, shake: 0.1, hitstop: 21 });
      fx.sound('hit', { at, pitch: at === first ? 1.34 : 1.11, volume: 0.74 });
    }
  },
});
