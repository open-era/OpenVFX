import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { batteryHalo, batteryLamp, batteryPool } from '../../shapes/dying-battery-blink.ts';

type Params = 'blinks' | 'growth' | 'dim' | 'flashTime' | 'radius' | 'lampSize' | 'pool' | 'sparks';

const DURATION = 4;
/** Height of the lamp orb above the floor, on top of the battery cell. */
const LAMP_Y = 1.14;

/** Lathe-turned cylindrical cell: flat base, shoulder, and a small terminal nub at the top (0.82 units tall). */
const CELL = {
  kind: 'lathe' as const,
  segments: 18,
  profile: [
    [0, 0], [0.27, 0], [0.30, 0.04], [0.30, 0.62], [0.28, 0.66],
    [0.19, 0.69], [0.19, 0.74], [0.11, 0.77], [0.11, 0.90], [0, 0.925],
  ] as const,
};

/** Extruded side contact clip, clamped onto the right of the cell. */
const CLIP = {
  kind: 'extrude' as const,
  outline: [[-0.075, -0.10], [0.03, -0.10], [0.06, -0.06], [0.06, 0.06], [0.03, 0.10], [-0.075, 0.10]] as const,
  depth: 0.17,
  bevel: 0.02,
};

/** Extruded charge window on the front face of the cell. */
const PANEL = {
  kind: 'extrude' as const,
  outline: [
    [-0.055, -0.20], [0.055, -0.20], [0.085, -0.16], [0.085, 0.16],
    [0.055, 0.20], [-0.055, 0.20], [-0.085, 0.16], [-0.085, -0.16],
  ] as const,
  depth: 0.06,
  bevel: 0.018,
};

/**
 * The blink schedule: `blinks` flashes whose pauses grow by `growth` each time, and whose peak brightness
 * drops by `dim` from the first flash to the last. The last flash always finishes just before the end.
 */
function schedule(fx: Fx<Params>) {
  const n = Math.max(2, Math.round(fx.p.blinks));
  const F = fx.p.flashTime;
  const t0 = 0.14;
  const lastEnd = DURATION - 0.34;
  const gapSum = Math.max(0.2, lastEnd - t0 - n * F);
  const weights: number[] = [];
  let sum = 0;
  for (let i = 0; i < n - 1; i += 1) {
    const w = fx.p.growth ** i;
    weights.push(w);
    sum += w;
  }
  const starts: number[] = [t0];
  let t = t0;
  for (let i = 0; i < n - 1; i += 1) {
    t += F + gapSum * (weights[i]! / sum);
    starts.push(t);
  }
  const amps = starts.map((_, i) => 1 - fx.p.dim * (i / (n - 1)));
  const glowEnd = lastEnd + 0.02;
  // A flash is a quick rise, a short hold and a softer fall over its full `flashTime`.
  const pulse = (x: number): number => {
    if (x <= 0 || x >= 1) return 0;
    if (x < 0.2) return ease.smooth(x / 0.2);
    if (x <= 0.84) return 1;
    return 1 - ease.smooth((x - 0.84) / 0.16);
  };
  const levelAt = (now: number): number => {
    let v = 0;
    for (let i = 0; i < n; i += 1) {
      const x = (now - starts[i]!) / F;
      if (x > 0 && x < 1) {
        const a = amps[i]! * pulse(x);
        if (a > v) v = a;
      }
    }
    return v;
  };
  return { n, starts, amps, glowEnd, levelAt };
}

/** Halo and floor pool, drawn behind the cell so the cell stands in front of its own glow. */
function drawBack(fx: Fx<Params>, soft: boolean, R: number, poolR: number, dur: number, level: (u: number) => number): void {
  fx.shape(batteryHalo, {
    name: 'glow', dur, size: R, pos: [0, LAMP_Y, 0],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.82 : 0,
    p: { level },
  });
  fx.shape(batteryPool, {
    name: 'pool', space: 'ground', dur, size: poolR * 0.95, pos: [0, 0],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.78 : 0,
    p: { level },
  });
}

