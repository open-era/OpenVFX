import { clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { waypointShadow, waypointTag } from '../../shapes/ui-quest-marker-waypoint.ts';

type Param =
  | 'tagSize'
  | 'hoverHeight'
  | 'bobHeight'
  | 'bobCycles'
  | 'shadowSpread'
  | 'pulseSize'
  | 'motes'
  | 'glints';

// Two seconds: an exact whole number of frames in both 15 fps (toon) and 12 fps (pixel), so the loop never stutters.
const PERIOD = 2;
const OPEN = 0.28;
const RELEASE = 0.5;
// Extra quad room around ring shapes so their soft glow never clips the quad border.
const ROOM = 1.38;

/** Clean shrink-shut curve over the release: slight anticipatory pop, then crisp collapse to zero by e = 0.82. */
function closePop(e: number): number {
  if (e < 0.18) return 1 + 0.1 * ease.out(e / 0.18);
  const x = clamp01((e - 0.18) / 0.64);
  return 1.1 * (1 - ease.inCubic(x));
}

/** Shared builder for normal and reduced-motion (`calm` holds the tag steady at resting height without bobbing). */
function make(fx: Fx<Param>, calm: boolean): void {
  const { tagSize, hoverHeight, bobHeight, shadowSpread, pulseSize, motes, glints } = fx.p;
  const cycles = Math.max(1, Math.round(fx.p.bobCycles));
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // When a single part is recoloured on its own, paint its bright highlights in primary so that colour governs it.
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  // Seamless sine bob: 0 at u=0 and u=1, peaking at +bobHeight and dipping to -bobHeight, whole cycles per PERIOD.
  const bobOffset = (u: number): number => (calm ? 0 : Math.sin(u * TAU * cycles) * bobHeight);
  // Normalized height 0..1 (0 at lowest dip, 1 at highest climb) driving the tightening/softening flagstone shadow.
  const liftNorm = (u: number): number => (calm ? 0.5 : 0.5 + 0.5 * Math.sin(u * TAU * cycles));
  // Smooth periodic metallic sheen sweep across the pewter face.
  const sheenSweep = (u: number): number => (calm ? -0.1 : Math.sin(u * TAU * cycles - 0.6) * 0.72);
  // Gentle pendulum rock synchronized with the vertical bob velocity (zero at u=0 and u=1).
  const tagTilt = (u: number): number => (calm ? 0 : 0.055 * Math.sin(u * TAU * cycles));

  const tagQuad = tagSize * 1.24 * k;
  const shadowQuad = shadowSpread * 1.32 * k;
  const shrinkOut = { size: keys([0, 1], [0.32, 0]) };
  const closeFlat = flat ? (e: number): number => (closePop(e) < 0.2 ? 0 : closePop(e)) : closePop;

  // ---- 1. Opening intro (loop: false, dur: OPEN): tag drops softly into hoverHeight and shadow blooms to match u=0 ----
  fx.shape(waypointShadow, {
    name: 'shadow',
    loop: false,
    space: 'ground',
    dur: OPEN,
    pos: [0, 0],
    size: (u) => shadowQuad * (0.2 + 0.8 * ease.outBack(u)),
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.35 : 0.05,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: { lift: ramp(0.85, 0.5, ease.outCubic), spread: 0.72 },
  });

  fx.shape(waypointTag, {
    name: 'tag',
    loop: false,
    dur: OPEN,
    pos: (u) => [0, hoverHeight + (1 - ease.outBack(u)) * 0.45],
    size: (u) => tagQuad * (0.18 + 0.82 * ease.outBack(u)),
    rot: 0,
    color: 'primary',
    color2: hot('tag'),
    color3: 'accent',
    glow: soft ? 0.55 : 0.1,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: { sheen: ramp(-0.7, sheenSweep(0), ease.out), halo: 0.8 },
  });

  // ---- 2. Standing loop (at: OPEN, period: PERIOD): hovering pewter tag + tightening/softening flagstone shadow ----
  fx.shape(waypointShadow, {
    name: 'shadow',
    at: OPEN,
    space: 'ground',
    pos: [0, 0],
    size: shadowQuad,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.35 : 0.05,
    alpha: 1,
    p: { lift: liftNorm, spread: 0.72 },
    close: { size: closeFlat },
  });

  fx.shape(waypointTag, {
    name: 'tag',
    at: OPEN,
    pos: (u) => [0, hoverHeight + bobOffset(u)],
    size: tagQuad,
    rot: tagTilt,
    color: 'primary',
    color2: hot('tag'),
    color3: 'accent',
    glow: soft ? 0.55 : 0.1,
    alpha: 1,
    p: { sheen: sheenSweep, halo: (u) => 0.68 + 0.28 * liftNorm(u) },
    close: { size: closeFlat },
  });

  // ---- 3. Pulsing floor waypoint ripple timed to each bob cycle (optional: pulseSize 0 for none) ----
  if (pulseSize > 0) {
    const ripplePhase = (u: number): number => {
      const f = (u * cycles) % 1;
      return f;
    };
    const pQuad = pulseSize * ROOM * k;
    if (flat) {
      fx.shape(solidRing, {
        name: 'pulse',
        at: OPEN,
        space: 'ground',
        pos: [0, 0],
        size: pulseSize * k,
        color: own('pulse') ? 'primary' : 'primary',
        color2: hot('pulse'),
        glow: 0.05,
        p: {
          radius: (u) => (calm ? 0.65 : 0.28 + 0.64 * ease.outCubic(ripplePhase(u))),
          width: (u) => {
            if (calm) return 0.075 * chunk;
            const p = ripplePhase(u);
            return p < 0.12 ? (p / 0.12) * 0.08 * chunk : Math.max(0, (1 - (p - 0.12) / 0.74) * 0.08 * chunk);
          },
        },
        close: { size: closeFlat },
      });
    } else {
      fx.shape(ring, {
        name: 'pulse',
        at: OPEN,
        space: 'ground',
        pos: [0, 0],
        size: pQuad,
        color: 'primary',
        color2: hot('pulse'),
        glow: 0.85,
        alpha: (u) => {
          if (calm) return 0.45;
          const p = ripplePhase(u);
          return p < 0.14 ? (p / 0.14) * 0.72 : Math.max(0, (1 - (p - 0.14) / 0.76) * 0.72);
        },
        p: {
          radius: (u) => (calm ? 0.62 : 0.25 + 0.62 * ease.outCubic(ripplePhase(u))) / ROOM,
          width: (u) => (calm ? 0.07 : 0.11 - 0.07 * ripplePhase(u)) / ROOM,
          bloom: 0.75,
        },
        close: { size: closeFlat },
      });
    }

    // Crisp arrival burst ring on stop()
    if (flat) {
      fx.shape(solidRing, {
        name: 'pulse',
        when: 'stop',
        space: 'ground',
        dur: RELEASE * 0.78,
        pos: [0, 0],
        size: pulseSize * 1.05 * k,
        color: 'accent',
        color2: hot('pulse'),
        glow: 0.1,
        p: { radius: ramp(0.25, 0.9, ease.outCubic), width: ramp(0.11 * chunk, 0) },
      });
    } else {
      fx.shape(ring, {
        name: 'pulse',
        when: 'stop',
        space: 'ground',
        dur: RELEASE * 0.78,
        pos: [0, 0],
        size: pulseSize * 1.05 * ROOM * k,
        color: 'accent',
        color2: hot('pulse'),
        glow: 0.9,
        alpha: keys([0, 0.85], [0.25, 0.7], [0.9, 0], [1, 0]),
        p: { radius: ramp(0.22 / ROOM, 0.88 / ROOM, ease.outCubic), width: ramp(0.12 / ROOM, 0.02 / ROOM), bloom: 0.85 },
      });
    }
  }

  // ---- 4. Buoyant beacon motes drifting upward from the shadow past the hovering tag (life max 1s divides PERIOD=2s) ----
  if (motes > 0) {
    const moteSize = pix ? [0.06, 0.1] as const : [0.065, 0.115] as const;
    fx.sprites({
      name: 'motes',
      sprite: 'mote',
      rate: motes * n,
      life: [0.65, 1.0],
      from: { shape: 'ring', r: shadowSpread * 0.62, at: [0, 0.15] },
      dir: Math.PI * 0.5,
      spread: 0.35,
      speed: [0.35, 0.75],
      gravity: -1.15,
      drag: 0.35,
      wobble: calm ? undefined : { amp: 0.08, freq: 1.5 },
      size: moteSize,
      sizeOver: pix ? keys([0, 0.4], [0.18, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.3], [0.18, 1], [0.78, 0.8], [1, 0.15]),
      alphaOver: pix ? undefined : fade(0.12, 0.3),
      color: own('motes') ? ['primary', 'secondary'] : [hot('motes'), 'accent', 'primary'],
      glow: soft ? 0.9 : 0.2,
      close: shrinkOut,
    });

    // Brief upward shimmer burst on stop()
    fx.sprites({
      name: 'motes',
      when: 'stop',
      sprite: 'mote',
      count: Math.max(4, Math.round(motes * 0.8)) * n,
      emit: 0.06,
      life: [0.2, 0.32],
      from: { shape: 'disc', r: tagSize * 0.55, at: [0, hoverHeight] },
      dir: Math.PI * 0.5,
      spread: 1.6,
      speed: [1.0, 2.2],
      gravity: -1.4,
      drag: 2.0,
      size: moteSize,
      sizeOver: keys([0, 1], [0.7, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0.25),
      color: own('motes') ? ['primary', 'secondary'] : [hot('motes'), 'accent', 'primary'],
      glow: soft ? 0.95 : 0.2,
    });
  }

  // ---- 5. Metallic glint flecks falling softly off the pewter tag (real downward gravity; life max 1s divides PERIOD=2s) ----
  if (glints > 0) {
    const glintSize = pix ? [0.065, 0.1] as const : [0.08, 0.13] as const;
    fx.sprites({
      name: 'glints',
      sprite: 'flare',
      rate: glints * n,
      life: [0.5, 1.0],
      from: { shape: 'ring', r: tagSize * 0.56, at: [0, hoverHeight] },
      dir: -Math.PI * 0.5,
      spread: 1.8,
      speed: [0.35, 0.85],
      gravity: 2.2,
      drag: 1.2,
      size: glintSize,
      sizeOver: keys([0, 0.25], [0.2, 1], [0.72, 0.78], [1, 0]),
      alphaOver: pix ? undefined : fade(0.14, 0.28),
      color: own('glints') ? ['primary', 'secondary'] : ['accent', 'primary', 'secondary'],
      glow: soft ? 0.95 : 0.2,
      close: shrinkOut,
    });
  }

  // ---- 6. Breathing beacon light & audio ----
  fx.light({
    name: 'light',
    at: OPEN,
    pos: [0, hoverHeight],
    color: 'primary',
    intensity: (u) => (0.75 + 0.35 * liftNorm(u)) * k,
    radius: (shadowSpread + tagSize) * 1.9,
    close: { alpha: keys([0, 1], [0.2, 1.15], [0.85, 0]) },
  });

  fx.sound('pop', { loop: false, volume: 0.42 });
  fx.sound('portal', { loop: true, volume: 0.16 });
  fx.sound('sparkle', { when: 'stop', volume: 0.62 });
}

export default defineEffect({
  id: 'ui.quest-marker-waypoint',
  title: 'Quest Marker Waypoint',
  category: 'ui',
  kind: 'hud',
  objects: ['tag'],
  use: 'A hovering pewter waypoint tag bobs gently above a doorway or objective while its flagstone shadow tightens and softens beneath it. Place on the ground below the target and call stop() when reached.',
  find: {
    en: ['quest marker', 'waypoint', 'objective marker', 'goal marker', 'hover tag', 'pewter tag', 'beacon', 'floating pin', 'indicator'],
    zh: ['任务标记', '路径点', '目标指示', '悬浮标记', '任务指引', '路标'],
  },
  events: ['objective', 'ui.target'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.3,
  center: [0, 0.95],
  extentMax: 4.1,
  elemental: true,
  source: 'quest-marker-waypoint/pewter-tag-hover-bob',
  params: {
    tagSize: {
      default: 0.76,
      min: 0.44,
      max: 1.15,
      about: 'Half-size of the hovering pewter waypoint tag, in units.',
    },
    hoverHeight: {
      default: 1.6,
      min: 1.15,
      max: 2.25,
      about: 'Resting height of the hanging tag above the floor shadow, in units.',
    },
    bobHeight: {
      default: 0.3,
      min: 0.08,
      max: 0.55,
      about: 'Vertical amplitude of the slow sine bob above and below resting height, in units.',
    },
    bobCycles: {
      default: 1,
      min: 1,
      max: 3,
      about: 'Complete sine bob cycles per 2 s loop; rounded to a whole number so the loop never jumps.',
    },
    shadowSpread: {
      default: 0.82,
      min: 0.45,
      max: 1.45,
      about: 'Radius of the tightening and softening flagstone shadow and ground compass ring, in units.',
    },
    pulseSize: {
      default: 1.25,
      min: 0,
      max: 2.1,
      about: 'Reach of the floor beacon ripple expanding on each bob; 0 for none.',
    },
    motes: {
      default: 10,
      min: 0,
      max: 28,
      about: 'Buoyant beacon motes drifting upward around the hovering tag per second; 0 for none.',
    },
    glints: {
      default: 6,
      min: 0,
      max: 20,
      about: 'Metallic glint flecks falling softly from the tag per second; 0 for none.',
    },
  },
  variants: {
    pewter: {
      about: 'The classic hanging pewter doorway tag: cool silver metal with a deep slate shadow and crisp pale rim.',
      colors: ['#b4bec8', '#525b66', '#dce8f2', '#ffffff'],
      params: { bobHeight: 0.28, shadowSpread: 0.92, glints: 4 },
    },
    mainQuest: {
      about: 'A main-quest gold beacon: a larger gilded crest with bold floor ripples and lively rising sparkles.',
      colors: ['#ffcc33', '#b86b14', '#fff099', '#ffffff'],
      params: { tagSize: 0.98, pulseSize: 1.8, motes: 20, glints: 14 },
    },
    urgent: {
      about: 'An urgent crimson alert marker: a taller, faster double-bobbing tag with wide pulsing rings.',
      colors: ['#ff4057', '#7a1628', '#ff99a8', '#fff0f2'],
      speed: 1.25,
      params: { bobCycles: 2, bobHeight: 0.44, pulseSize: 1.9, motes: 16 },
    },
    subtle: {
      about: 'A quiet diegetic doorway marker: a small, low-hovering tag with its shadow alone and no ripples or motes.',
      scale: 0.78,
      params: { tagSize: 0.56, hoverHeight: 1.2, bobHeight: 0.14, pulseSize: 0, motes: 0, glints: 3 },
    },
    sideQuest: {
      about: 'A calm emerald side-quest waypoint: hovering higher with buoyant motes and no metallic sparks.',
      colors: ['#3de0a8', '#1b6b5c', '#a8ffdf', '#f0fff9'],
      params: { hoverHeight: 1.85, bobHeight: 0.36, motes: 22, glints: 0 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
