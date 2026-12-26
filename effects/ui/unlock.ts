import { bump, clamp01, defineEffect, ease, fade, fall, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { padlockBody, padlockShackle, unlockShine } from '../../shapes/padlock.ts';
import { solidRing } from '../../shapes/solid.ts';

type Param = 'size' | 'sparkles' | 'lift' | 'tilt' | 'drop' | 'ringScale' | 'shineWidth' | 'sparkleSpread';

const DURATION = 0.8;
// Extra room around the soft ring so its neon halo fades cleanly to zero before reaching its quad edge.
const RING_ROOM = 1.35;

/**
 * Shared builder for normal and reduced-motion plays.
 * Normal: padlock sits at origin, shackle snaps upward and opens, bright ring bursts out behind it, padlock tilts and
 * drops away, a tapered diagonal shine sweeps across the unlocked spot while small sparkles pop outward.
 * Reduced: padlock stays steady at origin while shackle lifts gently open, a calm ring expands behind it, a soft
 * star glint blooms in place, and sparkles are halved with no camera shake or tilt-drop motion.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const S = fx.p.size;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(fx.intensity);
  const sparkCount = Math.round(fx.p.sparkles * fx.intensity);
  const lift = fx.p.lift * S;
  const drop = calm ? 0 : fx.p.drop * S;
  // Subtle seeded tilt direction & variation so repeated unlocks feel lively rather than stamped.
  const tiltDir = fx.rand.next() < 0.5 ? -1 : 1;
  const tiltMax = calm ? 0 : fx.p.tilt * (0.9 + 0.2 * fx.rand.next()) * tiltDir;

  // Timeline (all layers end by ~0.70 s so 12 fps stepped themes are cleanly empty on the final held drawing at 0.79 s):
  //   0.00 - 0.10 s : lock sits & anticipates
  //   0.10 - 0.22 s : shackle springs up with a snap, keyhole flashes, burst ring launches behind lock, sparkles pop
  //   0.20 - 0.52 s : opened padlock tilts & drops away, shrinking cleanly out (fading too in soft themes)
  //   0.28 - 0.66 s : diagonal shine & star glint sweep across the origin where the lock was
  const lockDur = 0.52;
  const uSnap = 0.1 / lockDur;
  const uPop = 0.22 / lockDur;
  const uDrop = 0.2 / lockDur;

  const bodyBaseY = -0.15 * S;
  const bodyRot = (u: number): number => {
    if (calm || u <= uDrop) return 0;
    return tiltMax * ease.inOut(clamp01((u - uDrop) / (1 - uDrop)));
  };
  const bodyDropY = (u: number): number => {
    const recoil = !calm && u > uSnap && u < uPop ? -0.05 * S * Math.sin(Math.PI * (u - uSnap) / (uPop - uSnap)) : 0;
    const fallY = u > uDrop ? -drop * ease.in(clamp01((u - uDrop) / (1 - uDrop))) : 0;
    return bodyBaseY + recoil + fallY;
  };
  const bodyDriftX = (u: number): number => {
    if (calm || u <= uDrop) return 0;
    return -tiltMax * 0.24 * S * ease.in(clamp01((u - uDrop) / (1 - uDrop)));
  };

  // Shrink away cleanly at the end in all themes (and fade smoothly only in soft themes so flat themes never ghost).
  const lockScale = (u: number): number => {
    const popIn = u < 0.08 ? 0.84 + 0.16 * ease.outCubic(u / 0.08) : 1;
    const kick = !calm && u > uSnap && u < uPop ? 1 + 0.08 * Math.sin(Math.PI * (u - uSnap) / (uPop - uSnap)) : 1;
    const vanish = u > 0.56 ? 1 - ease.inCubic((u - 0.56) / 0.44) : 1;
    return popIn * kick * vanish;
  };
  const lockAlpha = flat ? 1 : fall(0.52, ease.in);

  const shackleOpen = (u: number): number => {
    if (u <= uSnap) return 0;
    const t = clamp01((u - uSnap) / (uPop - uSnap));
    return calm ? ease.outCubic(t) : ease.outBack(t);
  };

  const shackleAttachY = 0.38 * S;
  const shacklePos = (u: number): readonly [number, number, number] => {
    const sc = lockScale(u);
    const rot = bodyRot(u);
    const localY = (shackleAttachY + lift * Math.max(0, shackleOpen(u))) * sc;
    const localX = (!calm ? -0.065 * S * clamp01(shackleOpen(u)) : 0) * sc;
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    return [bodyDriftX(u) + localX * c - localY * s, bodyDropY(u) + localX * s + localY * c, -0.06 * S];
  };
  const shackleRot = (u: number): number => bodyRot(u) + (calm ? 0 : 0.22 * clamp01(shackleOpen(u)));

  // ---- 1. Bright ring bursting out from BEHIND the lock at the snap so the padlock silhouette stays unobstructed
  const ringQuad = 1.12 * S * fx.p.ringScale;
  if (flat) {
    fx.shape(solidRing, {
      name: 'ring', at: 0.12, dur: 0.36, size: ringQuad, pos: [0, 0, -0.26 * S], facing: 'upright',
      color: 'gold', color2: 'core', color3: 'secondary', glow: 0,
      p: { radius: ramp(0.32, 0.88, ease.outCubic), width: ramp(0.18, 0, ease.out) },
    });
  } else {
    fx.shape(ring, {
      name: 'ring', at: 0.12, dur: 0.38, size: ringQuad * RING_ROOM, pos: [0, 0, -0.26 * S], facing: 'upright',
      color: 'gold', color2: 'core', color3: 'secondary',
      alpha: fall(0.25, ease.out), glow: 0.9,
      p: {
        radius: ramp(0.28 / RING_ROOM, 0.84 / RING_ROOM, ease.outCubic),
        width: ramp(0.15 / RING_ROOM, 0.025 / RING_ROOM, ease.out),
        bloom: 0.75,
      },
    });
  }

  // ---- 2. Padlock rear casing and shackle (drawn behind body so its legs tuck cleanly into the lock housing)
  fx.shape(padlockBody, {
    name: 'body', dur: lockDur, pos: (u) => [bodyDriftX(u), bodyDropY(u), -0.14 * S],
    size: (u) => 0.96 * S * lockScale(u), rot: bodyRot, facing: 'upright',
    color: 'secondary', color2: 'secondary', color3: 'secondary', alpha: lockAlpha, glow: 0,
    p: { flash: 0 },
  });
  fx.shape(padlockShackle, {
    name: 'shackle', dur: lockDur, pos: shacklePos, size: (u) => 0.94 * S * lockScale(u), rot: shackleRot, facing: 'upright',
    color: 'accent', color2: 'core', color3: 'secondary', alpha: lockAlpha, glow: soft ? 0.52 : 0,
    p: { width: 0.27, leg: 0.34, thick: 0.145, open: (u) => clamp01(shackleOpen(u)) },
  });

  // ---- 3. Padlock body with keyhole
  const keyholeFlash = (u: number): number => {
    if (u <= uSnap * 0.8 || u >= uPop * 1.45) return 0;
    return bump(0.35)((u - uSnap * 0.8) / (uPop * 1.45 - uSnap * 0.8));
  };
  fx.shape(padlockBody, {
    name: 'body', dur: lockDur, pos: (u) => [bodyDriftX(u), bodyDropY(u), 0], size: (u) => 0.98 * S * lockScale(u), rot: bodyRot, facing: 'upright',
    color: 'gold', color2: 'secondary', color3: 'core', alpha: lockAlpha, glow: soft ? 0.32 : 0,
    p: { flash: keyholeFlash },
  });

  // ---- 4. Tapered diagonal shine sweep & star glint across the spot where the lock was
  const shineAt = 0.28;
  const shineDur = 0.38;
  fx.shape(unlockShine, {
    name: 'shine', at: shineAt, dur: shineDur, pos: [0, 0, 0.16 * S], facing: 'upright',
    size: (u) => (1.22 * S) * (flat ? keys([0, 0.25], [0.16, 1], [0.82, 1], [1, 0])(u) : 1),
    color: 'core', color2: 'accent', color3: 'gold', glow: soft ? 0.95 : 0,
    alpha: flat ? 1 : bump(0.45),
    p: {
      pos: calm ? 0 : (u) => lerp(-0.92, 0.92, ease.inOut(clamp01(u / 0.76))),
      width: (u) => fx.p.shineWidth * (u < 0.76 ? bump(0.45)(u / 0.76) : 0),
      star: (u) => bump(0.5)(u),
      bars: calm ? 0 : (u) => (u < 0.75 ? 1 : 0),
    },
  });

  // ---- 5. Celebratory small sparkles popping outward with gentle buoyant lift
  if (sparkCount > 0) {
    const spread = fx.p.sparkleSpread * S * Math.sqrt(fx.look.chunk);
    const flareCount = Math.max(1, Math.round(sparkCount * 0.65));
    const moteCount = Math.max(1, sparkCount - flareCount);
    const sparkSize = keys([0, 0.25], [0.22, 1], [0.75, 0.7], [1, 0]);
    const sparkAlpha = fade(0.05, 0.28);
    fx.sprites({
      name: 'sparkles', at: 0.12, sprite: 'flare', count: flareCount, emit: 0.08,
      life: [0.34, 0.5], from: { shape: 'ring', r: 0.42 * S },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.72 * S,
      speed: [1.7 * spread, 3.4 * spread], drag: 4.5, gravity: -1.3 * S,
      size: [0.15 * S, 0.26 * S], sizeOver: sparkSize, rot: [0, 1.5], spin: calm ? 0 : [-3.5, 3.5],
      alphaOver: sparkAlpha, color: ['core', 'gold', 'accent'], glow: 0.95,
    });
    fx.sprites({
      name: 'sparkles', at: 0.14, sprite: 'mote', count: moteCount, emit: 0.08,
      life: [0.32, 0.48], from: { shape: 'ring', r: 0.35 * S },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.84 * S,
      speed: [1.4 * spread, 2.9 * spread], drag: 4.2, gravity: -1.6 * S,
      size: [0.07 * S, 0.12 * S], sizeOver: sparkSize,
      alphaOver: sparkAlpha, color: ['core', 'secondary', 'accent'], glow: 0.95,
    });
  }

  // ---- 6. Warm unlock light pulse
  fx.light({
    name: 'light', at: 0.08, dur: 0.56, color: 'gold',
    intensity: (u) => 1.4 * k * bump(0.22)(u),
    radius: 2.6 * S + 1,
  });

  // ---- 7. Crisp feel & sounds (identical sounds in reduced motion; shake/zoom stripped automatically)
  fx.feel({ at: 0.1, shake: 0.08, zoom: 0.035 });
  fx.sound('pop', { at: 0.09, pitch: 1.35, volume: 0.7 });
  fx.sound('sparkle', { at: 0.14, pitch: 1.15, volume: 0.65 });
  fx.sound('coin', { at: 0.28, pitch: 1.22, volume: 0.45 });
}

export default defineEffect({
  id: 'ui.unlock',
  title: 'Unlock',
  category: 'ui',
  kind: 'rings',
  objects: ['body', 'shackle'],
  use: 'Marks a door, level, skill or menu slot becoming unlocked: a padlock snaps open, tilts and drops away while a bright ring, diagonal shine and sparkles burst over the spot.',
  find: {
    en: ['unlock', 'door unlock success', 'unlock success', 'padlock', 'lock open', 'key unlock', 'door unlock', 'stage unlock', 'feature unlock', 'shackle', 'unseal'],
    zh: ['解锁', '开锁', '挂锁打开', '关卡解锁', '功能解锁', '解封'],
  },
  events: ['pickup.key'],
  timing: 'once',
  duration: DURATION,
  extent: 1.9,
  extentMax: 4.8,
  params: {
    size: { default: 1, min: 0.55, max: 1.85, about: 'Overall size of the padlock, ring and shine sweep; 1 fits a menu icon or door latch.' },
    sparkles: { default: 12, min: 0, max: 28, about: 'How many small sparkles pop out when the lock opens; 0 for none.' },
    lift: { default: 0.44, min: 0.18, max: 0.75, about: 'How high the shackle springs upward when it snaps open, as a share of lock size.' },
    tilt: { default: 0.4, min: 0, max: 0.85, about: 'How far the opened padlock tilts to the side as it drops away, in radians; 0 drops straight down.' },
    drop: { default: 0.72, min: 0.15, max: 1.35, about: 'How far the unlocked padlock drops before disappearing, as a share of lock size.' },
    ringScale: { default: 1.35, min: 0.7, max: 2.2, about: 'How wide the burst ring expands when the lock snaps open, as a multiple of lock size.' },
    shineWidth: { default: 0.24, min: 0.1, max: 0.48, about: 'Width of the diagonal shine sweeping across the unlocked spot.' },
    sparkleSpread: { default: 1, min: 0.45, max: 1.8, about: 'How far outward the celebratory sparkles burst from the lock.' },
  },
  variants: {
    treasure: {
      about: 'A grand golden chest unlock: larger padlock, wide gleaming ring, heavy drop and a shower of sparkles.',
      colors: ['#ffd84d', '#b85c14', '#fff2a6'],
      params: { size: 1.45, sparkles: 24, ringScale: 1.8, drop: 0.9 },
    },
    cyber: {
      about: 'A sleek neon security override: cyan and magenta electronic lock, sharp narrow shine and crisp upright snap.',
      colors: ['#00f0ff', '#5c2dff', '#ff2d95'],
      speed: 1.25,
      params: { tilt: 0.1, shineWidth: 0.16, lift: 0.6, sparkles: 16 },
    },
    secret: {
      about: 'A mystical emerald-and-violet seal breaking: slow reveal, high shackle spring and wide floating sparkles.',
      colors: ['#4eff9f', '#4e1f9e', '#c87dff'],
      speed: 0.78,
      params: { size: 1.25, lift: 0.65, sparkleSpread: 1.5, sparkles: 20 },
    },
    subtle: {
      about: 'A compact, polite menu unlock: smaller lock, tight ring, light drop, few sparkles and no diagonal shine.',
      params: { size: 0.7, sparkles: 5, drop: 0.3, ringScale: 0.9, tilt: 0.18 },
      parts: { shine: { off: true } },
    },
    heavy: {
      about: 'A weighty dungeon gate lock: big bronze-crimson padlock, deep side tilt and drop with a broad shine sweep.',
      colors: ['#ff7a2e', '#6e2318', '#ffd24c'],
      speed: 0.82,
      params: { size: 1.55, tilt: 0.72, drop: 1.15, shineWidth: 0.4, sparkles: 14 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