/** The bright lamp orb on top of the cell and the host light thrown by it. */
function drawFront(fx: Fx<Params>, soft: boolean, R: number, lampR: number, dur: number, level: (u: number) => number, lightGain: number): void {
  fx.shape(batteryLamp, {
    name: 'lamp', dur, size: lampR * 1.5, pos: [0, LAMP_Y, 0],
    color: 'core', color2: 'accent', color3: 'primary', glow: soft ? 0.78 : 0,
    p: { level },
  });
  fx.light({
    name: 'glow', dur, color: 'primary', radius: 2.6 * R, pos: [0, LAMP_Y, 0],
    intensity: (u) => 2.1 * lightGain * level(u),
  });
}

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const R = fx.p.radius * k;
  const lampR = fx.p.lampSize * k;
  const poolR = fx.p.pool * k;

  // Per-play variation of the prop: the side clip turns and shifts a little, the front window tilts slightly.
  const clipYaw = fx.rand.range(-0.42, 0.42);
  const clipScale = fx.rand.range(0.88, 1.1);
  const panelYaw = fx.rand.range(-0.12, 0.12);

  if (calm) {
    // Reduced motion: no flashing. The lamp glows steadily and slowly sinks to darkness as the cell dies.
    const dur = DURATION * 0.9;
    const calmKeys = keys([0, 0], [0.07, 1], [0.45, 0.78], [0.74, 0.44], [1, 0]);
    const level = (u: number): number => calmKeys(clamp01(u));
    drawBack(fx, soft, R, poolR, dur, level);
    drawBattery(fx, clipYaw, clipScale, panelYaw);
    drawFront(fx, soft, R, lampR, dur, level, 0.8);
    fx.sound('sparkle', { at: 0.1, volume: 0.14, pitch: 1.1 });
    fx.sound('tick', { at: 0.14, volume: 0.24, pitch: 1.08 });
    return;
  }

  const { n, starts, amps, glowEnd, levelAt } = schedule(fx);
  // A dim filament keeps the lamp barely glowing between flashes and fades as the cell drains.
  const baselineAt = (t: number): number => {
    const tail = clamp01((glowEnd - t) / 0.6);
    return 0.2 * (1 - 0.5 * (t / DURATION)) * ease.smooth(tail);
  };
  const level = (u: number): number => {
    const t = u * glowEnd;
    const p = levelAt(t);
    const b = baselineAt(t);
    return p > b ? p : b;
  };
  drawBack(fx, soft, R, poolR, glowEnd, level);
  drawBattery(fx, clipYaw, clipScale, panelYaw);
  drawFront(fx, soft, R, lampR, glowEnd, level, 1);

  // 2. Each flash throws a small burst of sparks from the lamp; later, dimmer flashes throw fewer and smaller ones.
  for (let i = 0; i < n; i += 1) {
    const amp = amps[i]!;
    const count = Math.max(1, Math.round(fx.p.sparks * fx.intensity * (0.35 + 0.65 * amp)));
    const scale = (0.72 + 0.28 * amp) * k;
    fx.sprites({
      name: 'sparks', sprite: 'spark', at: starts[i]!, count,
      life: [0.22, 0.36],
      from: { shape: 'point', at: [0, LAMP_Y] },
      flight: { from3d: { shape: 'sphere', at: [0, LAMP_Y, 0], r: 0.06 }, tilt: 0.5 },
      speed: [0.45, 1.5], gravity: 1.4, drag: 2.6,
      size: [0.05 * scale, 0.095 * scale],
      aspect: [1.5, 2.8], rot: 'velocity',
      sizeOver: keys([0, 0.5], [0.2, 1], [1, 0]),
      alphaOver: keys([0, 1], [0.55, 0.85], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.85,
    });
    fx.sound('tick', { at: starts[i]!, volume: 0.34 * amp, pitch: 1.28 - 0.12 * i });
  }
  fx.sound('sparkle', { at: starts[0]!, volume: 0.18, pitch: 1.15 });
}

