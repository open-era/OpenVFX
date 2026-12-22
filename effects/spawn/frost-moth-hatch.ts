import { defineEffect, ease } from '../../core/index.ts';
import { rimeHusk, silkMoth } from '../../shapes/rime-husk.ts';

const unit = (x: number) => Math.max(0, Math.min(1, x));
const tau = Math.PI * 2;

export default defineEffect({
  id: 'spawn.frost-moth-hatch', title: 'White moths escaping an icy cocoon', category: 'spawn',
  use: 'Place at the centre of a frozen chrysalis when it splits to release a flock of pale moths.',
  find: {
    en: ['white moths escaping icy cocoon', 'frozen chrysalis hatching', 'frost moths breaking free', 'silk pod releases fluttering insects'],
    zh: ['白蛾破冰茧而出', '冰蛹孵化', '冰茧裂开飞出白蛾', '霜蛾群飞'],
  },
  events: ['spawn'], kind: 'flock', objects: ['cocoon'], elemental: true,
  timing: 'once', duration: 2.4, center: [0, 0.83], extent: 2.45, extentMax: 3.35,
  params: {
    radius: { default: 1.08, min: 0.78, max: 1.38, about: 'Half-height of the shell before it opens.' },
    opening: { default: 0.94, min: 0.58, max: 1.12, about: 'How far the two valves swing apart.' },
    count: { default: 7, min: 3, max: 11, about: 'Moths leaving the seam in succession.' },
    wings: { default: 0.44, min: 0.26, max: 0.55, about: 'Length of the leading wing on each side.' },
    beats: { default: 4.4, min: 2.3, max: 6, about: 'Wing strokes per second of flight.' },
    height: { default: 2.54, min: 1.8, max: 3.25, about: 'Climb of the first moth above the slit.' },
    spread: { default: 1.92, min: 1.15, max: 2.65, about: 'Sideways reach of the outer pair.' },
    chips: { default: 28, min: 10, max: 52, about: 'Splinters of rime shaken off the split shell.' },
  },
  variants: {
    twinsAndGuide: { about: 'Three broad-winged moths drift apart in a slow thaw.', speed: 0.78, params: { count: 3, wings: 0.48, beats: 2.5, chips: 12 } },
    snowSquall: { about: 'A quick gust scatters little moths and a shower of ice.', speed: 1.32, params: { count: 11, wings: 0.26, spread: 2.61, chips: 52 } },
    lantern: { about: 'A narrow column of pearl moths rises from an amber silk case.', colors: ['#ffbb59', '#99435a', '#ffdc98', '#fff8db'], params: { spread: 1.15, height: 3.2, radius: 0.84 } },
    glowHatch: { about: 'Glowing jade moths with luminous wings spill out of a bright egg shell.', colors: ['#8dff5a', '#22c9a4', '#f2ffb0', '#ffffff'], glow: 2.4, density: 1.25, speed: 0.88, params: { radius: 0.9, opening: 0.76, count: 6, wings: 0.4, beats: 3.7, height: 2.75, spread: 1.55, chips: 20 } },
  },
  build(fx) {
    const { radius, opening, count, wings, beats, height, spread, chips } = fx.p as Record<
      'radius' | 'opening' | 'count' | 'wings' | 'beats' | 'height' | 'spread' | 'chips', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const shell = radius * k;
    const lean = fx.rand.range(-0.12, 0.12);
    const split = 0.32;
    fx.shape(rimeHusk, {
      name: 'cocoon', dur: 1.62, color: 'primary', color2: 'secondary', color3: 'core',
      size: u => shell * (0.72 + 0.28 * ease.out(unit(u * 8))) * ease.inOut(unit((1-u) / 0.38)),
      rot: u => lean * (1 - unit(u * 2)),
      p: { crack: u => unit((u - 0.08) * 10), gape: u => opening * ease.outCubic(unit((1.62*u - split) / 0.46)) },
    });
    fx.field({
      name: 'iceChips', at: split, sprite: 'shard', count: chips * fx.intensity, emit: 0.19,
      from3d: { shape: 'box', w: 0.17 * shell, h: 1.05 * shell, d: 0.28 * shell },
      speed: calm ? [0.3, 1.1] : [1.3, 3.6], dir: Math.PI / 2, spread: 4.1, tilt: lean,
      gravity: 4.1, drag: 2, life: [0.38, 0.93], spin: [-7, 7], size: [0.034*k, 0.092*k],
      sizeOver: u => 1-u*u, aspect: [1.1, 2.1], color: ['core', 'accent', 'primary', 'secondary'], glow: 0.22,
    });
    fx.field({
      name: 'scales', at: split + 0.09, sprite: 'mote', count: 1.4 * chips * fx.intensity, emit: 0.84,
      from3d: { shape: 'sphere', r: 0.28*shell, at: [0, 0.28*shell, 0] },
      speed: [0.42, 1.75], gravity: -1.7, drag: 1.4, life: [0.52, 0.99],
      size: [0.025*k, 0.058*k], sizeOver: u => 1-u*u, color: ['accent', 'core', 'primary'], glow: 0.54,
    });

    // Successive pairs peel out to different depths. Each wing rotates about its own thorax.
    const n = Math.max(3, Math.round(count * k));
    const hand = fx.rand.sign();
    const flock = Array.from({ length: n }, (_, i) => {
      const pair = Math.ceil(i / 2);
      const lane = i === 0 ? 0 : hand * (i % 2 ? -1 : 1) * (1 - 0.71 * (pair-1) / Math.max(1, Math.floor(n/2)-1));
      const phase = fx.rand.angle();
      return {
        start: split + 0.065 + 0.67 * i / (n-1), life: 1.72 - 0.48 * i / (n-1),
        dx: spread * lane * k * (calm ? 0.78 : 1), dz: k * fx.rand.range(-0.92, 0.92),
        dy: height * k * (i === 0 ? 1 : 0.54 + (pair % 2 === 0 ? 0.27 : 0.02) + 0.045 * lane) * (calm ? 0.67 : 1),
        span: wings * k * (i === 0 ? 1.27 : fx.rand.range(0.81, 1.04)), phase,
        rate: (calm ? 1.15 : beats) * fx.rand.range(0.91, 1.09),
      };
    });
    // Shape centres take xy only; project flight depth into parallax and wing size.
    for (const f of flock.sort((a, b) => a.dz - b.dz)) {
      const sway = (u: number) => (calm ? 0.04 : 0.16) * k * Math.sin(Math.PI*u);
      const climb = (u: number) => 1 - (1-u)**1.55;
      const depth = (u: number) => f.dz * climb(u) + sway(u) * Math.cos(f.phase + tau*u);
      const beat = (u: number) => Math.cos(f.life*u*tau*f.rate + f.phase);
      fx.shape(silkMoth, {
        name: 'moths', at: f.start, dur: f.life, color: 'core', color2: 'accent', color3: 'secondary',
        pos: u => [f.dx * ease.out(u) + sway(u) * Math.sin(tau*u + f.phase) + 0.14*depth(u),
          shell * 0.12 + f.dy * climb(u) + sway(u)*0.45*Math.sin(10*u + f.phase) - 0.09*depth(u)],
        size: u => f.span * (1 + 0.18*depth(u)) * ease.out(unit(u * 8)) * ease.inOut(unit((1-u) / 0.31)),
        rot: u => -0.37 * f.dx / spread + (calm ? 0.06 : 0.26) * Math.sin(tau*u + f.phase),
        p: { span: u => Math.cos((calm ? 0.24 : 0.54) * (1-beat(u))), sweep: u => 0.13 * beat(u) },
      });
    }
    fx.sound('hit', { at: split, volume: 0.27 });
    fx.sound('chime', { at: split + 0.11, volume: 0.44 });
  },
});
