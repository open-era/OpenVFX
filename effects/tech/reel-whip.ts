import { defineEffect } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/types.ts';

const turn = 2 * Math.PI;
const duration = 1.16;

function step(a: number, b: number, t: number) {
  const v = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return v * v * (3 - 2 * v);
}

// The axle runs into the scene to the right. Project the same helix and tangent
// into the ribbon API's two coordinates, including the loose end's depth swing.
function project(x: number, y: number, z: number): Vec2 {
  return [0.84 * x + 0.543 * z, 0.98 * y + 0.11 * x - 0.17 * z];
}

function build(fx: Fx) {
  const { radius, turns, reach, gauge, lash, payout, flecks } = fx.p as Record<
    'radius' | 'turns' | 'reach' | 'gauge' | 'lash' | 'payout' | 'flecks', number>;
  const calm = fx.reduced;
  const phase = turn * fx.rand.int(10000) / 10000;
  const bias = Math.sin(phase) * 0.22;
  const weight = Math.sqrt(fx.intensity);
  const snap = payout / duration;
  const open = (u: number) => step(0, 0.08, u);
  const fade = (u: number) => open(u) * (1 - step(0.81, 0.95, u));
  const hub = (u: number) => radius * open(u) * (1 - step(0.69, 0.96, u));
  const feed = (u: number) => step(0.035, snap, u);
  const release = (u: number) => {
    const t = Math.max(0, Math.min(1, (u - snap) / (0.96 - snap)));
    return calm ? step(0, 1, t) : 1 - (1 - t) ** 1.55;
  };
  const angle = (u: number) => phase - (calm ? 0.55 : 1) * (turn * 1.4 * feed(u) + 2 * release(u));
  const axle = (u: number) => (0.72 - 0.38 * feed(u)) * hub(u);
  const wrap = (u: number) => hub(u) * (0.77 - 0.39 * feed(u));
  const rim = (a: number, r: number, z: number) => project(r * Math.cos(a), r * Math.sin(a), z);

  for (const side of [1, -1]) {
    // A flanged reel seen over its near lip, with a through bore and rotating spokes.
    fx.ribbon({ alpha: fade, name: 'reel', head: 1, tail: 0, segments: 48, taper: () => 1,
      path: (s, u) => rim(turn * s, hub(u), side * hub(u) * 0.76),
      width: u => 0.18 * hub(u), color: side > 0 ? 'secondary' : ['accent', 'primary', 'secondary', 'accent'] });
    for (let j = 0; j < 3; j++) {
      fx.ribbon({ alpha: fade, name: 'reel', head: 1, tail: 0, segments: 6, taper: s => 1 - 0.48 * s,
        path: (s, u) => rim(angle(u) + turn * j / 3 + 0.23 * s, hub(u) * (0.2 + 0.78 * s), side * hub(u) * 0.76),
        width: u => hub(u) * 0.23, color: side > 0 ? 'secondary' : ['secondary', 'primary'] });
    }
    fx.ribbon({ alpha: fade, name: 'reel', head: 1, tail: 0, segments: 24, taper: () => 1,
      path: (s, u) => rim(turn * s, hub(u) * 0.24, side * hub(u) * 0.76),
      width: u => hub(u) * 0.17, color: ['accent', 'core', 'accent'] });
    if (side === 1) {
      fx.ribbon({ alpha: fade, name: 'reel', head: 1, tail: 0, segments: 4, taper: () => 1,
        path: (s, u) => project(0, 0, (1.5 * s - 0.75) * hub(u)),
        width: u => 0.69 * hub(u) + 0.82 * wrap(u), color: ['secondary', 'primary', 'secondary'] });
      for (const edge of [-1, 1]) {
        fx.ribbon({ alpha: fade, name: 'reel', head: 1, tail: 0, segments: 4, taper: () => 1,
          path: (s, u) => project(0, edge * (0.32 * hub(u) + 0.37 * wrap(u)), (1.5 * s - 0.75) * hub(u)),
          width: u => 0.1 * hub(u), color: edge > 0 ? 'accent' : 'secondary' });
      }
      fx.ribbon({ alpha: fade, name: 'windings', head: 1, tail: 0, segments: 160, taper: () => 1,
        path: (s, u) => rim(Math.PI / 2 + turn * turns * (1 - feed(u)) * (1 - s), wrap(u),
          -0.6 * hub(u) * (1 - s) + axle(u) * s),
        width: u => gauge * 1.24 * open(u) * (1 - step(snap - 0.07, snap, u)),
        color: ['secondary', 'accent', 'primary', 'core', 'primary'] });
    }
  }

  // A kink travels down the running wire. Once the last wrap clears the hub,
  // the trailing end chases the tip instead of springing back onto the reel.
  const wire = (s: number, u: number): Vec2 => {
    const run = feed(u);
    const free = release(u);
    const span = (0.24 + 0.76 * run) * reach * open(u);
    const k = free * 0.92 + (1 - free * 0.92) * s;
    const wave = turn * (1.18 * k - (calm ? 0.35 : 1.3) * run - free * 0.52 + bias);
    const bend = lash * (calm ? 0.32 : 1) * (0.35 + 0.65 * run) * (1 - 0.78 * free) * k * k;
    const curl = Math.sin(Math.PI * run) * bend;
    return project(span * k + 0.72 * curl * Math.cos(wave),
      wrap(u) * (1 - k) + bend * Math.sin(wave) + 0.36 * curl,
      axle(u) * (1 - k) + 0.63 * bend * Math.cos(wave));
  };
  const thickness = (u: number) => gauge * weight * open(u) * (1 - step(0.74, 0.91, u));
  fx.ribbon({ alpha: fade, name: 'wire', path: wire, head: 1, tail: 0, segments: 68, taper: () => 1,
    width: u => thickness(u) * 1.52, color: ['secondary', 'primary', 'secondary', 'accent'] });
  fx.ribbon({ alpha: fade, name: 'wire', path: wire, head: 1, tail: 0, segments: 68, taper: s => 0.58 + 0.42 * s,
    width: u => thickness(u) * 0.64, color: ['core', 'accent', 'core', 'primary', 'core'], glow: 0.32 });
  fx.ribbon({ alpha: fade, name: 'tip', path: (s, u) => wire(0.946 + 0.054 * s, u), head: 1, tail: 0, segments: 8,
    width: u => 2.2 * thickness(u), taper: s => 1 - 0.6 * s, color: ['accent', 'core'] });

  const [x, y] = wire(0.18, snap);
  fx.sprites({ name: 'filings', at: payout - 0.06, emit: 0.08, sprite: 'spark', count: flecks * fx.intensity,
    from: { shape: 'disc', at: [x, y], r: gauge }, flight: { from3d: { shape: 'sphere', at: [x, y, axle(snap)], r: gauge }, tilt: 0.29 },
    dir: 0.32, spread: 2.2, speed: calm ? [0.7, 1.9] : [2.2, 5.4], drag: 3, gravity: 5,
    size: [0.052, 0.078], aspect: [1.8, 3.8], life: [0.15, 0.31], sizeOver: u => (1 - u * u),
    color: ['core', 'accent', 'primary'], glow: 0.5 });
  fx.sound('hit', { at: 0.05, volume: 0.19, pitch: 0.8 });
  fx.sound('hit', { at: payout, volume: 0.48, pitch: 1.65 });
  fx.feel({ at: payout, shake: 0.09 });
}

