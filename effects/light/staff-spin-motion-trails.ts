import { bump, clamp01, defineEffect, ease, fall, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { dojoHallLamp, oakBoStaff, staffGlintFlare } from '../../shapes/light-staff-spin-motion-trails.ts';

type Params =
  | 'sheenWidth'
  | 'grainContrast'
  | 'glintSpeed'
  | 'staffLength'
  | 'staffThick'
  | 'wearFlare'
  | 'lampGlow'
  | 'dustRate';

const OPEN = 0.2;

function make(fx: Fx<Params>, calm: boolean): void {
  const L = fx.p.staffLength;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const sheenW = fx.p.sheenWidth;
  const grain = fx.p.grainContrast;
  const glintSpeed = fx.p.glintSpeed;
  const thick = fx.p.staffThick;
  const wearFlare = fx.p.wearFlare;
  const lampGlow = fx.p.lampGlow;
  const big = L / 1.55;

  const phase = fx.rand.next();

  // Seamless periodic sweep over the 2 s period: highlight slides smoothly end-to-end along the oak grain.
  const cycles = calm ? 1 : glintSpeed >= 1.55 ? 2 : 1;
  const sweepSpan = 0.56 + 0.36 * clamp01((glintSpeed - 0.5) / 1.7);
  const speedPhase = (glintSpeed - 1) * 1.15;
  const glintXAt = (u: number): number =>
    calm ? 0.26 * Math.cos(u * TAU) : -Math.cos(u * TAU * cycles + speedPhase) * sweepSpan;
  const rollAt = (u: number): number => (calm ? 0 : u * TAU * cycles);

  // Staff rests level slightly below centre so the overhead hall lantern sits naturally above it.
  const staffY = -0.32 * k;
  const staffHalfW = L * 1.12 * k;
  const staffHalfH = 0.48 * thick * k;
  // Visible staff length inside the quad is 0.88 * staffHalfW.
  const woodHalfL = staffHalfW * 0.88;
  const staffTopY = staffY + staffHalfH * 0.34;

  // Flare peaks briefly whenever the sliding highlight crosses either pale worn grip patch (nx = ±0.26).
  const flareStrengthAt = (u: number): number => {
    const gx = glintXAt(u);
    const hitL = Math.exp(-(((gx + 0.26) / 0.24) ** 2));
    const hitR = Math.exp(-(((gx - 0.26) / 0.24) ** 2));
    return (0.55 + 0.75 * Math.max(hitL, hitR) * wearFlare) * (0.75 + 0.25 * sheenW);
  };

  const closeStanding = flat
    ? { size: keys([0, 1], [0.38, 0]) }
    : { size: keys([0, 1], [0.54, 0.94]), alpha: keys([0, 1], [0.5, 0]) };

  const closeGlint = flat
    ? { size: keys([0, 1], [0.35, 0]) }
    : { size: keys([0, 1], [0.48, 0.25]), alpha: keys([0, 1], [0.46, 0]) };

  // 1. Overhead dojo hall pendant lamp casting warm hall light down onto the level oak bo staff.
  const lampHalfW = 1.38 * big * (0.82 + 0.18 * lampGlow) * k;
  const lampHalfH = 1.08 * (0.85 + 0.15 * lampGlow) * k;
  const lampY = 0.52 * k;
  const lampP = {
    glow: lampGlow,
    solid: flat ? 1 : 0,
    chunk,
    shimmer: calm ? 0 : (u: number) => u * TAU,
  };
  if (flat) {
    const grow = (u: number): number => 0.16 + 0.84 * ease.outCubic(u);
    fx.shape(dojoHallLamp, {
      name: 'hallLamp',
      loop: false,
      dur: OPEN,
      pos: [0, lampY],
      size: [(u) => lampHalfW * grow(u), (u) => lampHalfH * grow(u)],
      color: 'primary',
      color2: 'accent',
      color3: 'core',
      glow: 0.18,
      close: closeStanding,
      p: lampP,
    });
  }
  fx.shape(dojoHallLamp, {
    name: 'hallLamp',
    at: flat ? OPEN : 0,
    pos: [0, lampY],
    size: [lampHalfW, lampHalfH],
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: flat ? 0.18 : 0.78,
    close: closeStanding,
    p: lampP,
  });
  fx.light({
    name: 'hallLamp',
    pos: [0, lampY + 0.3 * k],
    color: 'primary',
    intensity: 0.55 + 0.75 * lampGlow,
    radius: 2.3 * big * (0.75 + 0.25 * lampGlow),
    close: { alpha: keys([0, 1], [0.5, 0]) },
  });

  // 2. Long horizontal oak bo staff with rolling wood grain, worn grip patches & sliding varnish highlight.
  const staffP = {
    glintX: glintXAt,
    sheenW,
    grain,
    wearFlare,
    roll: rollAt,
    solid: flat ? 1 : 0,
    chunk,
    phase,
  };
  if (flat) {
    const grow = (u: number): number => 0.16 + 0.84 * ease.outCubic(u);
    fx.shape(oakBoStaff, {
      name: 'oakStaff',
      loop: false,
      dur: OPEN,
      pos: [0, staffY],
      size: [(u) => staffHalfW * grow(u), (u) => staffHalfH * grow(u)],
      color: 'secondary',
      color2: 'primary',
      color3: 'core',
      glow: 0.14,
      close: closeStanding,
      p: staffP,
    });
  }
  fx.shape(oakBoStaff, {
    name: 'oakStaff',
    at: flat ? OPEN : 0,
    pos: [0, staffY],
    size: [staffHalfW, staffHalfH],
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    glow: flat ? 0.14 : 0.45,
    close: closeStanding,
    p: staffP,
  });

  // 3. Sliding optical star-glint & varnish reflection aura riding along the staff top ridge.
  const glintBaseSize = (0.36 + 0.16 * sheenW) * Math.sqrt(big) * k;
  fx.shape(staffGlintFlare, {
    name: 'varnishGlint',
    at: flat ? OPEN : 0,
    pos: (u) => [glintXAt(u) * woodHalfL, staffTopY],
    size: (u) => glintBaseSize * (0.72 + 0.42 * clamp01(flareStrengthAt(u) * 0.65)),
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: flat ? 0.24 : 0.94,
    close: closeGlint,
    p: {
      strength: flareStrengthAt,
      sheenW,
      solid: flat ? 1 : 0,
      rot: calm ? 0 : (u) => 0.18 * Math.sin(u * TAU * cycles),
    },
  });

  // 4. Twin graceful slow-turn sheen motion ribbons hugging the rotating oak bo staff.
  const ribbonBaseW = (flat ? 0.092 : 0.078) * (0.65 + 0.35 * sheenW) * Math.sqrt(big) * k;
  for (let i = 0; i < 2; i += 1) {
    const sign = i === 0 ? 1 : -1;
    const off = i * 0.5;
    fx.ribbon({
      name: 'spinTrails',
      at: flat ? OPEN : 0,
      segments: 24,
      path: (s, u) => {
        const cyc = (u * cycles + off) % 1;
        const x = (-1 + 2 * s) * woodHalfL * 0.96 * sign;
        const helix = Math.sin(s * TAU * 1.25 - (calm ? 0 : cyc * TAU) + i * Math.PI);
        const yOff = (0.19 + 0.14 * thick) * (0.48 + 0.52 * helix) * sign * k;
        return [x, staffY + yOff];
      },
      head: (u) => {
        const cyc = (u * cycles + off) % 1;
        return ease.outCubic(clamp01(cyc / 0.72));
      },
      tail: (u) => {
        const cyc = (u * cycles + off) % 1;
        return ease.in(clamp01((cyc - 0.28) / 0.68));
      },
      width: (u) => {
        const cyc = (u * cycles + off) % 1;
        return ribbonBaseW * keys([0, 0], [0.16, 1], [0.76, 0.85], [0.95, 0])(cyc);
      },
      taper: (s) => Math.sin(s * Math.PI) ** 0.7,
      color: i === 0 ? ['accent', 'primary', 'core'] : ['primary', 'accent', 'core'],
      alpha: flat ? 1 : 0.84,
      glow: flat ? 0.22 : 0.88,
      close: { size: keys([0, 1], [0.38, 0]), alpha: keys([0, 1], [0.44, 0]) },
    });
  }

  // 5. Buoyant hall dust motes drifting up in the warm lamp beam + fine settling varnish glints.
  if (fx.p.dustRate >= 0.5) {
    const rate = fx.p.dustRate * fx.intensity;
    fx.sprites({
      name: 'hallDust',
      sprite: 'mote',
      rate: rate * 0.55,
      // Max life 1.0 divides duration 2 cleanly.
      life: [0.5, 1.0],
      from: { shape: 'line', from: [-woodHalfL * 0.82, staffY + 0.12 * k], to: [woodHalfL * 0.82, staffY + 0.22 * k] },
      dir: Math.PI * 0.5,
      spread: 0.9,
      speed: [0.14 * big, 0.36 * big],
      gravity: -1.35 * (0.7 + 0.3 * lampGlow),
      drag: 1.6,
      wobble: calm ? undefined : { amp: 0.08 * big, freq: 3.4 },
      size: [0.058 * big * (0.75 + 0.25 * lampGlow), 0.11 * big * (0.75 + 0.25 * lampGlow)],
      sizeOver: bump(0.38),
      alphaOver: flat ? undefined : bump(0.38),
      color: ['accent', 'primary', 'core'],
      glow: flat ? 0.28 : 0.92,
      close: { size: keys([0, 1], [0.34, 0]) },
    });
    // Fine wax/varnish sparkles shedding softly downward off the turning wood under real gravity.
    fx.sprites({
      name: 'hallDust',
      sprite: 'spark',
      rate: rate * 0.45,
      // Max life 0.5 divides duration 2 cleanly.
      life: [0.25, 0.5],
      from: { shape: 'line', from: [-woodHalfL * 0.72, staffY], to: [woodHalfL * 0.72, staffY] },
      dir: -Math.PI * 0.5,
      spread: 1.2,
      speed: [0.32 * big * (0.65 + 0.35 * glintSpeed), 0.85 * big * (0.65 + 0.35 * glintSpeed)],
      gravity: 3.4,
      drag: 2.0,
      size: [0.052 * big, 0.088 * big],
      aspect: pixel ? [1.2, 1.6] : [1.7, 2.8],
      sizeOver: fall(0.32),
      alphaOver: flat ? undefined : fall(0.42),
      color: ['core', 'accent', 'primary'],
      glow: flat ? 0.3 : 0.95,
      close: { size: keys([0, 1], [0.34, 0]) },
    });
    // Clean final sheen flourish on stop().
    fx.sprites({
      name: 'hallDust',
      when: 'stop',
      sprite: 'flare',
      count: Math.max(4, Math.round(fx.p.dustRate * 0.35)) * k,
      life: flat ? [0.1, 0.2] : [0.14, 0.26],
      from: { shape: 'line', from: [-woodHalfL * 0.65, staffTopY], to: [woodHalfL * 0.65, staffTopY] },
      speed: [0.35 * big, 0.9 * big],
      gravity: 2.8,
      drag: 2.6,
      size: [0.065 * big, 0.115 * big],
      sizeOver: fall(0.28),
      alphaOver: flat ? undefined : fall(0.38),
      color: ['core', 'accent', 'primary'],
      glow: flat ? 0.3 : 0.95,
    });
  }

  // Quiet wooden hall resonance & soft glint sweep audio.
  fx.sound('whoosh', { loop: true, pitch: 0.72 + 0.18 * clamp01((glintSpeed - 0.5) / 1.7), volume: 0.34 });
  fx.sound('sparkle', { at: 0.42, pitch: 1.18, volume: 0.35 });
  fx.sound('sweep', { when: 'stop', pitch: 0.95, volume: 0.34 });
  if (!calm) {
    fx.feel({ shake: 0.02, zoom: 0.01 });
  }
}

export default defineEffect({
  id: 'light.staff-spin-motion-trails',
  title: 'Staff Spin Motion Trails',
  category: 'light',
  kind: 'sweep',
  objects: ['hallLamp', 'oakStaff'],
  use: 'A long oak bo staff held level under a dojo hall lamp catches a thin varnish highlight that slides end to end along its rolling grain, flaring briefly across the worn grip patches.',
  find: {
    en: [
      'staff spin motion trails',
      'oak bo staff',
      'wood grain glint',
      'varnish highlight',
      'dojo hall lamp',
      'bo staff sheen',
      'worn grip flare',
    ],
    zh: ['木棍旋转光痕', '橡木长棍', '木纹光泽', '清漆反光', '道场灯影', '棍法光轨'],
  },
  events: ['charge.gather'],
  timing: 'sustained',
  duration: 2,
  release: 0.5,
  attack: 0.2,
  extent: 2.2,
  // At max staffLength (2.15), staffThick (1.65), lampGlow (1.9), dustRate (28), staff, lamp & dust stay inside 3.15 units.
  extentMax: 3.15,
  elemental: true,
  source: 'staff-spin-motion-trails/oak-bo-grain-glint',
  params: {
    sheenWidth: {
      default: 1,
      min: 0.4,
      max: 2,
      about: 'Width and breadth of the thin varnish highlight sliding along the oak grain.',
    },
    grainContrast: {
      default: 1,
      min: 0.25,
      max: 2,
      about: 'Depth and contrast of the seasoned oak wood grain streaks along the staff.',
    },
    glintSpeed: {
      default: 1,
      min: 0.5,
      max: 2.2,
      about: 'Sweep pace and span of the varnish highlight sliding end to end.',
    },
    staffLength: {
      default: 1.55,
      min: 0.95,
      max: 2.15,
      about: 'Half-length of the horizontal oak bo staff in units.',
    },
    staffThick: {
      default: 1,
      min: 0.6,
      max: 1.65,
      about: 'Diameter thickness of the turned wooden bo staff.',
    },
    wearFlare: {
      default: 1,
      min: 0.25,
      max: 2,
      about: 'Brightness of the pale worn grip patches near the middle when the glint passes.',
    },
    lampGlow: {
      default: 1,
      min: 0.3,
      max: 1.9,
      about: 'Warmth and spread of the overhead hall lantern lighting the staff.',
    },
    dustRate: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Hall dust motes and varnish sparkles drifting around the staff per second; 0 for none.',
    },
  },
  variants: {
    dojoAmber: {
      about: 'Warm seasoned oak under an amber dojo lantern with bold grain and glowing worn grips.',
      colors: ['#ffb84d', '#6e3819', '#ffe082', '#fff9eb'],
      params: { grainContrast: 1.55, wearFlare: 1.6, lampGlow: 1.5, sheenWidth: 1.25 },
    },
    moonlitAsh: {
      about: 'Pale silver-blue ash staff turning slowly under a cool hall light with crisp narrow varnish sheen.',
      colors: ['#8ce8ff', '#2e4a73', '#d0a8ff', '#ffffff'],
      params: { sheenWidth: 0.55, glintSpeed: 0.65, grainContrast: 0.7, staffLength: 1.8 },
      speed: 0.85,
    },
    lacquerWhip: {
      about: 'Fast-turning lacquered crimson-gold staff with broad gleaming highlights and lively sparkles.',
      colors: ['#ff5c4d', '#731824', '#ffd84d', '#ffffff'],
      params: { glintSpeed: 2.0, sheenWidth: 1.8, wearFlare: 1.8, dustRate: 26, staffThick: 1.3 },
      speed: 1.2,
    },
    quietRack: {
      about: 'Short practice hanbo resting steadily in soft emerald hall light with no loose dust.',
      colors: ['#5effb8', '#1c4d42', '#7ac8ff', '#f0fff8'],
      params: { staffLength: 1.05, lampGlow: 0.65, dustRate: 0 },
      parts: { hallDust: { off: true } },
    },
    strapSheen: {
      about: 'Bright tension sheen and crisp star glint sliding end to end along a taut dark strap.',
      colors: ['#d8e2ec', '#3b424d', '#9ee6ff', '#ffffff'],
      glow: 1.15,
      params: {
        staffLength: 1.9,
        staffThick: 0.6,
        grainContrast: 0.35,
        sheenWidth: 1.65,
        glintSpeed: 1.5,
        wearFlare: 1.65,
        dustRate: 0,
      },
      parts: {
        hallLamp: { off: true },
        spinTrails: { off: true },
        hallDust: { off: true },
        oakStaff: { offset: [0, 0.28] },
        varnishGlint: { offset: [0, 0.28] },
      },
    },
    cableTrail: {
      about: 'Bright electric light trail and signal pulse racing end to end along a thin dark cable.',
      colors: ['#00e5ff', '#162840', '#7c4dff', '#e6ffff'],
      speed: 1.15,
      glow: 1.3,
      params: {
        staffLength: 2.05,
        staffThick: 0.6,
        grainContrast: 0.25,
        sheenWidth: 0.55,
        glintSpeed: 1.7,
        wearFlare: 0.25,
        dustRate: 5,
      },
      parts: {
        hallLamp: { off: true },
        oakStaff: { offset: [0, 0.28] },
        varnishGlint: { offset: [0, 0.28] },
        spinTrails: { offset: [0, 0.28] },
        hallDust: { offset: [0, 0.28] },
      },
    },
    woodGrainPulse: {
      about: 'A band of golden light pulses along dark oak grain and brightens over the paler streaks.',
      colors: ['#ed9d43', '#59260e', '#ffc66b', '#ffe89c'],
      speed: 0.78,
      glow: 0.68,
      params: {
        staffLength: 1.02,
        staffThick: 1.65,
        grainContrast: 2,
        sheenWidth: 1.55,
        glintSpeed: 1.45,
        wearFlare: 0.6,
        dustRate: 0,
      },
      parts: {
        hallLamp: { off: true },
        spinTrails: { off: true },
        hallDust: { off: true },
        varnishGlint: { off: true },
        oakStaff: { offset: [0, 0.32], size: 1.7 },
      },
    },
    metalSheen: {
      about: 'A soft band of silver light slides along a brushed steel bar.',
      colors: ['#62707e', '#191f25', '#a7b6c3', '#c3ced9'],
      speed: 0.65,
      glow: 0.18,
      params: {
        staffLength: 1.2,
        staffThick: 1.18,
        grainContrast: 0.25,
        sheenWidth: 1.85,
        glintSpeed: 1.4,
        wearFlare: 0.25,
        dustRate: 0,
      },
      parts: {
        hallLamp: { off: true },
        spinTrails: { off: true },
        hallDust: { off: true },
        varnishGlint: { off: true },
        oakStaff: { offset: [0, 0.32], size: 1.55 },
      },
    },
    softStaffTrail: {
      about: 'Calm weathered wooden staff wrapped in a slow, soft pulsing luminous trail and gentle motes.',
      colors: ['#ffe8a3', '#6b5539', '#a8f0c6', '#fffdf2'],
      speed: 0.65,
      intensity: 0.85,
      glow: 1.2,
      params: {
        staffLength: 1.65,
        staffThick: 0.9,
        grainContrast: 0.75,
        sheenWidth: 1.55,
        glintSpeed: 0.65,
        wearFlare: 1.45,
        dustRate: 9,
      },
      parts: {
        hallLamp: { off: true },
        oakStaff: { offset: [0, 0.25] },
        varnishGlint: { offset: [0, 0.25] },
        spinTrails: { offset: [0, 0.25] },
        hallDust: { offset: [0, 0.25] },
      },
    },
    spotlightTrail: {
      about: 'A tight cool-white overhead spotlight beam cuts down across the bright spinning trail arcs of a darkened staff.',
      colors: ['#e8f4ff', '#162230', '#73e2ff', '#ffffff'],
      speed: 1.1,
      glow: 1.35,
      params: {
        staffLength: 2.05,
        staffThick: 1.05,
        grainContrast: 0.3,
        sheenWidth: 1.4,
        glintSpeed: 1.95,
        wearFlare: 1.75,
        lampGlow: 1.85,
        dustRate: 22,
      },
      parts: {
        hallLamp: { size: 0.62 },
        spinTrails: { size: 1.5, brightness: 1.25, glow: 1.25 },
        hallDust: { size: 0.95 },
        varnishGlint: { size: 0.9 },
        oakStaff: { brightness: 0.85 },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