/** The battery prop: a lathe-turned cell, a side contact clip and a glowing charge window on the front. */
function drawBattery(fx: Fx<Params>, clipYaw: number, clipScale: number, panelYaw: number): void {
  // 1. The battery itself: a lathe-turned cell, a side contact clip and a glowing charge window on the front.
  fx.mesh({
    name: 'battery', geometry: CELL, pos: [0, 0, 0], size: 1,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.55, emissive: 0.16, fallback: 'none',
  });
  fx.mesh({
    name: 'battery', geometry: CLIP, pos: [0.33, 0, 0.48], size: clipScale, rot: clipYaw,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.6, emissive: 0.2, fallback: 'none',
  });
  fx.mesh({
    name: 'battery', geometry: PANEL, pos: [0, -0.278, 0.44], size: 1, rot: panelYaw,
    color: 'accent', color2: 'primary', color3: 'core', rim: 0.65, emissive: 0.34, fallback: 'none',
  });
}

export default defineEffect({
  id: 'light.dying-battery-blink',
  title: 'Dying battery light blink',
  category: 'light',
  kind: 'glow',
  objects: ['battery'],
  use: 'Place on a battery-powered unit whose charge runs out: its lamp flashes with ever longer pauses and dimmer light until it dies.',
  find: {
    en: ['dying battery light blinking slower', 'battery low blink', 'discharging battery lamp', 'failing power light', 'slow dying warning light'],
    zh: ['电池耗尽灯光变慢', '低电量闪烁', '电池灯越来越暗', '电量将尽提示灯', '逐渐变慢的警示灯'],
  },
  events: ['ui.error', 'teleport.out'],
  timing: 'once', duration: DURATION,
  extent: 1.54, extentMax: 1.85, center: [0, 0.70],
  params: {
    blinks: { default: 4, min: 3, max: 5, about: 'Number of flashes the battery light gives before it dies.' },
    growth: { default: 1.5, min: 1.05, max: 1.6, about: 'How much longer each pause between flashes is than the one before.' },
    dim: { default: 0.7, min: 0.2, max: 0.85, about: 'How much dimmer each flash is than the first.' },
    flashTime: { default: 0.26, min: 0.14, max: 0.34, about: 'Seconds each flash lasts.' },
    radius: { default: 1, min: 0.72, max: 1.24, about: 'Reach of the soft glow halo around the lamp.' },
    lampSize: { default: 0.34, min: 0.24, max: 0.46, about: 'Half-size of the bright lamp orb on top of the battery.' },
    pool: { default: 0.9, min: 0.58, max: 1.12, about: 'Reach of the pool of light on the floor.' },
    sparks: { default: 7, min: 2, max: 12, about: 'Sparks thrown off by each flash of the light.' },
  },
  variants: {
    lowPower: {
      about: 'A tired warm-red cell flashes three times, much dimmer each time, with long pauses before it goes dark.',
      colors: ['#ff5638', '#6e1422', '#ffb05a', '#fff2df'],
      params: { blinks: 3, growth: 1.55, dim: 0.82, flashTime: 0.2, radius: 0.82, lampSize: 0.3, pool: 0.68, sparks: 3 },
    },
    beacon: {
      about: 'A bright amber warning beacon keeps strong flashes until one final long pause.',
      colors: ['#ffb43c', '#8a4a12', '#ffe088', '#fffbe8'],
      params: { blinks: 5, growth: 1.3, dim: 0.4, flashTime: 0.3, radius: 1.18, lampSize: 0.4, pool: 1, sparks: 10 },
    },
    coldCell: {
      about: 'A faint cold-blue cell barely flashes with almost even pauses and only a few sparks.',
      colors: ['#7fd4ff', '#1c3d7a', '#c4eeff', '#f4fdff'],
      speed: 1.1,
      params: { blinks: 4, growth: 1.12, dim: 0.55, flashTime: 0.18, radius: 0.88, lampSize: 0.3, pool: 0.76, sparks: 4 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
