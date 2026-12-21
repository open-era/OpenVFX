import { bump, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';
import { elbowConeShock, elbowWedge, strikingPad } from '../../shapes/impact-elbow-strike-cone-shock.ts';

type Params =
  | 'flashSize'
  | 'padGive'
  | 'sparkCount'
  | 'coneReach'
  | 'coneAngle'
  | 'wedgeSize'
  | 'sparkSpread';

const DURATION = 0.68;
// Moment the closing elbow wedge kisses the hanging pad face.
const CONTACT = 0.13;
// Duration of the pad layer so its spring-back and exit finish cleanly before the effect ends.
const PAD_DUR = 0.56;
// Pad quad half-size in units (includes 0.76 UV margin); its left striking face sits right at x = 0.05.
const PAD_SIZE = 1.47;
// 3D-first: the strike happens in space. The hanging pad is an upright cushion plate just behind the contact
// plane (PAD_Z toward the viewer); the elbow wedge swings in from the viewer's side (ELBOW_START_Z) and strikes
// the pad face at ELBOW_HIT_Z before recoiling; the cone shock expands forward from the contact plane at CONE_Z;
// the shock lines fan into a real 3D cone around +x (their z grows with sin of the fan angle); the contact flash
// blooms at FLASH_Z; and the sparks fan out in depth with depthOffset. A 2D host draws the x/y projection of
// exactly the same parts, so its picture, timing and colours are unchanged.
const PAD_Z = 0.06;
const ELBOW_START_Z = 0.86;
const ELBOW_HIT_Z = 0.14;
const ELBOW_END_Z = 0.44;
const CONE_Z = 0.18;
const FLASH_Z = 0.34;
const LINE_Z = 0.16;
const SPARK_Z = 0.14;

/** Elastic dent curve on the pad face: snaps deeply inward on contact, holds briefly, then springs back cleanly. */
function padDentCurve(give: number, calm: boolean): (u: number) => number {
  const peak = 0.56 * give;
  const bounce = calm ? 0.08 : 0.24;
  return (u) => {
    const t = u * PAD_DUR;
    if (t < CONTACT) return 0;
    const s = (t - CONTACT) / 0.34;
    if (s >= 1) return 0;
    if (s < 0.16) return peak * ease.outCubic(s / 0.16);
    if (s < 0.26) return peak;
    const k = (s - 0.26) / 0.74;
    const wave = Math.cos(k * Math.PI * (calm ? 1.0 : 2.3));
    const damp = Math.exp(-(calm ? 3.8 : 3.2) * k);
    return Math.max(-peak * bounce, peak * damp * wave);
  };
}

/** Horizontal recoil kick of the hanging pad on its strap after contact. */
function padRecoilCurve(give: number, calm: boolean): (u: number) => number {
  const amp = (calm ? 0.12 : 0.28) * give;
  return (u) => {
    const t = u * PAD_DUR;
    if (t < CONTACT) return 0;
    const s = (t - CONTACT) / 0.36;
    if (s >= 1) return 0;
    return amp * Math.exp(-3.8 * s) * Math.sin(s * Math.PI * (calm ? 1.15 : 2.35));
  };
}

/** Contact glow inside the pad's dented face: subtle idle sheen, flares at contact, cools during rebound. */
function padGlowCurve(give: number): (u: number) => number {
  const boost = 0.68 + 0.32 * Math.min(1, give / 0.6);
  return (u) => {
    const t = u * PAD_DUR;
    if (t < CONTACT) return 0.12 + 0.20 * ease.in(t / CONTACT);
    const s = (t - CONTACT) / 0.36;
    if (s >= 1) return 0;
    return boost * (1 - ease.out(s));
  };
}

/** Shared builder for full and reduced-motion versions so the two stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  const give = fx.p.padGive;
  const flashR = fx.p.flashSize * k;
  const coneReach = fx.p.coneReach * k;
  const coneAng = fx.p.coneAngle;
  const wedgeR = 1.24 * fx.p.wedgeSize * k;
  const spread = fx.p.sparkSpread;

  // When a game recolours a single part whose highlight uses 'core', swap 'core' for the part's main role so one
  // requested colour is not washed nearly white.
  const elbowHot: Role = fx.recoloured('elbow', true) ? 'primary' : 'core';
  const flashHot: Role = fx.recoloured('flash', true) ? 'primary' : 'core';
  const coneHot: Role = fx.recoloured('cone', true) ? 'accent' : 'core';

  // ---- 1. Hanging padded target on its strap: hangs still, dents deeply inward on contact, springs back, exits briskly.
  const padOpen = flat
    ? keys([0, 0.78], [0.05, 1], [0.86, 1], [0.96, 0])
    : keys([0, 0.94], [0.05, 1], [0.80, 1], [1, 0.88]);
  const padAlpha = flat
    ? 1
    : keys([0, 0.3], [0.05, 1], [0.76, 1], [1, 0]);
  const padDent = padDentCurve(give, calm);
  const padRecoil = padRecoilCurve(give, calm);
  fx.shape(strikingPad, {
    name: 'pad', dur: PAD_DUR, pos: [0.44, 0.04, PAD_Z], facing: 'upright', size: PAD_SIZE,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.42,
    alpha: padAlpha,
    p: {
      dent: padDent,
      recoil: padRecoil,
      glow: padGlowCurve(give),
      open: padOpen,
    },
  });

  // ---- 2. Bent elbow-shaped wedge of light closing the last few centimetres to the pad face.
  const wedgeDur = 0.28;
  const closeEnd = CONTACT / wedgeDur;
  const holdEnd = (CONTACT + 0.045) / wedgeDur;
  const startTipX = -(calm ? 0.26 : 0.44) * fx.p.wedgeSize;
  const hitTipX = 0.08 + 0.18 * give;
  const endTipX = -0.16 * fx.p.wedgeSize;

  const wedgeZ = (u: number): number => {
    if (u < closeEnd) {
      const f = u / closeEnd;
      return ELBOW_START_Z + (ELBOW_HIT_Z - ELBOW_START_Z) * (calm ? ease.out(f) : ease.inCubic(f));
    }
    if (u < holdEnd) return ELBOW_HIT_Z;
    const f = (u - holdEnd) / (1 - holdEnd);
    return ELBOW_HIT_Z + (ELBOW_END_Z - ELBOW_HIT_Z) * ease.outCubic(f);
  };

  const wedgePos = (u: number): readonly [number, number, number] => {
    let tipX: number;
    if (u < closeEnd) {
      const f = u / closeEnd;
      tipX = startTipX + (hitTipX - startTipX) * (calm ? ease.out(f) : ease.inCubic(f));
    } else if (u < holdEnd) {
      tipX = hitTipX;
    } else {
      const f = (u - holdEnd) / (1 - holdEnd);
      tipX = hitTipX + (endTipX - hitTipX) * ease.outCubic(f);
    }
    // Tip sits at uv.x = +0.59 inside the quad, so shift quad centre left by 0.59 * wedgeR.
    return [tipX - 0.59 * wedgeR, 0, wedgeZ(u)];
  };

  fx.shape(elbowWedge, {
    name: 'elbow', dur: wedgeDur, pos: wedgePos, facing: 'upright', size: wedgeR,
    color: 'primary', color2: elbowHot, color3: 'accent', glow: 0.85,
    alpha: flat ? 1 : keys([0, 0.45], [0.10, 1], [holdEnd, 1], [1, 0]),
    p: {
      charge: keys([0, 0.3], [closeEnd, 1], [holdEnd, 1], [1, 0.15]),
      open: flat
        ? keys([0, 0.86], [closeEnd, 1], [holdEnd, 0.95], [0.92, 0])
        : keys([0, 0.88], [closeEnd, 1], [holdEnd, 1], [1, 0.52]),
      fold: 0.82,
    },
  });

  // ---- 3. Cone-shaped shock front opening forward along +x from the point of contact.
  const coneQuad = coneReach / 0.78;
  fx.shape(elbowConeShock, {
    name: 'cone', at: CONTACT, dur: 0.36, pos: [0.26 * coneQuad, 0, CONE_Z], facing: 'upright', size: coneQuad,
    color: 'accent', color2: 'primary', color3: coneHot, glow: 0.9,
    alpha: flat ? 1 : keys([0, 0.96], [0.38, 0.86], [1, 0]),
    p: {
      radius: calm ? ramp(0.18, 0.68, ease.out) : ramp(0.14, 0.78, ease.outCubic),
      width: flat
        ? keys([0, 0.20], [0.22, 0.15], [0.86, 0])
        : ramp(0.19, 0.03, ease.out),
      angle: coneAng,
      echo: 0.65,
    },
  });

  // ---- 4. Stretched directional shock lines fanning out along the cone boundaries.
  const lineAngles = calm
    ? [coneAng * 0.62, -coneAng * 0.62]
    : [coneAng * 0.86, coneAng * 0.34, -coneAng * 0.34, -coneAng * 0.86];
  for (let i = 0; i < lineAngles.length; i += 1) {
    const a = lineAngles[i]!;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const outer = Math.abs(a) > coneAng * 0.5;
    const len = coneReach * (outer ? 1.02 : 0.88);
    const r0 = 0.14;
    fx.ribbon({
      name: 'lines', at: CONTACT + (outer ? 0.01 : 0.025), dur: 0.26,
      path: (s) => {
        const d = r0 + (len - r0) * s;
        return [d * ca, d * sa, LINE_Z + (d - r0) * sa * 0.55];
      },
      head: calm ? ramp(0.22, 0.9, ease.out) : ramp(0.14, 1.0, ease.outCubic),
      tail: keys([0, 0], [0.28, 0.14], [0.90, 1]),
      width: keys([0, 0.095], [0.26, 0.075], [0.90, 0]),
      taper: (s) => 0.25 + 0.75 * Math.sin(s * Math.PI),
      color: ['secondary', 'accent', 'primary'],
      alpha: flat ? 1 : fall(0.45, ease.out),
      glow: 0.9,
      segments: 12,
    });
  }

  // ---- 5. Short, sharp contact flash bloom right at the elbow-tip kiss.
  fx.shape(burst, {
    name: 'flash', at: CONTACT - 0.01, dur: 0.15, pos: [0, 0, FLASH_Z],
    size: calm ? ramp(flashR * 0.45, flashR * 0.82, ease.out) : ramp(flashR * 0.38, flashR, ease.outExpo),
    rot: fx.rand.angle(),
    color: 'primary', color2: flashHot, glow: 0.95,
    alpha: flat ? 1 : (calm ? keys([0, 0.75], [0.35, 0.65], [1, 0]) : fall(0.32, ease.out)),
    p: {
      spikes: 8, sharp: 2.3, jitter: 0.45,
      radius: flat ? keys([0, 0.52], [0.28, 0.95], [0.90, 0]) : 0.92,
      inner: flat ? keys([0, 0.28], [0.5, 0.12], [0.90, 0]) : ramp(0.28, 0.08),
    },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'flash', at: CONTACT - 0.01, dur: 0.18, pos: [0, 0, FLASH_Z],
      size: flashR * 1.35, color: 'primary', color2: flashHot, glow: 1,
      alpha: calm ? ramp(0.45, 0, ease.out) : ramp(0.75, 0, ease.out),
      p: { power: 1.8 },
    });
  }
  fx.light({
    name: 'flash', at: CONTACT, dur: 0.22,
    color: 'primary', intensity: fall(0.1, ease.out), radius: flashR * 3.2 + 1.2,
  });

  // ---- 6. Tight ring of pale sparks opening outward on contact, plus forward pad-impact grit with real gravity.
  const sparkColor: readonly Role[] = fx.recoloured('sparks', true)
    ? ['primary', 'accent', 'secondary']
    : ['core', 'accent', 'primary'];
  const sparkSizeOver = pix ? keys([0, 0.75], [0.2, 1], [0.82, 0.45], [1, 0]) : fall(0.28);
  const sparkAlphaOver = pix ? undefined : fall(0.35);

  fx.sprites({
    name: 'sparks', at: CONTACT, sprite: 'spark',
    count: fx.p.sparkCount * fx.intensity,
    life: [0.18, 0.36],
    from: { shape: 'ring', r: 0.20 * spread },
    speed: [3.2 * spread, 4.4 * spread],
    drag: 3.4,
    gravity: 7.2,
    size: [0.06, 0.095],
    aspect: [2.4, 4.0],
    rot: 'velocity',
    sizeOver: sparkSizeOver,
    alphaOver: sparkAlphaOver,
    depthOffset: (p) => SPARK_Z + (p.r[3] - 0.5) * 0.85 * spread * p.u,
    color: sparkColor,
    glow: 1,
  });

  fx.sprites({
    name: 'sparks', at: CONTACT + 0.02, sprite: 'mote',
    count: Math.max(4, Math.round(fx.p.sparkCount * 0.45)) * fx.intensity,
    life: [0.22, 0.42],
    from: { shape: 'line', from: [0.06, -0.26], to: [0.06, 0.26] },
    dir: 0,
    spread: Math.min(2.6, coneAng * 1.4),
    speed: [1.9 * spread, 4.2 * spread],
    drag: 2.3,
    gravity: 8.8,
    size: [0.055, 0.095],
    sizeOver: pix ? keys([0, 0.65], [0.2, 1], [0.80, 0.45], [1, 0]) : bump(0.18),
    alphaOver: pix ? undefined : fall(0.45),
    depthOffset: (p) => SPARK_Z + (p.r[3] - 0.5) * 0.75 * spread * p.u,
    color: ['secondary', 'primary', 'accent'],
    glow: 0.85,
  });

  // Solid thickness of the cushion: a vertical side wall swept back from the pad's right edge along depth.
  // At the front view it is edge-on and its z-only path projects to zero width in 2D, so the 2D sheet is
  // unchanged; at 45 degrees it reveals the slab behind the painted face, following the same dent and recoil.
  // Declared last so the layer seeds of every existing part stay the same and the 2D picture is unchanged.
  const padRightX = (u: number): number =>
    0.44 + (padRecoil(u) * 0.76 + 0.35 * 0.76 * padOpen(u) + 0.30 * padDent(u) * 0.76) * PAD_SIZE;
  const padMidY = 0.04 - 0.06 * 0.76 * PAD_SIZE;
  const padHeight = 2 * 0.54 * 0.76 * PAD_SIZE;
  fx.ribbon({
    name: 'pad', dur: PAD_DUR, segments: 3,
    path: (s, u) => [padRightX(u), padMidY, PAD_Z - 0.36 * s],
    width: (u) => padHeight * padOpen(u),
    taper: () => 1,
    color: ['secondary', 'secondary'],
    alpha: padAlpha,
    glow: 0.12,
  });

  // ---- Feel, signal and timed sounds.
  fx.signal('impact', CONTACT);
  fx.feel({ at: CONTACT, shake: 0.24, hitstop: 45, zoom: 0.04 });
  fx.sound('whoosh', { at: 0, volume: 0.45 });
  fx.sound('heavy', { at: CONTACT, volume: 0.9 });
  fx.sound('hit', { at: CONTACT + 0.02, volume: 0.65 });
}

export default defineEffect({
  id: 'impact.elbow-strike-cone-shock',
  title: 'Elbow Strike Cone Shock',
  category: 'impact',
  use: 'A close-range elbow strike lands on a padded target or open air: a bent wedge of light closes to the pad, denting it inward as a tight ring of pale sparks and a cone-shaped shock burst outward.',
  find: {
    en: ['elbow strike', 'cone shock', 'pad strike', 'martial arts hit', 'close impact', 'melee shockwave', 'pad dent'],
    zh: ['肘击', '锥形冲击波', '击打靶垫', '近身重击', '冲击波', '格斗打击'],
  },
  events: ['hit.heavy', 'attack.melee', 'hit.crit'],
  timing: 'once',
  duration: DURATION,
  attack: CONTACT,
  extent: 2.05,
  center: [0.2, 0],
  // At max coneReach (2.3) the cone quad reaches x = +3.30 (3.10 from center.x = 0.2); at max wedgeSize (1.4) the
  // closing wedge reaches x = -2.90 (3.10 from center.x = 0.2).
  extentMax: 3.3,
  elemental: true,
  params: {
    flashSize: {
      default: 0.72, min: 0.3, max: 1.35,
      about: 'Radius of the contact flash burst in units when the elbow tip meets the pad.',
    },
    padGive: {
      default: 0.48, min: 0.12, max: 0.85,
      about: 'How deeply the hanging pad face dents inward on contact and recoils before springing back.',
    },
    sparkCount: {
      default: 18, min: 6, max: 42,
      about: 'Number of pale sparks opening outward in the contact ring.',
    },
    coneReach: {
      default: 1.65, min: 0.85, max: 2.3,
      about: 'How far forward the cone-shaped shock front expands in units.',
    },
    coneAngle: {
      default: 0.98, min: 0.45, max: 1.5,
      about: 'Half-angle of the shock cone in radians; small is a tight needle, large a wide blast.',
    },
    wedgeSize: {
      default: 0.95, min: 0.55, max: 1.4,
      about: 'Size of the bent elbow-shaped wedge of light closing toward the pad.',
    },
    sparkSpread: {
      default: 1.0, min: 0.55, max: 1.65,
      about: 'How wide and fast the ring of contact sparks opens outward from the impact point.',
    },
  },
  variants: {
    heavy: {
      about: 'A bone-rattling heavy elbow: deep pad dent, wide fiery shock cone, larger contact flash and dense sparks.',
      colors: ['#ff8a1f', '#b82510', '#ffe066', '#fff9e0'],
      params: { flashSize: 1.15, padGive: 0.82, sparkCount: 34, coneReach: 2.05, coneAngle: 1.3, wedgeSize: 1.25 },
      shake: 1.8,
    },
    snappy: {
      about: 'A quick, tight training tap: compact flash, shallow pad give, narrow shock cone and fast crisp ring.',
      colors: ['#5ce1ff', '#1b5e8a', '#d8f8ff'],
      speed: 1.35, scale: 0.82,
      params: { flashSize: 0.45, padGive: 0.2, sparkCount: 10, coneReach: 1.05, coneAngle: 0.55, sparkSpread: 0.72 },
    },
    shockwave: {
      about: 'An open-air elbow shock: no striking pad, releasing a wide electric cone front and stretched shock lines.',
      colors: ['#6e56ff', '#28a8ff', '#b8f4ff'],
      params: { coneReach: 2.2, coneAngle: 1.45, flashSize: 0.95, sparkCount: 24, sparkSpread: 1.35 },
      parts: { pad: { off: true } },
    },
    sparring: {
      about: 'A cushioned gym impact: deep springy pad recoil in mint and warm sand with no harsh shock lines.',
      colors: ['#38d996', '#d99a4a', '#a8ffe0'],
      speed: 0.86,
      params: { padGive: 0.85, flashSize: 0.48, sparkCount: 14, coneReach: 1.15, coneAngle: 0.75 },
      parts: { lines: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
