import { bump, clamp01, defineEffect, ease, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { scuteCarapace, seamBed, seamSocket, TORTOISE_SLOTS } from '../../shapes/shield-tortoise-shell-plate-rise.ts';

type Params =
  | 'plateCount'
  | 'liftHeight'
  | 'liftSpeed'
  | 'plateSize'
  | 'seamSpread'
  | 'rimGlow'
  | 'grit'
  | 'glints';

// Pointy-top hex inradius inside each scute plate's local coordinates.
const HEX_R = 0.56;
// Oblique 3/4 dome perspective squash so vertical lift clearly reads as rising up off a back.
const SQUASH = 0.84;
// Total effect duration in seconds.
const DURATION = 1.6;
const SQRT3 = 1.7320508;
// Flat hosts draw ground solids with the floor foreshortened by cos(30 deg): height reads at 0.866, depth at 0.5.
const FLAT = 0.8660254;
// The three.js floor view looks down about 25.3 deg: world height reads at 0.904 and depth toward the viewer at -0.428.
const VIEW_UP = 0.9040;
const VIEW_DEPTH = 0.4276;
// Dome depth of the carapace in plate inradii, how far outer plates recede from the viewer.
const DOME = 0.55;
// Outward yaw of a plate on the dome at full side offset (radians).
const YAW = 0.36;
// Extra outward yaw and in-plane roll a plate takes at the crest of its lift (radians).
const FAN = 0.22;
const ROLL = 0.14;

// Scute plate solid: a beveled pointy-top hexagonal prism, inradius 1 (scaled by pSize * open curve).
const SCUTE_R = 2 / Math.sqrt(3);
const SCUTE_OUTLINE: readonly (readonly [number, number])[] = Array.from({ length: 6 }, (_, k) => {
  const a = Math.PI / 2 + (k * Math.PI) / 3;
  return [Math.cos(a) * SCUTE_R, Math.sin(a) * SCUTE_R] as const;
});
const SCUTE_SOLID: MeshSpec['geometry'] = { kind: 'extrude', outline: SCUTE_OUTLINE, depth: 0.7, bevel: 0.2 };

/** Position of a scute slot rest centre in the domed carapace, in ground-local [right, away, height]. */
function slotRest(slot: (typeof TORTOISE_SLOTS)[number], rWorld: number, pitchX: number, pitchY: number, pSize: number, baseY: number) {
  const nx = slot.gridX / 3;
  const ny = slot.gridY / SQRT3;
  const yAway = DOME * rWorld * (0.62 * nx * nx + 0.38 * ny * ny - 0.36);
  const yOld = baseY + slot.gridY * pitchY + slot.crown * pSize;
  return {
    x: slot.gridX * pitchX,
    y: yAway,
    // World height chosen so the three.js floor camera (elevation 25.3 deg) projects the plate centre at yOld.
    z: (yOld - VIEW_DEPTH * yAway) / VIEW_UP,
    yOld,
    yaw: YAW * nx,
  };
}

/** Smooth back-out curve for the scute pop-in, matching the shader's easeOutBack. */
function easeOutBack(t: number): number {
  const x = clamp01(t) - 1;
  return 1 + 2.70158 * x * x * x + 1.70158 * x * x;
}

/** Both full and reduced-motion versions share one builder. */
function make(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const k = Math.sqrt(fx.intensity);
  const worldGravity = fx.look.gravity;

  const count = Math.max(3, Math.min(11, Math.round(fx.p.plateCount)));
  const pSize = fx.p.plateSize;
  const liftH = calm ? fx.p.liftHeight * 0.48 : fx.p.liftHeight;
  const speed = fx.p.liftSpeed;
  const spread = calm ? fx.p.seamSpread * 0.45 : fx.p.seamSpread;
  const rimGlow = fx.p.rimGlow;

  // World inradius of one hex plate; adjacent centers sit at 2 * rWorld.
  const rWorld = HEX_R * pSize;
  const pitchX = rWorld * 1.03;
  const pitchY = rWorld * 1.03 * SQUASH;

  // Anchor the rest carapace slightly below center so lifted scutes float centered in frame.
  const baseY = -liftH * 0.38;
  // Center of the single carapace quad in world Y.
  const quadCenterY = baseY + liftH * 0.42;
  const shiftY = baseY - quadCenterY;

  // Exact bounding reach of the active scute cluster so the single quad never clips any edge.
  const maxGx = count <= 7 ? 2 : 3;
  const maxGy = count <= 3 ? 0 : SQRT3;
  const maxSlideX = maxGx === 3 ? 0.92 : 0.95;
  const maxRankX = maxGx === 3 ? 3 : 1;
  const reachX = maxGx * pitchX + spread * (0.7 + 0.24 * maxRankX) * maxSlideX + pSize * 0.84;
  const topReach = shiftY + maxGy * pitchY + spread * 1.18 * 0.78 * 0.62 + liftH * 1.15 + pSize * 0.84;
  const botReach = -shiftY + maxGy * pitchY + spread * 1.18 * 0.78 * 0.62 + pSize * 0.84;
  const quadHalf = Math.max(reachX, topReach, botReach) / 0.78;

  // Timing scaled by liftSpeed: plates open spine-outward, hold together, settle evenly, then close
  // cleanly from the outer rim inward so the shell never leaves a hollow ring at the end.
  const maxRank = count <= 3 ? 1 : count <= 7 ? 2 : 3;
  const stagger = (calm ? 0.032 : 0.062) / speed;
  const totalEnd = Math.min(DURATION - 0.1, 1.38 / Math.pow(speed, 0.55));
  const closeStep = (calm ? 0.022 : 0.042) / speed;
  const waveSpan = maxRank * stagger;
  const peakAt = waveSpan * 0.5 + (totalEnd - waveSpan) * 0.28;
  const settleAt = totalEnd * 0.72;

  // Approximate carapace half-width for the grounding dusk aura and expanding hex ward ripple.
  const shellSpan = (count <= 3 ? 1.52 : count <= 7 ? 1.92 : 2.42) * pSize;

  // ---- 1. Grounded dusk under-glow beneath the carapace dome.
  if (flat) {
    fx.shape(seamSocket, {
      name: 'duskAura',
      at: 0,
      dur: totalEnd * 0.92,
      pos: [0, baseY - 0.04, -0.10],
      facing: 'upright',
      size: shellSpan * 1.08,
      color: 'secondary',
      color2: 'accent',
      color3: 'secondary',
      glow: 0,
      p: {
        size: keys([0, 0.26], [0.16, 0.56], [0.76, 0.56], [0.92, 0.3], [1, 0]),
        width: keys([0, 0.06 * chunk], [0.18, 0.12 * chunk], [0.76, 0.11 * chunk], [0.88, 0.045 * chunk], [0.93, 0], [1, 0]),
        cavity: keys([0, 0.45], [0.2, 0.78], [0.78, 0.55], [0.9, 0], [1, 0]),
        squash: SQUASH * 0.9,
        hot: 0.35,
      },
    });
  } else {
    fx.shape(glow, {
      name: 'duskAura',
      at: 0,
      dur: totalEnd * 0.98,
      pos: [0, baseY + 0.05, -0.10],
      facing: 'upright',
      size: [shellSpan * 1.56, shellSpan * 1.3],
      color: 'secondary',
      color2: 'accent',
      glow: 0.76,
      alpha: keys([0, 0], [0.18, 0.48], [0.6, 0.42], [0.86, 0.14], [1, 0]),
      p: { power: 1.55 },
    });
  }

  // ---- 2. Expanding hexagonal ward ripple as the spine opens, plus a quiet lock ring on settle.
  const wardOpenDur = Math.min(0.58, 0.48 / Math.pow(speed, 0.65));
  const lockAt = Math.min(DURATION - 0.38, Math.max(0.05 + wardOpenDur, settleAt));
  const lockDur = Math.min(DURATION - 0.06 - lockAt, 0.36 / Math.pow(speed, 0.5));
  const locked = lockDur > 0.14;
  // One wardRing part with one clock: the opening ripple first, then the lock ring on settle.
  const wardDur = locked ? lockAt + lockDur - 0.03 : wardOpenDur;
  const ringPhase = (u: number): [number, number] => {
    const t = 0.03 + u * wardDur;
    if (t <= 0.03 + wardOpenDur) return [clamp01((t - 0.03) / wardOpenDur), -1];
    if (locked && t >= lockAt) return [-1, clamp01((t - lockAt) / lockDur)];
    return [-1, -1];
  };
  const r1Size = ramp(0.28, 0.76, ease.outCubic);
  const r1Width = flat
    ? keys([0, 0.12 * chunk], [0.35, 0.095 * chunk], [0.76, 0.055 * chunk], [0.84, 0], [1, 0])
    : ramp(0.105, 0.02, ease.outCubic);
  const r1Cavity = flat ? null : ramp(0.24, 0, ease.out);
  const r1Hot = ramp(0.95, 0.32);
  const r1Alpha = flat ? (_a: number): number => 1 : keys([0, 0.18], [0.18, 0.92], [0.68, 0.42], [1, 0]);
  // The lock ring's old quad was shellSpan * 1.24 against the shared 1.44 quad: scale its uv curves to match.
  const Q2 = 1.24 / 1.44;
  const r2Size = ramp(0.72 * Q2, 0.42 * Q2, ease.outCubic);
  const r2Width = flat
    ? keys([0, 0.055 * chunk * Q2], [0.25, 0.095 * chunk * Q2], [0.72, 0.052 * chunk * Q2], [0.8, 0], [1, 0])
    : keys([0, 0.03 * Q2], [0.25, 0.08 * Q2], [1, 0.015 * Q2]);
  const r2Hot = keys([0, 0.38], [0.3, 0.95], [1, 0.2]);
  const r2Alpha = flat ? (_b: number): number => 1 : keys([0, 0], [0.24, 0.74], [0.68, 0.3], [1, 0]);
  fx.shape(seamSocket, {
    name: 'wardRing',
    at: 0.03,
    dur: wardDur,
    pos: [0, baseY + 0.04, -0.06],
    facing: 'upright',
    size: shellSpan * 1.44,
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: flat ? 0 : 0.84,
    alpha: flat ? 1 : (u: number) => {
      const [a, b] = ringPhase(u);
      return a >= 0 ? r1Alpha(a) : b >= 0 ? r2Alpha(b) : 0;
    },
    p: {
      size: (u: number) => {
        const [a, b] = ringPhase(u);
        return a >= 0 ? r1Size(a) : b >= 0 ? r2Size(b) : 0;
      },
      width: (u: number) => {
        const [a, b] = ringPhase(u);
        return a >= 0 ? r1Width(a) : b >= 0 ? r2Width(b) : 0;
      },
      cavity: (u: number) => {
        const [a] = ringPhase(u);
        return a >= 0 && r1Cavity ? r1Cavity(a) : 0;
      },
      squash: SQUASH * 0.9,
      hot: (u: number) => {
        const [a, b] = ringPhase(u);
        return a >= 0 ? r1Hot(a) : b >= 0 ? r2Hot(b) : 0;
      },
    },
  });

  // ---- 3. Luminous hexagonal seam sockets revealed underneath all lifted scute plates, on a card fixed in the shell
  // plane so it foreshortens with the solid plates at any camera angle.
  fx.shape(seamBed, {
    name: 'seamSockets',
    at: 0,
    dur: totalEnd,
    pos: [0, quadCenterY, -0.03],
    facing: 'upright',
    size: quadHalf,
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: flat ? 0 : 0.84,
    alpha: 1,
    p: {
      count,
      quad: quadHalf,
      pSize,
      spread,
      rim: rimGlow,
      stagger: stagger / totalEnd,
      closeStep: closeStep / totalEnd,
      squash: SQUASH,
      shiftY,
      chunk,
      startIdx: 0,
    },
  });

  // ---- 4. Beveled hexagonal tortoise scute plates as real solids rising off the dome in sequence and settling back.
  // Each plate is one solid extruded hex prism placed on the curved shell; its 2D fallback is the original shader.
  // Plates rest on a shallow dome facing the viewer: centre forward, sides yawed outward, outer ranks receded.
  const liftParabola = (u: number): number => 4 * u * (1 - u);
  const plateOpen = (u: number): number => {
    const pop = u < 0.13 ? 0.22 + 0.78 * easeOutBack(u / 0.13) : 1;
    return pop * (1 - ease.smooth(clamp01((u - 0.8) / 0.2)));
  };
  const rollGain = calm ? 0.55 : 1;
  for (let i = 0; i < TORTOISE_SLOTS.length; i += 1) {
    const slot = TORTOISE_SLOTS[i]!;
    // Slot 2 is the right side plate of rank 1, drawn as the second instance of slot 1's batch.
    if (slot.slotIdx < count - 0.5 && slot.slotIdx !== 2) {
      // Slots 1 and 2 are the two symmetric side plates of rank 1: one instanced batch of two mirrored plates.
      const pair = slot.slotIdx === 1;
      const restSlot = pair
      ? { gridX: 2, gridY: 0, rank: 1, slotIdx: 1, crown: 0.06, slideX: 0.95, slideY: 0.05 }
      : slot;
    const rank = restSlot.rank;
    const rest = slotRest(restSlot, rWorld, pitchX, pitchY, pSize, baseY);
    const atT = rank * stagger;
    const endT = Math.max(atT + 0.34 * totalEnd, totalEnd - rank * closeStep);
    const dur = Math.max(0.05, endT - atT);
    const slideDist = spread * (rank < 0.5 ? 0.2 : 0.7 + 0.24 * rank);
    const hBoost = rank < 0.5 ? 1.15 : rank < 1.5 ? 1.02 : 0.9;
    const slideOut = Math.abs(restSlot.slideX) * slideDist;
    // Net crest height of this plate, including its old upward slide bias (lower plates lift less).
    const H = Math.max(0, liftH * hBoost + restSlot.slideY * slideDist * 0.62);
    // A ballistic hop (lift up, gravity down) tuned to return to rest exactly at the end of the plate window.
    // The game's gravity multiplier is cancelled so the scripted wave settles under any gravity setting.
    const useFlight = H > 1e-4 && Math.abs(worldGravity) > 0.05;
    const liftV = useFlight ? (4 * H) / dur : 0;
    const grav = useFlight ? (8 * H) / (dur * dur) / worldGravity : 0;
    const yawRest = Math.abs(rest.yaw);
    const alphaOf = (u: number): number => yawRest + FAN * liftParabola(u);
    const fallback = {
      shape: scuteCarapace,
      spec: {
        name: 'scutes',
        at: 0,
        dur: totalEnd,
        pos: [0, quadCenterY] as const,
        size: quadHalf,
        color: 'primary' as const,
        color2: 'core' as const,
        color3: 'secondary' as const,
        glow: flat ? 0 : 0.66,
        alpha: 1,
        p: {
          count,
          quad: quadHalf,
          pSize,
          liftH,
          spread,
          rim: rimGlow,
          stagger: stagger / totalEnd,
          closeStep: closeStep / totalEnd,
          calm: calm ? 1 : 0,
          squash: SQUASH,
          shiftY,
          startIdx: i < 6 ? 0 : 6,
          first: slot.slotIdx,
          show: pair ? 2 : 1,
        },
      },
    };
    fx.mesh({
      name: 'scutes',
      geometry: SCUTE_SOLID,
      at: atT,
      dur,
      count: pair ? 2 : 1,
      variation: 0,
      size: (u: number) => rWorld * plateOpen(u),
      pos: pair ? [0, rest.y, rest.z] : [rest.x, rest.y, rest.z],
      radius: pair
        ? (u: number) => 2 * pitchX + slideOut * liftParabola(u)
        : (u: number) => slideOut * liftParabola(u),
      rot: restSlot.gridX === 0
        ? 0
        : restSlot.gridX > 0
          ? (u: number) => alphaOf(u)
          : (u: number) => Math.PI - alphaOf(u),
      tilt: (u: number) => ROLL * rollGain * liftParabola(u),
      lift: liftV,
      gravity: grav,
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      rim: 0.78,
      emissive: 0.16,
      fallback,
    });
    }
  }

  // ---- 5. Amber dusk grit puffing out of the opening seams and settling down under real gravity.
  const gritCount = fx.p.grit * k;
  const gritEmit = Math.min(0.42, waveSpan + 0.22 / speed);
  const gritAt = 0.06;
  const gritLifeMax = Math.max(0.44, Math.min(0.84, DURATION - 0.12 - gritAt - gritEmit));
  const gritLifeMin = gritLifeMax * 0.56;
  const gritSizeScale = (pixel ? 0.85 : 1.12) * (0.78 + 0.45 * pSize);
  const gritOriginY = baseY + liftH * 0.3;

  fx.sprites({
    name: 'grit',
    at: gritAt,
    emit: gritEmit,
    sprite: 'mote',
    count: gritCount * 0.58,
    life: [gritLifeMin, gritLifeMax],
    from: { shape: 'ring', r: shellSpan * 0.72, at: [0, baseY] },
    flight: { from3d: { shape: 'sphere', at: [0, gritOriginY, 0.03], r: shellSpan * 0.62 }, tilt: 0.18 },
    depthOffset: (p) => (p.r[3] - 0.5) * shellSpan * 0.42,
    dir: Math.PI * 0.5,
    spread: Math.PI * 1.15,
    speed: calm ? [0.55, 1.1] : [1.3, 2.55],
    drag: 1.85,
    gravity: 3.4,
    size: [0.055 * gritSizeScale, 0.115 * gritSizeScale],
    sizeOver: keys([0, 0.3], [0.18, 1], [0.72, 0.75], [1, 0]),
    ...(flat ? {} : { alphaOver: fall(0.55) }),
    color: ['core', 'accent'],
    glow: flat ? 0 : 0.9,
  });

  fx.sprites({
    name: 'grit',
    at: gritAt + 0.05,
    emit: gritEmit * 0.9,
    sprite: 'shard',
    count: gritCount * 0.42,
    life: [gritLifeMin * 0.9, gritLifeMax * 0.92],
    from: { shape: 'ring', r: shellSpan * 0.74, at: [0, baseY] },
    flight: { from3d: { shape: 'sphere', at: [0, gritOriginY, 0.03], r: shellSpan * 0.64 }, tilt: 0.22 },
    depthOffset: (p) => (p.r[3] - 0.5) * shellSpan * 0.42,
    dir: Math.PI * 0.5,
    spread: Math.PI * 1.2,
    speed: calm ? [0.5, 1.0] : [1.2, 2.35],
    drag: 2.0,
    gravity: 3.9,
    size: [0.05 * gritSizeScale, 0.105 * gritSizeScale],
    aspect: pixel ? [1, 1.3] : [1.25, 1.9],
    rot: pixel ? 0 : [0, TAU],
    spin: calm || pixel ? 0 : [-6, 6],
    sizeOver: fall(0.35),
    ...(flat ? {} : { alphaOver: fall(0.5) }),
    color: ['primary', 'secondary'],
    glow: flat ? 0 : 0.72,
  });

  // ---- 6. Crisp dusk glints flashing along the raised bevel ridges and settling seams.
  const glintCount = fx.p.glints * k;
  const glintAt = Math.min(0.42, Math.max(0.12, peakAt * 0.72));
  const glintEmit = Math.min(0.4, totalEnd * 0.35);
  const glintLifeMax = Math.max(0.3, Math.min(0.58, DURATION - 0.12 - glintAt - glintEmit));
  const glintOriginY = baseY + liftH * 0.45;
  fx.sprites({
    name: 'glints',
    at: glintAt,
    emit: glintEmit,
    sprite: 'flare',
    count: glintCount,
    life: [glintLifeMax * 0.55, glintLifeMax],
    from: { shape: 'disc', r: shellSpan * 0.76, at: [0, glintOriginY] },
    flight: { from3d: { shape: 'sphere', at: [0, glintOriginY, 0.06], r: shellSpan * 0.62 }, tilt: 0.2 },
    depthOffset: (p) => (p.r[3] - 0.5) * shellSpan * 0.36,
    dir: Math.PI * 0.5,
    spread: Math.PI * 0.65,
    speed: calm ? [0.05, 0.18] : [0.16, 0.48],
    drag: 3.2,
    gravity: -0.25,
    size: [0.12 * gritSizeScale, 0.23 * gritSizeScale],
    sizeOver: bump(0.38),
    ...(flat ? {} : { alphaOver: bump(0.38) }),
    spin: calm ? 0 : [-2.4, 2.4],
    color: ['core', 'primary'],
    glow: flat ? 0 : 0.96,
  });

  // ---- 7. Warm point light swelling as the seams open and subsiding cleanly into dusk.
  fx.light({
    name: 'light',
    at: 0,
    dur: Math.min(DURATION - 0.04, totalEnd * 0.98),
    pos: [0, baseY + 0.12 + liftH * 0.45],
    color: 'core',
    radius: shellSpan * 2.1,
    intensity: keys([0, 0], [0.22, 1.05 * rimGlow], [0.6, 0.85 * rimGlow], [0.88, 0.25], [1, 0]),
  });

  // ---- Audio & camera feel.
  fx.sound('shield', { at: 0.02, volume: 0.78, pitch: 0.92 + 0.12 * speed });
  fx.sound('rise', { at: Math.min(0.55, peakAt * 0.65), volume: 0.42, pitch: 0.88 });
  fx.sound('heavy', { at: Math.min(1.15, lockAt), volume: 0.48, pitch: 0.86 });
  if (!calm) {
    fx.feel({ at: 0.04, shake: 0.07, zoom: 0.014 });
    fx.feel({ at: Math.min(1.15, lockAt), shake: 0.05 });
  }
}

export default defineEffect({
  id: 'shield.tortoise-shell-plate-rise',
  title: 'Tortoise Shell Plate Rise',
  source: 'tortoise-shell-plate-rise/scute-hexagon-lift-dusk',
  category: 'shield',
  kind: 'wave',
  use:
    'A defensive carapace brace or transformation guard: beveled hexagonal tortoise scutes slide apart from the spine, ' +
    'lift on glowing seams of dusk light, puff fine grit and settle smoothly back into a locked shell.',
  find: {
    en: [
      'tortoise shell', 'scute', 'hexagon plates', 'carapace shield', 'shell guard',
      'plate rise', 'armor lift', 'parry', 'block', 'defensive brace', 'shapeshifter shell',
    ],
    zh: ['龟壳护盾', '六边形甲片', '甲壳升起', '防御格挡', '龟甲护体', '盾片展开'],
  },
  events: ['hit.blocked', 'shield.hit'],
  timing: 'once',
  duration: DURATION,
  attack: 0.22,
  extent: 2.0,
  extentMax: 3.1,
  params: {
    plateCount: {
      default: 7, min: 3, max: 11,
      about: 'Number of hexagonal carapace plates lifting in sequence from the spine outward; rounded to a whole number.',
    },
    liftHeight: {
      default: 0.46, min: 0.18, max: 0.85,
      about: 'How high each hexagonal plate rises above its glowing seam bed at peak lift, in units.',
    },
    liftSpeed: {
      default: 1.0, min: 0.65, max: 1.65,
      about: 'Speed of the lifting wave opening from the spine and settling back into dusk.',
    },
    plateSize: {
      default: 0.56, min: 0.36, max: 0.72,
      about: 'Size of each hexagonal tortoise scute plate, in units.',
    },
    seamSpread: {
      default: 0.24, min: 0.08, max: 0.48,
      about: 'How far the hexagon plates slide apart from the spine while lifted, in units.',
    },
    rimGlow: {
      default: 1.0, min: 0.3, max: 1.8,
      about: 'Brightness and thickness of the glowing underside rim and hexagonal seam light.',
    },
    grit: {
      default: 22, min: 0, max: 48,
      about: 'Amber dusk grit specks puffing out of the opening seams and drifting down; 0 for none.',
    },
    glints: {
      default: 10, min: 0, max: 24,
      about: 'Edge glints flashing along the raised plate bevels as they peak and settle; 0 for none.',
    },
  },
  variants: {
    amberDusk: {
      about: 'Warm dusk carapace: burnished amber scutes lifting over glowing honey-gold seams with drifting sunset grit.',
      colors: ['#c97b28', '#8a4c1d', '#ffb347', '#fff2c2'],
      params: { liftHeight: 0.52, rimGlow: 1.25, grit: 28 },
    },
    mossGrove: {
      about: 'Ancient forest tortoise shell: deep jade and moss plates parting slowly over emerald seam light.',
      colors: ['#3ea85c', '#246b47', '#9be858', '#ebffd0'],
      params: { liftSpeed: 0.75, seamSpread: 0.3, rimGlow: 1.1 },
    },
    stormBrace: {
      about: 'Sudden defensive burst: eleven wide iron-blue plates snapping high on electric seams with heavy grit and glints.',
      colors: ['#4b8fe8', '#2a4d8f', '#66f0ff', '#e8fbff'],
      params: { plateCount: 11, liftHeight: 0.72, liftSpeed: 1.5, seamSpread: 0.38, grit: 42, glints: 20 },
      shake: 1.6, pitch: 0.85,
    },
    compactSpine: {
      about: 'A tight three-plate spine ridge lift for a quick light parry or small creature.',
      params: { plateCount: 3, plateSize: 0.46, liftHeight: 0.34, liftSpeed: 1.35, grit: 10, glints: 6 },
      volume: 0.75, shake: 0.5, pitch: 1.25,
    },
    stoneSilent: {
      about: 'Clean carved carapace plates rising on quiet seams with ward ripples, grit and glints switched off.',
      params: { grit: 0, glints: 0, rimGlow: 0.85 },
      parts: { wardRing: { off: true } },
      volume: 0.6, shake: 0,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
