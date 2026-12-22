import { clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { pickupCrest, pickupMarker, pickupUnderline } from '../../shapes/pickup-label.ts';

type Params = 'rise' | 'rarity' | 'stack' | 'textSize' | 'underlineWidth' | 'underlineThick' | 'hold' | 'motes';

const DURATION = 1.2;
const UP = Math.PI / 2;
const RARITY_ROLES: readonly Role[] = ['primary', 'good', 'accent', 'gold'];

/**
 * Shared builder for normal and reduced-motion plays. `calm` shortens the vertical lift and skips floating motes
 * while keeping the crisp item label, growing underline, rarity crest and pickup sound.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const onLight = fx.look.backdrop === 'light';
  const { rise: rawRise, rarity, stack, textSize: textCap, underlineWidth: lineW, underlineThick: thick, hold: holdFrac, motes: rawMotes } = fx.p as Record<Params, number>;
  const tier = Math.min(3, Math.max(0, Math.round(rarity)));
  const labelRole: Role = RARITY_ROLES[tier] ?? 'primary';
  // Over a light backdrop every theme deepens core toward dark ink; keep highlights in their own vibrant roles there.
  const hotSecondary: Role = onLight ? 'secondary' : 'core';
  const hotAccent: Role = onLight ? 'accent' : 'core';

  // Stacking: consecutive pickups lift cleanly upward by one row height per slot.
  const stackY = stack * 0.56;
  const rise = rawRise * (calm ? 0.35 : 1);
  const crestDepth = 0.16 * Math.min(1.25, 0.78 + 0.25 * textCap);
  const moteSpreadZ = fx.rand.range(0.62, 0.88);
  // Phase boundaries as fractions of the 1.2 s play: smooth ease-out climb, calm hold at top, clean exit.
  const climbEnd = Math.max(0.24, Math.min(0.56, 0.72 - holdFrac));
  const holdEnd = Math.min(0.84, climbEnd + holdFrac);
  // Synchronize flat-theme shrink cutoffs so the label, underline and crest depart cleanly together.
  const flatExitEnd = Math.min(0.92, holdEnd + 0.16);

  // Straight vertical ease-out climb with a subtle settle drift during the hold so it feels alive, never frozen.
  const liftY = (tNorm: number): number => {
    const climb = ease.outCubic(clamp01(tNorm / climbEnd));
    const drift = calm ? 0 : 0.04 * clamp01((tNorm - climbEnd) / Math.max(0.08, 1 - climbEnd));
    return stackY + 0.18 + rise * climb + drift;
  };

  // ---- 1. Origin pickup marker: faceted diamond pulse lying on the ground plus a vertical lift stem in space.
  const markerDur = 0.4;
  const markerSize = (0.44 + 0.05 * tier) * Math.min(1.25, 0.74 + 0.3 * textCap);
  const stemCurve = calm ? () => 0 : keys([0, 0], [0.18, 0.56], [0.58, 0.38], [0.85, 0], [1, 0]);
  fx.shape(pickupMarker, {
    name: 'marker',
    space: 'ground',
    dur: markerDur,
    pos: [0, 0, stackY],
    size: markerSize,
    color: 'secondary',
    color2: 'accent',
    color3: hotAccent,
    glow: flat ? 0 : 0.75,
    alpha: flat ? 1 : fade(0.06, 0.32),
    p: {
      radius: ramp(0.14, 0.68, ease.outCubic),
      width: keys([0, 0.2], [0.22, 0.18], [0.74, 0.1], [0.92, 0], [1, 0]),
      stem: 0,
    },
  });
  if (!calm) {
    fx.ribbon({
      name: 'marker',
      dur: markerDur,
      segments: 8,
      path: (s, u) => [0, stackY + s * markerSize * stemCurve(u), 0],
      tail: 0,
      head: (u) => (u > 0.85 ? 0 : 1),
      width: (u) => (u > 0.85 ? 0 : markerSize * 0.11 * (1 - 0.55 * u)),
      taper: (s) => 1 - 0.55 * s,
      color: ['accent', hotAccent],
      alpha: flat ? 1 : fade(0.08, 0.3),
      glow: flat ? 0 : 0.72,
    });
  }

  // ---- 2. Soft-theme horizontal aura behind the rising label and underline (skipped on flat themes).
  if (soft) {
    fx.shape(glow, {
      name: 'glow',
      facing: 'upright',
      at: 0.02,
      dur: 1.06,
      pos: (u) => [0, liftY(u) - 0.06 * textCap, -crestDepth],
      size: [0.68 * lineW + 0.28, 0.46 * textCap + 0.24],
      color: 'secondary',
      color2: hotSecondary,
      glow: 0.85,
      alpha: (u) => 0.34 * fade(0.14, 0.32)(u),
      p: { radius: 1, power: 1.8 },
    });
  }

  // ---- 3. Growing thin underline beneath the label: upright SDF bar plus a 3D elliptical halo band encircling it.
  const lineAt = 0.04;
  const lineDur = 1.06;
  const lineGap = 0.38 * textCap + 0.07;
  const barHalfW = 0.6 * lineW;
  const barHalfH = Math.max(0.25, 0.26 * thick);
  const barThickUv = Math.min(0.36, (0.19 + 0.045 * fx.look.chunk) * (0.76 + 0.24 * thick));
  const sheenSign = fx.rand.sign();
  const haloSpin = sheenSign * fx.rand.range(0.45, 0.75);
  const lineSpan = (u: number): number => {
    if (u < 0.28) return 0.86 * ease.outCubic(u / 0.28);
    if (u < holdEnd) return 0.86;
    if (flat) {
      const exit = clamp01((u - holdEnd) / Math.max(0.06, flatExitEnd - holdEnd));
      return exit >= 0.85 ? 0 : 0.86 * (1 - ease.in(exit));
    }
    const exit = clamp01((u - holdEnd) / Math.max(0.08, 0.96 - holdEnd));
    return 0.86 * (1 - 0.35 * ease.in(exit));
  };
  const lineThick = (u: number): number => {
    if (!flat) return barThickUv;
    const exit = clamp01((u - holdEnd) / Math.max(0.06, flatExitEnd - holdEnd));
    return exit >= 0.85 ? 0 : barThickUv * (1 - 0.42 * exit);
  };
  fx.shape(pickupUnderline, {
    name: 'underline',
    facing: 'upright',
    at: lineAt,
    dur: lineDur,
    pos: (u) => [0, liftY((lineAt + u * lineDur) / DURATION) - lineGap, -0.02],
    size: [barHalfW, barHalfH],
    color: 'secondary',
    color2: hotSecondary,
    glow: flat ? 0 : 0.72,
    alpha: flat ? 1 : fade(0.08, 0.28),
    p: {
      span: lineSpan,
      thick: lineThick,
      sheen: (u) => sheenSign * (-1.35 + 2.7 * ease.inOut(clamp01((u - 0.18) / 0.44))),
      sheenAmp: (u) => (calm ? 0 : (0.55 + 0.15 * tier) * fade(0.25, 0.3)(clamp01((u - 0.15) / 0.5))),
    },
  });
  fx.ribbon({
    name: 'underline',
    at: lineAt,
    dur: lineDur,
    segments: 24,
    path: (s, u) => {
      const k = lineSpan(u) / 0.86;
      const a = s * Math.PI * 2 + (calm ? 0 : haloSpin * u);
      const rx = barHalfW * 0.9 * k;
      const rz = (0.24 + 0.08 * lineW) * k;
      return [rx * Math.cos(a), liftY((lineAt + u * lineDur) / DURATION) - lineGap, rz * Math.sin(a)];
    },
    tail: 0,
    head: 1,
    width: (u) => (lineThick(u) > 0.02 ? (0.045 + 0.015 * thick) * (0.45 + 0.55 * (lineSpan(u) / 0.86)) : 0),
    taper: () => 1,
    color: ['secondary', hotSecondary, 'secondary'],
    alpha: (u) => (flat ? 1 : 0.58 * fade(0.1, 0.3)(u)),
    glow: flat ? 0 : 0.76,
  });

  // ---- 4. Central rarity crest & flanking diamond pips: front and rear upright layers joined by a 3D crystal loop.
  const crestAt = 0.06;
  const crestDur = 1.04;
  const crestHalfH = Math.max(0.3, (0.3 + 0.028 * tier) * (0.72 + 0.28 * thick));
  const crestHalfW = Math.min(barHalfW, Math.max(0.64, 0.56 * lineW));
  const crestGemUv = Math.min(0.5, (flat ? 0.44 : 0.36) + 0.032 * tier);
  const crestGem = (u: number): number => {
    if (u < 0.22) return crestGemUv * ease.outBack(u / 0.22);
    if (u < holdEnd) return crestGemUv;
    if (flat) {
      const exit = clamp01((u - holdEnd) / Math.max(0.06, flatExitEnd - holdEnd));
      return exit >= 0.85 ? 0 : crestGemUv * (1 - ease.in(exit));
    }
    const exit = clamp01((u - holdEnd) / Math.max(0.08, 0.94 - holdEnd));
    return crestGemUv * (1 - 0.3 * ease.in(exit));
  };
  const crestSpread = (u: number): number => 0.45 + 0.55 * ease.outCubic(clamp01(u / 0.32));
  fx.shape(pickupCrest, {
    name: 'crest',
    facing: 'upright',
    at: crestAt,
    dur: crestDur,
    pos: (u) => [0, liftY((crestAt + u * crestDur) / DURATION) - lineGap, crestDepth],
    size: [crestHalfW, crestHalfH],
    color: 'accent',
    color2: hotAccent,
    color3: 'accent',
    glow: flat ? 0 : 0.82,
    alpha: flat ? 1 : fade(0.1, 0.28),
    p: { gem: crestGem, tier, spread: crestSpread },
  });
  fx.shape(pickupCrest, {
    name: 'crest',
    facing: 'upright',
    at: crestAt,
    dur: crestDur,
    pos: (u) => [0, liftY((crestAt + u * crestDur) / DURATION) - lineGap, -crestDepth],
    size: [crestHalfW * 0.92, crestHalfH * 0.92],
    color: 'secondary',
    color2: 'accent',
    color3: 'secondary',
    glow: flat ? 0 : 0.65,
    alpha: flat ? 1 : (u) => 0.72 * fade(0.1, 0.28)(u),
    p: { gem: crestGem, tier, spread: crestSpread },
  });
  fx.ribbon({
    name: 'crest',
    at: crestAt,
    dur: crestDur,
    segments: 12,
    path: (s, u) => {
      const k = crestGem(u) / Math.max(crestGemUv, 0.01);
      const a = s * Math.PI * 2;
      const diamond = Math.abs(Math.cos(a)) + Math.abs(Math.sin(a));
      const ry = crestHalfH * 0.46 * k / diamond;
      const rz = crestDepth * k / diamond;
      return [0, liftY((crestAt + u * crestDur) / DURATION) - lineGap + ry * Math.sin(a), rz * Math.cos(a)];
    },
    tail: 0,
    head: 1,
    width: (u) => (crestGem(u) > 0.04 ? 0.042 * (0.6 + 0.4 * thick) : 0),
    taper: () => 1,
    color: ['accent', hotAccent, 'accent'],
    alpha: flat ? 1 : (u) => 0.72 * fade(0.1, 0.28)(u),
    glow: flat ? 0 : 0.8,
  });

  // ---- 5. Item label text: starts slightly small, rises straight up with ease-out, holds briefly, then exits cleanly.
  const textAt = 0.02;
  const textDur = 1.12;
  const textLeast = pixel ? 0.24 : 0.18;
  const labelSize = (u: number): number => {
    const grow = 0.72 + 0.28 * ease.outCubic(clamp01(u / 0.18));
    const s = textCap * grow;
    if (!flat) return s;
    if (u <= holdEnd) return s;
    const exit = clamp01((u - holdEnd) / Math.max(0.06, flatExitEnd - holdEnd));
    const shrunk = s * (1 - ease.in(exit));
    return shrunk < Math.max(textLeast, 0.46 * s) ? 0 : shrunk;
  };
  fx.text({
    name: 'label',
    text: fx.label || '+1 Item',
    at: textAt,
    dur: textDur,
    pos: (u) => [0, liftY((textAt + u * textDur) / DURATION)],
    size: labelSize,
    color: labelRole,
    alpha: flat ? 1 : (u) => {
      if (u < 0.1) return ease.out(u / 0.1);
      if (u <= holdEnd) return 1;
      return 1 - ease.in(clamp01((u - holdEnd) / Math.max(0.08, 1 - holdEnd)));
    },
  });

  // ---- 6. Calm buoyant glint motes drifting up around the pickup label with real upward buoyancy (negative gravity).
  const moteCount = calm ? 0 : rawMotes * fx.intensity;
  if (moteCount > 0) {
    const moteSizeOver = flat
      ? keys([0, 0.42], [0.16, 1], [0.64, 0.84], [0.8, 0.52], [0.801, 0])
      : keys([0, 0.25], [0.18, 1], [0.7, 0.72], [1, 0]);
    const moteAlpha = flat ? fade(0, 0) : fade(0.12, 0.38);
    const accentCount = Math.max(1, Math.round(moteCount * 0.55));
    const secondaryCount = Math.max(0, Math.round(moteCount) - accentCount);
    const accentPaint: Role | readonly Role[] = onLight ? 'accent' : ['core', 'accent', 'accent'];
    const secondaryPaint: Role | readonly Role[] = onLight ? 'secondary' : ['core', 'secondary', 'secondary'];
    const baseScale = soft ? 1.28 : 1.15;

    fx.sprites({
      name: 'motes',
      at: 0.04,
      sprite: 'mote',
      count: accentCount,
      emit: 0.26,
      life: [0.5, 0.8],
      from: { shape: 'box', w: 0.9 * lineW, h: 0.28, at: [0, stackY + 0.22] },
      depthOffset: (p) => (p.r[3] - 0.5) * moteSpreadZ * lineW * (0.35 + 0.65 * p.u),
      dir: UP,
      spread: 0.34,
      speed: [0.65 + 0.28 * rise, 1.2 + 0.38 * rise],
      gravity: -1.05,
      drag: 1.35,
      wobble: { amp: 0.05, freq: 1.1 },
      size: [(0.06 + 0.008 * tier) * baseScale, (0.1 + 0.012 * tier) * baseScale],
      sizeOver: moteSizeOver,
      alphaOver: moteAlpha,
      color: accentPaint,
      glow: flat ? 0 : 0.85,
    });
    if (secondaryCount > 0) {
      fx.sprites({
        name: 'motes',
        at: 0.08,
        sprite: 'flare',
        count: secondaryCount,
        emit: 0.28,
        life: [0.44, 0.72],
        from: { shape: 'box', w: 0.96 * lineW, h: 0.28, at: [0, stackY + 0.32] },
        depthOffset: (p) => (p.r[3] - 0.5) * moteSpreadZ * lineW * (0.4 + 0.6 * p.u),
        dir: UP,
        spread: 0.3,
        speed: [0.55 + 0.25 * rise, 1.05 + 0.35 * rise],
        gravity: -0.95,
        drag: 1.5,
        rot: pixel ? 0 : [-0.4, 0.4],
        spin: pixel ? 0 : [-1.4, 1.4],
        size: [(0.072 + 0.01 * tier) * baseScale, (0.114 + 0.014 * tier) * baseScale],
        sizeOver: moteSizeOver,
        alphaOver: moteAlpha,
        color: secondaryPaint,
        glow: flat ? 0 : 0.8,
      });
    }
  }

  // ---- 7. Gentle local light and calm pickup chime pitched subtly by rarity.
  fx.light({
    name: 'light',
    dur: 0.95,
    pos: [0, stackY + 0.45 * rise],
    color: labelRole,
    intensity: (u) => (0.55 + 0.12 * tier) * fade(0.12, 0.45)(u),
    radius: 2.2 + 0.35 * tier,
  });

  fx.feel({ zoom: 0.012 + 0.005 * tier });
  fx.sound('sparkle', { pitch: 0.96 + 0.1 * tier, volume: 0.62 + 0.08 * tier });
}

export default defineEffect({
  id: 'text.pickup-label',
  title: 'Item name popup',
  category: 'text',
  objects: [],
  kind: 'hud',
  use: 'Names an item just picked up, such as "+1 Iron Ore" or "Silver Key"; play it at the pickup spot with the item name as text, and increment stack for rapid pickups.',
  find: {
    en: ['item name popup', 'pickup label', 'loot text', 'item collected', 'floating label', 'pickup notification', 'rarity text'],
    zh: ['拾取名称', '物品提示', '掉落文字', '拾取飘字', '道具名称', '获得物品'],
  },
  events: ['pickup.item', 'pickup.key'],
  timing: 'once',
  duration: DURATION,
  extent: 1.6,
  center: [0, 0.78],
  // At max rise (2.2) + max stack (3 -> 1.68) + drift + max textSize (0.85) + buoyant motes, highest point reaches ~5.0.
  extentMax: 4.5,
  needs: ['text'],
  params: {
    rise: { default: 1.15, min: 0.45, max: 2.2, about: 'How far straight up the item label rises from the pickup spot, in units.' },
    rarity: { default: 0, min: 0, max: 3, about: 'Item rarity tier (0 common, 1 uncommon, 2 rare, 3 legendary): picks the label colour role and crest detail.' },
    stack: { default: 0, min: 0, max: 3, about: 'Upward stacking slot for consecutive pickups; 0 starts at the pickup spot and higher values lift it in clean rows.' },
    textSize: { default: 0.6, min: 0.34, max: 0.85, about: 'Full cap height of the item name text in units.' },
    underlineWidth: { default: 1.55, min: 0.7, max: 2.4, about: 'Full width of the growing underline beneath the label, in units.' },
    underlineThick: { default: 1, min: 0.55, max: 1.9, about: 'Weight of the underline and its central crest, as a share of the usual thickness.' },
    hold: { default: 0.3, min: 0.08, max: 0.48, about: 'How long the label holds calmly at the top before fading out, as a share of its life.' },
    motes: { default: 9, min: 0, max: 18, about: 'Gentle rising glint motes drifting up around the label; 0 for none.' },
  },
  variants: {
    uncommon: {
      about: 'A fresh green uncommon item pickup with a slightly wider underline and extra rising glints.',
      colors: ['#4be37a', '#1fa868', '#c6ff8e'],
      params: { rarity: 1, underlineWidth: 1.75, motes: 12 },
    },
    rare: {
      about: 'A luminous sapphire rare item popup that rises higher and lingers longer to catch the eye.',
      colors: ['#44b6ff', '#5c5cff', '#b8f4ff'],
      params: { rarity: 2, rise: 1.5, hold: 0.42, underlineWidth: 1.95, textSize: 0.66, motes: 14 },
      pitch: 1.15,
    },
    legendary: {
      about: 'A grand golden legendary pickup label with an ornate crest, wide underline and rich shimmer.',
      colors: ['#ffd84d', '#ff8c24', '#fff2a6'],
      params: { rarity: 3, rise: 1.75, textSize: 0.74, underlineWidth: 2.2, underlineThick: 1.45, hold: 0.46, motes: 17 },
      pitch: 1.28,
      volume: 1.25,
    },
    quiet: {
      about: 'A compact, crisp common label with no motes or origin marker, for rapid looting or clean HUD popups.',
      params: { rise: 0.75, textSize: 0.48, underlineWidth: 1.1, motes: 0 },
      parts: { marker: { off: true }, glow: { off: true } },
      speed: 1.25,
      volume: 0.65,
    },
    quest: {
      about: 'A regal violet quest-item banner that rises slowly and prominently with a bold underline and deeper chime.',
      colors: ['#d16bff', '#7b35ff', '#ff94e8'],
      params: { rarity: 2, rise: 1.6, textSize: 0.68, underlineWidth: 2.05, underlineThick: 1.35, hold: 0.44, motes: 13 },
      speed: 0.82,
      pitch: 0.85,
    },
    buoyTally: {
      about: 'A calm seafoam boat tally that hovers low and long above its buoy marker with no medal crest, for counting moored boats.',
      colors: ['#62e4cf', '#1b8fa6', '#ff7a59'],
      params: { rarity: 0, rise: 0.52, hold: 0.48, textSize: 0.56, underlineWidth: 1.18, underlineThick: 0.78, motes: 2 },
      parts: { crest: { off: true } },
      speed: 0.7,
      pitch: 0.98,
      volume: 0.58,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
