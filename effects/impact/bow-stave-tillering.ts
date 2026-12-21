import { bump, clamp01, defineEffect, ease, fall, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { burst, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { billetCradle, billetSplit, billetWedge } from '../../shapes/impact-bow-stave-tillering.ts';

type Param = 'splitSpeed' | 'grainGlint' | 'chipCount' | 'billetLength' | 'splitGap' | 'chipThrow' | 'dust';

/**
 * Shared builder for the osage billet split. `calm` is the reduced-motion version: no harsh impact flash or camera
 * shake, a smoother cleave open along the grain, and fewer, gentler splinters settling onto the bench.
 */
function buildBilletSplit(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const { splitSpeed, grainGlint, chipCount, billetLength, splitGap, chipThrow, dust } = fx.p as Record<Param, number>;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const halfLen = billetLength * 0.5;
  // How long the dry crack takes to run from the wedged end to the far tip.
  const crackDur = clamp01(0.24 / splitSpeed) * 0.58 + 0.08;
  const breakAt = 0.04 + crackDur * 0.84;
  // Deterministic wavy grain line matching the billet shader so crack & glints ride the cleaved faces.
  const grainSeed = fx.rand.next();
  const grainY = (xNorm: number): number =>
    (0.026 * Math.sin(xNorm * 5.0 + grainSeed * 6.28318) + 0.013 * Math.sin(xNorm * 11.2 - grainSeed * 9.7)) * 0.65;

  // Shared vertical framing for the billet and cradle so the lower half rests snugly in the twin cradle notches.
  const halfH = Math.max(0.86, splitGap * 0.88 + 0.48);
  const gapUv = Math.min(0.46, (splitGap * 0.44) / halfH);
  const billetBottomRest = -(0.34 * 1.01) * halfH * k;

  // 1. Twin notched workshop cradle blocks resting on the bench directly beneath the billet.
  const cradleDur = calm ? 0.68 : 0.64;
  const cradleHalfH = 0.62 * k;
  // In billetCradle uv, the notch seat is around uv.y = -0.02; align it directly under the billet's lower edge.
  const cradleY = billetBottomRest - splitGap * 0.14 * k;
  const surface = halfH * k * 0.25;
  const bench = { space: 'ground' } as const;
  fx.shape(billetCradle, {
    ...bench,
    name: 'cradle',
    at: 0,
    dur: cradleDur,
    pos: (u) => {
      // Subtle downward bench recoil right when the mallet strikes the wedge.
      const recoil = calm ? 0 : -0.05 * k * Math.sin(clamp01(u / 0.16) * Math.PI);
      return [0, cradleY + recoil, surface * 0.18];
    },
    size: [halfLen * 1.02 * k, cradleHalfH],
    color: 'secondary',
    color2: 'primary',
    color3: own('cradle') ? 'primary' : 'accent',
    alpha: flat ? 1 : keys([0, 1], [0.76, 1], [1, 0]),
    glow: soft ? 0.28 : 0,
    p: {
      span: 0.56,
      rise: keys([0, 1], [0.68, 1], [0.92, 0], [1, 0]),
    },
  });

  // 2. The splitting billet: two seasoned stave halves resting on the cradle that cleave open from -x to +x.
  const billetDur = calm ? 0.74 : 0.70;
  const splitEndU = Math.min(0.66, (0.04 + crackDur) / billetDur);
  const opening = (u: number) => ease.outCubic(clamp01((u - 0.03) / Math.max(0.12, splitEndU - 0.03)));
  const faceHeight = (side: number, seconds: number) =>
    surface + (side > 0 ? 0.46 : -0.15) * gapUv * halfH * k * opening(seconds / billetDur);
  for (const side of [-1, 1]) {
    fx.shape(billetSplit, {
      ...bench, pos: u => [0, 0, faceHeight(side, u * billetDur)], name: 'billet',
      at: 0,
      dur: billetDur,
      size: [halfLen * 1.15 * k, halfH * k],
      color: 'primary',
      color2: 'secondary',
      color3: own('billet') ? 'primary' : 'accent',
      // Keep flat ink opaque while the halves shrink to zero.
      alpha: flat ? 1 : keys([0, 1], [0.76, 1], [1, 0]),
      glow: soft ? 0.55 : 0,
      p: {
        side, phase: grainSeed, progress: opening,
        gap: gapUv,
        halfThick: keys([0, 0.34], [0.66, 0.34], [0.92, 0], [1, 0]),
        glint: 0.35 + 0.55 * grainGlint,
        grain: 1.0,
        seamGlow: soft ? 0.55 + 0.35 * grainGlint : 0,
      },
    });
  }

  // 3. The iron wedge tapped into the left end (-x), with a sharp mallet tap burst right at impact.
  const wedgeStartX = -halfLen * 1.15 * k;
  const wedgeDrivenX = -halfLen * 0.76 * k;
  const wedgeCleftY = splitGap * 0.16 * k;
  const wedgeDur = calm ? 0.54 : 0.5;
  fx.shape(billetWedge, {
    ...bench, name: 'wedge',
    at: 0,
    dur: wedgeDur,
    pos: (u) => {
      const t = ease.outCubic(clamp01(u / 0.26));
      return [lerp(wedgeStartX, wedgeDrivenX, t), lerp(0, wedgeCleftY, t), surface * (1.42 - 0.36 * t)];
    },
    size: [
      keys([0, 0.58 * k], [0.68, 0.58 * k], [0.92, 0], [1, 0]),
      keys([0, 0.43 * k], [0.68, 0.43 * k], [0.92, 0], [1, 0]),
    ],
    color: 'primary',
    color2: 'secondary',
    color3: hot('wedge'),
    alpha: flat ? 1 : keys([0, 1], [0.76, 1], [1, 0]),
    glow: soft ? 0.65 : 0,
    p: { butt: 0.44, tip: 0.06, gleam: 0.5 + 0.35 * grainGlint },
  });

  if (!calm) {
    fx.shape(burst, {
      ...bench, name: 'wedge',
      at: 0,
      dur: 0.14,
      pos: [wedgeStartX - 0.16 * k, 0, surface * 1.42],
      size: flat ? keys([0, 0.24 * k], [0.32, 0.62 * k], [0.94, 0], [1, 0]) : ramp(0.22 * k, 0.62 * k, ease.outExpo),
      rot: fx.rand.angle(),
      color: 'accent',
      color2: hot('wedge'),
      alpha: flat ? 1 : fall(0.35),
      glow: 0.9,
      p: { spikes: 7, sharp: 2.1, inner: ramp(0.32, 0.1), jitter: 0.45 },
    });
  }

  // 4. The long dry crack ripping along the wood grain from wedge to tip, plus a crisp snap ring at breakthrough.
  const crackRibbonDur = Math.min(0.58, crackDur + 0.2);
  const crackHead = ramp(0, 1, ease.outCubic);
  const crackTail = keys([0, 0], [0.32, 0], [1, 1]);
  const crackPath = (s: number, u: number): [number, number, number] => {
    const xNorm = lerp(-0.88, 0.94, s);
    const lift = splitGap * 0.16 * ease.outCubic(clamp01(u * 1.4));
    return [xNorm * halfLen * 1.04 * k, (grainY(xNorm) + lift) * k, surface * (1 - 0.48 * Math.sin(Math.PI * s))];
  };
  fx.ribbon({ ...bench,
    name: 'crack',
    at: 0.02,
    dur: crackRibbonDur,
    path: crackPath,
    head: crackHead,
    tail: crackTail,
    width: keys([0, 0.15 * k], [0.48, 0.12 * k], [0.9, 0], [1, 0]),
    taper: (s) => 0.35 + 0.65 * Math.sin(s * Math.PI),
    color: own('crack') ? ['secondary', 'primary', 'primary'] : ['secondary', 'accent', 'core'],
    alpha: flat ? 1 : fall(0.75),
    glow: 0.9,
    segments: 24,
  });

  // Dry snap ring at the far tip when the crack breaks through the end grain.
  fx.shape(flat ? solidRing : ring, {
    name: 'crack',
    at: breakAt,
    dur: calm ? 0.24 : 0.2,
    ...bench, pos: [halfLen * 0.96 * k, splitGap * 0.16 * k, surface],
    size: (0.48 + 0.2 * splitGap) * k,
    color: own('crack') ? 'primary' : 'accent',
    color2: hot('crack'),
    alpha: flat ? 1 : fall(0.25, ease.out),
    glow: 0.78,
    p: { radius: ramp(0.2, 0.92, ease.outCubic), width: ramp(0.18, flat ? 0 : 0.02, ease.out) },
  });

  fx.light({
    name: 'crack',
    at: 0.01,
    dur: Math.min(0.4, crackDur + 0.15),
    color: 'accent',
    intensity: calm ? keys([0, 0], [0.25, 0.9], [1, 0]) : keys([0, 0], [0.1, 1.5], [0.65, 0.8], [1, 0]),
    radius: (2.4 + halfLen * 0.9) * k,
  });

  // 5. Grain glint: lustrous sheen ribbons riding both newly exposed inner stave faces + twinkling dry-grain flares.
  const glintDur = Math.min(0.62, crackDur + 0.25);
  const glintW = (0.05 + 0.06 * grainGlint) * k;
  const glintHead = ramp(0, 1, ease.outCubic);
  const glintTail = keys([0, 0], [0.4, 0], [1, 1]);
  const facePath = (side: number) => (s: number, u: number): [number, number, number] => {
    const xNorm = lerp(-0.84, 0.88, s);
    const openProgress = ease.outCubic(clamp01((u * glintDur) / Math.max(0.12, crackDur)));
    const mouth = 0.72 + 0.28 * clamp01(-xNorm);
    const openBase = gapUv * halfH * openProgress * mouth;
    const sep = side > 0 ? 0.07 + openBase * 1.28 : -(0.07 + openBase * 0.42);
    return [xNorm * halfLen * k, (grainY(xNorm) + sep) * k, faceHeight(side, 0.05 + u * glintDur)];
  };
  for (const side of [1, -1]) {
    fx.ribbon({ ...bench,
      name: 'grainGlint',
      at: 0.05,
      dur: glintDur,
      path: facePath(side),
      head: glintHead,
      tail: glintTail,
      width: keys([0, 0], [0.22, glintW], [0.7, glintW * 0.82], [0.92, 0], [1, 0]),
      taper: (s) => 0.4 + 0.6 * Math.sin(s * Math.PI),
      color: own('grainGlint') ? ['primary', 'primary', 'secondary'] : ['primary', 'accent', 'core'],
      alpha: flat ? 1 : fall(0.72),
      glow: soft ? Math.min(1, 0.55 + 0.3 * grainGlint) : 0.35,
      segments: 20,
    });
  }

  const flareCount = Math.max(2, Math.round((2 + 4 * grainGlint) * (calm ? 0.6 : 1)));
  const flareScale = (0.68 + 0.48 * grainGlint) * (soft ? 1.35 : 0.95) * k;
  fx.sprites({ ...bench, depthOffset: p => faceHeight(p.r[3]! - 0.5, 0.07 + p.age),
    name: 'grainGlint',
    sprite: 'flare',
    at: 0.07,
    emit: Math.min(0.26, crackDur),
    count: flareCount * fx.intensity,
    life: [0.16, 0.28],
    from: { shape: 'line', from: [-halfLen * 0.75 * k, wedgeCleftY], to: [halfLen * 0.82 * k, wedgeCleftY] },
    dir: Math.PI / 2,
    spread: Math.PI * 2,
    speed: [0.35, 1.0],
    drag: 3.2,
    size: [0.065 * flareScale, 0.115 * flareScale],
    sizeOver: keys([0, 0.2], [0.25, 1], [0.65, 0.75], [1, 0]),
    color: own('grainGlint') ? ['primary', 'secondary'] : [hot('grainGlint'), 'accent', 'primary'],
    glow: soft ? 0.95 : 0.45,
  });

  // 6. Pale splinters and wood chips flicking off both ends and arcing cleanly down onto the bench under gravity.
  const totalChips = Math.max(2, Math.round(chipCount * (calm ? 0.55 : 1)));
  const wedgeChips = Math.max(1, Math.round(totalChips * 0.46));
  const tipChips = Math.max(1, Math.round(totalChips * 0.42));
  const seamChips = Math.max(1, totalChips - wedgeChips - tipChips);
  const throwSpeed = chipThrow * (calm ? 0.55 : 1) * k;
  const chipHeight = (u: number, scatter: number) =>
    surface * (1 - u) + 0.12 * throwSpeed * scatter * Math.sin(Math.PI * u);
  const grav = calm ? 6.0 : 11.5;
  const chipAspect: readonly [number, number] = pixel ? [1.5, 2.2] : soft ? [2.3, 4.2] : [2.0, 3.4];

  // Wedge-end pale splinters flicking up and outward when the wedge bites.
  fx.sprites({ ...bench, depthOffset: p => chipHeight(p.u, p.r[3]!),
    name: 'splinters',
    sprite: 'shard',
    at: 0.01,
    emit: 0.04,
    count: wedgeChips * fx.intensity,
    life: [0.34, 0.54],
    from: { shape: 'disc', r: 0.15 * k, at: [-halfLen * 0.94 * k, 0.1 * k] },
    dir: Math.PI * 0.66,
    spread: 1.05,
    speed: [throwSpeed * 0.54, throwSpeed * 0.98],
    drag: 2.3,
    gravity: grav,
    size: [0.062 * k, 0.11 * k],
    aspect: chipAspect,
    rot: [0, 6.28],
    spin: calm ? [-3, 3] : [-10, 10],
    sizeOver: keys([0, 0.95], [0.68, 0.95], [0.96, 0], [1, 0]),
    alphaOver: flat ? 1 : fall(0.7),
    color: own('splinters') ? ['primary', 'secondary'] : ['accent', 'primary', 'secondary'],
    glow: soft ? 0.55 : 0,
  });

  // Far-end splinters flicking off cleanly as the crack snaps through the +x end of the billet.
  const tipMaxLife = Math.max(0.3, Math.min(0.46, 0.78 - breakAt - 0.04));
  fx.sprites({ ...bench, depthOffset: p => chipHeight(p.u, p.r[3]!),
    name: 'splinters',
    sprite: 'shard',
    at: breakAt,
    emit: 0.04,
    count: tipChips * fx.intensity,
    life: [Math.min(0.26, tipMaxLife * 0.68), tipMaxLife],
    from: { shape: 'disc', r: 0.15 * k, at: [halfLen * 0.95 * k, 0.1 * k] },
    dir: Math.PI * 0.34,
    spread: 1.1,
    speed: [throwSpeed * 0.5, throwSpeed * 0.95],
    drag: 2.4,
    gravity: grav,
    size: [0.062 * k, 0.112 * k],
    aspect: chipAspect,
    rot: [0, 6.28],
    spin: calm ? [-3, 3] : [-11, 11],
    sizeOver: keys([0, 0.95], [0.68, 0.95], [0.96, 0], [1, 0]),
    alphaOver: flat ? 1 : fall(0.7),
    color: own('splinters') ? ['primary', 'secondary'] : ['core', 'accent', 'primary'],
    glow: soft ? 0.62 : 0,
  });

  // Crisp wood slivers popping upward out of the opening grain seam.
  fx.sprites({ ...bench, depthOffset: p => chipHeight(p.u, p.r[3]!),
    name: 'splinters',
    sprite: 'spark',
    at: 0.04,
    emit: Math.min(0.22, crackDur),
    count: seamChips * fx.intensity,
    life: [0.26, 0.44],
    from: { shape: 'line', from: [-halfLen * 0.72 * k, 0.14 * k], to: [halfLen * 0.72 * k, 0.14 * k] },
    dir: Math.PI * 0.5,
    spread: 1.25,
    speed: [throwSpeed * 0.48, throwSpeed * 0.82],
    drag: 2.5,
    gravity: grav,
    size: [0.055 * k, 0.09 * k],
    aspect: pixel ? [1.35, 2.0] : [2.0, 3.5],
    sizeOver: keys([0, 0.95], [0.66, 0.85], [0.96, 0], [1, 0]),
    alphaOver: flat ? 1 : fall(0.68),
    color: own('splinters') ? ['primary', 'secondary'] : ['accent', 'primary', 'secondary'],
    glow: soft ? 0.58 : 0,
  });

  // 7. Dry sawdust puffs shaken loose around the cradle and bench beneath the split billet.
  if (dust >= 1) {
    const dustSizeScale = (k / Math.sqrt(fx.look.chunk)) * (flat ? 0.86 : 1);
    fx.sprites({ ...bench, depthOffset: p => surface * (1 - p.u + 0.35 * p.r[3]! * Math.sin(Math.PI * p.u)),
      name: 'woodDust',
      sprite: 'puff',
      at: 0.05,
      emit: Math.min(0.22, crackDur),
      count: dust * (calm ? 0.65 : 1) * fx.intensity,
      life: [0.32, 0.46],
      from: { shape: 'line', from: [-halfLen * 0.88 * k, cradleY + 0.06 * k], to: [halfLen * 0.88 * k, cradleY + 0.06 * k] },
      dir: Math.PI * 0.5,
      spread: Math.PI * 1.1,
      speed: [0.65 * k, 1.8 * k],
      drag: 3.6,
      gravity: 2.6,
      wobble: { amp: 0.05, freq: 2.2 },
      size: [0.11 * dustSizeScale, 0.2 * dustSizeScale],
      sizeOver: keys([0, 0.4], [0.35, 1.0], [0.8, 0.6], [0.98, 0], [1, 0]),
      rot: [0, 6.28],
      spin: [-1.2, 1.2],
      alpha: flat ? 1 : 0.46,
      alphaOver: flat ? 1 : bump(0.28),
      color: own('woodDust') ? ['primary', 'secondary'] : ['secondary', 'primary'],
      glow: 0.08,
    });
  }

  // Camera feel and sound cues timed to the mallet tap, the dry grain crack, and the tip snap.
  fx.feel(calm ? { at: 0.01, hitstop: 30 } : { at: 0.01, shake: 0.22, hitstop: 35, zoom: 0.025 });
  if (!calm) {
    fx.feel({ at: breakAt, shake: 0.12 });
  }
  fx.sound('hit', { at: 0, pitch: 0.95, volume: 0.9 });
  fx.sound('slash', { at: 0.04, pitch: clamp01((splitSpeed - 0.3) / 2.2) * 0.55 + 0.65, volume: 0.85 });
  fx.sound('pop', { at: breakAt, pitch: 1.22, volume: 0.65 });
}

export default defineEffect({
  id: 'impact.bow-stave-tillering',
  title: 'Bow Stave Tillering',
  category: 'impact',
  use: 'A seasoned wooden billet is set on a cradle, wedged and split open along its grain with a dry crack, flicking pale splinters onto the bench.',
  find: {
    en: ['bow stave tillering', 'osage billet split', 'wood split', 'timber crack', 'wedge cleave', 'splinters', 'break wood', 'woodworking'],
    zh: ['弓坯劈开', '劈木裂纹', '木楔劈裂', '木屑飞溅', '木材开裂', '制弓修坯'],
  },
  kind: 'trace', objects: ['billet', 'wedge', 'cradle'],
  events: ['break.wood', 'hit.heavy'],
  timing: 'once',
  duration: 0.84,
  extent: 2.45,
  // At billetLength 3.4, splitGap 1.25 and chipThrow 10.5, splinters and billet ends reach about 3.9 units.
  extentMax: 4.0,
  elemental: true,
  source: 'bow-stave-tillering/osage-billet-split-open',
  params: {
    splitSpeed: { default: 1, min: 0.45, max: 2, about: 'How fast the dry crack runs from the wedged end to the far tip; higher snaps the billet open sooner.' },
    grainGlint: { default: 1, min: 0.2, max: 2, about: 'Strength and size of the bright sheen and glints catching the freshly split inner wood grain.' },
    chipCount: { default: 14, min: 4, max: 32, about: 'How many pale wood splinters and chips flick off the billet ends and split seam.' },
    billetLength: { default: 2.45, min: 1.35, max: 3.4, about: 'Total length of the wooden billet in units from the wedged end to the far tip.' },
    splitGap: { default: 0.68, min: 0.28, max: 1.25, about: 'How wide the two stave halves pry apart as the grain cleaves open, in units.' },
    chipThrow: { default: 6.2, min: 3, max: 10.5, about: 'Launch speed of the splinters flicking off the ends in units per second; faster chips arc further before falling.' },
    dust: { default: 8, min: 0, max: 20, about: 'How many fine sawdust puffs shake loose along the opening grain; 0 for none.' },
  },
  variants: {
    seasonedOsage: {
      about: 'Rich golden-amber osage orange heartwood with a bright lustrous grain sheen and pale splinters.',
      colors: ['#e89b2d', '#7c4314', '#ffe599', '#fff8de'],
      params: { grainGlint: 1.55, splitGap: 0.78, chipCount: 16 },
    },
    heavyCleaver: {
      about: 'A heavy mallet strike that drives a long billet wide open slowly with a dense shower of chips and sawdust.',
      speed: 0.8,
      shake: 1.8,
      params: { billetLength: 2.9, splitGap: 1.1, splitSpeed: 0.65, chipCount: 28, chipThrow: 8.5, dust: 16 },
    },
    drySnap: {
      about: 'A brittle, rapid split along a short stave blank that snaps open cleanly with no sawdust.',
      speed: 1.35,
      params: { billetLength: 1.65, splitSpeed: 1.85, splitGap: 0.45, grainGlint: 1.35, chipCount: 8, dust: 0 },
    },
    charredYew: {
      about: 'A heat-darkened yew stave split with vivid glowing inner grain and energetic chips.',
      colors: ['#9b4423', '#3b241e', '#ff943d', '#ffe0a3'],
      params: { grainGlint: 1.75, splitGap: 0.86, chipThrow: 7.8, dust: 14 },
      parts: { grainGlint: { glow: 1.4 } },
    },
  },
  build(fx) {
    buildBilletSplit(fx, false);
  },
  reduced(fx) {
    buildBilletSplit(fx, true);
  },
});
