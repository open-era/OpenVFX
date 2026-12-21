import { defineEffect, ease, fall, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { buckleSnapGlint, skiBuckleClasp } from '../../shapes/ambient-ski-boot-buckle-clasps.ts';

type Param =
  | 'snapForce'
  | 'glintSize'
  | 'springBounce'
  | 'buckleSize'
  | 'toothCount'
  | 'openAngle'
  | 'frostChips'
  | 'snowDust';

const DURATION = 1.15;
// All layers close cleanly before this share so stepped themes (12 fps pixel, 15 fps toon) end spotless.
const END_SHARE = 0.86;

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function buildBuckleClasp(fx: Fx<Param>, calm: boolean): void {
  const { snapForce, glintSize, springBounce, buckleSize, openAngle } = fx.p as Record<Param, number>;
  const toothCount = Math.round(fx.p.toothCount);
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const px = fx.look.theme.pixel;

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const endTime = DURATION * END_SHARE;
  const wScale = buckleSize * (0.9 + 0.1 * k);
  const hScale = buckleSize * 0.84 * (0.9 + 0.1 * k);

  // Stronger snapForce swings the buckle down faster into its catch notch.
  const snapU = calm ? 0.18 : lerp(0.42, 0.24, Math.min(1, Math.max(0, (snapForce - 0.5) / 1.3)));
  const snapTime = endTime * snapU;
  const closeU = 0.68;

  const shrinkCurve = (u: number): number => {
    if (u < 0.06) return calm ? 1 : 0.82 + 0.18 * ease.outCubic(u / 0.06);
    if (u < closeU) return 1;
    const p = Math.min(1, (u - closeU) / Math.max(0.01, 0.94 - closeU));
    const s = 1 - ease.in(p);
    return flat && s < 0.34 ? 0 : Math.max(0, s);
  };

  // Mechanical lever angle curve: cocked open -> fast accelerating slam -> damped spring overshoot bounce -> flush lock.
  const leverAngle = (u: number): number => {
    if (calm) return u < snapU ? openAngle * 0.25 : 0;
    if (u < 0.06) return openAngle;
    if (u < snapU) {
      const t = (u - 0.06) / Math.max(0.01, snapU - 0.06);
      return openAngle * (1 - ease.in(t));
    }
    const post = (u - snapU) / Math.max(0.01, 0.32);
    if (post >= 1 || springBounce <= 0.01) return 0;
    // Damped spring overshoot: brief compression past 0, crisp upward rebound, then settles flat into the notch.
    const amp = (0.14 + 0.22 * springBounce) * (0.75 + 0.25 * snapForce);
    return -Math.sin(post * Math.PI * 2.5) * Math.exp(-post * 3.1) * amp;
  };

  // Travelling specular lock sheen zips across the locked lever & bail right after snap impact.
  const sheenCurve = (u: number): number => {
    if (u < snapU) return 0;
    const p = (u - snapU) / 0.28;
    return p >= 1 ? 0 : ease.outCubic(p);
  };

  // 1. Stylized ski-boot cuff shell, toothed ratchet rack, hinge, wire bail, and swinging contoured plastic buckle.
  const height = 0.72;
  const recess = height * (2 - Math.sqrt(3));
  const face = (u: number) => 0.16 * wScale * shrinkCurve(u) - recess;
  const fade = flat ? 1 : keys([0, 0.72], [0.07, 1], [closeU, 1], [0.95, 0]);
  fx.mesh({ name: 'buckle', dur: endTime, pos: [0, recess, height], size: u => wScale * shrinkCurve(u),
    geometry: { kind: 'extrude', depth: 0.30, bevel: 0.045, outline: [
      [-0.74, -0.33], [-0.68, -0.38], [0, -0.34], [0.68, -0.38], [0.74, -0.33],
      [0.74, -0.16], [0.67, -0.10], [0, -0.06], [-0.67, -0.10], [-0.74, -0.16],
    ] }, alpha: fade, color: 'secondary', color2: 'secondary', color3: 'accent', rim: 0.45, fallback: 'none' });
  for (const layer of [0, 1, 2]) fx.shape(skiBuckleClasp, {
    name: 'buckle', facing: 'upright', pos: u => [0, height, face(u) + layer * 0.062 * wScale * shrinkCurve(u)],
    dur: endTime,
    size: [wScale, hScale],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.56 : 0.08,
    alpha: fade,
    p: {
      layer, angle: leverAngle,
      locked: (u: number) => (u >= snapU ? 1 : 0),
      sheen: sheenCurve,
      teeth: toothCount,
      shrink: shrinkCurve,
      px,
    },
  });

  // 2. Curved motion-arc swoop tracing the outer tip of the buckle wire bail as it swings swiftly down into the notch.
  const pivotX = -0.48 * wScale;
  const pivotY = height - 0.04 * hScale;
  const leverRadX = 0.86 * wScale;
  const leverRadY = 0.86 * hScale;
  const arcDur = Math.max(0.22, snapTime + 0.02);
  fx.ribbon({
    name: 'swingArc',
    at: 0.03,
    dur: arcDur,
    path: (s) => {
      const a = lerp(openAngle, 0.05, s);
      return [pivotX + Math.cos(a) * leverRadX, pivotY + Math.sin(a) * leverRadY,
        wScale * (0.222 + 0.044 * Math.sin(a)) - recess];
    },
    head: calm ? 0.85 : ramp(0.08, 1, ease.outCubic),
    tail: calm ? 0.15 : keys([0, 0], [0.42, 0], [0.92, 1]),
    width: keys([0, 0.065 * buckleSize], [0.35, 0.105 * buckleSize], [0.85, 0.02 * buckleSize], [1, 0]),
    taper: (s: number) => Math.sin(Math.min(1, Math.max(0, s)) * Math.PI) ** 0.45,
    color: own('swingArc') ? ['primary', 'accent'] : soft ? ['accent', 'primary', hot('swingArc')] : 'accent',
    alpha: flat ? 1 : fall(0.62),
    glow: soft ? 0.82 : 0.12,
    segments: 20,
  });

  // 3. Sharp specular white/accent snap glint and crisp expanding click-lock ring right on the catch notch.
  const notchX = 0.36 * wScale;
  const notchY = height + 0.02 * hScale;
  const notchZ = 0.23 * wScale - recess;
  const glintDur = Math.max(0.32, endTime - snapTime - 0.04);
  const glintScale = buckleSize * (0.46 + 0.24 * glintSize) * (0.9 + 0.1 * k);
  const glintShrink = (u: number): number => {
    const s = u < 0.16 ? 0.55 + 0.45 * ease.outCubic(u / 0.16) : 1 - ease.in((u - 0.16) / 0.84);
    return flat && s < 0.32 ? 0 : Math.max(0, s);
  };
  fx.shape(buckleSnapGlint, {
    name: 'snapGlint',
    at: snapTime,
    dur: glintDur,
    facing: 'upright', pos: [notchX, notchY, notchZ],
    size: [glintScale, glintScale],
    color: 'accent',
    color2: own('snapGlint') ? 'accent' : 'core',
    color3: 'primary',
    glow: soft ? 1.05 : 0.15,
    alpha: flat ? 1 : keys([0, 0.95], [0.22, 1], [0.7, 0.55], [0.95, 0]),
    p: {
      prog: calm ? 0.32 : ramp(0, 1, ease.outCubic),
      glint: glintSize * (0.85 + 0.15 * snapForce),
      ring: springBounce,
      shrink: glintShrink,
      px,
    },
  });

  // 4. Crisp jagged frost chips sheared off the cold shell on snap impact, arching outward and dropping onto the snow.
  if (fx.p.frostChips >= 1) {
    const chipLifeMax = Math.max(0.28, endTime - snapTime - 0.05);
    fx.sprites({
      name: 'frostChips',
      sprite: 'shard',
      at: snapTime,
      count: fx.p.frostChips * n,
      emit: 0.04,
      life: [chipLifeMax * 0.58, chipLifeMax * 0.94],
      from: { shape: 'line', from: [notchX - 0.24 * wScale, notchY - 0.06 * hScale], to: [notchX + 0.18 * wScale, notchY + 0.05 * hScale] },
      depthOffset: p => notchZ + (p.r[3] - 0.5) * p.u * wScale * snapForce,
      dir: 1.15 + fx.rand.range(-0.35, 0.35),
      spread: 1.7,
      speed: [1.75 * snapForce * k, 3.25 * snapForce * k],
      drag: 1.15,
      gravity: 9.2,
      spin: [-10, 10],
      size: [0.11, 0.19],
      sizeOver: pix ? keys([0, 0.9], [0.22, 1], [0.72, 0.82], [1, 0]) : keys([0, 0.85], [0.2, 1], [0.76, 0.78], [1, 0.1]),
      alphaOver: pix ? undefined : fall(0.55),
      color: own('frostChips') ? ['accent', 'primary'] : soft ? ['core', 'accent', 'secondary'] : ['accent', 'secondary'],
      glow: soft ? 0.78 : 0.1,
    });
  }

  // 5. Fine cold snow dust puffs shaken loose along the cuff seam at lock impact, settling downward under gravity.
  if (fx.p.snowDust >= 1) {
    const dustLifeMax = Math.max(0.24, endTime - snapTime - 0.06);
    fx.sprites({
      name: 'snowDust',
      sprite: 'puff',
      at: snapTime + 0.01,
      count: fx.p.snowDust * n,
      emit: 0.08,
      life: [dustLifeMax * 0.5, dustLifeMax * 0.88],
      from: { shape: 'line', from: [-0.42 * wScale, height - 0.14 * hScale], to: [0.54 * wScale, height - 0.12 * hScale] },
      depthOffset: p => 0.16 * wScale - recess + (p.r[3] - 0.5) * p.u * 0.42 * wScale,
      dir: 1.55,
      spread: 2.2,
      speed: [0.55 * snapForce * k, 1.55 * snapForce * k],
      drag: 2.6,
      gravity: 3.2,
      size: [0.09, 0.16],
      sizeOver: pix ? keys([0, 0.55], [0.22, 1], [0.7, 0.75], [1, 0]) : keys([0, 0.4], [0.25, 1], [0.75, 0.8], [1, 0.1]),
      alphaOver: pix ? undefined : fall(0.45),
      color: own('snowDust') ? ['secondary', 'primary'] : ['secondary', 'accent'],
      glow: soft ? 0.42 : 0,
    });
  }

  // 6. Crisp specular cold light pop right at the ratchet lock notch.
  fx.light({
    name: 'light',
    at: snapTime,
    dur: glintDur,
    pos: [notchX, notchY],
    color: 'accent',
    intensity: keys([0, 2.0 * glintSize * k], [0.22, 1.2 * k], [1, 0]),
    radius: Math.max(3.2, buckleSize * 2.2),
  });

  if (!calm) {
    fx.feel({ at: snapTime, shake: 0.12 * snapForce * k, hitstop: 0.015 });
  }
  fx.sound('whoosh', { at: 0.04, pitch: 1.2 + 0.2 * snapForce, volume: 0.42 });
  fx.sound('hit', { at: snapTime, pitch: 1.35 + 0.2 * snapForce, volume: 0.75 });
  fx.sound('sparkle', { at: snapTime + 0.02, pitch: 1.4, volume: 0.55 });
}

export default defineEffect({
  id: 'ambient.ski-boot-buckle-clasps',
  title: 'Ski Boot Buckle Clasps',
  category: 'ambient',
  kind: 'orbit', objects: ['buckle'],
  use: 'Confirm gear equip, winter loadout lock-in, or crisp mechanical catch: a plastic ski-boot buckle swings over its toothed tongue, clicks into the notch with a bright highlight glint, and shakes tiny frost chips down onto the snow.',
  find: {
    en: ['ski boot buckle', 'buckle clasp', 'ratchet click', 'winter gear lock', 'frost chips', 'snap shut'],
    zh: ['雪靴搭扣', '滑雪靴扣合', '棘轮卡扣', '寒霜碎屑', '装备锁定'],
  },
  events: ['ui.confirm', 'pickup.item', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 2.45,
  extentMax: 3.7,
  elemental: true,
  params: {
    snapForce: {
      default: 1,
      min: 0.5,
      max: 1.8,
      about: 'Speed and mechanical punch of the plastic buckle slamming shut and shearing frost chips off the shell.',
    },
    glintSize: {
      default: 1,
      min: 0.5,
      max: 1.6,
      about: 'Size and reach of the crisp specular highlight flash when the clasp clicks into its ratchet notch.',
    },
    springBounce: {
      default: 0.55,
      min: 0,
      max: 1,
      about: 'Spring overshoot wobble and secondary lock-ring rebound after hitting the notch; 0 for a dead-stop lock.',
    },
    buckleSize: {
      default: 1.82,
      min: 1.15,
      max: 2.4,
      about: 'Half-width scale of the ski-boot cuff shell and buckle assembly in units.',
    },
    toothCount: {
      default: 4,
      min: 3,
      max: 6,
      about: 'Number of angled metallic ratchet catch teeth along the clasp rack; rounded to a whole number.',
    },
    openAngle: {
      default: 0.92,
      min: 0.45,
      max: 1.25,
      about: 'Starting cocked-open angle of the swinging buckle lever in radians before it snaps down.',
    },
    frostChips: {
      default: 9,
      min: 0,
      max: 24,
      about: 'Number of tiny jagged frost chips flying off the cold shell and falling onto the snow; 0 for none.',
    },
    snowDust: {
      default: 8,
      min: 0,
      max: 20,
      about: 'Fine cold snow dust puffs shaken loose along the boot seam on impact; 0 for none.',
    },
  },
  variants: {
    raceLock: {
      about: 'Aggressive alpine racing clamp: crimson lever slamming hard onto an electric-gold rack with a fierce lock glint and crisp frost spray.',
      colors: ['#ff3b4d', '#243054', '#ffd84d'],
      speed: 1.2,
      params: { snapForce: 1.6, glintSize: 1.45, springBounce: 0.85, frostChips: 18 },
    },
    glacierClamp: {
      about: 'Sub-zero frost-crusted clasp: pale glacier-cyan lever over deep indigo shell with six fine micro-ratchet teeth and bright ice chips.',
      colors: ['#5ce1ff', '#1b346b', '#eefcff'],
      params: { toothCount: 6, glintSize: 1.25, frostChips: 22, snowDust: 14 },
    },
    alpineGold: {
      about: 'Warm chalet-amber latch: wider open swing closing smoothly with warm golden highlight sheen and soft settling snow dust.',
      colors: ['#ffad3b', '#3b4a6b', '#fff1b0'],
      speed: 0.88,
      params: { openAngle: 1.2, snapForce: 0.72, springBounce: 0.35, snowDust: 12 },
    },
    stealthClick: {
      about: 'Compact dead-stop matte lock: small violet-slate clasp closing cleanly with zero spring rebound and frost chips switched off.',
      colors: ['#9b7dff', '#26294a', '#d8d4ff'],
      params: { buckleSize: 1.25, springBounce: 0, frostChips: 0, glintSize: 0.75 },
      parts: { frostChips: { off: true } },
    },
    powderSlam: {
      about: 'Oversized backcountry cuff buckle: heavy slam with bouncy recoil and billowing cold snow dust shaken off the shell.',
      colors: ['#ff7a45', '#1f4d7a', '#ffffff'],
      params: { buckleSize: 2.15, snapForce: 1.55, springBounce: 0.95, snowDust: 18, frostChips: 14 },
    },
    snapArc: {
      about: 'Short bright white-gold arc snapping swiftly shut into a sharp specular glint, with the buckle housing and frost debris hidden.',
      colors: ['#ffe052', '#ff8c1a', '#fff6b3'],
      scale: 1.15,
      speed: 1.45,
      glow: 1.65,
      params: {
        openAngle: 1.12,
        snapForce: 0.75,
        glintSize: 0.72,
        springBounce: 0.3,
        buckleSize: 2.25,
        frostChips: 0,
        snowDust: 0,
      },
      parts: {
        buckle: { off: true },
        frostChips: { off: true },
        snowDust: { off: true },
        swingArc: { size: 1.8 },
      },
    },
    steelLatch: {
      about: 'A silver steel latch snaps shut against a dark plate with a sharp white glint at the catch.',
      colors: ['#a5a5a5', '#293543', '#e7e7e7'],
      speed: 1.15,
      glow: 0.65,
      params: {
        openAngle: 1.12,
        snapForce: 1.5,
        springBounce: 0.12,
        toothCount: 3,
        glintSize: 0.92,
        buckleSize: 2.05,
        frostChips: 0,
        snowDust: 0,
      },
    },
  },
  source: 'ski-boot-buckle-clasps/ski-boot-buckle-snap-shut',
  build(fx) {
    buildBuckleClasp(fx, false);
  },
  reduced(fx) {
    buildBuckleClasp(fx, true);
  },
});
