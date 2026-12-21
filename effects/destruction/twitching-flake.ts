import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';

export default defineEffect({
  id: 'destruction.twitching-flake',
  title: 'Flake twitches and spins free',
  category: 'destruction',
  use: 'Place at the last attached corner of a loose surface chip as it shivers, tears off and tumbles away.',
  find: {
    en: ['twitching flake tearing free spinning', 'flake twitches and spins free', 'paint chip peeling off', 'flake tearing loose', 'spinning fragment', 'flaking surface'],
    zh: ['薄片颤动后撕脱旋转', '漆片剥落', '碎片旋转飞出', '表层脱落'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.36, extent: 1.54, extentMax: 2.05, center: [0.53, 0.08],
  kind: 'debris', objects: [], elemental: true,
  params: {
    radius: { default: 0.48, min: 0.33, max: 0.62, about: 'Half the length of the loose flake in units.' },
    twitch: { default: 0.29, min: 0.09, max: 0.5, about: 'How far the free tip jerks about its hinge in radians.' },
    hold: { default: 0.43, min: 0.32, max: 0.6, about: 'Seconds the corner holds before the last fibres break.' },
    turns: { default: 1.65, min: 0.55, max: 2.5, about: 'End-over-end turns during the flight.' },
    throwSpeed: { default: 1.85, min: 0.9, max: 2.35, about: 'Outward speed at the instant of release in units per second.' },
    fold: { default: 0.56, min: 0.36, max: 0.78, about: 'Breadth of the folded face relative to its length.' },
    count: { default: 10, min: 4, max: 19, about: 'Number of tiny chips scattered from the torn edge.' },
  },
  variants: {
    gilt: { about: 'A broad flake of gold leaf flutters a short distance with very little grit.',
      colors: ['#ffbd36', '#bd5419', '#fff395'], params: { radius: 0.59, fold: 0.75, throwSpeed: 1.05, turns: 0.78, count: 4 } },
    splinter: { about: 'A narrow sliver snaps off at speed in a shower of chips.',
      params: { radius: 0.41, fold: 0.36, turns: 2.35, hold: 0.32, throwSpeed: 2.3, count: 18 }, speed: 1.15 },
    brittle: { about: 'A pale blue scale shudders on its hinge before a late, sharp break.',
      colors: ['#72c6f9', '#364a9c', '#dcfbff'], params: { twitch: 0.48, hold: 0.6, turns: 1.25, count: 15, radius: 0.54 } },
  },
  build(fx) {
    const { radius, twitch, hold, turns, throwSpeed, fold, count } = fx.p as Record<
      'radius' | 'twitch' | 'hold' | 'turns' | 'throwSpeed' | 'fold' | 'count', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const r = radius * k;
    const flight = fx.duration - hold - 0.05;
    const lean = fx.rand.range(0.32, 0.68);
    const lift = fx.rand.range(2.35, 2.75) * (calm ? 0.42 : 1);
    const drift = fx.rand.range(0.55, 0.95) * (calm ? 0.45 : 1);
    const spin = turns * TAU * (calm ? 0.12 : 1);
    const hinge = (t: number) => {
      const h = clamp01(t / hold);
      const jerk = Math.sin(TAU * (2 * h + 0.65 * h * h)) * (0.5 + 0.5 * h);
      return lean + 0.24 * h * h + twitch * (calm ? 0 : jerk);
    };
    const release = hinge(hold);
    const anchorY = r * 0.78 * Math.sin(release);
    const anchorX = r * 0.78 * Math.cos(release);

    // The fractured lip recoils in three unequal teeth, leaving the pivot bare.
    for (let i = -1; i <= 1; i++) {
      const reach = r * fx.rand.range(1.05, 1.55);
      const dur = hold + 0.24 + 0.06 * i;
      fx.ribbon({ name: 'tornEdge', dur, segments: 12,
        path: (s, u) => {
          const recoil = ease.out(clamp01((u * dur - hold) / (dur - hold)));
          const x = reach * (s - 1 - 0.22 * recoil) + r * 0.12 * s;
          return [x, r * (i * (0.72 - 0.59 * s) + 0.12 * Math.sin(s * 7 + i) - 0.28 * (1 - s) + 0.08 * s)];
        },
        taper: s => Math.min(1, 3 * s, 0.25 + 1.7 * (1 - s)),
        width: u => r * (i ? 0.23 : 0.34) * (1 - ease.smooth(clamp01((u * dur - hold) / (dur - hold)))),
        color: ['secondary', i ? 'primary' : 'accent', 'core'], glow: 0.12,
      });
    }

    // One rigid fold: solve its trajectory from the instant the hinge tears.
    // The two faces share an axis on opposite sides of a rolling crease.
    const velocity = throwSpeed * (calm ? 0.48 : 1);
    const halfLength = r * (1 + 0.25 * fx.look.edge);
    fx.sim({ name: 'flake',
      init: () => 0,
      step() {},
      draw(_state, pen, t, io) {
        const elapsed = Math.max(0, t - hold);
        const u = clamp01(elapsed / flight);
        const travel = (1 - Math.exp(-0.9 * elapsed)) / 0.9;
        const dx = velocity * travel + (io.wind ?? 0) * (elapsed - travel) / 0.9;
        const dz = drift * (1 - Math.exp(-1.3 * elapsed)) / 1.3;
        const g = (calm ? 2.8 : 7.1) * (io.gravity ?? 1);
        let dy = elapsed * (lift - 0.5 * g * elapsed);
        if (io.floor && anchorY + dy < io.floor.y && g > 0) {
          const impact = Math.sqrt(Math.max(0, lift * lift + 2 * g * (anchorY - io.floor.y)));
          const after = Math.max(0, elapsed - (lift + impact) / g);
          dy = io.floor.y - anchorY + Math.max(0, after * (impact * io.floor.bounce - 0.5 * g * after));
        }
        if (u >= 1) return;
        const turn = spin * (1.46 * u - 0.46 * u * u);
        const a = hinge(t) - turn;
        const c = Math.cos(a), s = Math.sin(a);
        const roll = 0.38 + 0.72 * turn;
        const face = Math.cos(roll);
        const length = halfLength / (1 + dz * 0.5) * (1 - ease.smooth(clamp01((u - 0.68) / 0.32)));
        const width = length * fold * (0.32 + 0.68 * Math.abs(face));
        const x = t < hold ? c * r * 0.78 : anchorX + dx;
        const y = t < hold ? s * r * 0.78 : anchorY + dy;
        const facet = (along: number, across: number, span: number, breadth: number,
          color: 'primary' | 'secondary' | 'accent' | 'core', skew: number) => {
          const dx = length * along, dy = width * across;
          pen.mark({ x: x + dx * c - dy * s, y: y + dx * s + dy * c,
            sprite: 'diamond',
            size: width * breadth, aspect: length * span / (width * breadth), rot: a + skew,
            color, glow: 0.06 });
        };
        facet(0, 0, 1, 1, 'secondary', 0);
        facet(0.06, 0.15, 0.88, 0.8, face > 0 ? 'primary' : 'accent', 0.04);
        facet(-0.1, -0.31, 0.72, 0.38, face > 0 ? 'accent' : 'primary', -0.09);
        facet(0.32, 0.29, 0.4, 0.08, 'core', -0.12);
      },
    });
    fx.sprites({ name: 'crumbs', at: hold, emit: 0.055, sprite: 'shard', count: count * fx.intensity,
      from: { shape: 'disc', r: 0.09 * k }, flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.09 * k }, dragZ: 2 },
      life: [0.23, 0.48], speed: calm ? [0.45, 1.1] : [1.1, 3.4], gravity: 5, drag: 2.5,
      size: [0.045 * k, 0.095 * k], aspect: [1.2, 2.2], spin: calm ? 0 : [-9, 9],
      sizeOver: u => 1 - u * u, color: ['accent', 'primary', 'secondary'], glow: 0.18 });
    fx.signal('tear', hold);
    fx.sound('hit', { at: hold, volume: 0.28, pitch: 1.55 });
  },
});
