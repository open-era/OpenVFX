import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { grooveTrack, lockPanels, seamReveal } from '../../shapes/ui-swipe-lock-panels.ts';

type Param =
  | 'splitDistance'
  | 'panelWeight'
  | 'grooveDust'
  | 'panelHeight'
  | 'panelWidth'
  | 'trimWidth'
  | 'seamGlow'
  | 'lockSparks';

/** Total effect duration in seconds. */
const DUR = 1.5;

/**
 * Weighted easing: light panels snap briskly outward (outCubic), heavy panels build deliberate inertia
 * before gliding solidly into the far stops.
 */
const weightedSlide = (f: number, weight: number, calm: boolean): number => {
  const t = clamp01(f);
  if (calm) return ease.smooth(t);
  const w = clamp01((weight - 0.45) / 1.45);
  const brisk = ease.outCubic(t);
  const heavy = t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) * 0.5;
  return brisk + (heavy - brisk) * w;
};

/**
 * Swipe lock panels: a pair of brass-edged panels on a grooved track part horizontally as a swipe crosses
 * the seam, shedding fine groove dust while sliding outward until they lock solidly at the far stops.
 * `calm` is the reduced-motion version: smooth glide, gentle reveal glow, calm dust and no shake or snap.
 */
function swipeLockPanels(fx: Fx<Param>, calm: boolean): void {
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const { splitDistance, panelWeight: weight, panelHeight, panelWidth, trimWidth, seamGlow, grooveDust, lockSparks } = fx.p as Record<Param, number>;
  const splitDist = splitDistance * k;
  const panelH = panelHeight * k;
  const panelW = panelWidth * k;
  const trimW = trimWidth * k;
  const thickness = panelW * 0.19;
  const face = thickness / 2 + 0.006 * k;
  const spray = fx.rand.range(0.4, 0.68) * k;

  // Timing inside the 1.5 s window:
  // - 0.00..0.16 s: panels & track appear locked shut while a diagonal swipe races across the centre seam.
  // - splitStart..stopAt: halves slide apart with inertia set by panelWeight.
  // - stopAt..1.10 s: halves hold latched at the far stops with twin clasp lock flashes.
  // - 1.10..1.34 s: panels tuck flush into the far end-stop pockets while rails thin cleanly to 0 (empty by 1.35 s).
  const splitStart = 0.16;
  const slideDur = clamp01((0.34 + 0.32 * weight) / DUR) * DUR;
  const stopAt = Math.min(1.0, splitStart + Math.max(0.3, slideDur));
  const bodyDur = 1.34;
  const tToU = (sec: number): number => clamp01(sec / bodyDur);

  // Shared padded world quad for the grooved track, parting panels and reveal light.
  const maxOuterX = splitDist + panelW + 0.24 * k;
  const quadHW = maxOuterX * 1.28;
  const quadHH = (panelH * 0.5 + 0.34 * k) * 1.34;

  const halfWUv = clamp01((panelW * 0.5) / Math.max(quadHW, 0.2));
  const halfHUv = clamp01((panelH * 0.5) / Math.max(quadHH, 0.2));
  const splitMaxUv = clamp01(splitDist / Math.max(quadHW, 0.2));
  const railXUv = clamp01((splitDist + panelW) / Math.max(quadHW, 0.2));
  const railYUv = clamp01((panelH * 0.5 + 0.1 * k) / Math.max(quadHH, 0.2));
  const railHUv = clamp01((0.1 * k) / Math.max(quadHH, 0.2));
  const trimP = clamp01(trimW / Math.max(quadHH, 0.2));

  const splitAtTime = (sec: number): number => {
    if (sec <= splitStart) return 0;
    if (sec >= stopAt) return 1;
    return weightedSlide((sec - splitStart) / Math.max(stopAt - splitStart, 0.05), weight, calm);
  };

  // Rapid clean appear (0..0.06 s) and coordinated exit (1.10..1.34 s).
  const mechAppear = keys([0, 0], [tToU(0.06), 1], [1, 1]);
  const railOpen = keys([0, 0], [tToU(0.06), 1], [tToU(1.12), 1], [1, 0]);
  const panelTuck = keys([0, 0], [tToU(1.08), 0], [tToU(1.3), 1], [1, 1]);
  const mechAlpha = keys([0, 0], [tToU(0.03), 1], [tToU(1.28), 1], [1, 0]);

  // 1. Luminous seam reveal beam & receding unlock chevrons inside the widening gap.
  const seamStart = 0.06;
  const seamDur = Math.max(0.6, 1.28 - seamStart);
  fx.shape(seamReveal, {
    name: 'seamLight', facing: 'upright', pos: [0, 0, -thickness],
    at: seamStart,
    dur: seamDur,
    size: [quadHW, quadHH],
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    alpha: keys([0, 0], [0.05, 1], [0.84, 1], [1, 0]),
    glow: clamp01(0.55 + 0.28 * seamGlow),
    p: {
      gap: (u) => {
        const t = seamStart + u * seamDur;
        const s = splitAtTime(t);
        const tk = panelTuck(tToU(t));
        const baseGap = 0.035 + splitMaxUv * s * 0.98;
        return baseGap * (1 - tk * 0.4);
      },
      halfH: halfHUv * 0.95,
      power: (u) => {
        const t = seamStart + u * seamDur;
        const env = keys([0, 0], [0.08, 1], [0.68, 0.78], [0.88, 0.25], [1, 0])(u);
        const boost = t >= stopAt && t <= stopAt + 0.16 ? 1.15 : 1.0;
        return clamp01(env * (0.48 + 0.42 * seamGlow) * boost);
      },
      openFrac: (u) => {
        const t = seamStart + u * seamDur;
        return splitAtTime(t);
      },
    },
  });

  // Soft unlock glow pool behind the widening gap in glowing themes only.
  if (fx.look.edge > 0.2) {
    fx.shape(glow, {
      name: 'seamLight', facing: 'upright', pos: [0, 0, -thickness * 1.1],
      at: 0.1,
      dur: 1.12,
      size: [Math.max(splitDist * 1.1, 0.9 * k) * (0.75 + 0.25 * seamGlow), panelH * 0.82 * (0.8 + 0.2 * seamGlow)],
      color: 'accent',
      color2: 'primary',
      alpha: keys([0, 0], [0.15, clamp01(0.45 * seamGlow) * fx.look.edge], [0.7, 0.24 * fx.look.edge], [1, 0]),
      glow: 0.9,
      p: { power: 1.8 },
    });
  }

  // 2. Top & bottom grooved slide rails with far end-stop bumpers.
  fx.shape(grooveTrack, {
    name: 'track', facing: 'upright', pos: [0, 0, 0],
    at: 0,
    dur: bodyDur,
    size: [quadHW, quadHH],
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    alpha: mechAlpha,
    glow: 0.34,
    p: {
      railX: railXUv,
      railY: railYUv,
      railH: railHUv,
      open: railOpen,
      locked: (u) => {
        const t = u * bodyDur;
        if (t < stopAt) return 0;
        return keys([0, 1], [0.55, 0.8], [1, 0])(clamp01((t - stopAt) / Math.max(bodyDur - stopAt, 0.1)));
      },
    },
  });

  // 3. The pair of brass-edged lock panels parting left and right along the grooved rails.
  const hw = panelW / 2, hh = panelH / 2;
  const corner = Math.min(quadHH * 0.045, hw * 0.35, hh * 0.35);
  for (const side of [-1, 1] as const) {
    fx.mesh({
      name: 'panels', dur: bodyDur, pos: [0, 0, 0], rot: side < 0 ? Math.PI : 0,
      geometry: { kind: 'extrude', depth: thickness, bevel: corner * 0.28, outline: [
        [-hw + corner, -hh], [hw - corner, -hh], [hw, -hh + corner], [hw, hh - corner],
        [hw - corner, hh], [-hw + corner, hh], [-hw, hh - corner], [-hw, -hh + corner],
      ] },
      size: u => mechAppear(u) * (1 - panelTuck(u)),
      alpha: u => mechAlpha(u) * mechAppear(u) * (1 - panelTuck(u)),
      radius: u => {
        const tuck = panelTuck(u);
        const half = hw * mechAppear(u) * (1 - tuck);
        return splitDist * splitAtTime(u * bodyDur) + half + (panelW - 2 * half) * tuck;
      },
      color: 'secondary', color2: 'primary', color3: 'core', fallback: 'none',
    });
  }
  fx.shape(lockPanels, {
    name: 'panels', facing: 'upright', pos: [0, 0, face],
    at: 0,
    dur: bodyDur,
    size: [quadHW, quadHH],
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    alpha: mechAlpha,
    glow: 0.38,
    p: {
      halfW: halfWUv,
      halfH: halfHUv,
      split: (u) => splitMaxUv * splitAtTime(u * bodyDur),
      trim: trimP,
      open: mechAppear,
      tuck: panelTuck,
      glint: (u) => {
        const t = u * bodyDur;
        return clamp01((t - splitStart) / Math.max(stopAt - splitStart + 0.15, 0.2));
      },
    },
  });

  // 4. Tactile diagonal finger-swipe ribbon slicing cleanly across the centre seam to unlock the panels.
  const swipeH = panelH * 0.72;
  const swipeW = Math.min(panelW * 0.72, 0.85 * k);
  fx.ribbon({
    name: 'swipe',
    at: 0.02,
    dur: calm ? 0.4 : 0.32,
    segments: 18,
    path: (s, u) => {
      const t = s - 0.5;
      const arch = calm ? 0 : Math.sin(s * Math.PI) * 0.18 * k * (1 - u * 0.5);
      return [t * 2 * swipeW + arch, t * 2 * swipeH, face + 0.04 * k + arch];
    },
    head: ramp(0.06, 1.0, ease.outCubic),
    tail: keys([0, 0], [0.34, 0.04], [1, 0.99]),
    width: (u) => (0.13 + 0.07 * seamGlow) * k * keys([0, 0.35], [0.22, 1], [0.72, 0.65], [1, 0])(u),
    taper: (s) => Math.sin(s * Math.PI),
    color: ['core', 'primary', 'accent'],
    alpha: 0.96,
    glow: 0.88,
  });

  // 5. Fine groove dust falling downward from BOTH top and bottom rail groove edges under real gravity.
  const dustCount = grooveDust;
  if (dustCount >= 1) {
    const dustSpan = Math.min(splitDist + panelW * 0.88, maxOuterX * 0.92);
    const railY = panelH * 0.5 + 0.06 * k;
    const puffScale = k / Math.sqrt(fx.look.chunk);
    // Cap emission + max life so all falling dust finishes cleanly before 1.32 s (zero late pixel dots!).
    const dustStart = splitStart + 0.02;
    const emitWin = Math.min(0.58, Math.max(0.24, (stopAt - splitStart) * 0.85));
    const maxLife = Math.min(0.56, Math.max(0.28, 1.31 - dustStart - emitWin));

    for (const signY of [-1, 1] as const) {
      fx.sprites({
        name: 'grooveDust',
        sprite: 'shard',
        at: dustStart,
        count: Math.max(1, Math.round(dustCount * 0.6 * n)),
        emit: emitWin,
        life: [maxLife * 0.6, maxLife],
        from: { shape: 'line', from: [-dustSpan * 0.82, signY * railY], to: [dustSpan * 0.82, signY * railY] },
        depthOffset: p => (p.r[3] - 0.5) * (thickness + spray * p.u),
        dir: -Math.PI / 2,
        spread: 1.35,
        speed: calm ? [0.25 * k, 0.65 * k] : [0.45 * k, 1.15 * k],
        drag: 1.6,
        gravity: calm ? 2.1 * k : 3.8 * k,
        size: [0.065 * k, 0.115 * k],
        aspect: [1.0, 1.6],
        rot: [0, 6.28],
        spin: calm ? [-0.8, 0.8] : [-3.0, 3.0],
        sizeOver: keys([0, 0.5], [0.16, 1], [0.7, 0.8], [1, 0]),
        alphaOver: fade(0.08, 0.35),
        color: ['accent', 'accent', 'secondary'],
        glow: 0.45,
      });
    }

    const puffStart = splitStart + 0.05;
    const puffEmit = emitWin * 0.85;
    const puffLifeMax = Math.min(0.58, Math.max(0.3, 1.31 - puffStart - puffEmit));
    fx.sprites({
      name: 'grooveDust',
      sprite: 'puff',
      at: puffStart,
      count: Math.max(1, Math.round(dustCount * 0.48 * n)),
      emit: puffEmit,
      life: [puffLifeMax * 0.65, puffLifeMax],
      from: { shape: 'line', from: [-dustSpan * 0.78, -railY], to: [dustSpan * 0.78, -railY] },
      depthOffset: p => (p.r[3] - 0.5) * (thickness + spray * p.u),
      dir: -Math.PI / 2,
      spread: 2.1,
      speed: calm ? [0.3 * k, 0.75 * k] : [0.55 * k, 1.35 * k],
      drag: 2.4,
      gravity: calm ? 0.8 * k : 1.55 * k,
      size: [0.18 * puffScale, 0.32 * puffScale],
      sizeOver: ramp(0.45, 1.18, ease.outCubic),
      rot: [0, 6.28],
      spin: [-0.8, 0.8],
      wobble: { amp: 0.04, freq: 1.8 },
      color: ['accent', 'accent', 'secondary'],
      alpha: 0.82,
      alphaOver: keys([0, 0], [0.18, 1], [0.65, 0.75], [1, 0]),
      glow: 0.25,
    });
  }

  // 6. Stop-lock clasp rings and latch sparks popping at the seam and right on the far end-stop bumpers.
  const stopX = splitDist + panelW + 0.08 * k;
  const stopRingDur = Math.min(0.32, Math.max(0.2, 1.32 - stopAt));
  for (const side of [-1, 1] as const) {
    fx.shape(ring, {
      name: 'stopLocks',
      at: stopAt,
      dur: stopRingDur,
      facing: 'upright', pos: [side * stopX, 0, face],
      size: (0.48 + 0.18 * seamGlow) * k,
      color: 'accent',
      color2: 'core',
      alpha: fall(0.25, ease.out),
      glow: 0.85,
      p: {
        radius: ramp(0.18, 0.88, ease.outCubic),
        width: ramp(0.18, 0.03, ease.out),
        bloom: 0.75,
      },
    });
  }

  const sparkCount = lockSparks;
  if (sparkCount >= 1) {
    fx.sprites({
      name: 'stopLocks',
      sprite: 'spark',
      at: splitStart,
      count: Math.max(1, Math.round(sparkCount * 0.45 * n)),
      emit: 0.04,
      life: [0.22, 0.4],
      from: { shape: 'line', from: [0, -panelH * 0.4], to: [0, panelH * 0.4] },
      depthOffset: p => face + spray * p.r[3] * p.u,
      speed: calm ? [0.8 * k, 1.6 * k] : [1.4 * k, 3.0 * k],
      drag: 3.4,
      gravity: calm ? 1.8 * k : 3.6 * k,
      size: [0.055 * k, 0.095 * k],
      aspect: calm ? [1.6, 2.2] : [2.2, 3.6],
      sizeOver: fall(0.35),
      alphaOver: fall(0.4),
      color: ['core', 'primary', 'accent'],
      glow: 0.95,
    });

    const stopSparkLifeMax = Math.min(0.3, Math.max(0.18, 1.31 - stopAt - 0.03));
    for (const side of [-1, 1] as const) {
      fx.sprites({
        name: 'stopLocks',
        sprite: 'flare',
        at: stopAt,
        count: Math.max(1, Math.round(sparkCount * 0.35 * n)),
        emit: 0.03,
        life: [stopSparkLifeMax * 0.55, stopSparkLifeMax],
        from: { shape: 'line', from: [side * stopX, -panelH * 0.42], to: [side * stopX, panelH * 0.42] },
        depthOffset: p => face + spray * p.r[3] * p.u,
        dir: side > 0 ? 0 : Math.PI,
        spread: 1.8,
        speed: calm ? [0.45 * k, 1.1 * k] : [0.9 * k, 2.2 * k],
        drag: 3.8,
        gravity: calm ? 1.5 * k : 3.2 * k,
        size: [0.085 * k, 0.15 * k],
        rot: [0, 6.28],
        spin: [-1.5, 1.5],
        sizeOver: bump(0.25),
        alphaOver: fall(0.4),
        color: ['core', 'accent', 'primary'],
        glow: 0.95,
      });
    }
  }

  // Dynamic light pulsing from the unlocked seam gap.
  fx.light({
    name: 'seamLight',
    at: 0.06,
    dur: 1.2,
    pos: [0, 0],
    color: 'primary',
    radius: (splitDist + panelW) * 1.9,
    intensity: keys([0, 0], [0.14, (calm ? 1.0 : 1.9) * seamGlow], [0.7, 1.0 * seamGlow], [1, 0]),
  });

  // Tactile camera feel: crisp unseal tick + heavier latch thud at the far stops.
  if (!calm) {
    fx.feel({ at: splitStart, shake: 0.12 });
    fx.feel({ at: stopAt, shake: Math.min(0.45, 0.16 * weight), hitstop: 28, zoom: 0.015 });
  }

  // Audio feedback: swipe across seam, clasp release, weighted rail slide, and brass stop lock.
  fx.sound('whoosh', { at: 0.03, pitch: 1.28, volume: 0.7 });
  fx.sound('pop', { at: splitStart, pitch: 1.12, volume: 0.65 });
  fx.sound('sweep', { at: splitStart + 0.04, pitch: clamp01(0.85 / Math.sqrt(weight)) * 0.9 + 0.35, volume: 0.72 });
  fx.sound('heavy', { at: stopAt, pitch: clamp01(0.9 / Math.sqrt(weight)) * 0.8 + 0.4, volume: 0.82 });
  fx.sound('coin', { at: stopAt + 0.02, pitch: 1.18, volume: 0.55 });
}

