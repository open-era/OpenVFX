import { bump, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { timeStopClockwork, timeStopDial, timeStopTint, timeStopWave } from '../../shapes/time-stop.ts';

type Params = 'tintStrength' | 'ringSpeed' | 'radius' | 'ticks' | 'gears' | 'clockSpeed' | 'motes' | 'dialWeight';

// Two seconds: a whole number of frames at 15 fps (toon) and 12 fps (pixel), so the held loop never stutters.
const PERIOD = 2;
// Seconds after stop() for the ring and tint to pull back to the origin and the clockwork to shut cleanly.
const RELEASE = 0.5;
// Dial radius inside its quad: leaves generous room for cardinal diamonds and halos without touching the quad border.
const DIAL = 0.78;
// Preview framing extent at default parameters (passed to timeStopWave so line thickness follows play scale).
const EXTENT = 2.5;

/** Smooth swell-then-collapse curve for the clockwork and dial closing over the release; gone by 0.62 so flat themes end spotless. */
function shutSize(e: number): number {
  if (e < 0.14) return 1 + 0.06 * ease.out(e / 0.14);
  if (e >= 0.62) return 0;
  return 1.06 * (1 - ease.in((e - 0.14) / 0.48));
}

/** Shared builder for full and reduced motion (`calm` replaces the sweeping wave with a gentle fade and stills the clockwork). */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const k = Math.sqrt(fx.intensity);
  const quad = R / DIAL;
  const ticks = Math.max(12, Math.round(fx.p.ticks / 6) * 6);
  const gears = Math.round(fx.p.gears);
  const clockSpeed = calm ? 0 : fx.p.clockSpeed;
  const gearSpin = Math.sign(clockSpeed) * Math.round(Math.abs(clockSpeed));
  const phase = fx.rand.next();
  const soft = fx.look.edge > 0.2;
  const solid = fx.look.solid > 0;
  const pix = fx.look.theme.pixel;
  // Slightly heavier stroke weight in hard-edged themes so fine clock ticks, gears and hands read cleanly.
  const weight = fx.p.dialWeight * (solid ? 0.92 + 0.22 * (fx.look.chunk - 1) : 1);

  // Opening and closing durations scaled by ringSpeed (at ringSpeed 1, open takes 0.3 s as specified).
  const openDur = Math.max(0.14, Math.min(0.52, 0.3 / fx.p.ringSpeed));
  const closeDur = Math.max(0.18, Math.min(0.42, 0.34 / fx.p.ringSpeed));

  // ---- Screen-wide cold freeze tint (light + accent + secondary vignette), sweeping out with the ring and pulling back on stop.
  // In reduced motion, keep a calm gentle veil below the WCAG luminance-swing threshold so no screen flash occurs.
  const tintStrength = calm ? fx.p.tintStrength * 0.48 : fx.p.tintStrength;
  if (tintStrength > 0) {
    const tintColors = { color: 'accent', color2: fx.recoloured('tint') ? 'primary' : 'light', color3: 'secondary' } as const;
    if (calm) {
      fx.post(timeStopTint, {
        name: 'tint', anchored: true, loop: false, dur: openDur, ...tintColors,
        alpha: (u) => (u >= 1 - 1e-8 ? 0 : ease.out(u)),
        p: { reach: 1.35, soft: 0.2, strength: tintStrength, vignette: 0.65, px: pix },
      });
      fx.post(timeStopTint, {
        name: 'tint', anchored: true, at: openDur, ...tintColors,
        p: { reach: 1.35, soft: 0.2, strength: tintStrength, vignette: 0.65, px: pix },
        close: { alpha: keys([0, 1], [0.85, 0]) },
      });
    } else {
      // Opening sweep: expands smoothly behind the clock-tick wave over openDur.
      fx.post(timeStopTint, {
        name: 'tint', anchored: true, loop: false, dur: openDur, ...tintColors,
        alpha: (u) => (u >= 1 - 1e-8 ? 0 : 1),
        p: { reach: ramp(0, 1.25, ease.out), soft: 0.14, strength: tintStrength, vignette: 0.65, px: pix },
      });
      // Standing hold: drops to 0 the moment stop() begins, handing off seamlessly to the contracting stop layer.
      fx.post(timeStopTint, {
        name: 'tint', anchored: true, at: openDur, ...tintColors,
        p: { reach: 1.25, soft: 0.14, strength: tintStrength, vignette: 0.65, px: pix },
        close: { alpha: 0 },
      });
      // Contracting pull-back on stop: sweeps back to the origin with the closing tick wave.
      fx.post(timeStopTint, {
        name: 'tint', anchored: true, when: 'stop', dur: closeDur, ...tintColors,
        alpha: (u) => (u <= 0 || u >= 1 ? 0 : 1),
        p: { reach: ramp(1.25, 0, ease.in), soft: 0.14, strength: tintStrength, vignette: 0.65, px: pix },
      });
    }
  }

  // ---- Expanding & contracting ring of clock-like tick marks across the screen.
  const waveBase = {
    width: 0.022 * weight,
    ticks,
    tickLen: 0.072 * Math.min(1.4, 0.7 + 0.3 * weight),
    units: EXTENT * 1.08,
    px: pix,
    solid: solid ? 1 : 0,
  };
  if (!calm) {
    fx.post(timeStopWave, {
      name: 'wave', anchored: true, loop: false, dur: openDur, color: 'primary', color2: 'core', color3: 'accent',
      alpha: keys([0, 0.7], [0.12, 1], [0.88, 0.95], [1, 0]),
      p: { ...waveBase, radius: ramp(0.03, 1.12, ease.out) },
    });
    fx.post(timeStopWave, {
      name: 'wave', anchored: true, when: 'stop', dur: closeDur, color: 'primary', color2: 'core', color3: 'accent',
      alpha: keys([0, 0], [0.08, 0.95], [0.85, 1], [1, 0]),
      p: { ...waveBase, radius: ramp(1.12, 0.03, ease.in) },
    });
  } else {
    // Calm version: a gentle stationary pulse on the clock boundary rather than a full-screen sweep.
    fx.post(timeStopWave, {
      name: 'wave', anchored: true, loop: false, dur: openDur, color: 'primary', color2: 'core', color3: 'accent',
      alpha: bump(0.35),
      p: { ...waveBase, radius: 0.42 },
    });
  }

  // ---- Soft opening flash halo at the origin (soft themes only, never a grey patch in flat themes).
  if (soft) {
    fx.shape(glow, {
      name: 'halo', loop: false, dur: Math.min(0.28, openDur * 0.9), size: R * 1.05, color: 'primary', color2: 'core', glow: 1,
      alpha: keys([0, 0.18], [0.2, calm ? 0.42 : 0.68], [1, 0]), p: { power: 1.8 },
    });
  }

  // ---- Standing arcane clock dial and interlocking clockwork (gears + hands) around the origin.
  // Intro copy grows smoothly open over openDur and hands off seamlessly to the standing loop at openDur.
  const introScale = (u: number): number => quad * (0.18 + 0.82 * ease.outBack(u));
  const introAlpha = solid ? (u: number) => (u >= 1 - 1e-8 ? 0 : 1) : (u: number) => (u >= 1 - 1e-8 ? 0 : Math.min(1, u * 5));
  const dialParams = { radius: DIAL, weight, ticks, breath: calm ? 0 : 1, solid: solid ? 1 : 0 };
  const workParams = { radius: DIAL, weight, gears, gearSpin, handSpeed: clockSpeed, phase, solid: solid ? 1 : 0 };

  fx.shape(timeStopDial, {
    name: 'dial', loop: false, dur: openDur, facing: 'upright', size: introScale, pos: [0, 0, -0.1 * R],
    color: 'primary', color2: 'core', color3: 'secondary',
    glow: soft ? 0.65 : 0.15, alpha: introAlpha, p: dialParams,
  });
  fx.shape(timeStopDial, {
    name: 'dial', at: openDur, facing: 'upright', size: quad, pos: [0, 0, -0.1 * R],
    color: 'primary', color2: 'core', color3: 'secondary',
    glow: soft ? 0.65 : 0.15, p: dialParams, close: { size: shutSize },
  });
  for (const [bz, col, al, wt] of [
    [-0.24 * R, ['secondary', 'primary'] as const, 0.58, 0.08 * weight],
    [0.24 * R, ['primary', 'core', 'accent'] as const, 0.52, 0.048 * weight],
  ] as const) {
    fx.ribbon({
      name: 'dial', at: openDur, segments: 32, glow: soft ? 0.55 : 0.15,
      color: [...col], width: wt, alpha: al, taper: () => 0.96,
      path: (s) => {
        const a = s * Math.PI * 2;
        return [R * Math.cos(a), R * Math.sin(a), bz];
      },
      close: { size: keys([0, 1], [0.42, 0]), alpha: keys([0, 1], [0.42, 0]) },
    });
  }

  fx.shape(timeStopClockwork, {
    name: 'clockwork', loop: false, dur: openDur, facing: 'upright', size: introScale, pos: [0, 0, 0.1 * R],
    color: 'secondary', color2: 'accent', color3: 'core',
    glow: soft ? 0.6 : 0.15, alpha: introAlpha, p: { ...workParams, gearSpin: 0, handSpeed: 0 },
  });
  fx.shape(timeStopClockwork, {
    name: 'clockwork', at: openDur, facing: 'upright', size: quad, pos: [0, 0, 0.1 * R],
    color: 'secondary', color2: 'accent', color3: 'core',
    glow: soft ? 0.6 : 0.15, p: workParams, close: { size: shutSize },
  });

  // ---- Suspended motes hanging still in the frozen air, then dropping with real gravity & wind when time resumes.
  const moteRate = (fx.p.motes / PERIOD) * fx.intensity;
  const moteSizeOver = solid
    ? keys([0, 0.5], [0.14, 1], [0.84, 0.95], [1, 0])
    : keys([0, 0.25], [0.16, 1], [0.84, 0.9], [1, 0]);
  fx.sprites({
    name: 'motes', at: openDur * 0.3, sprite: 'mote', rate: moteRate, life: [PERIOD * 0.72, PERIOD],
    from: { shape: 'disc', r: R * 1.02 }, speed: 0, drag: 9,
    depthOffset: (p) => (p.r[1] * 2 - 1) * R * 0.56,
    size: [0.065, 0.12], sizeOver: moteSizeOver, alphaOver: solid ? undefined : fade(0.16, 0.22),
    color: ['core', 'accent', 'primary'], glow: 0.95,
    close: { size: keys([0, 1], [0.24, 0]) },
  });
  // Unfreeze release: frozen dust drops under real gravity and wind as time starts flowing again.
  const dropCount = fx.p.motes * 0.65 * k;
  fx.sprites({
    name: 'motes', when: 'stop', sprite: 'mote', count: dropCount, emit: 0.04, life: [0.22, 0.34],
    from: { shape: 'disc', r: R * 0.98 }, speed: [0.15, 0.55], gravity: 2.4, drag: 1.4,
    depthOffset: (p) => (p.r[1] * 2 - 1) * R * 0.56,
    size: [0.06, 0.11], sizeOver: keys([0, 1], [0.68, 0.85], [1, 0]), alphaOver: solid ? undefined : fall(0.45),
    color: ['core', 'accent', 'primary'], glow: 0.9,
  });

  // ---- Crisp time-lock spark snap on freeze and inward-drawn glints on unfreeze.
  fx.sprites({
    name: 'sparks', loop: false, at: 0.02, sprite: 'spark', count: 14 * k, life: [0.18, 0.3],
    from: { shape: 'ring', r: R * 0.55 }, speed: calm ? [0.6, 1.3] : [1.8, 3.4], drag: 5.5,
    depthOffset: (p) => (p.r[1] * 2 - 1) * R * 0.44,
    size: [0.048, 0.078], aspect: [2.2, 3.8], sizeOver: keys([0, 1], [0.65, 0.8], [1, 0]),
    alphaOver: solid ? undefined : fall(0.4), color: ['core', 'primary', 'accent'], glow: 1,
  });
  fx.sprites({
    name: 'sparks', when: 'stop', at: 0.03, sprite: 'flare', count: 10 * k, life: [0.2, 0.3],
    from: { shape: 'ring', r: R * 0.92 }, speed: 0,
    depthOffset: (p) => (p.r[1] * 2 - 1) * R * 0.44,
    pull: { to: [0, 0], over: calm ? ease.out : ease.inCubic },
    spin: calm ? 0 : [-3, 3], size: [0.06, 0.105], sizeOver: keys([0, 0.45], [0.25, 1], [0.8, 0.65], [1, 0]),
    alphaOver: solid ? undefined : fall(0.5), color: ['core', 'accent', 'primary'], glow: 1,
  });

  // ---- Ambient magical light centred on the clockwork circle.
  fx.light({
    name: 'light', color: 'primary', intensity: (u) => 0.85 + 0.15 * Math.cos(u * Math.PI * 2), radius: R * 3,
    close: { alpha: keys([0, 1], [0.72, 0]) },
  });

  // ---- Audio and camera feel.
  fx.sound('sweep', { pitch: 0.78, volume: 0.85 });
  fx.sound('shield', { at: 0.04, pitch: 0.88, volume: 0.65 });
  fx.sound('portal', { loop: true, pitch: 0.68, volume: 0.35 });
  fx.sound('sweep', { when: 'stop', pitch: 1.32, volume: 0.75 });
  fx.sound('sparkle', { when: 'stop', at: 0.14, pitch: 1.12, volume: 0.55 });

  if (!calm) {
    fx.feel({ shake: 0.12, zoom: 0.04, hitstop: 45 });
    fx.feel({ when: 'stop', shake: 0.08, zoom: 0.025 });
  }
}

