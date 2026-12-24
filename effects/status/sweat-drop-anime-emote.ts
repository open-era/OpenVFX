import { clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { animeSweatDrop } from '../../shapes/status-sweat-drop-anime-emote.ts';

type Param =
  | 'dropSize'
  | 'slideSpeed'
  | 'beadGloss'
  | 'slideDrop'
  | 'wobble'
  | 'splashDrops'
  | 'emoteTicks'
  | 'glints';

/**
 * Chibi cheek sweat drop slide. `calm` is the reduced-motion version: the glossy drop still forms, glides down into a
 * tear shape and splits into a tidy splash, with gentle wobble, softer droplets and no shake.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const S = fx.p.dropSize;
  const speed = fx.p.slideSpeed;
  const gloss = fx.p.beadGloss;
  const dropDist = fx.p.slideDrop;
  const wobbleAmp = calm ? fx.p.wobble * 0.25 : fx.p.wobble;
  const tickScale = fx.p.emoteTicks;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);

  // When a game recolours one part on its own, paint its hot highlight with `primary` so a single colour given to
  // that part never washes out to white (or dark ink on a light backdrop).
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  // Timing beats inside duration (1.05 s):
  //   0 .. holdEnd : round bead pops in at the temple and wobbles once in place
  //   holdEnd .. splitAt : bead slides down the cheek, stretching into a pointed anime teardrop
  //   splitAt .. 1.05 s : teardrop squashes, pinches away cleanly and splits with a crisp tiny splash
  const splitAt = Math.min(0.75, Math.max(0.42, 0.65 / speed));
  const holdFrac = 0.4;
  const holdEnd = splitAt * holdFrac;
  const topY = 0.56 * dropDist;
  const botY = topY - dropDist;

  // Vertical slide path as a function of drop layer time u in 0..1.
  const dropY = (u: number): number => {
    if (u <= holdFrac) {
      const w = u / holdFrac;
      return topY + (calm ? 0 : 0.045 * S * Math.sin(w * Math.PI * 2));
    }
    const s = clamp01((u - holdFrac) / (1 - holdFrac));
    return topY - dropDist * ease.in(s);
  };

  // ---- 1. Glistening wet cheek trail (drawn BEHIND the sliding drop, stretching visibly above its pointed tip).
  const trailAt = Math.max(0.18, holdEnd - 0.03);
  const trailDur = splitAt - trailAt + 0.16;
  const trailW = (0.25 + 0.16 * S) * (0.8 + 0.2 * Math.min(gloss, 1.5));
  fx.ribbon({
    name: 'wetTrail',
    at: trailAt,
    dur: trailDur,
    path: (s, u) => {
      const slide = clamp01((u * trailDur) / Math.max(splitAt - trailAt, 0.08));
      const headY = topY - dropDist * ease.in(slide);
      const tailTop = topY + 0.36 * S;
      const y = tailTop + (headY - tailTop) * s;
      const sway = calm ? 0 : Math.sin(s * Math.PI * 2) * 0.025 * S;
      return [sway, y];
    },
    head: keys([0, 0.12], [0.68, 1], [1, 1]),
    tail: keys([0, 0], [0.46, 0], [0.92, 1], [1, 1]),
    width: keys([0, trailW * 0.45], [0.22, trailW], [0.68, trailW * 0.76], [0.9, 0]),
    taper: (s) => Math.sin(s * Math.PI * 0.92) * (0.45 + 0.55 * s),
    color: own('wetTrail') ? ['primary', 'secondary'] : ['accent', 'accent', hot('wetTrail')],
    alpha: flat ? 1 : fall(0.68),
    glow: soft ? 0.78 : 0,
    segments: 20,
  });

  // Soft glossy sheen halo behind the drop on soft-edged themes.
  const dropQuad = S * 1.18 * k;
  if (soft) {
    fx.shape(glow, {
      name: 'sweatDrop',
      dur: splitAt,
      pos: (u) => [-0.08 * S, dropY(u) + 0.05 * S],
      size: [dropQuad * 0.95, dropQuad * 1.15],
      color: 'accent',
      color2: hot('sweatDrop'),
      alpha: keys([0, 0], [0.16, 0.26 + 0.14 * Math.min(gloss, 1.5)], [0.85, 0.22], [1, 0]),
      glow: 0.9,
      p: { power: 2.0 },
    });
  }

  // ---- 2. Main glossy anime sweat drop: pop-in -> nervous jelly wobble -> elongated cheek slide -> pinch split.
  const dropScale = (u: number): number => {
    if (u < 0.14) return 0.28 + 0.72 * ease.outBack(u / 0.14);
    if (u > 0.9) return Math.max(0, 1 - ease.in((u - 0.9) / 0.1));
    return 1;
  };
  const dropWobble = (u: number): number => {
    if (u < 0.08) return 0.16 * wobbleAmp * (1 - u / 0.08);
    if (u < holdFrac) {
      const w = (u - 0.08) / (holdFrac - 0.08);
      return 0.21 * wobbleAmp * Math.sin(w * Math.PI * 2.5) * (1 - 0.32 * w);
    }
    // Expressive pre-split squash right as it hits the bottom of the cheek slide.
    if (u > 0.84) {
      const sq = clamp01((u - 0.84) / 0.16);
      return 0.28 * Math.sin(sq * Math.PI);
    }
    return -0.07 * clamp01((u - holdFrac) / (0.84 - holdFrac));
  };
  const dropStretch = (u: number): number => {
    if (u <= holdFrac) return 0.06 + 0.12 * (u / holdFrac);
    const s = clamp01((u - holdFrac) / (0.88 - holdFrac));
    return 0.18 + 0.92 * ease.out(s);
  };

  fx.shape(animeSweatDrop, {
    name: 'sweatDrop',
    dur: splitAt,
    pos: (u) => [0, dropY(u)],
    size: (u) => dropQuad * dropScale(u),
    color: 'primary',
    color2: 'secondary',
    color3: hot('sweatDrop'),
    alpha: flat ? 1 : keys([0, 0.72], [0.08, 1], [0.92, 1], [1, 0]),
    glow: soft ? 0.48 : 0,
    p: {
      radius: 0.45,
      stretch: dropStretch,
      wobble: dropWobble,
      gloss,
      bloom: soft ? 0.4 + 0.28 * gloss : 0,
    },
  });

  // ---- 3. Comic anime reaction ticks: three snappy accent pop lines beside the temple as the bead forms.
  const tickAngles = [0.64, 0.04, -0.5];
  const tickDur = Math.min(0.46, holdEnd + 0.22);
  const tickInner = 0.56 * S;
  const tickLen = (0.58 + 0.22 * S) * tickScale;
  const tickW = (0.145 + 0.055 * S) * (0.75 + 0.25 * tickScale);

  tickAngles.forEach((ang, idx) => {
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const side = idx === 1 ? 1.05 : 0.92;
    fx.ribbon({
      name: 'emoteTicks',
      at: 0.02 + idx * 0.018,
      dur: tickDur,
      path: (s, u) => {
        const push = (calm ? 0.08 : 0.22) * tickScale * ease.outCubic(u);
        const r = tickInner + push + s * tickLen * side;
        return [ca * r, topY + sa * r];
      },
      head: ramp(0.1, 1, ease.outQuint),
      tail: keys([0, 0], [0.3, 0], [0.86, 1], [1, 1]),
      width: keys([0, tickW * 0.35], [0.2, tickW], [0.58, tickW * 0.82], [0.84, 0]),
      taper: (s) => Math.sin(s * Math.PI * 0.9) * (0.45 + 0.55 * s),
      color: own('emoteTicks') ? ['primary', 'secondary'] : ['accent', 'accent', hot('emoteTicks')],
      alpha: flat ? 1 : fall(0.72),
      glow: soft ? 0.85 : 0,
      segments: 12,
    });
  });

  // ---- 4. Tiny split splash ring: crisp compact pop ring opening right as the teardrop splits at the cheek bottom.
  const splashAt = Math.max(0.38, splitAt + 0.005);
  const splashDur = Math.min(0.24, 1.02 - splashAt);
  const ringR = (0.38 + 0.38 * S) * k;

  if (flat) {
    fx.shape(solidRing, {
      name: 'splashRing',
      at: splashAt,
      dur: splashDur,
      pos: [0, botY],
      size: ringR,
      color: 'accent',
      color2: 'accent',
      glow: 0,
      p: {
        radius: ramp(0.18, 0.92, ease.outCubic),
        width: keys([0, 0.22], [0.28, 0.18], [0.88, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'splashRing',
      at: splashAt,
      dur: splashDur,
      pos: [0, botY],
      size: ringR * 1.15,
      color: 'accent',
      color2: hot('splashRing'),
      alpha: fall(0.18, ease.out),
      glow: 0.85,
      p: {
        radius: ramp(0.18 / 1.15, 0.9 / 1.15, ease.outCubic),
        width: ramp(0.16 / 1.15, 0.025 / 1.15, ease.out),
        bloom: 0.72,
      },
    });
  }

  // ---- 5. Tiny splashing droplets: popping outward in a lively split fan and falling cleanly under real gravity.
  const dropCount = Math.max(4, Math.round(fx.p.splashDrops * fx.intensity));
  const sparkCount = Math.max(3, Math.round(fx.p.splashDrops * 0.7 * fx.intensity));
  const splashLifeMax = Math.max(0.24, Math.min(0.34, 1.03 - splashAt - 0.03));
  const splashLifeMin = splashLifeMax * 0.62;
  const splashSpeed = (calm ? 2.1 : 3.8) * (0.75 + 0.35 * S);

  // Cute round comic droplets arching outward and dropping under gravity.
  fx.sprites({
    name: 'splashDrops',
    sprite: 'drop',
    at: splashAt,
    count: dropCount,
    emit: 0.025,
    life: [splashLifeMin, splashLifeMax],
    from: { shape: 'disc', r: 0.16 * S, at: [0, botY] },
    dir: Math.PI / 2,
    spread: 2.7,
    speed: [splashSpeed * 0.58, splashSpeed * 1.18],
    gravity: calm ? 6.8 : 13.0,
    drag: 2.0,
    size: [0.08 * (0.75 + 0.35 * S), 0.132 * (0.75 + 0.35 * S)],
    aspect: [1.15, 1.65],
    rot: 'velocity',
    sizeOver: keys([0, 0.7], [0.16, 1], [0.74, 0.82], [1, 0]),
    alphaOver: flat ? undefined : fade(0.06, 0.28),
    color: own('splashDrops') ? ['primary', 'secondary'] : ['primary', 'secondary'],
    glow: soft ? 0.62 : 0,
  });

  // Crisp glossy spray streaks bursting outward with the split splash.
  fx.sprites({
    name: 'splashDrops',
    sprite: 'spark',
    at: splashAt,
    count: sparkCount,
    emit: 0.02,
    life: [splashLifeMin * 0.85, splashLifeMax * 0.92],
    from: { shape: 'ring', r: 0.18 * S, at: [0, botY] },
    dir: Math.PI / 2,
    spread: 3.2,
    speed: [splashSpeed * 0.72, splashSpeed * 1.38],
    gravity: calm ? 5.2 : 10.2,
    drag: 2.5,
    size: [0.062, 0.098],
    aspect: pix ? [1.2, 1.7] : [2.1, 3.5],
    rot: 'velocity',
    sizeOver: keys([0, 0.55], [0.18, 1], [0.74, 0.76], [1, 0]),
    alphaOver: flat ? undefined : fade(0.05, 0.3),
    color: own('splashDrops') ? ['primary', 'secondary'] : ['accent', 'accent', hot('splashDrops')],
    glow: soft ? 0.92 : 0,
  });

  // ---- 6. Gloss glints: tiny anime star sparkles twinkling off the bead and splash.
  if (fx.p.glints >= 1) {
    const glintCount = Math.max(1, Math.round(fx.p.glints * fx.intensity));
    const beadGlints = Math.max(1, Math.round(glintCount * 0.5));
    const splashGlints = Math.max(1, glintCount - beadGlints);
    const glintSize = soft ? ([0.095, 0.16] as const) : ([0.068, 0.115] as const);

    fx.sprites({
      name: 'glossGlints',
      sprite: 'flare',
      at: 0.05,
      count: beadGlints,
      emit: Math.max(0.12, holdEnd),
      life: [0.22, 0.36],
      from: { shape: 'disc', r: 0.45 * S, at: [-0.14 * S, topY + 0.06 * S] },
      dir: Math.PI * 0.65,
      spread: 1.6,
      speed: [0.3, 0.8],
      gravity: 2.2,
      drag: 2.4,
      size: [glintSize[0] * (0.75 + 0.25 * gloss), glintSize[1] * (0.75 + 0.25 * gloss)],
      sizeOver: keys([0, 0.2], [0.28, 1], [0.72, 0.78], [1, 0]),
      alphaOver: flat ? undefined : fade(0.12, 0.3),
      color: own('glossGlints') ? ['primary', 'secondary'] : ['core', 'accent'],
      glow: soft ? 1 : 0.4,
    });

    fx.sprites({
      name: 'glossGlints',
      sprite: 'flare',
      at: splashAt,
      count: splashGlints,
      emit: 0.04,
      life: [splashLifeMin, splashLifeMax],
      from: { shape: 'ring', r: 0.3 * S, at: [0, botY] },
      dir: Math.PI / 2,
      spread: 2.8,
      speed: [0.65, 1.6],
      gravity: 3.6,
      drag: 2.4,
      size: [glintSize[0] * (0.75 + 0.25 * gloss), glintSize[1] * (0.75 + 0.25 * gloss)],
      sizeOver: keys([0, 0.2], [0.25, 1], [0.72, 0.78], [1, 0]),
      alphaOver: flat ? undefined : fade(0.1, 0.3),
      color: own('glossGlints') ? ['primary', 'secondary'] : ['core', 'accent'],
      glow: soft ? 1 : 0.4,
    });
  }

  // ---- 7. Subtle glossy bounce light and crisp anime pop/slide/splash audio.
  fx.light({
    name: 'softLight',
    dur: splitAt + 0.22,
    pos: [0, (topY + botY) * 0.5],
    color: 'primary',
    intensity: keys([0, 0], [0.14, 0.85], [0.78, 1.15], [1, 0]),
    radius: (2.2 + S) * k,
  });

  fx.feel(calm ? { hitstop: 0 } : { shake: 0.06 });
  fx.sound('pop', { volume: 0.6 });
  fx.sound('whoosh', { at: holdEnd, volume: 0.38 });
  fx.sound('sparkle', { at: splashAt, volume: 0.52 });
}

export default defineEffect({
  id: 'status.sweat-drop-anime-emote',
  title: 'Sweat Drop Anime Emote',
  category: 'status',
  kind: 'drops',
  objects: [],
  use: 'A cartoon character feels awkward, nervous or flustered: a glossy sweat drop pops in at the temple, wobbles, slides down the cheek into a tear shape and splits in a tiny splash. Place beside the head.',
  find: {
    en: ['sweat drop', 'anime emote', 'cartoon sweat', 'nervous reaction', 'awkward emote', 'chibi sweat', 'flustered', 'teardrop emote'],
    zh: ['流汗表情', '动漫汗滴', '尴尬', '冷汗', '卡通表情', '滑落汗珠'],
  },
  events: ['hit.miss', 'enemy.lost', 'ui.error'],
  timing: 'once',
  duration: 1.05,
  extent: 1.6,
  center: [0.12, 0.02],
  extentMax: 3.1,
  elemental: true,
  source: 'sweat-drop-anime-emote/sweat-drop-chibi-cheek-slide',
  params: {
    dropSize: {
      default: 0.72,
      min: 0.4,
      max: 1.2,
      about: 'Size of the glossy sweat drop bead in units; 0.72 suits a small cartoon head.',
    },
    slideSpeed: {
      default: 1.0,
      min: 0.58,
      max: 1.6,
      about: 'How briskly the drop slides down the cheek before splitting into a tiny splash.',
    },
    beadGloss: {
      default: 1.0,
      min: 0.25,
      max: 1.8,
      about: 'Size and brightness of the curved specular gloss highlight and rim sheen on the bead.',
    },
    slideDrop: {
      default: 1.35,
      min: 0.7,
      max: 2.15,
      about: 'Vertical distance the sweat drop slides down the cheek, in units.',
    },
    wobble: {
      default: 1.0,
      min: 0.2,
      max: 2.0,
      about: 'Jelly squash-and-stretch wobble amplitude while the drop quivers in place at the temple.',
    },
    splashDrops: {
      default: 12,
      min: 4,
      max: 28,
      about: 'How many tiny droplets burst outward when the sweat drop splits at the bottom of the slide.',
    },
    emoteTicks: {
      default: 1.0,
      min: 0.4,
      max: 1.75,
      about: 'Length and boldness of the three comic reaction lines popping beside the temple.',
    },
    glints: {
      default: 5,
      min: 0,
      max: 14,
      about: 'Sparkle glints twinkling off the glossy bead and splash; 0 for none.',
    },
  },
  variants: {
    classicBlue: {
      about: 'A crisp sky-blue cartoon sweat drop with bright cyan gloss, lively wobble and a clean splash.',
      colors: ['#4ec8ff', '#1b6fc9', '#b8f3ff'],
      params: { dropSize: 0.82, beadGloss: 1.45, wobble: 1.35 },
    },
    panicGiant: {
      about: 'An oversized comedy panic sweat drop sliding fast with dramatic jelly wobble, bold reaction ticks and a huge splash.',
      colors: ['#63d2ff', '#2458b8', '#ffeb6b'],
      scale: 1.15,
      speed: 1.18,
      params: { dropSize: 1.0, wobble: 1.65, emoteTicks: 1.55, splashDrops: 24 },
    },
    tinyAwkward: {
      about: 'A small, slow, sheepish drop gliding quietly down with a gentle splash and no comic reaction ticks.',
      colors: ['#8ad8ff', '#4d8ec9', '#e0f7ff'],
      speed: 0.76,
      params: { dropSize: 0.46, slideDrop: 0.9, splashDrops: 5, glints: 2 },
      parts: { emoteTicks: { off: true } },
    },
    hotFluster: {
      about: 'A rosy-pink flustered bead sliding swiftly with bright golden glints and a shimmering trail.',
      colors: ['#ff7aa8', '#c43b72', '#ffe066'],
      speed: 1.22,
      params: { beadGloss: 1.55, slideSpeed: 1.38, glints: 12 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
