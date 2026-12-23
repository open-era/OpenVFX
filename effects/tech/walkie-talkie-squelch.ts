import { clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { telescopingWhip, walkieHandset } from '../../shapes/tech-walkie-talkie-squelch.ts';

type Param =
  | 'whipLength'
  | 'snapSpeed'
  | 'sectionCount'
  | 'tipWobble'
  | 'handsetScale'
  | 'waveSpread'
  | 'sparks'
  | 'staticMotes';

const DURATION = 1.35;
const UP = Math.PI / 2;

/** Builds a curved radio-broadcast arc path fanning outward to the left or right of the antenna tip. */
function makeSquelchArc(
  tipX: number,
  tipY: number,
  side: number,
  rStart: number,
  rEnd: number,
  spanRad: number,
): (s: number, u: number) => Vec3 {
  const baseAng = side > 0 ? 0 : Math.PI;
  return (s: number, u: number): Vec3 => {
    const r = rStart + (rEnd - rStart) * ease.outCubic(u);
    const a = baseAng + (s - 0.5) * spanRad;
    return [tipX + Math.cos(a) * r, tipY + Math.sin(a) * r, 0.34 * r * Math.cos(2 * (a - baseAng))];
  };
}

/** Shared builder for both standard and reduced-motion playback. */
function buildWalkie(fx: Fx<Param>, calm: boolean): void {
  const { whipLength: whipLen, snapSpeed: speed, sectionCount, tipWobble, handsetScale: hScale, waveSpread, sparks, staticMotes } = fx.p as Record<Param, number>;
  const sections = Math.round(sectionCount);
  const wobbleAmt = tipWobble * (calm ? 0.25 : 1);
  const scatter = fx.rand.range(0.36, 0.56);
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;

  // Handset anchors at the bottom; telescoping whip emerges seamlessly from inside its top metallic ferrule.
  const handsetY = -0.82;
  const handsetQuad = 1.06 * hScale;
  // In walkieHandset, collar top sits at y = +0.62 in uv units; tuck whip base slightly inside collar for zero gap.
  const baseY = handsetY + handsetQuad * 0.55;

  // Whip quad sized so 1.54 uv height equals exact whipLen, with generous horizontal margin for springy tip wobble.
  const whipQuadH = whipLen / 1.54;
  const whipQuadW = Math.max(0.88, whipLen * 0.48);
  // yBase inside telescopingWhip is -0.82 -> quad center sits at baseY + 0.82 * whipQuadH.
  const whipCenterY = baseY + 0.82 * whipQuadH;
  const tipY = baseY + whipLen;

  // Total time taken for all sections to click open (starts at 0.04 s right as handset settles in).
  const whipStart = 0.04;
  const snapDur = Math.min(0.64, Math.max(0.24, 0.48 / speed));
  const whipRun = 1.14;

  // Stepped clicking extension curve: each section snaps out cleanly, then the whip slides back inside the collar before handset closes.
  const extendAt = (u: number): number => {
    const t = u * whipRun;
    if (t >= snapDur) {
      const retT = clamp01((u - 0.72) / 0.2);
      return 1 - ease.in(retT);
    }
    const slot = snapDur / sections;
    const idx = Math.min(sections - 1, Math.floor(t / slot));
    const local = (t - idx * slot) / slot;
    const stepFrac = ease.outCubic(clamp01(local / 0.7));
    return (idx + stepFrac) / sections;
  };

  // Springy damped lateral tip wobble triggered the moment the final section locks into place.
  const wobbleAt = (u: number): number => {
    const t = u * whipRun;
    if (t < snapDur || u > 0.76) return 0;
    const dt = t - snapDur;
    const decay = Math.exp(-dt * 4.8) * (1 - clamp01((u - 0.66) / 0.1));
    return 0.24 * wobbleAmt * Math.sin(dt * 26) * decay;
  };

  // 1. Chunky retro plastic handset at the bottom with speaker grille, side PTT button and lit transmit LED.
  const faceSize = (u: number) => handsetQuad * (0.45 + 0.55 * ease.outBack(clamp01(u / 0.14)));
  const close = keys([0, 0], [0.78, 0], [0.95, 1], [1, 1]);
  const shellSize = (u: number) => faceSize(u) * (1 - close(u));
  const alpha = flat ? 1 : keys([0, 0.25], [0.08, 1], [0.8, 1], [0.95, 0], [1, 0]);
  fx.mesh({ name: 'handset', dur: 1.26, pos: [0, 0, handsetY], size: shellSize, alpha,
    geometry: { kind: 'extrude', depth: 0.36, bevel: 0.04, outline: [
      [-0.31, -0.6], [0.31, -0.6], [0.41, -0.5], [0.41, 0.4], [0.31, 0.5],
      [0.1, 0.5], [0.1, 0.62], [-0.1, 0.62], [-0.1, 0.5], [-0.31, 0.5], [-0.41, 0.4], [-0.41, -0.5],
    ] }, color: 'secondary', color2: 'primary', color3: 'accent', fallback: 'none', emissive: 0 });
  fx.shape(walkieHandset, {
    name: 'handset',
    dur: 1.26,
    facing: 'upright', pos: u => [0, handsetY, 0.185 * shellSize(u)],
    size: faceSize,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: flat ? 0 : 0.2,
    alpha,
    p: {
      lamp: (u: number): number => {
        const t = u * 1.26;
        if (t < snapDur * 0.85) return 0.3;
        return 0.35 + 0.65 * Math.sin(clamp01((t - snapDur * 0.85) / 0.55) * Math.PI);
      },
      close,
      solid: flat ? 1 : 0,
    },
  });

  // 2. Stepped telescoping silver whip antenna sliding out of the handset collar with locking joints and tip wobble.
  fx.shape(telescopingWhip, {
    name: 'whip',
    at: whipStart,
    dur: whipRun,
    facing: 'upright', pos: [0, whipCenterY, 0.02],
    size: [whipQuadW, whipQuadH],
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: flat ? 0 : 0.35,
    alpha: flat ? 1 : keys([0, 0.3], [0.06, 1], [0.78, 1], [0.94, 0], [1, 0]),
    p: {
      extend: extendAt,
      sections,
      wobble: wobbleAt,
      close: keys([0, 0], [0.82, 0], [0.95, 1], [1, 1]),
      solid: flat ? 1 : 0,
    },
  });

  // 3. Crisp small rings of light and click sparks popping right at each telescoping section joint as it locks.
  const slot = snapDur / sections;
  const ringDur = 0.26;
  const sparksPerJoint = (sparks / sections) * k;
  for (let i = 0; i < sections; i++) {
    const lockTime = whipStart + (i + 0.7) * slot;
    const jointY = baseY + ((i + 1) / sections) * whipLen;
    const isTop = i === sections - 1;
    const ringSize = (isTop ? 0.58 : 0.44) * Math.sqrt(whipLen / 1.9);
    if (flat) {
      fx.shape(solidRing, {
        name: 'jointRings',
        at: lockTime,
        dur: ringDur,
        facing: [0, 0.65, 1], pos: [0, jointY, 0.02],
        size: ringSize,
        color: 'accent',
        color2: 'core',
        glow: 0,
        p: {
          radius: ramp(0.18, 0.88, ease.outCubic),
          width: keys([0, 0.16 * Math.sqrt(chunk)], [0.55, 0.09 * Math.sqrt(chunk)], [0.92, 0], [1, 0]),
        },
      });
    } else {
      fx.shape(ring, {
        name: 'jointRings',
        at: lockTime,
        dur: ringDur,
        facing: [0, 0.65, 1], pos: [0, jointY, 0.02],
        size: ringSize * 1.15,
        color: 'accent',
        color2: 'core',
        glow: 0.9,
        alpha: keys([0, 0.2], [0.16, 0.95], [0.9, 0], [1, 0]),
        p: {
          radius: ramp(0.16 / 1.15, 0.86 / 1.15, ease.outCubic),
          width: ramp(0.16 / 1.15, 0.035 / 1.15),
          bloom: 0.75,
        },
      });
    }

    // 5. Crisp metallic click sparks popping directly out of this locking antenna joint under real gravity.
    if (sparks > 0) {
      fx.sprites({
        name: 'sparks',
        sprite: 'spark',
        at: lockTime,
        count: Math.max(1, sparksPerJoint),
        emit: 0.04,
        life: [0.22, 0.42],
        from: { shape: 'ring', r: 0.08, at: [0, jointY] },
        depthOffset: p => 0.02 + (p.r[3] - 0.5) * scatter * p.u,
        dir: UP,
        spread: 2.6,
        speed: calm ? [0.55, 1.15] : [0.95, 2.25],
        gravity: 4.5,
        drag: 2.0,
        size: [0.06, 0.1],
        aspect: [2.0, 3.2],
        sizeOver: flat
          ? keys([0, 0.4], [0.16, 1], [0.74, 0.8], [1, 0])
          : keys([0, 0.4], [0.16, 1], [0.8, 0.65], [1, 0.15]),
        alphaOver: flat ? undefined : fade(0.08, 0.34),
        color: ['core', 'accent', 'primary'],
        glow: flat ? 0 : 0.9,
      });
    }

    // Mechanical click sound for each locking telescoping section.
    fx.sound('pop', { at: lockTime, pitch: 1.32 + i * 0.18, volume: isTop ? 0.65 : 0.48 });
  }

  // 4. Curved radio squelch wave arcs fanning outward left and right from the wobbling antenna tip.
  const arcBaseW = (0.095 + 0.032 * waveSpread) * (flat ? 1.18 : 1);
  const sides: readonly number[] = [-1, 1];
  const waveCount = calm ? 1 : 2;
  sides.forEach((side) => {
    for (let w = 0; w < waveCount; w++) {
      const startAt = whipStart + snapDur + w * 0.1;
      const rStart = 0.22 + w * 0.09;
      const rEnd = (0.86 + w * 0.36) * waveSpread;
      fx.ribbon({
        name: 'squelchWaves',
        at: startAt,
        dur: 0.4,
        path: makeSquelchArc(0, tipY, side, rStart, rEnd, 1.45),
        head: ramp(0.1, 1, ease.outCubic),
        tail: keys([0, 0], [0.35, 0.04], [0.92, 0.98], [1, 1]),
        width: keys([0, arcBaseW * 0.48], [0.22, arcBaseW], [0.74, arcBaseW * 0.45], [1, 0]),
        taper: (s: number): number => Math.sin(clamp01(s) * Math.PI) ** 0.55,
        color: ['accent', 'core', 'primary'],
        alpha: 1,
        glow: flat ? 0 : 0.88,
        segments: 14,
      });
    }
  });

  // 6. Radio squelch static motes drifting gently upward around the wobbling tip.
  if (staticMotes > 0) {
    fx.sprites({
      name: 'staticMotes',
      sprite: 'mote',
      at: snapDur * 0.9,
      count: staticMotes * k,
      emit: 0.24,
      life: [0.24, 0.44],
      from: { shape: 'ring', r: 0.28 * waveSpread, at: [0, tipY] },
      depthOffset: p => 0.02 + (p.r[2] - 0.5) * scatter * waveSpread * (0.45 + p.u),
      dir: UP,
      spread: 2.2,
      speed: calm ? [0.2, 0.48] : [0.35, 0.85],
      gravity: -0.7,
      drag: 2.4,
      size: [0.065, 0.12],
      sizeOver: keys([0, 0], [0.24, 1], [0.74, 0.65], [1, 0]),
      alphaOver: flat ? undefined : fade(0.1, 0.34),
      color: ['core', 'accent'],
      glow: flat ? 0 : 0.92,
    });
  }

  // Radio squelch transmission pulse light at the tip.
  fx.light({
    name: 'squelchWaves',
    at: snapDur * 0.85,
    dur: 0.55,
    pos: [0, tipY],
    color: 'accent',
    intensity: keys([0, 0.15], [0.18, calm ? 0.85 : 1.4], [1, 0]),
    radius: 2.2 * waveSpread,
  });

  // Subtle tactile antenna-lock snap feel and squelch static chirp.
  fx.feel(calm ? { hitstop: 16 } : { shake: 0.14, hitstop: 22 });
  fx.sound('zap', { at: snapDur, pitch: 1.45, volume: 0.44 });
}

export default defineEffect({
  id: 'tech.walkie-talkie-squelch',
  title: 'Walkie-talkie whip snap',
  category: 'tech',
  source: 'walkie-talkie-squelch/telescoping-whip-snap-out',
  use: 'A telescoping silver whip antenna snaps out of a chunky retro handset in clicking sections with joint light rings, tip wobble and radio squelch waves. Play it where a character opens a radio call.',
  find: {
    en: [
      'walkie talkie',
      'squelch',
      'whip antenna',
      'telescoping antenna',
      'radio call',
      'handset',
      'radio static',
      'antenna snap',
    ],
    zh: ['对讲机', '天线弹出', '静噪电波', '无线电呼叫', '伸缩天线', '复古对讲机'],
  },
  events: ['ui.ready', 'ui.confirm', 'enemy.alert'],
  timing: 'once',
  duration: DURATION,
  kind: 'rings',
  center: [0, 0.35],
  extent: 2.2,
  // At whipLength 3.0 with handsetScale 1.35 and waveSpread 1.75, tip + squelch waves stay inside 4.2 around center [0, 0.35].
  extentMax: 4.3,
  elemental: true,
  params: {
    whipLength: {
      default: 1.9,
      min: 1.0,
      max: 3.0,
      about: 'Full extended length of the telescoping silver whip antenna, in units.',
    },
    snapSpeed: {
      default: 1,
      min: 0.5,
      max: 1.9,
      about: 'How rapidly the telescoping antenna sections click open and lock: 0.5 slides steadily, 1.9 snaps almost at once.',
    },
    sectionCount: {
      default: 3,
      min: 2,
      max: 5,
      about: 'Number of stepped telescoping antenna sections that click out with joint rings; rounded to a whole number.',
    },
    tipWobble: {
      default: 1,
      min: 0.15,
      max: 1.85,
      about: 'Amplitude of the springy side-to-side wobble at the antenna tip after the final lock click.',
    },
    handsetScale: {
      default: 1,
      min: 0.65,
      max: 1.35,
      about: 'Overall scale of the chunky plastic walkie-talkie handset.',
    },
    waveSpread: {
      default: 1,
      min: 0.45,
      max: 1.75,
      about: 'Reach and width of the radio squelch arcs fanning outward from the antenna tip.',
    },
    sparks: {
      default: 14,
      min: 0,
      max: 34,
      about: 'Tiny metallic click sparks popping from the locking antenna joints; 0 for none.',
    },
    staticMotes: {
      default: 12,
      min: 0,
      max: 30,
      about: 'Radio static motes twinkling around the wobbling tip as squelch opens; 0 for none.',
    },
  },
  variants: {
    retroToy: {
      about: 'A bright yellow-and-slate retro kids handset with a snappy three-section whip and lively cyan squelch arcs.',
      colors: ['#ffd447', '#354866', '#66f0ff'],
      params: { sectionCount: 3, tipWobble: 1.25 },
    },
    fieldRadio: {
      about: 'A rugged olive tactical transceiver with a tall five-section whip, steady click cadence and wide radio waves.',
      colors: ['#8ec46c', '#29402e', '#ffe066'],
      params: { whipLength: 2.75, sectionCount: 5, snapSpeed: 0.75, waveSpread: 1.55 },
    },
    sleepoverNight: {
      about: 'A glowing midnight-violet walkie-talkie on a quiet night channel with gentle wobble and no joint sparks.',
      colors: ['#9b7aff', '#241a4d', '#ff7ae2'],
      params: { snapSpeed: 0.65, tipWobble: 0.5, sparks: 0, staticMotes: 24 },
      parts: { sparks: { off: true } },
    },
    quickPing: {
      about: 'A compact pocket handset with a short two-section whip snapping out at top speed and tight narrow arcs.',
      params: { handsetScale: 0.72, whipLength: 1.15, sectionCount: 2, snapSpeed: 1.85, waveSpread: 0.7 },
    },
    overdrive: {
      about: 'A high-power amber-crimson radio burst with fierce whip wobble, wide squelch arcs and heavy joint sparks.',
      colors: ['#ff6e3a', '#4a1b2c', '#fff066'],
      params: { tipWobble: 1.75, waveSpread: 1.7, sparks: 30, staticMotes: 26 },
    },
  },
  build(fx) {
    buildWalkie(fx, false);
  },
  reduced(fx) {
    buildWalkie(fx, true);
  },
});
