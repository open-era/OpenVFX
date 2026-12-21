import { clamp01, defineEffect, ease, fade, fall, keys, lerp } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { hangarDoorPanel, hangarSunriseSlot, hangarTrackRail } from '../../shapes/ambient-hangar-door-sunrise-slide.ts';

const HALF_PI = Math.PI * 0.5;
const SLIDE_SLICES = 5;

type Params =
  | 'rollerSpeed'
  | 'gritPuffCount'
  | 'panelWidth'
  | 'panelHeight'
  | 'slideSpan'
  | 'rollerCount'
  | 'dawnGlow'
  | 'gritChips';

function compose(fx: Fx<Params>, calm: boolean): void {
  const { rollerSpeed, gritPuffCount, panelWidth, panelHeight, slideSpan, rollerCount, dawnGlow, gritChips } = fx.p as Record<Params, number>;
  const leafDepth = Math.min(panelWidth, panelHeight) * 0.15;
  const trackDepth = leafDepth * 1.35;
  const gritSpread = fx.rand.range(0.32, 0.52);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  // Shared timeline over duration = 1.75 s so the heavy panel gathers speed and finishes cleanly well before the end.
  const endAt = fx.duration - 0.16;
  const tStart = 0.12;
  const moveDur = 1.08 / rollerSpeed;
  const tArrive = Math.min(endAt - 0.18, tStart + moveDur);
  const actualMoveDur = Math.max(0.36, tArrive - tStart);

  // Track geometry centered cleanly horizontally: door starts at left jamb and slides right by `slideSpan`.
  const trackHalfW = (panelWidth + slideSpan) * 0.5 + 0.16;
  const trackHalfH = panelHeight * 0.5 + 0.08;
  const trackQuadW = trackHalfW + 0.2;
  const trackQuadH = trackHalfH + 0.22;
  const trackHxUv = trackHalfW / trackQuadW;
  const trackHyUv = trackHalfH / trackQuadH;

  const xPanel0 = -trackHalfW + panelWidth * 0.5 + 0.1;
  const xPanel1 = xPanel0 + slideSpan;
  const railY = trackQuadH * 0.085;
  const centerY = trackHalfH + railY;

  // Heavy inertial acceleration curve: starts with a low rumble and gathers speed cleanly along the track.
  const uMove0 = clamp01(tStart / endAt);
  const uMove1 = clamp01(tArrive / endAt);
  const slideProgress = (u: number): number => {
    if (u <= uMove0) return 0;
    if (u >= uMove1) return 1;
    const pu = (u - uMove0) / Math.max(0.01, uMove1 - uMove0);
    return calm ? pu : ease.inOut(pu * 0.85 + 0.15 * ease.in(pu));
  };
  const panelCenterX = (u: number): number => lerp(xPanel0, xPanel1, slideProgress(u));

  // Synchronized flat-theme shrink exit so doorway, rails and door vanish cleanly together with zero ghosts.
  const frameScale = flat
    ? keys([0, 0.84], [0.08, 1], [0.8, 1], [0.88, 0.48], [0.885, 0], [1, 0])
    : keys([0, 0.92], [0.1, 1], [0.84, 1], [1, 0.94]);
  const frameAlpha = flat ? fade(0.03, 0) : fade(0.08, 0.24);

  // 1. Widening golden sunrise doorway slot uncovered behind the retreating left edge of the hangar panel.
  const slotLeftUv = (-trackHalfW + 0.1) / trackQuadW;
  const slotRightUv = (u: number): number => (panelCenterX(u) - panelWidth * 0.5 + 0.04) / trackQuadW;
  fx.shape(hangarSunriseSlot, {
    name: 'sunriseWedge',
    facing: 'upright',
    pos: (u) => [0, centerY, -trackDepth * 0.52 * frameScale(u)],
    at: 0,
    dur: endAt,
    size: [(u) => trackQuadW * frameScale(u), (u) => trackQuadH * frameScale(u)],
    color: 'accent',
    color2: 'primary',
    color3: hot('sunriseWedge'),
    alpha: frameAlpha,
    glow: soft ? 0.65 : 0,
    p: {
      leftX: slotLeftUv,
      rightX: slotRightUv,
      hy: trackHyUv * 0.96,
      glow: dawnGlow,
    },
  });
  fx.light({
    name: 'sunriseWedge',
    at: tStart,
    dur: Math.max(0.35, endAt - tStart),
    pos: [-trackHalfW * 0.45, centerY + 0.05],
    color: 'accent',
    intensity: keys([0, 0], [0.35, 1.0 * fx.intensity * (0.65 + 0.35 * dawnGlow)], [0.78, 0.65 * fx.intensity], [1, 0]),
    radius: trackHalfW * 1.45,
  });

  // 2. Heavy steel floor roller track, overhead rafter guide rail and end-stop bumper.
  const w = trackHalfW, h = trackHalfH;
  const beam = trackQuadH * 0.065;
  const railOutline: Vec2[] = [
    [-w, -h - beam], [w, -h - beam], [w, -h + beam], [-w + trackQuadH * 0.09, -h + beam],
    [-w + trackQuadH * 0.09, h], [-w, h],
  ];
  const trackFace = {
    name: 'trackRail', dur: endAt,
    pos: (u: number) => [0, centerY, trackDepth * 0.51 * frameScale(u)] as const,
    size: [(u: number) => trackQuadW * frameScale(u), (u: number) => trackQuadH * frameScale(u)] as const,
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { hx: trackHxUv, hy: trackHyUv, sheenX: (u: number) => panelCenterX(u) / trackQuadW },
  } as const;
  fx.mesh({
    name: 'trackRail', dur: endAt, pos: [0, 0, centerY], size: frameScale, alpha: frameAlpha,
    geometry: { kind: 'extrude', outline: railOutline, depth: trackDepth, bevel: 0.012 },
    color: 'secondary', color2: 'primary', color3: 'accent',
    fallback: { shape: hangarTrackRail, spec: { ...trackFace, alpha: (u) => frameAlpha(u) * 0.25, glow: 0 } },
  });
  fx.shape(hangarTrackRail, { ...trackFace, facing: 'upright', alpha: frameAlpha, glow: soft ? 0.32 : 0 });

  // 3. Sliding rail friction gleam ribbon trailing cleanly along the polished steel floor track behind the rollers.
  const wakeDur = Math.max(0.4, endAt - tStart);
  const uWakeArrive = clamp01(actualMoveDur / wakeDur);
  const wakeHead = (u: number): number => {
    const pu = clamp01(u / Math.max(0.01, uWakeArrive));
    return calm ? pu : ease.inOut(pu * 0.85 + 0.15 * ease.in(pu));
  };
  const wakeTail = (u: number): number => Math.max(0, wakeHead(u) - 0.55);
  const wakeW = pixel ? 0.08 : 0.068;
  const wakeWidthCurve = flat
    ? keys([0, wakeW], [0.76, wakeW], [0.85, wakeW * 0.45], [0.855, 0], [1, 0])
    : keys([0, wakeW], [0.75, wakeW], [0.96, 0], [1, 0]);
  fx.ribbon({
    name: 'railGlint',
    at: tStart,
    dur: wakeDur,
    path: (s) => [lerp(xPanel0 - panelWidth * 0.35, xPanel1 - panelWidth * 0.15, s), railY + 0.05, trackDepth * 0.53],
    head: wakeHead,
    tail: wakeTail,
    width: wakeWidthCurve,
    color: own('railGlint') ? ['primary', 'primary'] : ['primary', 'core'],
    alpha: flat ? 1 : fall(0.72),
    glow: soft ? 0.85 : 0,
    segments: 24,
  });

  // 4. Heavy corrugated steel hangar door panel with rotating bottom track rollers gathering speed sideways.
  const panelQuadW = panelWidth * 0.5 + 0.2;
  const panelQuadH = panelHeight * 0.5 + 0.18;
  const panelHxUv = (panelWidth * 0.5) / panelQuadW;
  const panelHyUv = (panelHeight * 0.5) / panelQuadH;
  const nRollers = Math.max(2, Math.min(4, Math.round(rollerCount)));
  const wheelRadius = Math.min(0.115 * panelQuadH, panelWidth * 0.11);

  // A single unrotated instance travels along local X by its signed radius.
  const halfLeaf = panelWidth * 0.5;
  const sill = -panelHeight * 0.5 + 0.2 * panelQuadH;
  const lintel = panelHeight * 0.5;
  const leafX = (u: number): number => panelCenterX(u) * frameScale(u);
  const doorFace = {
    name: 'doorPanel', dur: endAt,
    pos: (u: number) => [leafX(u), centerY, leafDepth * 0.52 * frameScale(u)] as const,
    size: [(u: number) => panelQuadW * frameScale(u), (u: number) => panelQuadH * frameScale(u)] as const,
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: {
      hx: panelHxUv,
      hy: panelHyUv,
      rollers: nRollers,
      roll: (u: number) => (calm ? 0 : -(slideProgress(u) * slideSpan) / Math.max(0.08, wheelRadius)),
    },
  } as const;
  fx.mesh({
    name: 'doorPanel', dur: endAt, pos: [0, 0, centerY], size: frameScale, alpha: frameAlpha, radius: leafX, variation: 0,
    geometry: {
      kind: 'extrude', depth: leafDepth, bevel: 0.026,
      outline: [[-halfLeaf, sill], [halfLeaf, sill], [halfLeaf, lintel], [-halfLeaf, lintel]],
    },
    color: 'secondary', color2: 'primary', color3: 'accent',
    fallback: { shape: hangarDoorPanel, spec: { ...doorFace, alpha: (u) => frameAlpha(u) * 0.25, glow: 0 } },
  });
  fx.shape(hangarDoorPanel, { ...doorFace, facing: 'upright', alpha: frameAlpha, glow: soft ? 0.34 : 0 });

  // 5. Thin puffs of grit lifting from EACH turning roller as it rolls, drifting upward toward the rafters!
  const totalPuffs = Math.round(gritPuffCount * fx.intensity * (calm ? 0.45 : 1));
  if (totalPuffs > 0) {
    const share = (i: number): number =>
      Math.round((totalPuffs * (i + 1)) / SLIDE_SLICES) - Math.round((totalPuffs * i) / SLIDE_SLICES);
    const puffSizeCurve = flat
      ? keys([0, 0.62], [0.22, 1], [0.7, 0.5], [0.705, 0])
      : keys([0, 0.42], [0.24, 1], [0.74, 0.78], [1, 0]);

    for (let i = 0; i < SLIDE_SLICES; i += 1) {
      const n = share(i);
      if (n > 0) {
        // Grit puffs lift most heavily during initial roll-out and thin out as the panel gathers speed.
        const s0 = i / SLIDE_SLICES;
        const s1 = (i + 1) / SLIDE_SLICES;
        const pieceAt = tStart + s0 * actualMoveDur * 0.82;
        const pieceEmit = Math.max(0.02, (s1 - s0) * actualMoveDur * 0.82);
        const maxLife = Math.max(0.18, endAt - pieceAt - pieceEmit);
        const cx0 = lerp(xPanel0, xPanel1, ease.inOut(s0 * 0.82));
        const cx1 = lerp(xPanel0, xPanel1, ease.inOut(s1 * 0.82));
        const spanHalf = panelWidth * 0.38;

        fx.sprites({
          name: 'gritPuffs',
          sprite: 'puff',
          depthOffset: (p) => leafDepth * 0.5 + (p.r[3] - 0.35) * gritSpread * p.u,
          count: n,
          at: pieceAt,
          emit: pieceEmit,
          life: [Math.min(0.42, maxLife * 0.72), Math.min(0.72, maxLife)],
          from: {
            shape: 'line',
            from: [cx0 - spanHalf, railY + 0.14],
            to: [cx1 + spanHalf, railY + 0.14],
          },
          dir: HALF_PI + 0.22,
          spread: calm ? 0.5 : 0.85,
          speed: calm ? [0.45, 0.95] : [0.85, 1.9],
          gravity: -2.35,
          drag: 1.25,
          size: soft ? [0.16, 0.28] : pixel ? [0.11, 0.17] : [0.13, 0.22],
          sizeOver: puffSizeCurve,
          rot: pixel ? 0 : [0, Math.PI * 2],
          spin: calm || pixel ? 0 : [-1.8, 1.8],
          color: i % 2 === 0 ? [hot('gritPuffs'), 'primary'] : ['accent', 'primary'],
          alphaOver: flat ? fade(0, 0) : fade(0.12, 0.44),
          glow: soft ? 0.55 : 0,
        });
      }
    }
  }

  // 6. Coarse track grit flecks kicked back off the turning steel rollers under real downward gravity.
  const totalChips = Math.round(gritChips * fx.intensity * (calm ? 0.45 : 1));
  if (totalChips > 0) {
    const share = (i: number): number =>
      Math.round((totalChips * (i + 1)) / SLIDE_SLICES) - Math.round((totalChips * i) / SLIDE_SLICES);
    const chipSizeCurve = flat
      ? keys([0, 0.72], [0.2, 1], [0.7, 0.52], [0.705, 0])
      : keys([0, 0.55], [0.18, 1], [0.75, 0.6], [1, 0]);

    for (let i = 0; i < SLIDE_SLICES; i += 1) {
      const n = share(i);
      if (n > 0) {
        const s0 = i / SLIDE_SLICES;
        const s1 = (i + 1) / SLIDE_SLICES;
        const pieceAt = tStart + s0 * actualMoveDur * 0.85;
        const pieceEmit = Math.max(0.02, (s1 - s0) * actualMoveDur * 0.85);
        const maxLife = Math.max(0.14, endAt - pieceAt - pieceEmit);
        const cx0 = lerp(xPanel0, xPanel1, ease.inOut(s0 * 0.85));
        const cx1 = lerp(xPanel0, xPanel1, ease.inOut(s1 * 0.85));
        const spanHalf = panelWidth * 0.36;

        fx.sprites({
          name: 'trackSparks',
          sprite: 'shard',
          depthOffset: (p) => trackDepth * 0.5 + (p.r[3] - 0.4) * gritSpread * 0.7 * p.u,
          count: n,
          at: pieceAt,
          emit: pieceEmit,
          life: [Math.min(0.22, maxLife * 0.65), Math.min(0.38, maxLife)],
          from: {
            shape: 'line',
            from: [cx0 - spanHalf, railY + 0.08],
            to: [cx1 + spanHalf, railY + 0.08],
          },
          dir: HALF_PI + 0.65,
          spread: 1.15,
          speed: calm ? [0.22, 0.55] : [0.45, 1.35],
          gravity: 3.8,
          drag: 1.5,
          size: pixel ? [0.055, 0.085] : [0.06, 0.1],
          sizeOver: chipSizeCurve,
          color: ['accent', 'secondary'],
          alphaOver: flat ? fade(0, 0) : fall(0.35),
          glow: soft ? 0.65 : 0,
        });
      }
    }
  }

  // Low heavy hangar roller rumble, sliding track sweep and dawn chime.
  fx.sound('heavy', { at: tStart, pitch: 0.56, volume: 0.45 });
  fx.sound('sweep', { at: tStart + 0.08, pitch: 0.74 * Math.min(1.4, rollerSpeed), volume: 0.42 });
  fx.sound('pop', { at: tArrive, pitch: 0.68, volume: 0.36 });

  if (!calm) {
    fx.feel({ at: tStart, shake: 0.045 });
    fx.feel({ at: tArrive, shake: 0.03, zoom: 0.012 });
  }
}

