import { bump, clamp01, defineEffect, ease, fade, fall, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx, Role, Vec2, Vec3 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { cloudBank, cloudLowerSolid, cloudUpperSolid, malletHead, malletSolids } from '../../shapes/weather-cloud-cracking-mallets.ts';

type Params = 'reach' | 'swingSpeed' | 'wakeLength' | 'wakeWidth' | 'cloudSize' | 'droplets' | 'sparks' | 'vapour';

/** Total play duration in seconds; crisp pacing so every frame reads while slow swings finish completely clean. */
const DURATION = 0.72;
/** Normalised position along the mallet arc where the head cleaves the cloud bank. */
const CLEAVE_S = 0.46;
/** Normalised swing time when the mallet reaches CLEAVE_S and cracks the cloud open. */
const IMPACT_U = 0.36;
/** Extra margin around soft rings so their outer halo is never clipped by the quad edge. */
const ROOM = 1.22;

/**
 * Progress of the mallet head along the arc (0..1) over swing time u (0..1):
 * accelerates from the high wind-up into the cloud bank at IMPACT_U, then powers through into the follow-through curl.
 */
function swingProgress(u: number): number {
  const x = clamp01(u);
  if (x < IMPACT_U) return CLEAVE_S * (x / IMPACT_U) ** 1.45;
  return CLEAVE_S + (1 - CLEAVE_S) * ease.outCubic((x - IMPACT_U) / (1 - IMPACT_U));
}

/** Shared builder for full and reduced-motion versions (`calm` softens travel, wobble and burst). */
function make(fx: Fx<Params>, calm: boolean): void {
  const { reach, swingSpeed, wakeLength, wakeWidth, cloudSize } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const inked = fx.look.outline > 0;
  const onDark = fx.look.backdrop !== 'light';

  // Overhead sweeping arc: pivot sits down-left so the mallet enters high-left, cleaves diagonally across the
  // puffy cloud bank near upper-centre, and finishes low-right with a subtle outward wind curl.
  const wakeNorm = clamp01((wakeLength - 0.45) / (1.65 - 0.45));
  const sweep = lerp(1.55, 2.75, wakeNorm) * (calm ? 0.72 : 1);
  const aMid = 1.12;
  const a0 = aMid + sweep * 0.5;
  const a1 = aMid - sweep * 0.5;
  const pivotX = -0.22 * reach;
  const pivotY = -0.7 * reach;

  /** Point on the sweeping arc at s (0..1), optionally offset radially outward by `extraR` units. */
  const arcPos = (s: number, extraR = 0): Vec2 => {
    const a = lerp(a0, a1, s);
    const r = reach * (0.94 + 0.08 * Math.sin(s * Math.PI) + 0.08 * s * s) + extraR;
    return [pivotX + Math.cos(a) * r, pivotY + Math.sin(a) * r];
  };

  /** Angle of the mallet's forward tangent at s (clockwise overhead sweep: strike face leads, handle points to pivot). */
  const arcRot = (s: number): number => lerp(a0, a1, s) - Math.PI / 2;

  const cloudPos = arcPos(CLEAVE_S, 0.02 * reach);
  const cleaveAngle = arcRot(CLEAVE_S);
  // Steep diagonal cut across the cloud bank so both halves retain plump puffy cumulus lobes as they part.
  const splitCutAngle = cleaveAngle - 0.55;

  // Timing scaled by swingSpeed so even the slowest swing finishes comfortably before DURATION.
  const swingDur = 0.31 / swingSpeed;
  const impactAt = swingDur * IMPACT_U;
  const wakeDur = Math.min(DURATION - 0.1, swingDur * (0.94 + 0.32 * wakeLength));
  const cloudDur = Math.min(DURATION - 0.09, impactAt + 0.44);

  // Colour roles: primary, secondary, accent and core all carry substantial visual weight on both dark and light
  // backdrops so 1-colour and 3-colour recolours reach the entire effect.
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  // ---- 1. Puffy cloud bank: swells in intact, then cleaves cleanly into two plump separating halves on impact.
  const cloudQuad = cloudSize * (1.06 + 0.14 * (reach / 1.45));
  const impactCloudU = clamp01(impactAt / cloudDur);
  const splitCurve = (u: number): number => {
    if (u <= impactCloudU) return 0;
    return ease.outCubic(clamp01((u - impactCloudU) / (0.64 - impactCloudU * 0.35)));
  };
  const seamCurve = (u: number): number => {
    if (u <= impactCloudU) return 0;
    return bump(0.24)(clamp01((u - impactCloudU) / 0.34));
  };
  const cloudScale = (u: number): number => {
    if (u < 0.16) return cloudQuad * (0.38 + 0.62 * ease.outBack(u / 0.16));
    if (u < 0.68) return cloudQuad * (1 + 0.08 * seamCurve(u));
    return cloudQuad * Math.max(0, 1 - ease.inCubic((u - 0.68) / 0.28));
  };
  const cloudAlpha = flat ? 1 : keys([0, 0.25], [0.1, 1], [0.78, 0.96], [0.96, 0]);
  // Solid 3D cloud bank: one half of puffy lobes in space, instanced twice about the vertical cleave plane.
  // The halves sit together before impact, then separate in depth and tip apart while the bank swells and fades.
  // Canvas 2D falls back to the original puffy shader; WebGL2 and three draw the solid (silhouette at lite).
  const CLEAVE_YAW = 0.62;
  const cloudPos3: Vec3 = [cloudPos[0], 0, cloudPos[1]];
  const cloudRadius = (u: number): number => 0.27 * splitCurve(u) * cloudScale(u);
  const cloudTilt = (u: number): number => 0.22 * splitCurve(u);
  // Sunlit crown lobes, built solid in space (this layer also gives Canvas 2D the original puffy shader).
  fx.mesh({
    name: 'cloud', geometry: cloudUpperSolid, count: 2, variation: 0, dur: cloudDur,
    pos: cloudPos3, size: cloudScale, rot: CLEAVE_YAW, radius: cloudRadius, tilt: cloudTilt,
    color: 'primary', color2: 'secondary', color3: hot('cloud'),
    alpha: cloudAlpha, rim: 0.7, emissive: soft ? 0.14 : 0.04,
    fallback: { shape: cloudBank, spec: {
      name: 'cloud', dur: cloudDur, pos: cloudPos, size: cloudScale,
      color: 'primary', color2: 'secondary', color3: hot('cloud'),
      alpha: cloudAlpha, glow: soft ? 0.35 : 0,
      p: {
        puff: 1.0,
        split: calm ? (u) => 0.7 * splitCurve(u) : splitCurve,
        angle: splitCutAngle,
        seamGlow: calm ? (u) => 0.5 * seamCurve(u) : seamCurve,
        bloom: soft ? 0.72 : 0,
      },
    } },
  });
  // Deeper shaded underside lobes riding the exact same cleave motion.
  fx.mesh({
    name: 'cloud', geometry: cloudLowerSolid, count: 2, variation: 0, dur: cloudDur,
    pos: cloudPos3, size: cloudScale, rot: CLEAVE_YAW, radius: cloudRadius, tilt: cloudTilt,
    color: 'secondary', color2: 'primary', color3: hot('cloud'),
    alpha: cloudAlpha, rim: 0.55, emissive: soft ? 0.1 : 0.03, fallback: 'none',
  });

  // ---- 2. Crisp wind ribbon wake trailing behind the mallet head, plus a bright outer slipstream crest.
  const wLimit = Math.min(0.45 * reach, 0.28 * reach * sweep);
  const w = Math.min(wakeWidth, wLimit);
  const tailLag = lerp(0.18, 0.44, wakeNorm);
  const headCurve = (u: number): number => swingProgress(Math.min(1, (u * wakeDur) / swingDur));
  const tailCurve = (u: number): number => {
    const t = u * wakeDur;
    const delayed = clamp01((t - swingDur * tailLag) / Math.max(0.06, wakeDur - swingDur * tailLag));
    return ease.inOut(delayed);
  };
  const wakeWidthCurve = keys([0, w * 0.85], [0.22, w], [0.58, w * 0.8], [0.9, 0]);
  const wakeDepth = (s: number, u: number): number =>
    0.36 * reach * (s - 0.42) * (0.55 + 0.45 * ease.out(u));
  const wakePath = (s: number, u: number): Vec3 => {
    const drift = (calm ? 0.04 : 0.14) * reach * ease.out(u) * (0.25 + 0.75 * s);
    const p = arcPos(s, drift);
    return [p[0], p[1], wakeDepth(s, u)];
  };

  fx.ribbon({
    name: 'wake', dur: wakeDur, path: wakePath, head: headCurve, tail: tailCurve,
    width: wakeWidthCurve,
    taper: (s) => 0.28 + 0.72 * Math.sin(Math.min(1, s) * Math.PI * 0.78),
    color: soft ? ['secondary', 'primary', hot('wake')] : ['secondary', 'primary'],
    alpha: flat ? 1 : fall(0.68), glow: 0.75, segments: 28,
  });

  const crestPath = (s: number, u: number): Vec3 => {
    const drift = (calm ? 0.04 : 0.14) * reach * ease.out(u) * (0.25 + 0.75 * s) + 0.3 * wakeWidthCurve(u);
    const p = arcPos(s, drift);
    return [p[0], p[1], wakeDepth(s, u) + 0.10 * reach * Math.sin(s * Math.PI)];
  };
  const crestWidth = (extra: number) => keys([0, w * 0.28 + extra], [0.48, w * 0.25 + extra], [0.86, 0]);
  if (!soft && !inked && !onDark) {
    fx.ribbon({
      name: 'wake', dur: wakeDur * 0.92, path: crestPath, head: headCurve, tail: tailCurve,
      width: crestWidth(0.05 + 0.06 * w), color: 'secondary', alpha: 1, glow: 0, segments: 24,
    });
  }
  fx.ribbon({
    name: 'wake', dur: wakeDur * 0.92, path: crestPath, head: headCurve, tail: tailCurve,
    width: crestWidth(0),
    color: own('wake') ? ['secondary', 'primary', 'primary'] : ['primary', 'core', 'core'],
    alpha: flat ? 1 : fall(0.65), glow: 0.95, segments: 24,
  });

  // ---- 3. Chunky sweeping wooden mallet head riding the exact arc head so wind and lift never detach it.
  const malletBase = (0.5 + 0.2 * (reach / 1.45)) * (0.92 + 0.08 * Math.min(k, 1.4));
  const malletSize = (u: number): number => {
    const grow = u < 0.12 ? 0.45 + 0.55 * ease.out(u / 0.12) : 1;
    const hitPop = 1 + 0.18 * bump(0.35)(clamp01((u - IMPACT_U + 0.05) / 0.22));
    const exit = u > 0.74 ? Math.max(0, 1 - ease.inCubic((u - 0.74) / 0.26)) : 1;
    return malletBase * grow * hitPop * exit;
  };
  const malletDur = swingDur * 1.08;
  const malletSwing = (u: number): number => swingProgress(Math.min(1, u / 0.96));
  const malletR = reach * (0.94 + 0.08 * Math.sin(CLEAVE_S * Math.PI) + 0.08 * CLEAVE_S * CLEAVE_S);
  const solids = malletSolids(malletR, malletBase);
  const malletPos: Vec3 = [pivotX, 0, pivotY];
  // The solid swings about the fixed pivot: tilt turns its local z (barrel strike axis) to the arc tangent
  // and its local x back along the handle toward the pivot, so the barrel rides the exact arc head.
  const malletTilt = (u: number): number => Math.PI - lerp(a0, a1, malletSwing(u));
  const malletCol = own('mallet') ? 'primary' : 'accent';
  const malletFade = keys([0, 0.35], [0.08, 1], [0.8, 1], [1, 0]);
  const malletAlpha = (u: number): number => (flat ? 1 : malletFade(u));
  const malletFlash = (u: number): number => bump(0.3)(clamp01((u - IMPACT_U + 0.04) / 0.24));
  // Real 3D mallet: revolved wooden barrel head, extruded tapered handle and bright strike-face plate.
  fx.mesh({
    name: 'mallet', geometry: solids.barrel, size: 1, pos: malletPos, variation: 0, dur: malletDur,
    tilt: malletTilt, rot: 0,
    color: malletCol, color2: 'secondary', color3: hot('mallet'),
    alpha: malletAlpha, rim: 0.75, emissive: soft ? 0.2 : 0.06,
    fallback: { shape: malletHead, spec: {
      name: 'mallet', dur: malletDur,
      pos: (u: number) => arcPos(malletSwing(u), 0),
      rot: (u: number) => arcRot(malletSwing(u)),
      size: malletSize,
      color: malletCol, color2: 'secondary', color3: hot('mallet'),
      alpha: malletAlpha, glow: soft ? 0.48 : 0,
      p: { headW: 0.54, headH: 0.32, handle: 0.72, flash: malletFlash, bloom: soft ? 0.55 : 0 },
    } },
  });
  fx.mesh({
    name: 'mallet', geometry: solids.handle, size: 1, pos: malletPos, variation: 0, dur: malletDur,
    tilt: malletTilt, rot: 0,
    color: 'secondary', color2: 'secondary', color3: hot('mallet'),
    alpha: malletAlpha, rim: 0.45, emissive: soft ? 0.1 : 0.03, fallback: 'none',
  });
  fx.mesh({
    name: 'mallet', geometry: solids.glint, size: 1, pos: malletPos, variation: 0, dur: malletDur,
    tilt: malletTilt, rot: 0,
    color: hot('mallet'), color2: hot('mallet'), color3: hot('mallet'),
    alpha: (u: number) => (flat ? 1 : malletAlpha(u) * (0.35 + 0.65 * malletFlash(u))),
    rim: 0.25, emissive: 0.8, fallback: 'none',
  });

  // ---- 4. Impact air-ripple shock ring at the cloud cleave point (plus brief soft glow on soft themes).
  const ringR = (cloudSize * 0.86 + reach * 0.24) * Math.min(k, 1.3);
  if (flat) {
    fx.shape(solidRing, {
      name: 'airRing', at: impactAt, dur: 0.22, pos: cloudPos, size: ringR,
      color: own('airRing') ? 'primary' : 'accent', color2: hot('airRing'), glow: 0,
      p: { radius: ramp(0.22, 0.9, ease.outCubic), width: ramp(0.18, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'airRing', at: impactAt, dur: 0.22, pos: cloudPos, size: ringR * ROOM,
      color: own('airRing') ? 'primary' : 'accent', color2: hot('airRing'),
      alpha: fall(0.18, ease.out), glow: 0.9,
      p: { radius: ramp(0.2 / ROOM, 0.88 / ROOM, ease.outCubic), width: ramp(0.17 / ROOM, 0.028 / ROOM, ease.out), bloom: 0.8 },
    });
    if (!calm) {
      fx.shape(glow, {
        name: 'airRing', at: impactAt, dur: 0.14, pos: cloudPos, size: cloudSize * 0.85,
        color: own('airRing') ? 'primary' : 'accent', color2: hot('airRing'),
        alpha: ramp(0.75, 0, ease.out), glow: 1, p: { power: 1.8 },
      });
    }
  }

  // ---- 5. Bursting rain droplets flung out from the cleaved cloud, arcing and falling under real gravity.
  const dropCount = Math.max(2, Math.round(fx.p.droplets * fx.intensity));
  const dropSpeed = (0.8 + 0.35 * (reach / 1.45)) * (calm ? 0.58 : 1);
  const dropColor: readonly Role[] = own('raindrops')
    ? ['primary', 'primary', 'secondary']
    : onDark ? ['core', 'primary', 'secondary'] : ['primary', 'secondary'];
  const dropMaxLife = Math.min(0.42, DURATION - impactAt - 0.14);
  fx.sprites({
    name: 'raindrops', at: impactAt, emit: 0.06,
    sprite: pix ? 'square' : inked ? 'disc' : 'drop',
    count: dropCount,
    life: [dropMaxLife * 0.62, dropMaxLife],
    from: { shape: 'disc', r: cloudSize * 0.36, at: cloudPos },
    depthOffset: (p) => (p.r[3] - 0.5) * cloudSize * 0.9 * (0.3 + 0.7 * p.u),
    dir: cleaveAngle + 0.5,
    spread: calm ? 2.2 : 3.4,
    speed: [2.2 * dropSpeed, 5.2 * dropSpeed],
    gravity: 11.4,
    drag: 1.6,
    size: pix ? [0.06, 0.095] : [0.065, 0.105],
    aspect: pix ? [1.4, 2.0] : inked ? [1.5, 2.2] : [2.1, 3.4],
    rot: 'velocity',
    sizeOver: pix ? keys([0, 0.6], [0.15, 1], [0.75, 0.85], [1, 0]) : keys([0, 0.5], [0.15, 1], [0.8, 0.82], [1, 0.15]),
    alphaOver: pix ? undefined : fade(0.04, 0.28),
    color: dropColor,
    glow: soft ? 0.82 : 0.15,
  });

  // ---- 6. Bright water sparks bursting energetically from the cloud crack under real gravity.
  if (fx.p.sparks > 0) {
    const sparkCount = Math.max(1, Math.round(fx.p.sparks * fx.intensity));
    const sparkSpeed = (0.9 + 0.36 * (reach / 1.45)) * (calm ? 0.55 : 1);
    const sparkColor: readonly Role[] = own('sparks')
      ? ['primary', 'primary', 'secondary']
      : onDark ? ['core', 'accent', 'primary'] : ['accent', 'primary', 'secondary'];
    fx.sprites({
      name: 'sparks', at: impactAt, emit: 0.05,
      sprite: 'spark',
      count: sparkCount,
      life: [0.16, 0.33],
      from: { shape: 'disc', r: cloudSize * 0.26, at: cloudPos },
      depthOffset: (p) => (p.r[3] - 0.5) * cloudSize * 0.7 * (0.3 + 0.7 * p.u),
      dir: cleaveAngle,
      spread: calm ? 2.4 : 4.8,
      speed: [3.2 * sparkSpeed, 7.2 * sparkSpeed],
      gravity: 6.5,
      drag: 4.5,
      size: pix ? [0.055, 0.085] : [0.062, 0.1],
      aspect: pix ? [1, 1.4] : soft ? [2.6, 4.6] : [1.3, 2.1],
      rot: 'velocity',
      sizeOver: pix ? keys([0, 0.8], [0.18, 1], [0.7, 0.75], [1, 0]) : fall(0.32),
      alphaOver: pix ? undefined : fade(0.03, 0.38),
      color: sparkColor,
      glow: 1,
    });
  }

  // ---- 7. Curling buoyant vapour puffs lifting along the outer wake after the cleave reads cleanly.
  if (fx.p.vapour > 0) {
    const vapourCount = Math.max(1, Math.round(fx.p.vapour * fx.intensity));
    const puffScale = 0.82 + 0.22 * (cloudSize / 0.95);
    const vapourColor: readonly Role[] = own('vapour')
      ? ['primary', 'secondary']
      : onDark ? ['core', 'primary', 'secondary'] : ['primary', 'secondary'];
    const vapAt = impactAt + 0.04;
    const vapMaxLife = Math.min(0.41, DURATION - vapAt - 0.14);
    fx.sprites({
      name: 'vapour', at: vapAt, emit: 0.09,
      sprite: 'puff',
      count: vapourCount,
      life: [vapMaxLife * 0.6, vapMaxLife],
      from: { shape: 'arc', r: reach * 1.04, a0: lerp(a0, a1, 0.18), a1: lerp(a0, a1, 0.86), at: [pivotX, pivotY] },
      depthOffset: (p) => (p.r[3] - 0.5) * reach * 0.8 * (0.35 + 0.65 * p.u),
      spread: 2.6,
      speed: [0.65 * (calm ? 0.5 : 1), 1.85 * (calm ? 0.5 : 1)],
      gravity: -2.6,
      drag: 2.5,
      size: [0.105 * puffScale, 0.18 * puffScale],
      sizeOver: keys([0, 0.3], [0.22, 1], [0.72, 0.82], [1, 0]),
      rot: [-0.8, 0.8],
      spin: calm ? 0 : [-2.0, 2.0],
      wobble: calm ? undefined : { amp: 0.16, freq: 2.4 },
      alphaOver: pix ? undefined : fade(0.08, 0.4),
      color: vapourColor,
      glow: soft ? 0.45 : 0,
    });
  }

  // ---- 8. Impact light, tactile camera feel, and timed audio.
  fx.light({
    name: 'light', at: impactAt, dur: 0.28, pos: cloudPos, color: 'primary',
    intensity: keys([0, 0], [0.16, 1.5], [1, 0]), radius: reach * 3.4,
  });
  fx.feel({ at: impactAt, shake: 0.18, hitstop: 35, zoom: 0.03 });
  fx.sound('whoosh', { at: 0.01, volume: 0.75, pitch: 0.82 + 0.28 * swingSpeed });
  fx.sound('hit', { at: impactAt, volume: 0.85, pitch: 0.92 });
  fx.sound('sparkle', { at: impactAt + 0.05, volume: 0.55, pitch: 1.15 });
}

export default defineEffect({
  id: 'weather.cloud-cracking-mallets',
  title: 'Cloud-Cracking Mallets',
  category: 'weather',
  use: 'A whimsical weather-magic mallet swing cleaves a puffy cloud bank open into falling rain droplets, water sparks and curling vapour; place it on the caster pointing forward.',
  find: {
    en: ['cloud cracking mallet', 'mallet swing', 'weather magic', 'cloud split', 'rain burst', 'wind wake', 'water sparks', 'cloud cleave'],
    zh: ['破云木槌', '天气魔法', '劈云', '木槌挥击', '雨滴爆发', '气浪尾迹', '水花火花'],
  },
  events: ['attack.heavy', 'water.splash', 'weather.thunder'],
  timing: 'once',
  duration: DURATION,
  extent: 1.95,
  // At max reach (2.3), cloudSize (1.45), wakeLength (1.65), and droplets falling under gravity, everything stays within 4.1 units.
  extentMax: 4.1,
  elemental: true,
  kind: 'spray',
  objects: ['cloud', 'mallet'],
  params: {
    reach: { default: 1.45, min: 0.8, max: 2.3, about: 'Radius of the mallet swing arc in units; the wake, cloud placement and spray scale with it.' },
    swingSpeed: { default: 1, min: 0.72, max: 1.6, about: 'How briskly the mallet sweeps through the cloud: 0.72 is a heavy slow swing, 1.6 a snappy crack.' },
    wakeLength: { default: 1, min: 0.45, max: 1.65, about: 'Sweep span and trailing length of the crisp wind ribbon wake behind the mallet head.' },
    wakeWidth: { default: 0.44, min: 0.18, max: 0.72, about: 'Thickness of the wind ribbon wake at its broadest, in units.' },
    cloudSize: { default: 0.95, min: 0.5, max: 1.45, about: 'Size of the puffy cloud bank that splits apart on impact, in units.' },
    droplets: { default: 20, min: 4, max: 38, about: 'Number of rain droplets bursting out of the cleaved cloud and falling.' },
    sparks: { default: 16, min: 0, max: 32, about: 'Bright water sparks flung outward from the cloud crack; 0 for none.' },
    vapour: { default: 12, min: 0, max: 26, about: 'Curling vapour puffs billowing up off the wake and split cloud; 0 for none.' },
  },
  variants: {
    thunderhead: {
      about: 'A heavy storm-cloud crack: a broad violet-and-gold strike with a wide wind wake, big cloud bank and dense rain.',
      colors: ['#5c9cff', '#3d2a8a', '#ffd24a', '#fff6d6'],
      params: { reach: 1.85, swingSpeed: 0.8, wakeWidth: 0.62, cloudSize: 1.3, droplets: 32, sparks: 24, vapour: 18 },
      shake: 1.6,
      sounds: { hit: 'thunder' },
    },
    sunshower: {
      about: 'A warm sunshower crack: golden-apricot mallet arc bursting with cyan water sparks and light vapour.',
      colors: ['#ffbe42', '#ff7b3b', '#38d2ff', '#fffbe6'],
      params: { swingSpeed: 1.25, wakeLength: 1.35, droplets: 22, sparks: 28, vapour: 6 },
      glow: 1.3,
    },
    mistTap: {
      about: 'A compact gentle cloud tap: a smaller quick mallet flick releasing soft vapour curls with no water sparks or air ring.',
      colors: ['#7be3e8', '#3c8ea8', '#d8f9ff', '#ffffff'],
      params: { reach: 1.0, swingSpeed: 1.45, wakeLength: 0.65, wakeWidth: 0.24, cloudSize: 0.72, droplets: 10, sparks: 0, vapour: 20 },
      parts: { airRing: { off: true } },
      sounds: { hit: 'pop' },
    },
    monsoon: {
      about: 'A soaking downpour cleave: deep teal-indigo rain burst sweeping slower with a long trailing wake.',
      colors: ['#22b8cf', '#1b4999', '#8ce99a', '#e3fafc'],
      speed: 0.85,
      params: { wakeLength: 1.55, wakeWidth: 0.52, droplets: 36, sparks: 10, vapour: 22 },
    },
  },
  source: 'cloud-cracking-mallets/wooden-mallet-arc-wake',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
