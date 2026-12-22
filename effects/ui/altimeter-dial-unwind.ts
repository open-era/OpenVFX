import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { altimeterDialFace, altimeterNeedle, altimeterShadow } from '../../shapes/ui-altimeter-dial-unwind.ts';

type Param =
  | 'sweepSpeed'
  | 'handLength'
  | 'shadowSoftness'
  | 'dialRadius'
  | 'trailArc'
  | 'bezelGlow'
  | 'tickWeight'
  | 'glints';

const OPEN = 0.24;

/**
 * Altimeter dial unwind: a round aviation altimeter holds steady while its long needle sweeps smoothly
 * around the 10-division face, casting a thin travelling shadow across the numerals that stays sharp near
 * the tip. `calm` is the reduced-motion version: steadier backlight, calmer glints, no camera feel.
 */
function altimeter(fx: Fx<Param>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);

  const R = fx.p.dialRadius * k;
  // Quad is sized so outerR = 0.78 inside uv -1..1 lands right on R, leaving 0.22 margin for soft glow.
  const quad = R / 0.78;
  // Whole integer laps per 2 s period so the sustained loop closes seamlessly on every setting.
  const laps = Math.round(fx.p.sweepSpeed);
  const handLen = fx.p.handLength;
  const shadowSoft = fx.p.shadowSoftness;
  const trailSpan = fx.p.trailArc * TAU;
  const backGlow = fx.p.bezelGlow;
  const tickBold = fx.p.tickWeight;

  // Seeded starting offset so each seed begins at its own altitude reading while looping seamlessly over 2 s.
  const startAngle = fx.rand.range(0, TAU);
  const shortAngle = startAngle * 0.35 + 1.15;

  // Clockwise angle from 12 o'clock over one 2 s period (u in 0..1).
  // In calm (reduced motion), cap to at most 1 integer lap so reduced motion stays steady and still loops seamlessly.
  const activeLaps = calm ? (laps === 0 ? 0 : Math.sign(laps)) : laps;
  const needleAngle = (u: number): number => startAngle + activeLaps * TAU * u;

  // Clean release closing curves (e: 0 at stop -> 1 at end of release = 0.6 s).
  // Hands and shadow shrink strictly inside the dial face and reach 0 cleanly by e = 0.66 so flat themes leave zero ghost.
  const faceClose = flat
    ? {
      size: keys([0, 1], [0.14, 1.04], [0.64, 0.36], [0.66, 0], [1, 0]),
      p: { closeRim: keys([0, 1], [0.64, 0.94], [0.66, 0], [1, 0]) },
    }
    : {
      size: keys([0, 1], [0.3, 1.04], [0.85, 0.88], [1, 0.82]),
      alpha: keys([0, 1], [0.2, 0.95], [0.82, 0], [1, 0]),
    };

  const handClose = flat
    ? { size: keys([0, 1], [0.14, 1.0], [0.56, 0.28], [0.58, 0], [1, 0]) }
    : { alpha: keys([0, 1], [0.75, 0], [1, 0]) };

  const arcClose = flat
    ? { size: keys([0, 1], [0.46, 0], [1, 0]), alpha: keys([0, 1], [0.46, 1], [0.48, 0], [1, 0]) }
    : { size: keys([0, 1], [0.5, 0], [1, 0]), alpha: keys([0, 1], [0.55, 0], [1, 0]) };

  // ---- Opening snap-in: flat themes grow solid over OPEN (0.24 s); soft themes open with a crisp bezel ring.
  if (flat) {
    const grow = (u: number): number => 0.32 + 0.68 * ease.outBack(u);
    fx.shape(altimeterDialFace, {
      name: 'dialFace',
      loop: false,
      dur: OPEN,
      size: (u) => quad * grow(u),
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0,
      close: faceClose,
      p: { bezelW: 0.085, tickBold, backGlow, glassGlint: 0.62, closeRim: 1 },
    });
    fx.shape(solidRing, {
      name: 'backlight',
      loop: false,
      dur: 0.3,
      size: quad * 1.18,
      color: 'accent',
      color2: 'primary',
      glow: 0,
      p: { radius: ramp(0.45, 0.72, ease.outCubic), width: keys([0, 0.14], [0.75, 0.05], [0.88, 0], [1, 0]) },
    });
  } else {
    fx.shape(ring, {
      name: 'backlight',
      loop: false,
      dur: 0.34,
      size: quad * 1.18,
      color: 'accent',
      color2: 'primary',
      alpha: fall(0.35, ease.out),
      glow: 0.85,
      p: { radius: ramp(0.42, 0.74, ease.outCubic), width: ramp(0.14, 0.025, ease.out) },
    });
  }

  // ---- Standing dial face (starts at OPEN in flat themes so it is never half-faded by attack).
  fx.shape(altimeterDialFace, {
    name: 'dialFace',
    at: flat ? OPEN : 0,
    size: quad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.35 + 0.3 * clamp01(backGlow) : 0,
    close: faceClose,
    p: { bezelW: 0.085, tickBold, backGlow, glassGlint: 0.62, closeRim: 1 },
  });

  // ---- 2. Cast needle shadow traveling directly beneath the long needle across the numerals, sharp near the tip.
  fx.shape(altimeterShadow, {
    name: 'shadow',
    at: flat ? OPEN : 0,
    size: quad,
    color: 'secondary',
    glow: 0,
    close: handClose,
    p: {
      angle: needleAngle,
      handLen,
      soft: shadowSoft,
      scale: 1,
    },
  });

  // ---- 3. Luminous trailing sweep arc following behind the long needle tip around the inner tick track.
  const arcDir = activeLaps === 0 ? 1 : Math.sign(activeLaps);
  const arcR = quad * handLen * 0.72;
  const arcW = (0.065 + 0.03 * clamp01(backGlow)) * Math.sqrt(R);
  fx.ribbon({
    name: 'sweepArc',
    at: flat ? OPEN : 0,
    segments: 20,
    path: (s, u) => {
      const headAng = needleAngle(u);
      const a = headAng - arcDir * (1 - s) * trailSpan;
      return [Math.sin(a) * arcR, Math.cos(a) * arcR];
    },
    width: arcW,
    taper: (s) => s * s,
    color: ['accent', 'accent', 'primary'],
    alpha: flat ? 1 : 0.78,
    glow: soft ? 0.85 : 0,
    close: arcClose,
  });

  // ---- 4. Sweeping long altimeter needle + short thousand-foot reference hand + pivot cap.
  fx.shape(altimeterNeedle, {
    name: 'needle',
    at: flat ? OPEN : 0,
    size: quad,
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    glow: soft ? 0.55 : 0,
    close: handClose,
    p: {
      angle: needleAngle,
      shortAngle,
      handLen,
      scale: 1,
    },
  });

  // ---- 5. Subtle tick-pass glints sparking around the scale ring (real gravity; max life 0.5 divides 2 s period).
  const nGlints = fx.p.glints * fx.intensity;
  if (nGlints >= 1) {
    const z = pixel ? 0.65 : 1;
    fx.sprites({
      name: 'glints',
      sprite: 'flare',
      at: flat ? OPEN : 0,
      rate: nGlints,
      life: [0.3, 0.5],
      from: { shape: 'ring', r: R * 0.88 },
      spread: 6.28,
      speed: calm ? [0.12, 0.3] : [0.22, 0.58],
      drag: 2.8,
      gravity: 1.6,
      size: [0.09 * z, 0.16 * z],
      sizeOver: flat ? keys([0, 0.25], [0.3, 1], [0.72, 0.5], [0.721, 0]) : bump(0.32),
      rot: pixel ? 0 : [0, 1.57],
      spin: calm || pixel ? 0 : [-2.2, 2.2],
      color: ['core', 'accent', 'primary'],
      alpha: flat ? 1 : 0.9,
      alphaOver: flat ? 1 : fade(0.1, 0.42),
      glow: soft ? 0.9 : 0,
      close: { size: keys([0, 1], [0.42, 0]) },
    });
  }

  // ---- Soft panel backlight centred on the dial.
  fx.light({
    name: 'backlight',
    color: 'accent',
    intensity: 0.95 * (0.45 + 0.55 * clamp01(backGlow)),
    radius: R * 2.4,
    close: { alpha: keys([0, 1], [0.7, 0]) },
  });

  // ---- Stop settle: a crisp closing ring and tiny zero-lock glints when stop() is called.
  if (flat) {
    fx.shape(solidRing, {
      name: 'backlight',
      when: 'stop',
      dur: 0.28,
      size: quad * 1.14,
      color: 'accent',
      color2: 'primary',
      glow: 0,
      p: {
        radius: ramp(0.68, 0.84, ease.outCubic),
        width: keys([0, 0.14], [0.65, 0.06], [0.85, 0], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'backlight',
      when: 'stop',
      dur: 0.34,
      size: quad * 1.14,
      color: 'accent',
      color2: 'primary',
      alpha: fall(0.25, ease.out),
      glow: 0.85,
      p: { radius: ramp(0.68, 0.86, ease.outCubic), width: ramp(0.12, 0.02, ease.out) },
    });
  }

  if (nGlints >= 1) {
    const z = pixel ? 0.65 : 1;
    fx.sprites({
      name: 'glints',
      when: 'stop',
      sprite: 'mote',
      count: Math.max(3, Math.round(nGlints * 0.7)),
      life: [0.22, 0.36],
      from: { shape: 'ring', r: R * 0.92 },
      speed: [0.35, 1.05],
      drag: 3.2,
      gravity: 2.4,
      size: [0.055 * z, 0.09 * z],
      sizeOver: flat ? keys([0, 0.4], [0.3, 1], [0.72, 0.45], [0.721, 0]) : fall(0.3),
      color: ['core', 'accent', 'primary'],
      alpha: flat ? 1 : 0.9,
      alphaOver: flat ? 1 : fade(0.05, 0.45),
      glow: soft ? 0.9 : 0,
    });
  }

  // Subtle aviation cockpit audio: crisp dial engagement tick + quiet stop-lock chime.
  fx.sound('pop', { pitch: 1.45, volume: 0.38 });
  fx.sound('sparkle', { at: 0.18, pitch: 1.15, volume: 0.32 });
  fx.sound('coin', { when: 'stop', pitch: 1.35, volume: 0.42 });
  if (!calm) {
    fx.feel({ zoom: 0.01 });
  }
}

export default defineEffect({
  id: 'ui.altimeter-dial-unwind',
  title: 'Altimeter Dial Unwind',
  category: 'ui',
  kind: 'hud',
  objects: [],
  source: 'altimeter-dial-unwind/altimeter-long-hand-lap',
  use: 'A round cockpit altimeter dial holds while its long needle sweeps steadily around the face with a travelling cast shadow; ideal for flight HUD altitude meters, climb timers, or steady charge gauges.',
  find: {
    en: ['altimeter', 'dial', 'gauge', 'cockpit instrument', 'needle sweep', 'aviation dial', 'altitude meter', 'unwind gauge', 'clock hand'],
    zh: ['高度计', '仪表盘', '指针扫动', '航空表盘', '刻度盘', '高度表'],
  },
  events: ['ui.target', 'objective', 'buff.speed', 'charge.gather'],
  timing: 'sustained',
  duration: 2,
  release: 0.6,
  attack: 0.22,
  extent: 1.9,
  extentMax: 2.95,
  elemental: true,
  params: {
    sweepSpeed: {
      default: 1,
      min: -3,
      max: 3,
      about: 'Full turns the long needle sweeps every 2 s: positive climbs clockwise, negative unwinds counter-clockwise, 0 holds steady. Rounded to a whole number.',
    },
    handLength: { default: 0.76, min: 0.48, max: 0.92, about: 'Reach of the long altimeter needle from the pivot toward the outer tick track.' },
    shadowSoftness: { default: 0.5, min: 0.1, max: 1, about: 'Softness and shaft width of the needle shadow across the numerals; it stays sharp near the tip.' },
    dialRadius: { default: 1.25, min: 0.72, max: 1.85, about: 'Radius of the round altimeter face in units.' },
    trailArc: { default: 0.32, min: 0.08, max: 0.72, about: 'Fraction of the dial traced by the luminous sweep arc behind the needle tip.' },
    bezelGlow: { default: 0.65, min: 0.15, max: 1.3, about: 'Brightness of the cockpit panel backlight and glass sheen across the dial face.' },
    tickWeight: { default: 1, min: 0.55, max: 1.6, about: 'Thickness and boldness of the altimeter scale ticks and numeral markers.' },
    glints: { default: 8, min: 0, max: 20, about: 'How many subtle cabin glints spark per second around the scale ring; 0 for none.' },
  },
  variants: {
    nightCockpit: {
      about: 'Phosphor-green backlit cockpit altimeter for night flights with a long sweep trail and bold luminous ticks.',
      colors: ['#5cff9d', '#144d3b', '#d9ff70', '#f4fff7'],
      glow: 1.25,
      params: { bezelGlow: 1.15, trailArc: 0.55, tickWeight: 1.35, glints: 12 },
    },
    amberClimb: {
      about: 'Warm vintage amber panel lighting during a brisk climb, sweeping two full laps per cycle with crisp needle shadow.',
      colors: ['#ffaa3b', '#6b3216', '#ffe38a', '#fff6dc'],
      params: { sweepSpeed: 2, shadowSoftness: 0.28, bezelGlow: 0.95, handLength: 0.88 },
    },
    rapidUnwind: {
      about: 'A steep reverse descent in cool steel-blue, unwinding two laps counter-clockwise with a wide trailing arc.',
      colors: ['#59c8ff', '#1e426e', '#c7f0ff', '#ffffff'],
      params: { sweepSpeed: -2, trailArc: 0.62, dialRadius: 1.45, glints: 14 },
    },
    dayGauge: {
      about: 'A compact, crisp daylight instrument with minimal glow and no stray glints, for clean HUD altitude readouts.',
      colors: ['#dce6f2', '#384b63', '#ff7b47', '#ffffff'],
      params: { dialRadius: 0.92, bezelGlow: 0.25, shadowSoftness: 0.85, glints: 0, trailArc: 0.18 },
    },
    vaultSpin: {
      about: 'A fast-spinning vault combination dial in brushed steel with a golden needle, a long bright light streak trailing behind it and glinting rim sparks.',
      colors: ['#a9b8c8', '#1a222b', '#ffe27a', '#fffdf2'],
      glow: 1.25,
      params: { sweepSpeed: 3, trailArc: 0.72, glints: 20, bezelGlow: 1.3, tickWeight: 1.35, shadowSoftness: 0.35, handLength: 0.88 },
    },
    tickFlash: {
      about: 'Bold luminous altimeter ticks flash hot white and ignition orange as the needle climbs briskly during a rocket ascent, with dense bright rim sparks and a short trail.',
      colors: ['#ff7a1c', '#5a2008', '#ffe066', '#ffffff'],
      glow: 1.45,
      intensity: 1.1,
      parts: {
        dialFace: { brightness: 1.12, glow: 1.15 },
        glints: { size: 1.45, brightness: 1.2, glow: 1.2 },
      },
      params: { sweepSpeed: 2, tickWeight: 1.6, glints: 20, trailArc: 0.16, bezelGlow: 1.3, dialRadius: 1.35, handLength: 0.86, shadowSoftness: 0.3 },
    },
  },
  build(fx) {
    altimeter(fx, false);
  },
  reduced(fx) {
    altimeter(fx, true);
  },
});
