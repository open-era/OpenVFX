import { bump, defineEffect, ease, fade, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { glueStickBarrel, meltBead } from '../../shapes/liquid-hot-melt-glue-bead.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'feedSpeed'
  | 'stickClarity'
  | 'meltGlow'
  | 'beadSize'
  | 'barrelLength'
  | 'dripRate'
  | 'threads'
  | 'heatWisps';

// 2 s: whole number of frames in both toon (30 at 15 fps) and pixel (24 at 12 fps), so loops close cleanly.
const PERIOD = 2;
const GROW = 0.28;
const RELEASE = 0.56;
const UP = Math.PI / 2;
const DOWN = -Math.PI / 2;

/** Clean solid shrink-out over the release (0 at stop, 1 at end), gone by e = 0.78 so flat themes leave no stray scraps. */
function closeShut(e: number): number {
  if (e < 0.12) return 1 + 0.06 * ease.out(e / 0.12);
  const x = Math.min(1, (e - 0.12) / 0.64);
  return 1.06 * (1 - ease.in(x));
}

/** Shared builder for full and reduced-motion versions (`calm` slows feed wobble and softens wisps). */
function make(fx: Fx<Params>, calm: boolean): void {
  const L = fx.p.barrelLength;
  const B = fx.p.beadSize;
  const feedCycles = Math.round(fx.p.feedSpeed);
  const clarity = fx.p.stickClarity;
  const melt = fx.p.meltGlow;
  const threadK = fx.p.threads;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const breathe = pulse(1);
  // Heroically scaled barrel & glue stick feeding toward the heated nozzle mouth near x = +0.52, y = +0.28
  const barrelHalfW = L * 0.74;
  const barrelHalfH = Math.max(0.58, L * 0.42);
  const barrelCenterX = -L * 0.18;
  const barrelCenterY = 0.28;
  const tipX = barrelCenterX + barrelHalfW * 0.74;
  const tipY = barrelCenterY;

  const flatClose = (e: number): number => {
    const v = closeShut(e);
    return flat && v < 0.34 ? 0 : v;
  };
  const shrinkSprites = { size: keys([0, 1], [0.35, 0]) };
  const shrinkRibbon = { size: keys([0, 1], [0.4, 0]), alpha: keys([0, 1], [0.4, 1], [0.42, 0]) };

  // ---- 1. Heated barrel thermal glow & nozzle heat pulse (`heatGlow`)
  if (soft) {
    fx.shape(glow, {
      name: 'heatGlow',
      loop: false,
      dur: GROW,
      pos: [tipX - 0.22, tipY],
      size: [1.05 + 0.34 * melt, 0.78 + 0.24 * melt],
      color: 'accent',
      color2: 'core',
      glow: 0.9,
      alpha: (u) => (u < 1 ? (0.12 + 0.14 * ease.out(u)) * Math.min(melt, 1.35) : 0),
      p: { radius: 1, power: 2.0 },
    });
    fx.shape(glow, {
      name: 'heatGlow',
      at: GROW,
      pos: [tipX - 0.22, tipY],
      size: [1.05 + 0.34 * melt, 0.78 + 0.24 * melt],
      color: 'accent',
      color2: 'core',
      glow: 0.9,
      alpha: (u) => (0.2 + 0.12 * breathe(u)) * Math.min(melt, 1.35),
      p: { radius: 1, power: 2.0 },
      close: { alpha: keys([0, 1], [0.7, 0]) },
    });
  }

  // Nozzle mouth pulse ring (chunky solid ring on flat themes, soft glowing pulse on soft themes)
  if (flat) {
    fx.shape(solidRing, {
      name: 'heatGlow',
      at: GROW,
      pos: [tipX, tipY],
      size: 0.48 + 0.26 * melt,
      color: 'accent',
      color2: 'core',
      glow: 0,
      p: {
        radius: (u) => 0.24 + 0.62 * ease.out(u),
        width: keys([0, 0], [0.1, 0.16 * Math.min(chunk, 1.38)], [0.55, 0.09], [0.8, 0], [1, 0]),
      },
      close: { size: flatClose },
    });
  } else {
    fx.shape(ring, {
      name: 'heatGlow',
      at: GROW,
      pos: [tipX, tipY],
      size: 0.56 + 0.3 * melt,
      color: 'accent',
      color2: 'core',
      glow: 0.9,
      alpha: keys([0, 0], [0.12, 0.58 * Math.min(melt, 1.4)], [0.85, 0], [1, 0]),
      p: {
        radius: ramp(0.24, 0.86, ease.outCubic),
        width: ramp(0.12, 0.03, ease.out),
        bloom: 0.82,
      },
      close: { size: closeShut, alpha: keys([0, 1], [0.55, 0]) },
    });
  }

  // ---- 2. Translucent glue stick sliding into the heated gun barrel (`glueStick`)
  fx.shape(glueStickBarrel, {
    name: 'glueStick',
    loop: false,
    dur: GROW,
    pos: [barrelCenterX, barrelCenterY],
    size: [barrelHalfW, barrelHalfH],
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? 0.48 * Math.min(melt, 1.35) : 0,
    alpha: (u) => (u < 1 ? (flat ? 1 : 0.48 + 0.52 * ease.out(u)) : 0),
    p: {
      feed: 0,
      clarity,
      melt: (u) => melt * (0.55 + 0.45 * ease.out(u)),
      pulse: 0,
      scale: (u) => 0.46 + 0.54 * ease.outBack(u),
    },
  });

  fx.shape(glueStickBarrel, {
    name: 'glueStick',
    at: GROW,
    pos: [barrelCenterX, barrelCenterY],
    size: [barrelHalfW, barrelHalfH],
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? 0.48 * Math.min(melt, 1.35) : 0,
    p: {
      feed: calm ? 0 : (u) => u * feedCycles,
      clarity,
      melt,
      pulse: breathe,
      scale: 1,
    },
    close: { size: flatClose },
  });

  // ---- 3. Glossy swelling molten glue bead hanging from the nozzle mouth (`meltBead`)
  const beadPosX = tipX + B * 0.14;
  const beadPosY = tipY - B * 0.3;
  const beadQuad = B * 1.62;

  fx.shape(meltBead, {
    name: 'meltBead',
    loop: false,
    dur: GROW,
    pos: [beadPosX, beadPosY],
    size: beadQuad,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.44 * Math.min(melt, 1.25) : 0,
    alpha: (u) => (u < 1 ? (flat ? 1 : 0.45 + 0.55 * ease.out(u)) : 0),
    p: {
      swell: (u) => 0.34 + 0.28 * ease.outCubic(u),
      clarity,
      melt,
      wobble: 0,
      scale: (u) => 0.42 + 0.58 * ease.out(u),
    },
  });

  fx.shape(meltBead, {
    name: 'meltBead',
    at: GROW,
    pos: [beadPosX, beadPosY],
    size: beadQuad,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.44 * Math.min(melt, 1.25) : 0,
    p: {
      swell: (u) => 0.62 + 0.14 * breathe(u),
      clarity,
      melt,
      wobble: calm ? 0 : (u) => u * 2,
      scale: 1,
    },
    close: { size: flatClose },
  });

  // ---- 4. Glossy catenary stringing molten glue threads draping off the swelling bead (`glueThreads`)
  const threadCount = 2;
  for (let i = 0; i < threadCount; i += 1) {
    const reachX = (0.42 + 0.24 * i) * threadK * (i === 0 ? 1 : -0.65);
    const sagY = (0.52 + 0.26 * i) * threadK;
    const ribW = (0.072 + 0.028 * threadK) * (flat ? Math.min(chunk, 1.25) : 1);
    const phase = i * Math.PI;
    fx.ribbon({
      name: 'glueThreads',
      at: GROW,
      segments: 16,
      path: (s, u) => {
        const sway = calm ? 0 : Math.sin(u * TAU + phase) * 0.09 * threadK;
        const x = beadPosX + Math.sin(s * Math.PI * 0.7) * reachX + Math.sin(s * Math.PI) * sway;
        const y = beadPosY - B * 0.38 - Math.pow(s, 1.25) * sagY - Math.sin(s * Math.PI) * 0.12 * threadK;
        return [x, y];
      },
      head: 1,
      tail: 0,
      width: (u) => ribW * (0.82 + 0.22 * Math.cos(u * TAU + phase)),
      taper: (s) => (1 - 0.72 * s) * Math.sin(Math.min(1, s * 1.15) * Math.PI * 0.85),
      color: i === 0 ? ['core', 'accent', 'primary'] : ['primary', 'secondary', 'accent'],
      alpha: flat ? 1 : 0.9,
      glow: soft ? 0.76 : 0,
      close: shrinkRibbon,
    });
  }

  // ---- 5. Dripping molten glue droplets falling from the nozzle bead under real gravity (`glueDrips`)
  // Max life 1 s divides PERIOD = 2 s so baked loops close seamlessly.
  const dripRate = fx.p.dripRate * fx.intensity;
  const dropSizeOver = pix
    ? keys([0, 0.5], [0.16, 1], [0.7, 0.85], [1, 0])
    : keys([0, 0.35], [0.15, 1], [0.76, 0.85], [1, 0.15]);
  const dropAlphaOver = pix ? undefined : fade(0.08, 0.26);

  if (dripRate > 0) {
    fx.sprites({
      name: 'glueDrips',
      at: GROW,
      sprite: 'mote',
      rate: dripRate,
      life: [0.5, 1],
      from: { shape: 'disc', r: B * 0.34, at: [beadPosX, beadPosY - B * 0.35] },
      dir: DOWN,
      spread: 0.3,
      speed: calm ? [0.18, 0.42] : [0.28, 0.65],
      gravity: 3.8,
      drag: 1.45,
      rot: 'velocity',
      size: [0.072 + 0.032 * B, 0.115 + 0.048 * B],
      aspect: [1.15, 1.85],
      sizeOver: dropSizeOver,
      alphaOver: dropAlphaOver,
      color: ['core', 'primary', 'secondary'],
      glow: soft ? 0.84 : 0,
      close: shrinkSprites,
    });
  }

  // Final suckback recoil snap & last droplet on stop()
  fx.sprites({
    name: 'glueDrips',
    when: 'stop',
    sprite: 'mote',
    count: Math.max(2, Math.round(4 * k)),
    emit: 0.08,
    life: [0.2, 0.3],
    from: { shape: 'disc', r: B * 0.35, at: [beadPosX, beadPosY - B * 0.2] },
    dir: DOWN,
    spread: 0.8,
    speed: [0.5, 1.1],
    gravity: 4.8,
    drag: 1.2,
    rot: 'velocity',
    size: [0.07, 0.115],
    aspect: [1.2, 1.8],
    sizeOver: keys([0, 1], [0.66, 0.85], [1, 0]),
    alphaOver: pix ? undefined : fade(0.05, 0.2),
    color: ['core', 'primary', 'secondary'],
    glow: soft ? 0.85 : 0,
  });

  // ---- 6. Buoyant thermal shimmer wisps rising off the heated barrel collar (`heatShimmer`)
  const wispRate = fx.p.heatWisps * fx.intensity;
  if (wispRate > 0) {
    fx.sprites({
      name: 'heatShimmer',
      at: GROW * 0.5,
      sprite: 'spark',
      rate: wispRate,
      life: [0.55, 1],
      from: { shape: 'box', w: L * 0.65, h: 0.2, at: [barrelCenterX + L * 0.2, barrelCenterY + 0.28] },
      dir: UP,
      spread: 0.45,
      speed: calm ? [0.22, 0.48] : [0.32, 0.72],
      gravity: -1.5,
      drag: 1.75,
      wobble: calm ? undefined : { amp: 0.14, freq: 2.0 },
      rot: 'velocity',
      size: [0.055, 0.092],
      aspect: [1.5, 2.8],
      sizeOver: pix ? keys([0, 0.45], [0.18, 1], [0.68, 0.8], [1, 0]) : bump(0.24),
      alphaOver: pix ? undefined : fade(0.12, 0.35),
      color: ['core', 'primary', 'secondary'],
      glow: soft ? 0.92 : 0,
      close: shrinkSprites,
    });
  }

  // ---- 7. Warm melt light & sustained thermal hum sound
  fx.light({
    name: 'light',
    at: GROW,
    pos: [tipX, tipY],
    color: 'accent',
    intensity: (u) => (0.55 + 0.45 * melt) * (0.85 + 0.15 * breathe(u)),
    radius: L * 1.4 + 1.2,
    close: { alpha: keys([0, 1], [0.75, 0]) },
  });

  fx.sound('charge', { loop: true, pitch: 0.72, volume: 0.32 });
  fx.sound('pop', { when: 'stop', pitch: 1.15, volume: 0.44 });
}

export default defineEffect({
  id: 'liquid.hot-melt-glue-bead',
  title: 'Hot-Melt Glue Bead',
  category: 'liquid',
  kind: 'liquid',
  objects: ['glueStick'],
  source: 'hot-melt-glue-bead/amber-gum-stick-feed',
  use: 'A hot-melt glue gun barrel heats and feeds a translucent glue stick forward into a swelling glossy molten bead with stringing threads and slow drips; stop it when the trigger is released.',
  find: {
    en: [
      'hot glue',
      'glue gun',
      'melt bead',
      'glue stick',
      'resin drip',
      'molten bead',
      'amber gum',
      'craft glue',
      'viscous drip',
    ],
    zh: ['热熔胶', '胶枪', '胶滴', '融胶', '胶棒', '滴胶', '熔融胶珠'],
  },
  events: ['charge.gather', 'fire.burn'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: GROW,
  extent: 2.1,
  extentMax: 2.85,
  center: [-0.08, -0.15],
  elemental: true,
  params: {
    feedSpeed: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Notches the translucent glue stick advances through the barrel per 2 s cycle; rounded to a whole number for seamless looping.',
    },
    stickClarity: { default: 0.7, min: 0.15, max: 1.2, about: 'How clear and glossy the softening glue stick turns toward the heated nozzle tip.' },
    meltGlow: { default: 1, min: 0.35, max: 1.8, about: 'Strength and reach of the warm molten glow creeping up the glue stick from the heated collar.' },
    beadSize: { default: 0.48, min: 0.24, max: 0.72, about: 'Radius of the swelling molten glue bead hanging from the nozzle tip, in units.' },
    barrelLength: { default: 1.55, min: 0.95, max: 2.25, about: 'Length of the glue stick and heated gun barrel assembly in units.' },
    dripRate: { default: 7, min: 0, max: 20, about: 'Molten glue droplets dripping down from the nozzle bead per second; 0 for none.' },
    threads: { default: 0.85, min: 0.2, max: 1.5, about: 'Length and thickness of the glossy stringing glue threads hanging from the bead.' },
    heatWisps: { default: 10, min: 0, max: 28, about: 'Buoyant thermal shimmer motes rising off the heated barrel collar per second; 0 for none.' },
  },
  variants: {
    amberResin: {
      about: 'Warm honey-amber craft glue: rich golden-orange melt glow, plump glossy bead and steady resin drips.',
      colors: ['#ffae2b', '#b84b14', '#ffe47a', '#fff9e0'],
      params: { meltGlow: 1.45, beadSize: 0.58, stickClarity: 0.95, dripRate: 11 },
    },
    amberBarkSwelling: {
      about: 'A single glossy drop of amber sap swells slowly in place for use on tree bark.',
      colors: ['#b8550e', '#663113', '#f89918', '#fff9db'],
      speed: 0.3,
      glow: 0,
      scale: 1.2,
      params: { barrelLength: 0.95, beadSize: 0.7, stickClarity: 1.1, meltGlow: 0.35, dripRate: 0, heatWisps: 0 },
      parts: {
        glueStick: { off: true },
        heatGlow: { off: true },
        glueThreads: { off: true },
        glueDrips: { off: true },
        heatShimmer: { off: true },
        light: { off: true },
      },
    },
    pearlMilky: {
      about: 'Cool cloudy-white craft stick: pale frosty stick softening slowly into a broad milky bead with no heat wisps.',
      colors: ['#dce8f5', '#6882a6', '#9cd8ff', '#ffffff'],
      speed: 0.78,
      params: { stickClarity: 0.3, meltGlow: 0.6, beadSize: 0.62, feedSpeed: 1, heatWisps: 0 },
      parts: { heatShimmer: { off: true } },
    },
    overheated: {
      about: 'A scorching high-temp gun: rapid stick feed, fierce crimson-orange barrel glow, fast drips and heavy rising wisps.',
      colors: ['#ff5924', '#8f1919', '#ffd038', '#fff5cc'],
      params: { feedSpeed: 4, meltGlow: 1.75, dripRate: 18, heatWisps: 24, threads: 1.35 },
    },
    precisionTip: {
      about: 'A compact fine-nozzle detail gun: slender barrel, tight delicate bead, subtle glow and crisp thin threads.',
      colors: ['#5ee8c8', '#226c7a', '#c9fff0'],
      scale: 0.82,
      params: { barrelLength: 1.1, beadSize: 0.28, meltGlow: 0.65, dripRate: 4, threads: 0.55 },
    },
    steadyGlassyDrops: {
      about: 'Clear blue-white drops fall steadily from a small glassy bead.',
      colors: ['#6dd4f2', '#2676aa', '#58bddd', '#f9ffff'],
      glow: 0,
      scale: 1.6,
      params: { barrelLength: 0.95, beadSize: 0.24, stickClarity: 1.2, meltGlow: 0.35, dripRate: 4.5, heatWisps: 0 },
      parts: {
        glueStick: { off: true },
        heatGlow: { off: true },
        glueThreads: { off: true },
        heatShimmer: { off: true },
        light: { off: true },
        meltBead: { size: 0.52 },
        glueDrips: { size: 1.05 },
      },
    },
    slowMeltingWax: {
      about: 'A creamy beeswax bead slowly swells and sheds smaller drops of molten wax.',
      colors: ['#f7d48c', '#b47132', '#e4a347', '#fff5d9'],
      speed: 0.35,
      glow: 0,
      scale: 1.45,
      params: { barrelLength: 0.95, beadSize: 0.68, stickClarity: 0.2, meltGlow: 0.35, dripRate: 3, heatWisps: 0 },
      parts: {
        glueStick: { off: true },
        heatGlow: { off: true },
        glueThreads: { off: true },
        heatShimmer: { off: true },
        light: { off: true },
        meltBead: { size: 0.74 },
        glueDrips: { size: 1.18 },
      },
    },
    slidingBeads: {
      about: 'A glossy blue bead swells as smaller drops slide slowly down from its lower edge.',
      colors: ['#42bde2', '#155985', '#84e3fa', '#efffff'],
      speed: 0.46,
      glow: 0.08,
      scale: 1.35,
      params: { barrelLength: 0.95, beadSize: 0.72, stickClarity: 1.1, meltGlow: 0.35, dripRate: 4, heatWisps: 0 },
      parts: {
        glueStick: { off: true },
        heatGlow: { off: true },
        glueThreads: { off: true },
        heatShimmer: { off: true },
        light: { off: true },
        meltBead: { size: 0.56 },
        glueDrips: { size: 1.4 },
      },
    },
    fingertipBead: {
      about: 'A single small glossy clear glue bead swells slowly in place with no gun, threads, drips or heat, for a bead clinging to a fingertip.',
      colors: ['#e4f1fc', '#7793ad', '#b5e6ff', '#ffffff'],
      speed: 0.55,
      glow: 0,
      scale: 1.25,
      params: { barrelLength: 0.95, beadSize: 0.42, stickClarity: 1.2, meltGlow: 0.35, dripRate: 0, threads: 0.2, heatWisps: 0 },
      parts: {
        glueStick: { off: true },
        heatGlow: { off: true },
        glueThreads: { off: true },
        glueDrips: { off: true },
        heatShimmer: { off: true },
        light: { off: true },
        meltBead: { size: 1 },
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