export default defineEffect({
  id: 'arcane.time-stop',
  title: 'Time stop',
  category: 'arcane',
  use: 'Time freezes around the caster or across the arena: a ring of clock ticks sweeps out with a cold screen tint while gears, hands and still motes hold until stopped.',
  find: {
    en: ['time stop', 'freeze time', 'chronomancy', 'clockwork', 'stasis', 'time freeze', 'time halt', 'stop clock', 'chrono'],
    zh: ['时间停止', '时停', '时间冻结', '时钟魔法', '静止', '时间暂停'],
  },
  events: ['debuff.freeze'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.08,
  extent: EXTENT,
  // At radius 3 the dial quad reaches 3 / 0.78 = 3.85 units (4.08 during the brief 1.06 close swell).
  extentMax: 4.2,
  elemental: true,
  params: {
    tintStrength: { default: 0.26, min: 0, max: 0.55, about: 'Strength of the cold screen tint washed over the view while time is stopped; 0 for none.' },
    ringSpeed: { default: 1, min: 0.6, max: 2, about: 'Speed of the expanding and contracting clock-tick ring wave; 1 crosses the screen in 0.3 s.' },
    radius: { default: 1.8, min: 0.9, max: 3, about: 'Radius of the arcane clock circle around the origin, in units.' },
    ticks: { default: 24, min: 12, max: 48, about: 'Clock tick marks spaced round the dial and sweeping wave; rounded to a multiple of 6.' },
    gears: { default: 3, min: 0, max: 3, about: 'Number of interlocking gears turning slowly inside the clock circle; 0 leaves only the clock hands. Rounded to a whole number.' },
    clockSpeed: { default: 1, min: -2, max: 2, about: 'How fast the clock hands and gears turn while held; 0 freezes them still, negative runs time backward.' },
    motes: { default: 18, min: 0, max: 42, about: 'Frozen motes hanging still in the air around the clock circle; 0 for none.' },
    dialWeight: { default: 1, min: 0.5, max: 2, about: 'Line weight of the clock dial, hands, gears and tick wave; 2 makes bold heavy clockwork.' },
  },
  variants: {
    chronos: {
      about: 'A gilded chronomancer freeze: warm gold and sapphire clockwork with dense ticks, bold lines and slow gears.',
      colors: ['#ffd859', '#3b5cff', '#66e8ff'],
      params: { ticks: 36, dialWeight: 1.45, tintStrength: 0.34, clockSpeed: 0.5 },
    },
    rewind: {
      about: 'Time running backward: vivid violet and cyan gears and hands spinning swiftly in reverse through dense motes.',
      colors: ['#a855ff', '#2b4fff', '#3df5ff'],
      params: { clockSpeed: -2, ringSpeed: 1.6, motes: 34, tintStrength: 0.3 },
    },
    voidStop: {
      about: 'A dead-still void freeze: deep indigo wash, motionless clock hands, no gears or sparks and a lower pitch.',
      colors: ['#7c5cff', '#281859', '#c2a8ff'],
      params: { clockSpeed: 0, gears: 0, tintStrength: 0.42, motes: 10 },
      parts: { sparks: { off: true } },
      pitch: 0.72,
    },
    frost: {
      about: 'A crystalline glacial freeze: pale ice-blue wash, crisp 12-tick frost ring and diamond ice motes hanging still.',
      colors: ['#7ef4ff', '#2882c8', '#e6ffff'],
      shapes: { mote: 'diamond' },
      params: { ticks: 12, gears: 1, motes: 36, tintStrength: 0.34, ringSpeed: 1.3 },
    },
    subtle: {
      about: 'A light tactical pause: compact minimal clock face with no screen tint, fine lines and gentle sound.',
      params: { radius: 1.15, tintStrength: 0, gears: 1, dialWeight: 0.7, motes: 8 },
      parts: { tint: { off: true } },
      volume: 0.55,
      shake: 0,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
