import { bump, defineEffect, ease, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { scrubberConeTower, scrubberDuneBase } from '../../shapes/earth-carbon-scrubber-cones-desert.ts';

type Params =
  | 'windScour'
  | 'shellTint'
  | 'ribDepth'
  | 'ribCount'
  | 'coneScale'
  | 'gustWidth'
  | 'crestDust'
  | 'vapourRate';

// Smooth opening ramp duration; standing looping layers begin cleanly right after it.
const OPEN = 0.24;

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const scour = fx.p.windScour;
  const tint = fx.p.shellTint;
  const rDepth = fx.p.ribDepth;
  const rCount = Math.round(fx.p.ribCount);
  const sc = fx.p.coneScale;
  const gW = fx.p.gustWidth;
  const dustR = fx.p.crestDust;
  const vapR = fx.p.vapourRate;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const towerQuad = 1.28 * sc;
  const towerY = 0.08 * sc;
  // Cone base sits at y = -0.66 inside towerQuad; crown sits at y = +0.58 inside towerQuad.
  const footY = towerY - 0.66 * towerQuad;
  const crownY = towerY + 0.58 * towerQuad;
  const crownHalfW = 0.21 * towerQuad;
  const baseHalfW = 0.48 * towerQuad;

  const duneW = 1.56 * sc;
  const duneH = 0.76 * sc;
  const duneY = footY + 0.10 * sc;

  // Clean anchored release curves: tower sinks straight down into the dune via `open` (zero floating gap!),
  // then quad `size` drops to 0 unseen once `open` is already 0, well before the 0.50 s release ends.
  const towerClose = {
    size: (e: number): number => (e < 0.66 ? 1 : Math.max(0, 1 - (e - 0.66) / 0.16)),
    p: { open: keys([0, 1], [0.14, 1], [0.64, 0]) },
    ...(soft ? { alpha: keys([0, 1], [0.28, 0.9], [0.66, 0]) } : {}),
  };
  const duneClose = {
    size: (e: number): number => (e < 0.74 ? 1 : Math.max(0, 1 - (e - 0.74) / 0.14)),
    p: { open: keys([0, 1], [0.22, 1], [0.72, 0]) },
    ...(soft ? { alpha: keys([0, 1], [0.34, 0.9], [0.74, 0]) } : {}),
  };

  // 1. Opening rise (0..0.24 s) handing off seamlessly at OPEN into the standing sustained tower & dune.
  fx.shape(scrubberDuneBase, {
    name: 'duneApron',
    loop: false,
    at: 0,
    dur: OPEN,
    pos: [0, duneY],
    size: [duneW, duneH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.24 : 0,
    alpha: flat ? 1 : ramp(0.25, 1, ease.outCubic),
    close: duneClose,
    p: {
      open: ramp(0.28, 1, ease.outCubic),
      scour,
      tint,
      drift: 0,
    },
  });

  fx.shape(scrubberConeTower, {
    name: 'coneShell',
    loop: false,
    at: 0,
    dur: OPEN,
    pos: [0, towerY],
    size: towerQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.30 : 0,
    alpha: flat ? 1 : ramp(0.25, 1, ease.outCubic),
    close: towerClose,
    p: {
      open: ramp(0.26, 1, ease.outCubic),
      ribDepth: rDepth,
      ribCount: rCount,
      shellTint: tint,
      windScour: scour,
      phase: 0,
    },
  });

  // 2. Standing wind-rippled desert dune apron banking around the scrubber cone foot (2 s seamless loop).
  fx.shape(scrubberDuneBase, {
    name: 'duneApron',
    at: OPEN,
    pos: [0, duneY],
    size: [duneW, duneH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.24 : 0,
    close: duneClose,
    p: {
      open: 1,
      scour,
      tint,
      drift: (u) => (calm ? 0 : u * TAU),
    },
  });

  // 3. Standing tapering ribbed carbon-scrubber cone tower weathering in desert wind gusts (2 s seamless loop).
  fx.shape(scrubberConeTower, {
    name: 'coneShell',
    at: OPEN,
    pos: [0, towerY],
    size: towerQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.32 : 0,
    close: towerClose,
    p: {
      open: 1,
      ribDepth: rDepth,
      ribCount: rCount,
      shellTint: tint,
      windScour: scour,
      phase: (u) => (calm ? 0.35 : u * TAU),
    },
  });

  fx.light({
    name: 'coneShell',
    at: 0,
    pos: [0, towerY + 0.28 * sc],
    color: own('coneShell') ? 'primary' : 'accent',
    intensity: (u) => (0.92 + 0.24 * Math.sin(u * TAU)) * k,
    radius: 2.35 * sc,
    close: { alpha: keys([0, 1], [0.65, 0]) },
  });

  // 4. Twin wind-scour sand ribbons streaming diagonally across the ribbed flank and curling past the crown.
  const gustPath = (yFrac: number, archAmp: number, phaseShift: number) => (s: number, u: number): [number, number] => {
    const span = (1.18 + 0.18 * scour) * sc;
    const x = -span + s * span * 2.08;
    const flutter = calm ? 0 : Math.sin(s * Math.PI * 2.5 - u * TAU + phaseShift) * archAmp * sc;
    const y = footY + (crownY - footY) * (yFrac + 0.28 * s) + flutter;
    return [x, y];
  };

  const gustHead = keys([0, 0], [0.54, 1], [1, 1]);
  const gustTail = keys([0, 0], [0.22, 0], [0.86, 1], [1, 1]);
  const gustW = keys([0, 0], [0.14, gW * 1.05], [0.56, gW * 1.25], [0.86, 0], [1, 0]);

  fx.ribbon({
    name: 'scourBands',
    at: 0.06,
    path: gustPath(0.28, 0.07, 0),
    head: gustHead,
    tail: gustTail,
    width: gustW,
    color: soft ? ['secondary', 'primary', 'accent'] : ['primary', 'accent'],
    alpha: flat ? 1 : keys([0, 0], [0.14, 0.86], [0.74, 0.74], [0.88, 0], [1, 0]),
    glow: soft ? 0.56 : 0,
    segments: 28,
    close: { size: keys([0, 1], [0.30, 0]), alpha: keys([0, 1], [0.30, 1], [0.38, 0]) },
  });

  fx.ribbon({
    name: 'scourBands',
    at: 1.06,
    path: gustPath(0.64, 0.06, Math.PI),
    head: gustHead,
    tail: gustTail,
    width: gustW,
    color: soft ? ['accent', 'primary', hot('scourBands')] : ['secondary', 'accent'],
    alpha: flat ? 1 : keys([0, 0], [0.14, 0.82], [0.74, 0.70], [0.88, 0], [1, 0]),
    glow: soft ? 0.52 : 0,
    segments: 28,
    close: { size: keys([0, 1], [0.30, 0]), alpha: keys([0, 1], [0.30, 1], [0.38, 0]) },
  });

  // 5. Fine sand dusting lifting off the beveled top edge of the cone in each gust and drifting downwind under real gravity.
  const dustRate = dustR * fx.intensity * (calm ? 0.45 : 1);
  if (dustRate > 0) {
    fx.sprites({
      name: 'crestDust',
      at: 0.12,
      sprite: 'mote',
      rate: dustRate,
      life: [0.45, 1.0],
      from: {
        shape: 'line',
        from: [-crownHalfW * 1.1, crownY + 0.03],
        to: [crownHalfW * 1.1, crownY + 0.03],
      },
      dir: 0.22,
      spread: 0.45,
      speed: calm ? [0.6, 1.0] : [1.05 * scour, 1.85 * scour],
      drag: 1.75,
      gravity: 1.45,
      wobble: calm ? undefined : { amp: 0.14, freq: 5.5 },
      size: flat ? [0.044 * Math.sqrt(sc), 0.068 * Math.sqrt(sc)] : [0.052 * Math.sqrt(sc), 0.088 * Math.sqrt(sc)],
      sizeOver: keys([0, 0.35], [0.22, 1], [0.74, 0.65], [1, 0]),
      ...(flat ? {} : { alphaOver: bump(0.32) }),
      color: [hot('crestDust'), 'accent', 'primary'],
      glow: soft ? 0.68 : 0,
      close: { size: keys([0, 1], [0.28, 0]) },
    });

    // Brief low sand-settle scatter sweeping organically across the dune apron when stopped.
    fx.sprites({
      name: 'crestDust',
      when: 'stop',
      at: 0.02,
      emit: 0.10,
      sprite: 'mote',
      count: Math.max(4, Math.round(dustR * 0.42 * k)),
      life: [0.14, 0.22],
      from: {
        shape: 'box',
        w: baseHalfW * 1.8,
        h: 0.26 * sc,
        at: [0, footY + 0.14 * sc],
      },
      dir: 0.18,
      spread: 1.2,
      speed: [0.6, 1.45],
      drag: 2.5,
      gravity: 2.2,
      size: flat ? [0.044 * Math.sqrt(sc), 0.066 * Math.sqrt(sc)] : [0.052 * Math.sqrt(sc), 0.082 * Math.sqrt(sc)],
      sizeOver: fall(0.35),
      ...(flat ? {} : { alphaOver: fall(0.45) }),
      color: ['accent', 'primary'],
      glow: soft ? 0.55 : 0,
    });
  }

  // 6. Wind-scour sand grit streaks sweeping cleanly across the ribbed flank and dune apron under real gravity.
  const gritRate = (10 + 10 * scour) * fx.intensity * (calm ? 0.4 : 1);
  fx.sprites({
    name: 'scourGrit',
    at: 0.10,
    sprite: 'spark',
    rate: gritRate,
    life: [0.25, 0.5],
    from: {
      shape: 'line',
      from: [-baseHalfW * 1.4, footY + 0.08],
      to: [-crownHalfW * 1.5, crownY - 0.04],
    },
    dir: 0.10,
    spread: 0.22,
    speed: calm ? [1.2, 1.9] : [2.2 * scour, 3.5 * scour],
    drag: 0.95,
    gravity: 0.85,
    rot: 'velocity',
    size: pixel ? [0.044 * Math.sqrt(sc), 0.062 * Math.sqrt(sc)] : [0.048 * Math.sqrt(sc), 0.072 * Math.sqrt(sc)],
    aspect: flat ? [1.7, 2.5] : [2.4, 3.8],
    sizeOver: keys([0, 0.5], [0.28, 1], [0.76, 0.6], [1, 0]),
    ...(flat ? {} : { alphaOver: bump(0.35) }),
    color: [hot('scourGrit'), 'accent', 'secondary'],
    glow: soft ? 0.72 : 0,
    close: { size: keys([0, 1], [0.26, 0]) },
  });

  // 7. Pale scrubbed-air vapour wisps rising buoyantly from the beveled crown vent (negative real gravity!).
  const vRate = vapR * fx.intensity * (calm ? 0.5 : 1);
  if (vRate > 0) {
    fx.sprites({
      name: 'crownVapour',
      at: 0.18,
      sprite: 'puff',
      rate: vRate,
      life: [0.5, 1.0],
      from: {
        shape: 'line',
        from: [-crownHalfW * 0.55, crownY + 0.06],
        to: [crownHalfW * 0.55, crownY + 0.06],
      },
      dir: Math.PI / 2 - 0.28,
      spread: 0.38,
      speed: [0.35, 0.72],
      drag: 1.9,
      gravity: -1.15,
      spin: calm ? [-0.4, 0.4] : [-1.2, 1.2],
      size: flat ? [0.056 * Math.sqrt(sc), 0.092 * Math.sqrt(sc)] : [0.10 * Math.sqrt(sc), 0.17 * Math.sqrt(sc)],
      sizeOver: keys([0, 0.35], [0.35, 1], [0.80, 0.65], [1, 0]),
      ...(flat ? {} : { alphaOver: keys([0, 0], [0.24, 0.58], [0.78, 0.32], [1, 0]) }),
      color: ['accent', 'primary', 'secondary'],
      glow: soft ? 0.32 : 0,
      close: { size: keys([0, 1], [0.26, 0]) },
    });
  }

  // Sustained desert wind-scour hum and gentle settling cue on stop.
  fx.sound('sweep', { loop: true, volume: 0.52 * Math.min(1.4, 0.6 + 0.4 * scour), pitch: 0.85 + 0.16 * scour });
  fx.sound('whoosh', { when: 'stop', volume: 0.45, pitch: 0.82 });
  if (!calm) {
    fx.feel({ at: 0.04, shake: 0.04 });
  }
}

export default defineEffect({
  id: 'earth.carbon-scrubber-cones-desert',
  title: 'Desert Carbon Scrubber Cones',
  category: 'earth',
  kind: 'creep',
  objects: ['duneApron', 'coneShell'],
  source: 'carbon-scrubber-cones-desert/dune-scrubber-cone-shell-weathering',
  use: 'Place on an arid dune field, terraform outpost or desert landmark: a tall ribbed carbon-scrubber cone tower weathers in blown sand as its ribs sharpen, its shell warms and fine dust lifts off the crown edge in each gust.',
  find: {
    en: ['carbon scrubber', 'desert cone', 'dune tower', 'sand scour', 'ribbed tower', 'weathering', 'dust gust', 'terraform', 'air scrubber', 'arid monolith'],
    zh: ['沙漠碳捕集塔', '锥形净化塔', '风沙侵蚀', '沙丘高塔', '肋纹风化', '沙尘扬起'],
  },
  events: ['ambient.dust', 'absorb'],
  timing: 'sustained',
  duration: 2,
  attack: 0.25,
  release: 0.5,
  extent: 2.3,
  extentMax: 3.4,
  elemental: true,
  params: {
    windScour: {
      default: 1,
      min: 0.35,
      max: 1.85,
      about: 'Strength and pace of the blown-sand gusts scouring the ribbed cone flank and lifting dust from its crown edge.',
    },
    shellTint: {
      default: 0.5,
      min: 0,
      max: 1,
      about: 'Weathering warmth across the pale cone shell: 0 keeps cool pale stone, 1 deepens the sun-warmed ochre patina.',
    },
    ribDepth: {
      default: 1,
      min: 0.35,
      max: 1.8,
      about: 'Sharpness and relief contrast of the vertical structural ribs carved up the tapering cone flank.',
    },
    ribCount: {
      default: 7,
      min: 4,
      max: 11,
      about: 'Number of vertical structural ribs spaced across the visible flank of the cone tower; rounded to a whole number.',
    },
    coneScale: {
      default: 1.15,
      min: 0.72,
      max: 1.55,
      about: 'Overall height and base width of the tapering carbon-scrubber cone tower and its dune apron, in units.',
    },
    gustWidth: {
      default: 0.1,
      min: 0.04,
      max: 0.2,
      about: 'Thickness of the wind-scour sand ribbons sweeping across the ribbed shell and past the crown, in units.',
    },
    crestDust: {
      default: 18,
      min: 0,
      max: 40,
      about: 'Rate of fine sand grains lifting off the beveled top rim of the cone per second in each gust; 0 for none.',
    },
    vapourRate: {
      default: 8,
      min: 0,
      max: 22,
      about: 'Rate of pale scrubbed-air vapour puffs rising gently from the crown vent per second; 0 for none.',
    },
  },
  variants: {
    sunbakedOchre: {
      about: 'Midday terracotta desert scrubber: deep sun-warmed shell patina, sharp nine-rib fluting and brisk blowing crest dust.',
      colors: ['#e8a85c', '#8c5332', '#ffe49e'],
      params: { shellTint: 0.92, ribDepth: 1.65, ribCount: 9, windScour: 1.5, crestDust: 34 },
    },
    saltFlatAlkali: {
      about: 'Bleached pale alkali-pan tower: cool chalk-teal stone with wide five-rib fluting, gentle breeze and tall scrubbed vapour plume.',
      colors: ['#8ce0d8', '#4f6d7a', '#e0fffa'],
      speed: 0.85,
      params: { shellTint: 0.12, ribCount: 5, windScour: 0.55, vapourRate: 18, crestDust: 6 },
    },
    haboobGale: {
      about: 'Storm-scoured monolithic tower: oversized amber-bronze cone leaning into fierce gusts with broad ribbons and heavy blown grit.',
      colors: ['#d97b38', '#633722', '#ffcf70'],
      speed: 1.25,
      params: { coneScale: 1.42, windScour: 1.75, gustWidth: 0.18, crestDust: 38, ribDepth: 1.4 },
    },
    quietStandby: {
      about: 'Compact idle dusk outpost: small low-relief stone cone resting in a light breeze with no scour ribbons, crest dust or vapour.',
      colors: ['#9aa8b8', '#4e5b6e', '#d6e4f0'],
      params: { coneScale: 0.82, ribDepth: 0.55, windScour: 0.45, crestDust: 0, vapourRate: 0 },
      parts: { scourBands: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
