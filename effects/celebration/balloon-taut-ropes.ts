import { clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import { burst, disc, ring } from '../../shapes/basic.ts';
import { tetherHub } from '../../shapes/balloon-tether.ts';
import { tiedBalloon } from '../../shapes/tied-balloon.ts';

export default defineEffect({
  id: 'celebration.balloon-taut-ropes',
  title: 'Balloon ropes pulled taut',
  category: 'celebration',
  use: 'Play at the ground anchor of a tethered balloon when its ropes draw straight and light up as the slack disappears.',
  find: {
    en: ['balloon ropes brighten when taut', 'balloon rope pulled taut', 'tethered balloon tightens', 'balloon strings glow taut', 'balloon tether strains'],
    zh: ['气球绳子绷紧发亮', '气球绳拉紧', '气球系绳绷直', '拉紧气球绳'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: 1.8,
  extent: 1.7,
  extentMax: 1.85,
  center: [0, 0.98],
  kind: 'cord',
  objects: ['balloon', 'stake'],
  params: {
    height: { default: 1.32, min: 0.85, max: 1.65, about: 'Height of the balloon knot above the ground stake.' },
    sag: { default: 0.38, min: 0.16, max: 0.62, about: 'How far the loose ropes bow outward before the pull.' },
    thickness: { default: 0.08, min: 0.062, max: 0.105, about: 'Width of each rope.' },
    balloon: { default: 0.42, min: 0.3, max: 0.54, about: 'Radius of the balloon held by the ropes.' },
    sway: { default: 0.16, min: 0, max: 0.34, about: 'Sideways drift of the balloon and ropes; 0 for none.' },
    pull: { default: 0.3, min: 0.16, max: 0.46, about: 'Share of the play spent drawing the slack out of the ropes.' },
    glints: { default: 20, min: 6, max: 32, about: 'Number of glints thrown off when the ropes snap taut.' },
    flare: { default: 0.5, min: 0.25, max: 0.75, about: 'Size of the bright flare where the ropes meet the balloon.' },
  },
  variants: {
    party: { about: 'A big bright pull throws a party shower of glints and a wide flare.', colors: ['#ff4f8b', '#ffc247', '#8ef6ff'], params: { glints: 30, flare: 0.72, sway: 0.26, pull: 0.24, balloon: 0.48 } },
    slow: { about: 'A heavy slow haul tightens the ropes over most of the play.', speed: 0.75, params: { pull: 0.46, sag: 0.56, sway: 0.06, height: 1.1, glints: 10 } },
    mini: { about: 'A small balloon on short thin ropes pulls tight quickly.', scale: 0.7, params: { balloon: 0.3, thickness: 0.065, sag: 0.2, height: 0.92, glints: 8, flare: 0.3 } },
    snap: { about: 'A fast hard pull straightens the ropes with a big flare and many glints.', speed: 1.2, params: { pull: 0.16, sag: 0.48, height: 1.58, glints: 32, flare: 0.75, sway: 0.1 } },
  },
  build(fx) {
    const { height, sag, thickness, balloon, sway, pull, glints, flare } = fx.p as Record<
      'height' | 'sag' | 'thickness' | 'balloon' | 'sway' | 'pull' | 'glints' | 'flare', number>;
    const D = fx.duration;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced ? 0.45 : 1;
    const R = balloon * k;
    const a0 = 0.42 * k;
    const snapT = (0.12 + pull) * D;
    const fadeStart = 0.74 * D;
    const fadeEnd = 0.93 * D;
    const shrink = (u: number) => 1 - ease.inOut(clamp01((u * D - fadeStart) / (fadeEnd - fadeStart)));
    const taut = (t: number) => {
      const x = clamp01(t / snapT);
      return x * x * (3 - 2 * x);
    };
    const phase = fx.rand.range(0, TAU);
    const bias = fx.rand.range(-0.28, 0.28);
    const hubTurn = fx.rand.range(0, TAU / 12);
    const knotX = (t: number) => {
      const T = taut(t);
      const drift = 0.62 * Math.sin(1.9 * t + phase) + 0.26 * Math.sin(3.1 * t + phase * 1.6) + bias;
      const jolt = t > snapT ? 1.05 * Math.exp(-7 * (t - snapT)) * Math.sin(34 * (t - snapT)) : 0;
      return sway * calm * ((0.4 + 0.6 * (1 - T)) * drift + jolt);
    };
    const quiver = (t: number) => (t > snapT ? 0.045 * calm * Math.exp(-7 * (t - snapT)) * Math.sin(46 * (t - snapT)) : 0);
    const ropePoint = (anchor: number, side: number, s: number, u: number): [number, number] => {
      const t = u * D;
      const T = taut(t);
      const kx = knotX(t);
      const dx = kx - anchor;
      const dy = height;
      const len = Math.hypot(dx, dy) || 1;
      const bow = (1 - T) * sag * k * Math.sin(Math.PI * s);
      const q = quiver(t) * Math.sin(Math.PI * s) * side;
      return [anchor + dx * s + side * bow * 0.86 + (-dy / len) * q, height * s - bow * 0.34 + (dx / len) * q];
    };

    // Floor anchor plate: collar and grip ticks that reach out as the ropes tighten.
    const hubShow = keys([0, 0.55], [0.07, 1], [0.74, 1], [0.93, 0], [1, 0]);
    fx.shape(tetherHub, {
      name: 'hub', space: 'ground', dur: D,
      size: (u: number) => 0.6 * k * hubShow(u),
      rot: hubTurn,
      color: 'primary', color2: 'accent', color3: 'core', glow: 0.28, alpha: 1,
      p: {
        radius: (u: number) => 0.7 + 0.1 * taut(u * D),
        width: 0.08, spokes: 10, inner: 0.3,
        grip: (u: number) => taut(u * D),
      },
    });
    // A ground ripple where the ropes take the strain.
    const ringPeak = keys([0, 0.4], [0.24, 1], [1, 0]);
    fx.shape(ring, {
      name: 'hub', space: 'ground', at: snapT, dur: 0.55,
      size: (u: number) => 0.6 * k * 1.15 * ringPeak(u),
      color: 'accent', color2: 'core', glow: 0.4, alpha: 1,
      p: { radius: ramp(0.32, 0.78, ease.outCubic), width: ramp(0.11, 0.02), bloom: 0.5 },
    });

    // Ground stake the ropes are tied to.
    fx.mesh({
      name: 'stake', geometry: 'column', count: 1, variation: 0,
      pos: [0, 0, 0], size: (u: number) => 0.3 * k * shrink(u),
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.45, emissive: 0.03,
      fallback: { shape: disc, spec: {
        pos: [0, 0.05], size: [(u: number) => 0.075 * k * shrink(u), (u: number) => 0.15 * k * shrink(u)],
        color: 'primary', color2: 'secondary', glow: 0.1, p: { radius: 0.9, hole: -0.1, bloom: 0.3 },
      } },
    });

    // Two ropes from the ground anchors to the balloon knot: one dim band, then the hot
    // core that runs up and brightens them as the slack disappears.
    const anchors: readonly [number, number][] = [[-a0, -1], [a0, 1]];
    const segments = 20;
    for (const [anchor, side] of anchors) {
      fx.ribbon({
        name: 'ropes', dur: D, segments, taper: () => 1,
        path: (s: number, u: number) => ropePoint(anchor, side, s, u),
        width: (u: number) => thickness * k * shrink(u),
        alpha: (u: number) => shrink(u),
        color: 'secondary', glow: 0.16,
      });
    }
    for (const [anchor, side] of anchors) {
      fx.ribbon({
        name: 'ropes', dur: D, segments, taper: () => 1, tail: 0,
        head: (u: number) => clamp01(taut(u * D)),
        path: (s: number, u: number) => ropePoint(anchor, side, s, u),
        width: (u: number) => thickness * k * (0.5 + 0.52 * taut(u * D)) * shrink(u),
        alpha: (u: number) => shrink(u),
        color: ['accent', 'core'], glow: 0.85,
      });
    }

    // The balloon itself, a solid volume standing upright on the knot: a knot cone, the
    // lower dome and the upper dome, which carries the drawn fallback for flat hosts.
    fx.mesh({
      name: 'balloon', geometry: 'spikes', count: 1, variation: 0,
      pos: [0, 0, height], radius: (u: number) => knotX(u * D), tilt: Math.PI,
      size: (u: number) => 1.0 * R * shrink(u),
      color: 'accent', color2: 'secondary', color3: 'core', rim: 0.5, emissive: 0.08,
      fallback: 'none',
    });
    fx.mesh({
      name: 'balloon', geometry: 'dome', count: 1, variation: 0,
      pos: [0, 0, height + R], radius: (u: number) => knotX(u * D), tilt: Math.PI,
      size: (u: number) => R * shrink(u),
      color: 'secondary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.14,
      fallback: 'none',
    });
    fx.mesh({
      name: 'balloon', geometry: 'dome', count: 1, variation: 0,
      pos: [0, 0, height + R], radius: (u: number) => knotX(u * D),
      size: (u: number) => R * shrink(u),
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.14,
      fallback: { shape: tiedBalloon, spec: {
        dur: D,
        pos: (u: number) => [knotX(u * D), 0.866 * (height + R)],
        size: [(u: number) => 1.34 * R * shrink(u), (u: number) => 1.34 * R * shrink(u)],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.14,
        p: { breadth: 0.96, gloss: 1, lean: 0 },
      } },
    });

    // The taut pull lights the balloon from the knot out.
    fx.light({
      name: 'ropes', color: 'accent', pos: [0, height + R * 0.4],
      intensity: (u: number) => (0.35 + 2.1 * taut(u * D)) * shrink(u),
      radius: 1.25 * k,
    });

    // Glints shed off the rope span in three dimensions when they snap tight.
    const glintCount = Math.round(glints * fx.intensity);
    fx.field({
      name: 'glints', at: snapT, sprite: 'spark', count: glintCount,
      life: [0.28, 0.56], from3d: { shape: 'box', at: [0, height * 0.58, 0], w: 1.0 * k, h: height * 0.85, d: 0.5 * k },
      dir: Math.PI / 2, spread: 2.1, tilt: 0.4,
      speed: [0.9 * k, 2.4 * k], drag: 2.4, gravity: 2.2,
      size: [0.048 * k, 0.09 * k], aspect: [1.3, 2.4], rot: 'velocity',
      sizeOver: (u: number) => 1 - u * u, alphaOver: fade(0.08, 0.42),
      color: ['core', 'accent', 'primary'], glow: 0.8,
    });
    // Fine motes shake loose and rise off the taut ropes while they hold.
    fx.field({
      name: 'glints', at: snapT + 0.02, sprite: 'mote', count: Math.round(glints * 0.65 * fx.intensity), emit: 0.36,
      life: [0.18, 0.34], from3d: { shape: 'box', at: [0, height * 0.6, 0], w: 0.9 * k, h: height * 0.8, d: 0.4 * k },
      dir: Math.PI / 2, spread: 0.9, tilt: 0.22,
      speed: [0.4 * k, 0.95 * k], drag: 1.4, gravity: -0.5,
      size: [0.026 * k, 0.05 * k], aspect: [1, 1.8], rot: 'velocity',
      sizeOver: (u: number) => 1 - u, alphaOver: fade(0.15, 0.4),
      color: ['core', 'accent'], glow: 0.72,
    });

    // A bright flare where the ropes meet the balloon at the snap.
    const flarePeak = keys([0, 0.1], [0.22, 1], [1, 0]);
    const flareDur = 0.52;
    fx.shape(burst, {
      name: 'ropes', at: snapT, dur: flareDur,
      pos: (u: number) => [knotX(snapT + u * flareDur), height - 0.02],
      size: (u: number) => 0.85 * flare * k * flarePeak(u),
      color: 'accent', color2: 'core', glow: 0.75, alpha: 1,
      p: { radius: 0.92, spikes: 9, sharp: 1.5, inner: 0.18, jitter: 0.35 },
    });

    fx.sound('sweep', { at: 0.04 * D, pitch: 1.15, volume: 0.32 });
    fx.sound('chime', { at: snapT, pitch: 1.22, volume: 0.42 });
    fx.sound('sparkle', { at: snapT + 0.03, pitch: 1.36, volume: 0.24 });
    fx.signal('taut', snapT);
  },
});
