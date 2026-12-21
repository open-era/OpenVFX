import { clamp01, defineEffect, ease, fade, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { floatBell, fuseNode, siphosomeChain } from '../../shapes/light-siphonophore-chain-glow.ts';

type Params =
  | 'stemLength'
  | 'runSpeed'
  | 'glowWidth'
  | 'segmentGap'
  | 'trailLength'
  | 'sway'
  | 'plankton'
  | 'sparks';

// Total duration for one complete fuse ignition, downward stem run, and dimming bioluminescent afterglow.
const DUR = 1.15;
const TOP_UV = 0.68;
const BOT_UV = -0.68;

/** Matches siphonSpineX in shapes/light-siphonophore-chain-glow.ts so ribbons, bell and fuse head ride the exact stem. */
function spineXUv(ny: number, phase: number, sway: number, u: number, motion: number): number {
  const wave =
    Math.sin(ny * 3.6 + phase * TAU + u * Math.PI * motion) +
    0.32 * Math.sin(ny * 6.8 - phase * 4.0 - u * 1.5 * Math.PI * motion);
  return 0.145 * sway * wave;
}

/** Smooth out-of-plane sway of the hanging colony stem so the chain curls through 3D space. */
function spineZUv(ny: number, phase: number, sway: number, u: number, motion: number): number {
  const wave =
    Math.cos(ny * 3.6 + phase * TAU + u * Math.PI * motion) +
    0.28 * Math.sin(ny * 5.9 + phase * 3.1 - u * 1.2 * Math.PI * motion);
  return 0.16 * sway * wave;
}

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const L = fx.p.stemLength;
  const speed = fx.p.runSpeed;
  const width = fx.p.glowWidth;
  const gap = fx.p.segmentGap;
  const trail = fx.p.trailLength;
  const sway = calm ? fx.p.sway * 0.35 : fx.p.sway;
  const motion = calm ? 0 : 1;
  const phase = fx.rand.next();

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Bold vertical framing so the linked cormidium zooid pods and palpon tendrils read clearly at every scale.
  const halfW = L * (0.72 + 0.16 * sway + 0.08 * width);
  const halfH = L * 1.18;

  // Fuse run timing (normalised u in 0..1): faster runSpeed sweeps down sooner and leaves a longer cooling afterglow.
  const burnEnd = clamp01(0.58 / Math.pow(speed, 0.7));
  const tailEnd = Math.min(0.88, Math.max(burnEnd + 0.18, 0.72 + 0.18 * trail));
  const trailUv = (0.38 + 1.15 * trail) * (TOP_UV - BOT_UV);

  // Position of the burning fuse front in UV space (+0.68 top down past -0.68 bottom).
  const frontUv = (u: number): number => {
    const p = ease.inOut(clamp01(u / Math.max(0.2, burnEnd)));
    const post = Math.max(0, (u - burnEnd) / Math.max(0.12, tailEnd - burnEnd));
    return TOP_UV - p * (TOP_UV - BOT_UV) - post * trailUv * 1.05;
  };

  // Clamped front position along the physical stem [BOT_UV, TOP_UV].
  const clampedFrontUv = (u: number): number => Math.max(BOT_UV, Math.min(TOP_UV, frontUv(u)));

  // World coordinate on the hanging siphosome stem at normalised height ny in [BOT_UV, TOP_UV].
  const stemPos = (ny: number, u: number): Vec2 => [
    spineXUv(ny, phase, sway, u, motion) * halfW,
    ny * halfH,
  ];
  const stemPos3 = (ny: number, u: number): Vec3 => [
    spineXUv(ny, phase, sway, u, motion) * halfW,
    ny * halfH,
    spineZUv(ny, phase, sway, u, motion) * halfW,
  ];

  // Clean fade-out envelope so every layer finishes cleanly well before u = 1 (zero pop in stepped 12 fps pixel art).
  const envCurve = (u: number): number => {
    if (u < 0.06) return ease.out(u / 0.06);
    if (u < tailEnd - 0.14) return 1;
    return Math.max(0, 1 - ease.in(clamp01((u - (tailEnd - 0.14)) / 0.14)));
  };
  const preCurve = (u: number): number => {
    if (u < 0.08) return ease.out(u / 0.08);
    if (u < burnEnd * 0.85) return 1;
    return Math.max(0, 1 - clamp01((u - burnEnd * 0.85) / Math.max(0.1, burnEnd * 0.25)));
  };

  // ---- 1. Siphosome stem & linked cormidium zooid chain (`stemChain`) ----
  fx.shape(siphosomeChain, {
    name: 'stemChain',
    pos: [0, 0, 0],
    facing: 'upright',
    size: [halfW, halfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.72 : 0.16,
    alpha: (u) => (u < tailEnd ? 1 : 0),
    p: {
      front: frontUv,
      trail: trailUv,
      width: width * (flat ? 1.1 : 1),
      gap,
      sway,
      motion,
      phase,
      env: envCurve,
      pre: preCurve,
    },
  });
  // Slender 3D stem spine curving toward and away from the viewer along the colony axis, draining cleanly to the bottom tip.
  fx.ribbon({
    name: 'stemChain',
    path: (s, u) => {
      const topY = Math.min(TOP_UV, Math.max(BOT_UV, frontUv(u) + trailSpanUv * 1.55));
      const ny = topY + (BOT_UV - topY) * s;
      return stemPos3(ny, u);
    },
    width: (u) => (0.018 + 0.015 * width) * (0.75 + 0.25 * L) * (flat ? 1.1 : 1) * ribbonFade(u),
    taper: (s) => Math.sin(s * Math.PI) ** 0.55,
    color: ['secondary', 'primary', 'accent'],
    alpha: (u) => (ribbonFade(u) > 0 ? (soft ? 0.62 : 1) : 0),
    glow: soft ? 0.65 : 0.16,
    segments: 24,
  });

  // ---- 2. Luminous burning fuse wake & sinuous vein ribbons along the stem (`stemTrail`) ----
  // The ribbon tail drains cleanly down to the bottom tip so no isolated stick ever lingers at the end.
  const ribbonW = (0.062 + 0.044 * width) * (0.75 + 0.25 * L) * (flat ? 1.1 : 1);
  const trailSpanUv = Math.min(TOP_UV - BOT_UV, 0.28 + 0.88 * trail);
  const ribbonFade = (u: number): number => {
    if (u < 0.05) return ease.out(u / 0.05);
    const left = clamp01((tailEnd - 0.04 - u) / 0.18);
    return left < (flat ? 0.14 : 0.02) ? 0 : ease.out(left);
  };
  const ribbonAlpha = (u: number): number => (ribbonFade(u) > 0 ? 1 : 0);

  const ribbonSpan = (u: number): readonly [number, number] => {
    const f = frontUv(u);
    const headY = Math.max(BOT_UV, Math.min(TOP_UV, f));
    const tailY = Math.max(headY + 0.04, Math.min(TOP_UV, f + trailSpanUv));
    return [tailY, headY];
  };

  // Primary luminous afterglow ribbon: head tracks the descending fuse front, tail trails behind up the 3D stem.
  fx.ribbon({
    name: 'stemTrail',
    path: (s, u) => {
      const [tailY, headY] = ribbonSpan(u);
      const ny = tailY + (headY - tailY) * s;
      return stemPos3(ny, u);
    },
    width: (u) => ribbonW * ribbonFade(u),
    taper: (s) => Math.sin(s * Math.PI * 0.92) ** 0.65,
    color: ['secondary', 'primary', 'core'],
    alpha: ribbonAlpha,
    glow: soft ? 0.92 : 0.22,
    segments: 28,
  });

  // Secondary undulating bioluminescent filament spiraling helically in 3D around the stem behind the front.
  fx.ribbon({
    name: 'stemTrail',
    path: (s, u) => {
      const [tailY, headY] = ribbonSpan(u);
      const ny = tailY + (headY - tailY) * s;
      const base = stemPos3(ny, u);
      const ang = ny * 13 + u * TAU * motion + phase * TAU;
      const amp = (0.095 + 0.055 * width) * halfW * Math.sin(s * Math.PI);
      return [base[0] + Math.sin(ang) * amp, base[1], base[2] + Math.cos(ang) * amp * 1.15];
    },
    width: (u) => ribbonW * 0.54 * ribbonFade(u),
    taper: (s) => Math.sin(s * Math.PI) ** 0.7,
    color: ['secondary', 'secondary', 'accent'],
    alpha: ribbonAlpha,
    glow: soft ? 0.82 : 0.18,
    segments: 28,
  });

  // ---- 3. Top pneumatophore float bell & ignition pulse (`floatCrown`) ----
  const bellDur = Math.min(DUR * 0.82, DUR * (0.44 + 0.3 * trail));
  const bellSize = (0.34 + 0.14 * width) * (0.72 + 0.28 * L);
  const bellScale = (u: number): number => {
    if (u < 0.14) return bellSize * (0.25 + 0.75 * ease.outBack(u / 0.14));
    if (u < 0.56) return bellSize * (1 + 0.06 * Math.sin(((u - 0.14) / 0.42) * Math.PI));
    const v = 1 - ease.in(clamp01((u - 0.56) / 0.36));
    return v < (flat ? 0.16 : 0.02) ? 0 : bellSize * v;
  };
  fx.shape(floatBell, {
    name: 'floatCrown',
    dur: bellDur,
    pos: (u) => stemPos3(TOP_UV, u * (bellDur / DUR)),
    facing: 'upright',
    size: bellScale,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.85 : 0.2,
    alpha: (u) => (bellScale(u) > 0 ? 1 : 0),
    p: {
      radius: 0.44,
      ring: ramp(0.28, 0.68, ease.outCubic),
      ringW: keys([0, 0.08], [0.22, 0.06], [0.65, 0]),
      pulse: keys([0, 0.4], [0.16, 1], [0.75, 0.25], [1, 0]),
    },
  });
  // Gently tilted scalloped bell rim hugging the lower lip of the float dome in 3D space.
  fx.ribbon({
    name: 'floatCrown',
    dur: bellDur,
    path: (s, u) => {
      const t = u * (bellDur / DUR);
      const c = stemPos3(TOP_UV, t);
      const sc = bellScale(u);
      const ang = s * TAU;
      const r = sc * (0.37 + 0.024 * Math.sin(ang * 6));
      return [
        c[0] + Math.cos(ang) * r,
        c[1] - sc * 0.21 + Math.sin(ang) * r * 0.22 + Math.sin(ang * 6) * sc * 0.015,
        c[2] + Math.sin(ang) * r * 0.9,
      ];
    },
    width: (u) => ribbonW * 0.19 * (bellScale(u) / Math.max(bellSize, 0.01)),
    taper: () => 1,
    color: ['accent', 'primary', 'core'],
    alpha: (u) => (bellScale(u) > 0 ? (soft ? 0.7 : 1) : 0),
    glow: soft ? 0.78 : 0.18,
    segments: 18,
  });
  // Orthogonal YZ dome meridian rib arching over the top of the float bell to give real rounded depth.
  fx.ribbon({
    name: 'floatCrown',
    dur: bellDur,
    path: (s, u) => {
      const t = u * (bellDur / DUR);
      const c = stemPos3(TOP_UV, t);
      const sc = bellScale(u);
      const ang = s * Math.PI;
      return [c[0], c[1] + Math.sin(ang) * sc * 0.46 - sc * 0.04, c[2] + Math.cos(ang) * sc * 0.39];
    },
    width: (u) => ribbonW * 0.18 * (bellScale(u) / Math.max(bellSize, 0.01)),
    taper: (s) => Math.sin(s * Math.PI) ** 0.5,
    color: ['primary', 'core', 'accent'],
    alpha: (u) => (bellScale(u) > 0 ? (soft ? 0.65 : 1) : 0),
    glow: soft ? 0.78 : 0.18,
    segments: 14,
  });

  // ---- 4. Traveling bioluminescent fuse head & moving light (`fuseHead`) ----
  const headDur = DUR * Math.min(0.84, burnEnd + 0.12);
  const headSize = (0.28 + 0.14 * width) * (0.72 + 0.28 * L);
  const headScale = (u: number): number => {
    if (u < 0.1) return headSize * (0.2 + 0.8 * ease.outBack(u / 0.1));
    if (u < 0.76) return headSize * (0.94 + 0.14 * pulse(4)(u));
    const v = 1 - ease.in(clamp01((u - 0.76) / 0.2));
    return v < (flat ? 0.18 : 0.02) ? 0 : headSize * v;
  };
  fx.shape(fuseNode, {
    name: 'fuseHead',
    dur: headDur,
    pos: (u) => stemPos3(clampedFrontUv(u * (headDur / DUR)), u * (headDur / DUR)),
    facing: 'upright',
    size: headScale,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.96 : 0.24,
    alpha: (u) => (headScale(u) > 0 ? 1 : 0),
    p: {
      radius: 0.28,
      ring: (u) => 0.36 + 0.20 * pulse(3)(u),
      ringW: keys([0, 0.048], [0.74, 0.042], [0.94, 0]),
    },
  });
  // Delicate tilted 3D orbital pulse ring encircling the descending fuse head.
  fx.ribbon({
    name: 'fuseHead',
    dur: headDur,
    path: (s, u) => {
      const t = u * (headDur / DUR);
      const c = stemPos3(clampedFrontUv(t), t);
      const ang = s * TAU;
      const r = headScale(u) * (0.36 + 0.12 * pulse(3)(u));
      return [c[0] + Math.cos(ang) * r, c[1] + Math.sin(ang) * r * 0.36, c[2] + Math.sin(ang) * r * 0.93];
    },
    width: (u) => ribbonW * 0.24 * (headScale(u) / Math.max(headSize, 0.01)),
    taper: () => 1,
    color: ['accent', 'core', 'primary'],
    alpha: (u) => (headScale(u) > 0 ? (soft ? 0.85 : 1) : 0),
    glow: soft ? 0.88 : 0.2,
    segments: 16,
  });
  fx.light({
    name: 'fuseHead',
    dur: DUR * tailEnd,
    color: 'primary',
    intensity: keys([0, 0.3], [0.15, 1.35], [0.72, 0.85], [1, 0]),
    radius: L * 2.5,
  });

  // ---- 5. Sinking bioluminescent marine snow & plankton motes (`plankton`) ----
  // Three staggered top-to-bottom bands synced to the descending fuse front, drifting down with real gravity.
  const planktonCount = fx.p.plankton * fx.intensity;
  const moteSizeOver = pix
    ? keys([0, 0.35], [0.16, 1], [0.72, 0.85], [1, 0])
    : keys([0, 0.25], [0.16, 1], [0.76, 0.8], [1, 0.1]);
  const moteAlphaOver = pix ? undefined : fade(0.12, 0.35);

  if (planktonCount > 0) {
    const bands = [
      { at: 0.03, ny: 0.44 },
      { at: DUR * burnEnd * 0.38, ny: 0.0 },
      { at: DUR * Math.min(0.56, burnEnd * 0.72), ny: -0.44 },
    ] as const;
    for (const band of bands) {
      const center = stemPos(band.ny, band.at / DUR);
      const bandZ = spineZUv(band.ny, phase, sway, band.at / DUR, motion) * halfW;
      fx.sprites({
        name: 'plankton',
        at: band.at,
        sprite: 'mote',
        count: Math.max(2, planktonCount / 3),
        emit: 0.12,
        life: [0.22, 0.32],
        from: { shape: 'box', w: halfW * 0.72, h: halfH * 0.36, at: center },
        depthOffset: (p) => bandZ + (p.r[3] - 0.5) * halfW * 1.15 * (0.4 + 0.6 * p.u),
        dir: -Math.PI / 2,
        spread: 2.0,
        speed: [0.25, 0.75],
        gravity: 0.85,
        drag: 1.05,
        size: [0.044 * Math.sqrt(chunk) * (0.78 + 0.22 * width), 0.075 * Math.sqrt(chunk) * (0.78 + 0.22 * width)],
        sizeOver: moteSizeOver,
        alphaOver: moteAlphaOver,
        wobble: { amp: calm ? 0.03 : 0.12 * (0.5 + 0.5 * sway), freq: 1.2 },
        color: ['primary', 'secondary', 'secondary'],
        glow: soft ? 0.88 : 0.2,
      });
    }
  }

  // ---- 6. Buoyant bioluminescent fuse sparks (`sparks`) ----
  // Staggered top-to-bottom ignition bursts rising buoyantly off each burning segment as the front passes.
  const sparkCount = fx.p.sparks * fx.intensity;
  const sparkSizeOver = pix
    ? keys([0, 0.45], [0.16, 1], [0.74, 0.82], [1, 0])
    : keys([0, 0.35], [0.15, 1], [1, 0.1]);
  const sparkAlphaOver = pix ? undefined : fade(0.08, 0.34);

  if (sparkCount > 0) {
    const bands = [
      { at: 0.02, ny: 0.46 },
      { at: DUR * burnEnd * 0.36, ny: 0.02 },
      { at: DUR * Math.min(0.56, burnEnd * 0.7), ny: -0.46 },
    ] as const;
    for (const band of bands) {
      const center = stemPos(band.ny, band.at / DUR);
      const bandZ = spineZUv(band.ny, phase, sway, band.at / DUR, motion) * halfW;
      fx.sprites({
        name: 'sparks',
        at: band.at,
        sprite: 'spark',
        count: Math.max(2, sparkCount / 3),
        emit: 0.12,
        life: [0.2, 0.32],
        from: { shape: 'box', w: halfW * 0.55, h: halfH * 0.34, at: center },
        depthOffset: (p) => bandZ + (p.r[3] - 0.5) * halfW * 0.95 * (0.35 + 0.65 * p.u),
        dir: Math.PI / 2,
        spread: 2.2,
        speed: [0.55, 1.35],
        gravity: -1.55,
        drag: 1.85,
        size: [0.044 * Math.sqrt(chunk), 0.074 * Math.sqrt(chunk)],
        aspect: [2.4, 4.2],
        rot: 'velocity',
        sizeOver: sparkSizeOver,
        alphaOver: sparkAlphaOver,
        color: ['core', 'accent', 'primary'],
        glow: 1,
      });
    }
  }

  // ---- Sound & camera feel ----
  fx.feel({ shake: 0.05, zoom: 0.01 });
  fx.sound('sparkle', { volume: 0.55 });
  fx.sound('sweep', { at: 0.08, pitch: 0.85 + 0.25 * speed, volume: 0.45 });
}

export default defineEffect({
  id: 'light.siphonophore-chain-glow',
  title: 'Siphonophore Chain Glow',
  category: 'light',
  kind: 'pathpulse',
  objects: ['stemChain', 'floatCrown'],
  source: 'siphonophore-chain-glow/siphosome-stem-fuse-run',
  use: 'A pale bioluminescent glow ignites at the top float of a hanging deep-sea siphosome chain and burns downward like a fuse, lighting each linked zooid segment in turn and leaving a dimming afterglow.',
  find: {
    en: [
      'siphonophore chain glow',
      'bioluminescence',
      'deep sea glow',
      'fuse run',
      'chain light',
      'zooid lanterns',
      'underwater pulse',
      'luminous stem',
    ],
    zh: ['管水母链光', '深海生物光', '发光链', '引信光波', '水下脉冲', '荧光触手', '链式微光'],
  },
  events: ['spell.cast', 'spawn', 'ui.ready'],
  timing: 'once',
  duration: DUR,
  extent: 2.2,
  extentMax: 3.9,
  elemental: true,
  params: {
    stemLength: {
      default: 1.75,
      min: 1.0,
      max: 2.7,
      about: 'Half-length of the hanging siphosome colony stem in units; 1.75 spans a tall deep-sea chain.',
    },
    runSpeed: {
      default: 1.0,
      min: 0.55,
      max: 1.85,
      about: 'How briskly the bioluminescent fuse front runs down the stem: 0.55 slow creeping burn, 1.85 rapid flash.',
    },
    glowWidth: {
      default: 1.0,
      min: 0.45,
      max: 1.9,
      about: 'Width of the luminous stem corona, cormidium zooid pods and traveling fuse head.',
    },
    segmentGap: {
      default: 1.0,
      min: 0.5,
      max: 1.7,
      about: 'Spacing between linked cormidium segments along the stem: 0.5 tightly packed lanterns, 1.7 wide beads.',
    },
    trailLength: {
      default: 0.45,
      min: 0.18,
      max: 0.75,
      about: 'Length of the dimming bioluminescent afterglow left behind the descending fuse front.',
    },
    sway: {
      default: 0.65,
      min: 0.1,
      max: 1.4,
      about: 'Curvature and gentle deep-sea current sway of the hanging siphosome stem.',
    },
    plankton: {
      default: 14,
      min: 0,
      max: 36,
      about: 'Drifting bioluminescent plankton motes shed around the lit chain; 0 for none.',
    },
    sparks: {
      default: 12,
      min: 0,
      max: 32,
      about: 'Buoyant bioluminescent fuse sparks rising off the burning front; 0 for none.',
    },
  },
  variants: {
    risingSeaBeads: {
      about: 'Small glowing turquoise beads rise through the water in loose clusters.',
      colors: ['#9effde', '#1cb8ec', '#5dfde1'],
      speed: 0.44,
      glow: 1.3,
      params: { stemLength: 1.6, runSpeed: 0.88, glowWidth: 0.85, segmentGap: 1.65, trailLength: 0.24, sway: 0.85, plankton: 27, sparks: 0 },
      parts: {
        stemChain: { rotation: Math.PI, colors: ['#2488ab', '#114975', '#6cf7dc'] },
        stemTrail: { off: true },
        floatCrown: { off: true },
        fuseHead: { off: true },
        plankton: { size: 3.5, rotation: Math.PI },
      },
    },
    milkyCaveJelly: {
      about: 'Milky white light seeps from a cave jelly’s broad bell down its swaying body as pale specks drift past.',
      colors: ['#9dd5d6', '#407c98', '#fff6de'],
      speed: 0.4,
      glow: 0.84,
      params: { stemLength: 1.25, runSpeed: 1.14, glowWidth: 1.75, segmentGap: 0.75, trailLength: 0.74, sway: 1.05, plankton: 16, sparks: 0 },
      parts: {
        floatCrown: { size: 1.85, stretch: [1.5, 0.82], colors: ['#85bfc4', '#f7efdb', '#bbdedd'] },
        fuseHead: { off: true },
        stemTrail: { off: true },
        plankton: { size: 1.65, colors: ['#c8eee5', '#6096ab'] },
      },
    },
    submergedLantern: {
      about: 'A single sea-green lantern light sways and dims as flecks of plankton drift below it.',
      colors: ['#289b95', '#215e89', '#ffe392'],
      speed: 0.35,
      glow: 1.45,
      params: { stemLength: 1.1, runSpeed: 1.1, glowWidth: 1.8, trailLength: 0.75, sway: 0.8, plankton: 22, sparks: 0 },
      parts: {
        stemChain: { stretch: [0.45, 1], colors: ['#12536a', '#123556', '#399997'] },
        stemTrail: { off: true },
        fuseHead: { off: true },
        floatCrown: { size: 2.45 },
        plankton: { size: 1.35, colors: ['#72e6d5', '#35a4c6'] },
      },
    },
    hangingStrands: {
      about: 'Two strands of pale gold light bend and weave downward as they sway.',
      colors: ['#ffcb67', '#ff8a45', '#fff6bd'],
      speed: 0.55,
      params: { stemLength: 2.5, runSpeed: 0.86, glowWidth: 0.8, segmentGap: 0.55, trailLength: 0.75, sway: 1.15, plankton: 0, sparks: 0 },
      parts: { floatCrown: { off: true }, fuseHead: { off: true }, stemChain: { colors: ['#45280b', '#361e12', '#562e16'] } },
    },
    lanternString: {
      about: 'Amber lanterns on a swaying string light up one after another from top to bottom.',
      colors: ['#ff9b29', '#eb4521', '#fff498'],
      speed: 0.42,
      glow: 0.7,
      params: { stemLength: 2.25, runSpeed: 0.77, glowWidth: 1.15, segmentGap: 1.55, trailLength: 0.75, sway: 1.2, plankton: 0, sparks: 0 },
      parts: { floatCrown: { off: true }, fuseHead: { off: true }, stemTrail: { off: true } },
    },
    pearlGlints: {
      about: 'A swaying strand of silver beads catches pale glints one bead at a time.',
      colors: ['#aec9df', '#879ab7', '#fff6dd'],
      speed: 0.4,
      glow: 0.2,
      params: { stemLength: 2.35, runSpeed: 0.77, glowWidth: 0.72, segmentGap: 0.95, trailLength: 0.72, sway: 1.32, plankton: 0, sparks: 0 },
      parts: { floatCrown: { off: true }, fuseHead: { off: true }, stemTrail: { off: true } },
    },
    sparklingFiber: {
      about: 'A blue fiber optic cable grows downward from a sparkling white tip as two strands twist together.',
      colors: ['#159fe8', '#383bd6', '#f4fcff'],
      speed: 0.6,
      glow: 0.82,
      params: { stemLength: 2.35, runSpeed: 0.88, glowWidth: 0.9, segmentGap: 0.5, trailLength: 0.75, sway: 0.1, plankton: 12, sparks: 29 },
      parts: {
        stemChain: { stretch: [0.42, 1], colors: ['#2854bb', '#182a66', '#4aadff'] },
        floatCrown: { off: true },
        fuseHead: { size: 0.52, colors: ['#ffffff', '#b6fbff', '#68ceff'] },
        sparks: { size: 0.73 },
        plankton: { size: 1.45, colors: ['#dcffff', '#6bcaff'] },
      },
    },
    cablePulse: {
      about: 'A pale silver pulse travels down a taut cable and leaves a short streak of light.',
      colors: ['#a2d6ef', '#29476d', '#eefaff'],
      params: { stemLength: 2.3, glowWidth: 1.05, segmentGap: 0.5, trailLength: 0.3, sway: 0.1, plankton: 0, sparks: 0 },
      parts: {
        floatCrown: { off: true },
        stemChain: { stretch: [0.52, 1] },
        stemTrail: { stretch: [0.6, 1] },
        fuseHead: { size: 0.9 },
      },
    },
    abyssalBlue: {
      about: 'Deep-trench bioluminescence: an electric cyan-indigo pulse racing swiftly down a tightly packed glowing chain.',
      colors: ['#47f0ff', '#1b47b8', '#a8ffef'],
      params: { runSpeed: 1.45, glowWidth: 1.35, segmentGap: 0.65, trailLength: 0.62, plankton: 24, sparks: 18 },
    },
    crimsonFuse: {
      about: 'A vivid warning cascade: hot coral-gold combustion flaring broadly along wide-spaced, deeply swaying lanterns.',
      colors: ['#ff5c77', '#8c1d40', '#ffd166'],
      params: { stemLength: 2.2, runSpeed: 1.25, glowWidth: 1.45, segmentGap: 1.4, sway: 1.15, sparks: 28 },
    },
    ghostFilament: {
      about: 'A delicate, slow-creeping translucent filament: pale violet stem, short trail and sinking plankton with no sparks.',
      colors: ['#c8b6ff', '#4a3b7a', '#e8f4ff'],
      speed: 0.78,
      params: { runSpeed: 0.65, glowWidth: 0.55, segmentGap: 1.25, trailLength: 0.24, plankton: 20, sparks: 0 },
    },
    emeraldLanterns: {
      about: 'Compact reef-edge zooid beads: a shorter, plump emerald-mint chain swaying broadly with lush rising sparks.',
      colors: ['#4dffb8', '#0d6e58', '#d9ff70'],
      params: { stemLength: 1.2, glowWidth: 1.4, segmentGap: 0.85, sway: 1.2, trailLength: 0.55, plankton: 10, sparks: 22 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