export default defineEffect({
  id: 'ambient.hangar-door-sunrise-slide',
  title: 'Hangar Door Sunrise Slide',
  kind: 'peel',
  category: 'ambient',
  use: 'A heavy corrugated hangar door panel rolls sideways along its steel track at sunrise, lifting thin puffs of roller grit toward the rafters while uncovering the dawn opening.',
  find: {
    en: ['hangar door', 'sliding panel', 'roller grit', 'dawn slide', 'sunrise door', 'track rollers', 'airfield hangar', 'rafter dust'],
    zh: ['机库大门', '滑轨滚轮', '晨光移门', '扬尘薄雾', '机库开启'],
  },
  events: ['level.start', 'chest.open', 'ui.confirm'],
  timing: 'once',
  duration: 1.75,
  center: [0, 0.95],
  extent: 2.25,
  extentMax: 3.35,
  elemental: true,
  params: {
    rollerSpeed: {
      default: 1.0,
      min: 0.6,
      max: 1.75,
      about: 'How briskly the heavy hangar door panel gathers speed along the sideways steel track.',
    },
    gritPuffCount: {
      default: 22,
      min: 0,
      max: 48,
      about: 'Thin puffs of grit lifting from each turning roller toward the rafters; 0 for none.',
    },
    panelWidth: {
      default: 1.38,
      min: 0.9,
      max: 1.95,
      about: 'Width of the corrugated steel hangar door panel, in units.',
    },
    panelHeight: {
      default: 1.56,
      min: 1.05,
      max: 2.15,
      about: 'Height of the hangar door panel between the floor track and overhead rafters, in units.',
    },
    slideSpan: {
      default: 1.55,
      min: 0.85,
      max: 2.35,
      about: 'Sideways travel distance the hangar panel rolls along the track, in units.',
    },
    rollerCount: {
      default: 3,
      min: 2,
      max: 4,
      about: 'Number of steel track rollers turning along the bottom edge of the hangar panel.',
    },
    dawnGlow: {
      default: 1.0,
      min: 0.3,
      max: 1.85,
      about: 'Brightness of the sunrise doorway opening uncovered behind the moving door.',
    },
    gritChips: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Coarse track grit flecks kicked off the steel rollers that fall back onto the rail; 0 for none.',
    },
  },
  variants: {
    goldenDawn: {
      about: 'Warm golden-amber sunrise pouring through the widening doorway with rich backlit roller dust.',
      colors: ['#ffc86b', '#2e3c54', '#ff7c3a'],
      params: { dawnGlow: 1.65, gritPuffCount: 30, slideSpan: 1.8 },
    },
    heavyCargo: {
      about: 'A massive wide cargo hangar door rolling slowly on four steel wheels with dense rising grit clouds.',
      colors: ['#90c4e8', '#2a374a', '#ffd257'],
      speed: 0.74,
      params: { panelWidth: 1.78, rollerCount: 4, rollerSpeed: 0.72, gritPuffCount: 42, gritChips: 26 },
    },
    briskBay: {
      about: 'A brisk light-aircraft bay door sliding smoothly open into cool clear morning air.',
      colors: ['#9ce8ff', '#28456b', '#7affc4'],
      speed: 1.35,
      params: { rollerSpeed: 1.65, panelWidth: 1.12, gritPuffCount: 12, slideSpan: 1.75 },
    },
    compactShutter: {
      about: 'A compact side-bay door with two rollers and no falling grit chips, suited to smaller prop cues.',
      scale: 0.76,
      params: { panelWidth: 1.0, panelHeight: 1.18, slideSpan: 1.05, rollerCount: 2 },
      parts: { trackSparks: { off: true } },
    },
    darkShift: {
      about: 'A pre-dawn night shift slide with the sunrise light wedge switched off, focusing on the rollers and rising grit.',
      colors: ['#88b6e6', '#212b3d', '#ffaa44'],
      parts: { sunriseWedge: { off: true } },
      params: { gritPuffCount: 34, gritChips: 22 },
    },
  },
  source: 'hangar-door-sunrise-slide/sideways-roller-grit-puff',
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