export default defineEffect({
  id: 'ui.swipe-lock-panels',
  title: 'Swipe lock panel split',
  kind: 'transition',
  category: 'ui',
  objects: ['track', 'panels'],
  use: 'A pair of brass-edged lock panels on a grooved track part horizontally on a swipe, shedding dust before latching at the far stops. Play it centred on the lock seam.',
  find: {
    en: ['swipe lock', 'panel split', 'unlock panels', 'sliding doors', 'brass lock', 'vault unlock', 'ui unlock', 'groove track', 'shutter split'],
    zh: ['滑动解锁', '面板分开', '黄铜闸门', '滑轨解锁', '界面解锁', '对开面板'],
  },
  events: ['ui.confirm', 'chest.open'],
  timing: 'once',
  duration: DUR,
  extent: 3.1,
  extentMax: 4.85,
  center: [0, 0],
  elemental: true,
  source: 'swipe-lock-panels/brass-sluice-panel-split',
  params: {
    splitDistance: { default: 1.15, min: 0.55, max: 1.85, about: 'How far each brass-edged panel half slides outward along the grooved track, in units.' },
    panelWeight: { default: 1.0, min: 0.45, max: 1.9, about: 'Perceived weight of the halves: lower zips open briskly, higher slides with heavy inertia before latching.' },
    grooveDust: { default: 24, min: 0, max: 52, about: 'How many fine dust grains and puffs fall from the grooved rail edges as the halves part; 0 for none.' },
    panelHeight: { default: 1.7, min: 1.0, max: 2.5, about: 'Vertical height of the parting lock panels between the top and bottom grooved rails, in units.' },
    panelWidth: { default: 1.15, min: 0.7, max: 1.65, about: 'Width of each individual sliding panel half along the track, in units.' },
    trimWidth: { default: 0.16, min: 0.08, max: 0.3, about: 'Thickness of the brass bevel trim edging each panel and its inner seam lip, in units.' },
    seamGlow: { default: 1.0, min: 0.35, max: 1.8, about: 'Brightness and reach of the unlock light shining along the seam and widening gap.' },
    lockSparks: { default: 18, min: 0, max: 40, about: 'How many unlock and latch sparks pop from the seam and the far track stops; 0 for none.' },
  },
  variants: {
    antiqueBrass: {
      about: 'Warm antique brass vault panels: burnished gold trim, dark bronze faces, heavy inertia and thick groove dust.',
      colors: ['#f2c14e', '#6e4526', '#d99b52'],
      params: { panelWeight: 1.65, grooveDust: 44, trimWidth: 0.24 },
      speed: 0.88,
    },
    cyberGlass: {
      about: 'Clean holographic security panels with no dust: crisp cyan-indigo slides, rapid snap and bright unlock seam.',
      colors: ['#3ef4ff', '#28368a', '#b56bff'],
      params: { panelWeight: 0.55, seamGlow: 1.6, lockSparks: 32, splitDistance: 1.6 },
      parts: { grooveDust: { off: true } },
    },
    holoShutters: {
      about: 'Holographic shutters glide shut from the far stops to seal a display seam, glowing cyan and magenta with no dust.',
      colors: ['#7af7ff', '#1d2478', '#ff6ae0'],
      params: {
        splitDistance: 1.45, panelWeight: 0.85, panelHeight: 1.65, panelWidth: 1.2,
        trimWidth: 0.1, seamGlow: 1.7, grooveDust: 0, lockSparks: 26,
      },
      parts: { grooveDust: { off: true } },
      reverse: true,
      speed: 0.9,
    },
    heavyVault: {
      about: 'A massive industrial vault bulkhead: tall wide panels that grind far apart with strong latch shake.',
      params: { panelHeight: 2.3, panelWidth: 1.5, splitDistance: 1.7, panelWeight: 1.8, lockSparks: 34 },
      shake: 1.6,
    },
    compactLatch: {
      about: 'A compact quick-release clasp for small UI cards: light, brisk split with crisp lock sparks.',
      scale: 0.68,
      params: { panelWeight: 0.5, splitDistance: 0.8, grooveDust: 10, lockSparks: 24 },
      speed: 1.2,
    },
    redLatchBlink: {
      about: 'A compact mechanical lock blinks red at the seam and again as the two catches snap into place.',
      colors: ['#b40916', '#25303e', '#ff1a0c'],
      params: {
        splitDistance: 0.55, panelWidth: 1.05, panelHeight: 1.7, panelWeight: 0.7,
        trimWidth: 0.13, seamGlow: 1.75, grooveDust: 0, lockSparks: 16,
      },
      parts: { swipe: { off: true }, stopLocks: { size: 1.35 } },
      speed: 1.85,
    },
    mirrorSplit: {
      about: 'Polished mirror-steel panels glide apart and split a bright reflected gleam cleanly down the seam.',
      colors: ['#e2f1ff', '#516b84', '#ffffff'],
      params: {
        splitDistance: 1.55, panelWeight: 0.75, panelHeight: 1.75, panelWidth: 1.15,
        trimWidth: 0.22, seamGlow: 1.65, grooveDust: 0, lockSparks: 12,
      },
      parts: { grooveDust: { off: true } },
      speed: 0.92,
      glow: 1.2,
    },
  },
  build(fx) {
    swipeLockPanels(fx, false);
  },
  reduced(fx) {
    swipeLockPanels(fx, true);
  },
});