export default defineEffect({
  id: 'tech.reel-whip', category: 'tech', title: 'Wire whipping off a reel',
  use: 'Place at the spool axle when the last turns of wire spin off and lash free toward the right.',
  find: {
    en: ['wire whipping off reel', 'loose cable lashing free', 'wire spool unwinding fast', 'last turn of wire snapping off drum'],
    zh: ['钢丝从卷盘甩出', '线轴快速放线', '电缆末端甩脱', '钢丝绳脱卷'],
  },
  events: ['charge.release'], kind: 'cord', objects: ['reel'], elemental: true,
  timing: 'once', duration, center: [1.48, 0], extent: 2.68, extentMax: 3.88,
  params: {
    radius: { default: 0.78, min: 0.54, max: 1.06, about: 'Outer radius of the spinning reel flanges.' },
    turns: { default: 4.6, min: 2.4, max: 6.5, about: 'Turns of wire on the drum before release.' },
    reach: { default: 4.18, min: 2.8, max: 5.32, about: 'Length paid out along the pull axis.' },
    gauge: { default: 0.096, min: 0.065, max: 0.145, about: 'Thickness of the wire and its wound turns.' },
    lash: { default: 1.22, min: 0.52, max: 1.68, about: 'Swing radius of the loose tip as it whips around.' },
    payout: { default: 0.57, min: 0.4, max: 0.74, about: 'Seconds until the last turn slips off the drum.' },
    flecks: { default: 12, min: 4, max: 22, about: 'Metal filings shed as the wire clears the lip.' },
  },
  variants: {
    steelHawser: { about: 'A heavy steel cable pulls straight off a large drum.', colors: ['#7997b1', '#344a68', '#c7eafa'], params: { radius: 1, gauge: 0.14, turns: 2.6, payout: 0.73, lash: 0.58 } },
    copperSpring: { about: 'Springy copper wire flies off a tightly wound bobbin in a wide curl.', colors: ['#ea7639', '#a03b24', '#ffce77'], params: { radius: 0.63, lash: 1.66, turns: 6, payout: 0.43, flecks: 20 } },
    leader: { about: 'A short fine fishing leader flicks loose without shedding metal.', parts: { filings: { off: true } }, params: { reach: 2.94, radius: 0.56, gauge: 0.068, turns: 3, lash: 0.88 } },
  },
  build, reduced: build,
});
