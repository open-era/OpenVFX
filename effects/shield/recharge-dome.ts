import { defineEffect, ease, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Closing, Curve, Fx } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { rechargeGauge, rechargeShell } from '../../shapes/recharge-shell.ts';

type Params = 'radius' | 'chargeTime' | 'cells' | 'spokes' | 'rim' | 'ticks' | 'motes' | 'sparks' | 'shards';

// Fraction of the shell quad the dome's sphere takes, leaving room round it for the rim's glow.
const SHELL_R = 0.78;
// Fraction of the gauge quad the gauge ring takes.
const GAUGE_R = 0.8;
// Gauge ring radius relative to the dome radius: it circles the dome.
const GAUGE_SCALE = 1.2;
// Ring quad half-size relative to the dome radius, for the lock-in and break rings.
const RING_ROOM = 1.55;

/** Both builds share one builder; `calm` is reduced motion: no turning mesh, no chasing glint, slow debris. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const k = Math.sqrt(fx.intensity);
  const big = R / 1.15;
  const charge = fx.p.chargeTime;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const phase = fx.rand.next();
  const quadShell = R / SHELL_R;
  const gaugeR = R * GAUGE_SCALE;
  const quadGauge = gaugeR / GAUGE_R;
  const by = (a: number, b: number, s: number): [number, number] => [a * s, b * s];

  // Smooth refill from empty to full over chargeTime.
  const fillCurve = ramp(0, 1, ease.smooth);

  // Shared dome inputs. `fill` climbs on the charging layer and holds at 1 on the standing one.
  const shellP = (fill: Curve, extra: Record<string, Curve> = {}): Record<string, Curve> => ({
    radius: SHELL_R,
    fill,
    cells: fx.p.cells,
    spokes: fx.p.spokes,
    rim: 0.05 * fx.p.rim * (flat ? 0.8 * chunk : 1),
    front: 0.14,
    line: chunk * Math.sqrt(4.5 / Math.max(3, fx.p.cells)),
    turn: calm ? 0 : 1,
    phase,
    shimmer: calm ? 0 : 1,
    spec: 1,
    tone: 1,
    intact: 1,
    solid: flat ? 1 : 0,
    ...extra,
  });

  // Shared gauge inputs. The filled arc closes clockwise from the bottom as fill goes 0 to 1.
  const gaugeP = (fill: Curve, extra: Record<string, Curve> = {}): Record<string, Curve> => ({
    radius: GAUGE_R,
    fill,
    width: 0.09 * (flat ? Math.sqrt(chunk) : 1),
    ticks: fx.p.ticks,
    gap: 0.18,
    chase: calm ? 0 : 0.7,
    phase,
    tone: 1,
    solid: flat ? 1 : 0,
    ...extra,
  });

  // How the dome ends on stop: soft themes flash white-hot, drop their mesh cells and fade; flat themes do the
  // same, thin the rim to nothing and collapse the quad, so nothing half-seen is left behind.
  const shellClose: Closing = flat
    ? {
        size: keys([0, 1], [0.78, 1], [1, 0]),
        p: {
          tone: keys([0, 1], [0.12, 0.14], [0.42, 1]),
          intact: keys([0, 1], [0.12, 1], [0.62, 0]),
          rim: keys([0, 1], [0.22, 1], [0.58, 0]),
          spec: keys([0, 1], [0.14, 0]),
        },
      }
    : {
        alpha: keys([0, 1], [0.1, 1], [0.5, 0]),
        size: keys([0, 1], [0.16, 1.06], [1, 1.06]),
        p: {
          tone: keys([0, 1], [0.1, 0.25], [0.32, 1]),
          intact: keys([0, 1], [0.04, 1], [0.58, 0]),
          rim: keys([0, 1], [0.2, 1], [0.55, 0]),
        },
      };

  // How the gauge ends on stop: a quick white-hot flash, then it thins or fades away; flat themes shrink it shut.
  const gaugeClose: Closing = flat
    ? {
        size: keys([0, 1], [0.55, 1], [0.94, 0]),
        p: {
          width: keys([0, 1], [0.3, 1], [0.72, 0]),
          tone: keys([0, 1], [0.1, 0.2], [0.35, 1]),
        },
      }
    : {
        alpha: keys([0, 1], [0.24, 1], [0.62, 0]),
        p: { tone: keys([0, 1], [0.1, 0.3], [0.35, 1]) },
      };

  // ---- Charge phase: the empty dome frame and the gauge ring are there at once, and refill together.
  fx.shape(rechargeShell, {
    name: 'shell', loop: false, dur: charge, size: quadShell,
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.6,
    p: shellP(fillCurve), close: shellClose,
  });
  fx.shape(rechargeGauge, {
    name: 'chargeRing', loop: false, dur: charge, size: quadGauge,
    color: 'accent', color2: 'core', color3: 'secondary', glow: 0.85,
    p: gaugeP(fillCurve), close: gaugeClose,
  });

  // Energy motes streaming in from outside the dome to feed the refill.
  if (fx.p.motes > 0) {
    fx.sprites({
      name: 'motes', loop: false, dur: charge * 0.7 + 0.95, count: fx.p.motes * 1.5 * k, emit: charge * 0.7,
      life: [0.5, 0.95], sprite: 'mote', from: { shape: 'ring', r: R * 2.05 },
      pull: { to: [0, 0], over: ease.inOut }, size: by(0.06, 0.1, big),
      sizeOver: keys([0, 0.35], [0.55, 0.5], [1, 0]), alphaOver: fall(0.55),
      color: ['accent', 'primary', 'core'], glow: 1,
      close: { size: keys([0, 1], [0.35, 0]) },
    });
  }

  // ---- Standing full: the dome and gauge hold full until the game stops the effect.
  fx.shape(rechargeShell, {
    name: 'shell', at: charge, dur: fx.duration, size: quadShell,
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.6,
    p: shellP(1), close: shellClose,
  });
  fx.shape(rechargeGauge, {
    name: 'chargeRing', at: charge, dur: fx.duration, size: quadGauge,
    color: 'accent', color2: 'core', color3: 'secondary', glow: 0.85,
    p: gaugeP(1), close: gaugeClose,
  });

  // ---- Lock-in: the shield snaps full with a flash, a ring off the rim and sparks.
  if (flat) {
    fx.shape(burst, {
      name: 'flash', loop: false, at: charge - 0.02, dur: 0.24, size: R * 1.05,
      color: 'accent', color2: 'core', glow: 0,
      p: { radius: keys([0, 0.3], [0.25, 0.92], [1, 0]), spikes: 10, sharp: 1.6, inner: 0.14, jitter: 0.4 },
    });
    fx.shape(solidRing, {
      name: 'ring', loop: false, at: charge - 0.02, dur: 0.32, size: R * RING_ROOM,
      color: 'primary', color2: 'core', glow: 0,
      p: { radius: ramp(0.95 / RING_ROOM, 1.42 / RING_ROOM, ease.outCubic), width: ramp(0.1, 0) },
    });
  } else {
    fx.shape(glow, {
      name: 'flash', loop: false, at: charge - 0.02, dur: 0.24, size: R * 0.95,
      color: 'accent', color2: 'core', glow: 1, alpha: keys([0, 0.75], [0.3, 0.9], [1, 0]),
      p: { power: 1.6, radius: 1 },
    });
    fx.shape(ring, {
      name: 'ring', loop: false, at: charge - 0.02, dur: 0.34, size: R * RING_ROOM,
      color: 'primary', color2: 'core', glow: 0.9, alpha: keys([0, 0.7], [0.25, 1], [1, 0]),
      p: { radius: ramp(0.95 / RING_ROOM, 1.42 / RING_ROOM, ease.outCubic), width: ramp(0.1, 0.025, ease.outCubic) },
    });
  }
  fx.sprites({
    name: 'sparks', loop: false, at: charge, sprite: 'spark', count: fx.p.sparks * k, life: [0.22, 0.42],
    from: { shape: 'ring', r: R * 0.94 }, speed: by(calm ? 1.2 : 2.2, calm ? 2.4 : 4.5, big), drag: 4.5, gravity: 2.6,
    size: by(0.045, 0.075, big), aspect: [2.5, 4], sizeOver: fall(0.35), color: ['core', 'primary', 'secondary'], glow: 1,
    close: { size: keys([0, 1], [0.35, 0]) },
  });

  // ---- Stopping: the shield flashes and breaks into shards and hot motes that fly off and fall.
  if (flat) {
    fx.shape(burst, {
      name: 'flash', when: 'stop', dur: 0.2, size: R * 1.0,
      color: 'accent', color2: 'core', glow: 0,
      p: { radius: keys([0, 0.9], [0.2, 0.96], [1, 0]), spikes: 12, sharp: 1.6, inner: 0.12, jitter: 0.45 },
    });
    fx.shape(solidRing, {
      name: 'ring', when: 'stop', dur: 0.3, size: R * RING_ROOM,
      color: 'primary', color2: 'core', glow: 0,
      p: { radius: ramp(0.95 / RING_ROOM, 1.4 / RING_ROOM, ease.outCubic), width: ramp(0.1, 0) },
    });
  } else {
    fx.shape(glow, {
      name: 'flash', when: 'stop', dur: 0.18, size: R * 1.1,
      color: 'accent', color2: 'core', glow: 1, alpha: keys([0, 0.55], [0.25, 0.9], [1, 0]),
      p: { power: 1.5, radius: 1 },
    });
    fx.shape(ring, {
      name: 'ring', when: 'stop', dur: 0.3, size: R * RING_ROOM,
      color: 'core', color2: 'secondary', glow: 1, alpha: keys([0, 0.85], [0.2, 1], [1, 0]),
      p: { radius: ramp(0.95 / RING_ROOM, 1.4 / RING_ROOM, ease.outCubic), width: ramp(0.07, 0.13, ease.outCubic) },
    });
  }
  for (const c of ['primary', 'secondary'] as const) {
    fx.sprites({
      name: 'shards', when: 'stop', at: flat ? 0.09 : 0.03, sprite: 'shard', count: fx.p.shards * 0.5 * k,
      life: flat ? [0.2, 0.32] : [0.25, 0.42], from: { shape: 'ring', r: R * (flat ? 1.04 : 0.97) },
      speed: by(calm ? 0.8 : 2, calm ? 1.6 : 3.8, big), drag: 3.6, gravity: 3,
      size: by(0.085, 0.15, pixel ? 0.62 * big : big), aspect: pixel ? [1, 1.5] : [1.3, 2.3],
      rot: pixel ? 0 : [0, TAU], spin: calm || pixel ? 0 : [-8, 8], sizeOver: fall(0.4),
      ...(flat ? {} : { alphaOver: fall(0.5) }), color: c, glow: 0.7,
    });
  }
  if (fx.p.motes > 0) {
    fx.sprites({
      name: 'motes', when: 'stop', at: flat ? 0.1 : 0.04, sprite: 'mote', count: fx.p.motes * 0.6 * k,
      life: flat ? [0.16, 0.3] : [0.18, 0.36], from: { shape: 'ring', r: R * (flat ? 1.05 : 1.0) },
      speed: by(0.5, 1.6, big), drag: 3, size: by(0.045, 0.075, big), sizeOver: fall(0.2),
      color: flat ? 'core' : ['core', 'secondary'], glow: 1,
    });
  }

  fx.sound('charge', { volume: 0.55 });
  fx.sound('shield', { at: charge, volume: 0.7 });
  fx.sound('pop', { when: 'stop', volume: 0.7 });
  if (!calm) {
    fx.feel({ shake: 0.04 });
    fx.feel({ at: charge, shake: 0.07 });
    fx.feel({ when: 'stop', shake: 0.08 });
  }
}

export default defineEffect({
  id: 'shield.recharge-dome',
  title: 'Recharging shield',
  category: 'shield',
  use: 'An enemy shield visibly refills around its owner as energy returns: a faint dome and segmented gauge charge from empty to full, flash at full, and shatter when the game stops it.',
  find: {
    en: ['shield recharge', 'shield refill', 'recharging shield', 'enemy shield', 'barrier recharge', 'shield charging', 'energy shield refill', 'defense recharge'],
    zh: ['护盾充能', '护盾回充', '护盾恢复', '能量护盾', '敌人护盾'],
  },
  events: ['shield.on', 'buff.defense', 'charge.gather'],
  timing: 'sustained',
  duration: 2,
  release: 0.45,
  attack: 0,
  extent: 2.5,
  extentMax: 4.5,
  kind: 'sweep',
  objects: [],
  params: {
    radius: { default: 1.15, min: 0.6, max: 2, about: 'Radius of the shield dome in units; 1.15 fits round one enemy.' },
    chargeTime: { default: 1.4, min: 0.6, max: 2.4, about: 'Seconds the shield takes to refill from empty to full.' },
    cells: { default: 4, min: 3, max: 9, about: 'Concentric mesh rings across the dome; more draws a finer energy grid.' },
    spokes: { default: 6, min: 4, max: 14, about: 'Mesh spokes round the dome; more draws a finer energy grid.' },
    rim: { default: 1, min: 0.4, max: 2, about: 'Thickness of the bright rim round the dome; 2 is twice as thick.' },
    ticks: { default: 12, min: 6, max: 24, about: 'Segments on the charge gauge ring around the dome; more draws a finer gauge.' },
    motes: { default: 18, min: 0, max: 40, about: 'Energy motes that stream inward as the shield refills and burst out when it breaks; 0 for none.' },
    sparks: { default: 14, min: 0, max: 36, about: 'Sparks flung off the rim when the shield locks at full charge and when it breaks; 0 for none.' },
    shards: { default: 16, min: 0, max: 40, about: 'Shards the shield breaks into when the game stops it; 0 for none.' },
  },
  variants: {
    quick: {
      about: 'A fast refill in a simple three-ring mesh with a stream of motes, for a small enemy whose shield snaps back.',
      params: { chargeTime: 0.7, cells: 3, spokes: 5, motes: 28 }, volume: 0.75, pitch: 1.1,
    },
    fortress: {
      about: 'A wide, thick-rimmed dome on a long refill with a dense mesh, many gauge segments and a storm of shards, for a boss shield.',
      params: { radius: 1.9, chargeTime: 2.2, rim: 1.7, cells: 9, spokes: 12, ticks: 24, motes: 34, shards: 34 }, shake: 1.6, pitch: 0.85,
    },
    holy: {
      about: 'A golden radiant refill with a thick bright rim and many returning motes, for a blessed or divine ward.',
      colors: ['#ffd54a', '#fff6d0', '#ff9a2b'], params: { motes: 36, rim: 1.5, ticks: 18, spokes: 12 },
    },
    quiet: {
      about: 'A thin, slow refill of the bare dome mesh with no gauge, flash, ring, motes or shards, for a background shield that should not draw the eye.',
      params: { chargeTime: 2, rim: 0.6, cells: 4, motes: 0, sparks: 0, shards: 0 },
      parts: { chargeRing: { off: true }, flash: { off: true }, ring: { off: true } }, volume: 0.5, shake: 0,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
