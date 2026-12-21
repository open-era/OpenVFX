import { clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { colonnadeArch, colonnadeShutter, dollyColonnade } from '../../shapes/portal-dolly-zoom-tunnel.ts';

type Param =
  | 'tunnelSize'
  | 'columnSpacing'
  | 'lensTightness'
  | 'glideSpeed'
  | 'archWidth'
  | 'vanishGlow'
  | 'depthLines'
  | 'motes';

/**
 * Marble colonnade dolly-zoom tunnel. `calm` is the reduced-motion version: the anchored archway holds steady while the
 * inner arches settle gently inward and close smoothly without rapid zoom punch or shake.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const { tunnelSize: S, columnSpacing: spacing, lensTightness: lens, glideSpeed: glideSpd,
    archWidth: archW, vanishGlow: vanish, depthLines: lineScale, motes } = fx.p as Record<Param, number>;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);

  // When a game recolours one part on its own, paint its hot highlight with `primary` so a single colour given to
  // that part never washes out to white (or dark ink on a light backdrop).
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  // Timing beats inside duration (1.3 s):
  //   0 .. shutStart : anchored foreground arch opens crisp while inner colonnade recedes and lens tightens
  //   shutStart .. closeAt : the crowded arches converge into a thin bright line and the last arch closes like a shutter
  //   closeAt .. 1.3 s : crisp shutter-close snap ring & settling motes finish cleanly to empty
  const closeAt = Math.min(1.14, Math.max(0.76, 1.02 / Math.sqrt(glideSpd)));
  const shutStart = closeAt * 0.72;
  const quad = S * 1.38 * k;
  const openHalf = 0.46;
  const baseW = 0.11 * archW;
  const centreY = quad * (0.54 + baseW * 0.22);
  const dustY = centreY - 0.04 * S;

  // Dolly-zoom glide progress (0 -> 1 over the tunnel's lifetime).
  const glideCurve = (u: number): number => {
    const t = clamp01(u / 0.85);
    return calm ? 0.25 + 0.55 * ease.smooth(t) : ease.inOut(t);
  };
  // Final shutter close (0 until 72% of tunnel life, then pinches shut like a camera shutter).
  const shutterCurve = (u: number): number => {
    const s = clamp01((u - 0.72) / 0.28);
    return ease.inCubic(s);
  };
  // Frame scale stays anchored (1.0) during the dolly zoom so the nearest column keeps its size, then collapses cleanly.
  const archScale = (u: number): number => {
    if (u < 0.12) return 0.78 + 0.22 * ease.outCubic(u / 0.12);
    if (u > 0.86) return Math.max(0, 1 - ease.in((u - 0.86) / 0.14));
    return 1;
  };
  const tunnelAlpha = flat ? 1 : keys([0, 0.35], [0.1, 1], [0.88, 1], [1, 0]);

  // ---- 1. Receding marble colonnade & bright vanishing line (behind the anchored foreground arch).
  const focalLens = calm ? lens * 0.55 : lens;
  const corridor = quad * (0.58 + 0.43 * spacing);
  const reach = (u: number): number => corridor * (0.82 + 0.18 * glideCurve(u) * focalLens) * (1 - shutterCurve(u));
  for (let bay = 6; bay >= 1; bay--) {
    fx.shape(dollyColonnade, {
      name: 'recedingArches',
      dur: closeAt,
      pos: u => [0, centreY, -setback - reach(u) * bay / 6],
      facing: 'upright',
      size: (u) => quad * archScale(u),
      color: own('recedingArches') ? 'primary' : 'secondary',
      color2: own('recedingArches') ? 'secondary' : 'accent',
      color3: hot('recedingArches'),
      alpha: tunnelAlpha,
      glow: soft ? 0.55 : 0,
      p: {
        bay,
        open: openHalf,
        width: baseW * 0.78,
        glide: glideCurve,
        spacing,
        lens: focalLens,
        shutter: shutterCurve,
        vanish,
      },
    });
  }

  // ---- 2. The stone reveal sits behind the fluted face. Its sides withdraw as the shutter closes.
  const outline: [number, number][] = [];
  const outer = openHalf + baseW * 0.86;
  const inner = openHalf + baseW * 0.14;
  outline.push([outer, -0.54]);
  for (let i = 0; i <= 24; i++) {
    const a = Math.PI * i / 24;
    outline.push([outer * Math.cos(a), 0.14 + baseW * 0.19 + outer * Math.sin(a)]);
  }
  outline.push([-outer, -0.54], [-inner, -0.54]);
  for (let i = 24; i >= 0; i--) {
    const a = Math.PI * i / 24;
    outline.push([inner * Math.cos(a), 0.14 + inner * Math.sin(a)]);
  }
  outline.push([inner, -0.54]);
  const thickness = baseW * 1.25;
  // Set back the reveal so the flat host's elevated projection meets the crown.
  const setback = quad * 0.235;
  fx.mesh({
    name: 'nearArch', dur: closeAt,
    pos: [0, setback, centreY],
    geometry: { kind: 'extrude', outline, depth: thickness },
    size: u => quad * archScale(u) * (1 - 0.88 * shutterCurve(u)),
    alpha: u => (typeof tunnelAlpha === 'number' ? tunnelAlpha : tunnelAlpha(u)) * (1 - clamp01(shutterCurve(u) * 5)),
    color: 'primary', color2: 'secondary', color3: hot('nearArch'), rim: 0.35,
    fallback: { shape: colonnadeArch, spec: {
      dur: closeAt, pos: [0, centreY], size: u => quad * archScale(u), color: 'primary', color2: 'secondary', color3: hot('nearArch'),
      p: { open: openHalf, width: baseW, shutter: shutterCurve, bloom: 0 }, alpha: tunnelAlpha,
    } },
  });
  fx.shape(colonnadeArch, {
    name: 'nearArch',
    pos: u => [0, centreY, quad * archScale(u) * thickness * 0.51 - setback],
    facing: 'upright',
    dur: closeAt,
    size: (u) => quad * archScale(u),
    color: 'primary',
    color2: 'secondary',
    color3: hot('nearArch'),
    alpha: tunnelAlpha,
    glow: soft ? 0.35 : 0,
    p: {
      open: openHalf,
      width: baseW,
      shutter: shutterCurve,
      bloom: soft ? 0.55 : 0,
    },
  });

  // ---- 3. Perspective depth lines: four architectural cornice & floor rails converging toward the vanishing point.
  const lineAngles = [0.64, 2.5, -0.72, -2.42];
  const lineDur = Math.max(0.45, closeAt * 0.92);
  const lineW = (0.085 + 0.036 * S) * (0.65 + 0.35 * lineScale);
  const outerR = S * (0.72 + 0.24 * lineScale);

  lineAngles.forEach((ang, idx) => {
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const yOff = centreY - 0.14 * S;
    fx.ribbon({
      name: 'depthLines',
      at: 0.04 + idx * 0.025,
      dur: lineDur - idx * 0.025,
      path: (s, u) => {
        const pull = calm ? 0.35 * ease.out(u) : 0.62 * ease.inOut(u);
        const rStart = outerR * (1 - 0.22 * pull);
        const rEnd = outerR * (0.14 * (1 - 0.7 * ease.in(u)));
        const r = rStart + (rEnd - rStart) * s;
        const time = 0.04 + idx * 0.025 + (lineDur - idx * 0.025) * u;
        return [ca * r, yOff + sa * r * 0.92, -setback - s * reach(clamp01(time / closeAt))];
      },
      head: ramp(0.08, 1, ease.outCubic),
      tail: keys([0, 0], [0.35, 0], [0.92, 1], [1, 1]),
      width: keys([0, lineW * 0.35], [0.22, lineW], [0.7, lineW * 0.72], [0.92, 0]),
      taper: (s) => Math.sin(s * Math.PI * 0.9) * (1 - 0.55 * s),
      color: own('depthLines') ? ['primary', 'secondary'] : ['accent', 'accent', hot('depthLines')],
      alpha: flat ? 1 : fall(0.7),
      glow: soft ? 0.85 : 0,
      segments: 16,
    });
  });

  // ---- 4. Shutter closing snap: architectural vertical shutter slit pinching shut cleanly inside the closing arch.
  const snapAt = Math.max(0.46, shutStart + (closeAt - shutStart) * 0.42);
  const snapDur = Math.min(0.36, 1.24 - snapAt);
  const snapSize = S * 0.96 * k;

  fx.shape(colonnadeShutter, {
    name: 'shutterSlit',
    at: snapAt,
    dur: snapDur,
    pos: [0, centreY - 0.02 * S, 0],
    facing: 'upright',
    size: snapSize,
    color: own('shutterSlit') ? 'primary' : 'accent',
    color2: hot('shutterSlit'),
    alpha: flat ? 1 : keys([0, 0.3], [0.22, 1], [0.76, 0.9], [1, 0]),
    glow: soft ? 0.95 : 0,
    p: {
      width: keys([0, 0.17 * (0.7 + 0.3 * vanish)], [0.35, 0.085 * (0.7 + 0.3 * vanish)], [0.75, 0.026], [0.92, 0]),
      height: keys([0, 0.58], [0.55, 0.52], [0.85, 0.22], [0.94, 0]),
      edge: keys([0, 0.068], [0.5, 0.048], [0.88, 0.015], [0.94, 0]),
      bloom: soft ? 0.85 : 0,
    },
  });

  if (soft) {
    fx.shape(glow, {
      name: 'shutterSlit',
      at: snapAt + snapDur * 0.18,
      dur: snapDur * 0.78,
      pos: [0, centreY - 0.02 * S, 0],
      facing: 'upright',
      size: [0.36 * S * vanish, 0.92 * S * (0.75 + 0.25 * vanish)],
      color: own('shutterSlit') ? 'primary' : 'accent',
      color2: hot('shutterSlit'),
      alpha: keys([0, 0], [0.28, 0.82], [1, 0]),
      glow: 1,
      p: { power: 1.7 },
    });
  }

  // ---- 5. Floating marble dust & convergence streaks drifting through the colonnade under real gravity.
  if (motes >= 1) {
    const dustReach = corridor * fx.rand.range(0.75, 1);
    const moteCount = Math.max(2, Math.round(motes * 0.6 * fx.intensity));
    const streakCount = Math.max(2, Math.round(motes * 0.4 * fx.intensity));
    const moteMaxLife = Math.max(0.32, Math.min(0.62, 1.24 - 0.28));

    // Gently falling sunlit marble dust motes drifting across the archway.
    fx.sprites({
      name: 'tunnelMotes',
      sprite: 'mote',
      at: 0.04,
      count: moteCount,
      depthOffset: p => dustReach * (0.12 - p.r[3]! * (0.7 + 0.25 * p.u)),
      emit: Math.max(0.22, closeAt * 0.55),
      life: [moteMaxLife * 0.55, moteMaxLife],
      from: { shape: 'box', w: 1.35 * S, h: 1.45 * S, at: [0, dustY] },
      dir: Math.PI / 2,
      spread: 3.1,
      speed: calm ? [0.25, 0.7] : [0.55, 1.4],
      gravity: calm ? 1.5 : 3.2,
      drag: 1.8,
      pull: { to: [0, dustY], over: (u) => (calm ? 0.35 : 0.68) * ease.in(u) },
      size: [0.055, 0.1],
      sizeOver: keys([0, 0.3], [0.2, 1], [0.76, 0.78], [1, 0]),
      alphaOver: flat ? undefined : fade(0.12, 0.32),
      color: own('tunnelMotes') ? ['primary', 'secondary'] : ['core', 'primary', 'secondary'],
      glow: soft ? 0.85 : 0.2,
    });

    // Streaking perspective light sparks pulled swiftly into the closing vanishing line.
    fx.sprites({
      name: 'tunnelMotes',
      sprite: 'spark',
      at: 0.1,
      count: streakCount,
      depthOffset: p => -corridor * (p.r[3]! * 0.14 + (calm ? 0.45 : 0.86) * ease.inCubic(p.u)),
      emit: Math.max(0.24, closeAt * 0.52),
      life: [moteMaxLife * 0.48, moteMaxLife * 0.85],
      from: { shape: 'ring', r: 0.82 * S, at: [0, dustY] },
      speed: calm ? [0.2, 0.6] : [0.4, 1.2],
      gravity: calm ? 1.2 : 2.6,
      drag: 2.0,
      pull: { to: [0, dustY], over: (u) => (calm ? 0.45 : 0.88) * ease.inCubic(u) },
      rot: 'velocity',
      size: [0.048, 0.082],
      aspect: pix ? [1.2, 1.7] : [2.2, 3.8],
      sizeOver: keys([0, 0.4], [0.2, 1], [0.76, 0.72], [1, 0]),
      alphaOver: flat ? undefined : fade(0.1, 0.32),
      color: own('tunnelMotes') ? ['primary', 'secondary'] : ['core', 'accent', 'primary'],
      glow: soft ? 0.95 : 0.25,
    });
  }

  // ---- 6. Corridor vanishing light, subtle dolly-zoom feel and architectural whoosh/shutter audio.
  fx.light({
    name: 'tunnelLight',
    dur: closeAt + 0.12,
    pos: [0, dustY],
    color: 'primary',
    intensity: keys([0, 0], [0.18, 0.95], [0.82, 1.65], [1, 0]),
    radius: (2.6 + S * 1.8) * k,
  });

  fx.feel(calm ? { hitstop: 0 } : { zoom: 0.12, shake: 0.08 });
  fx.sound('whoosh', { volume: 0.65 });
  fx.sound('rise', { at: 0.12, volume: 0.45 });
  fx.sound('pop', { at: snapAt, volume: 0.6 });
}

export default defineEffect({
  id: 'portal.dolly-zoom-tunnel',
  title: 'Dolly Zoom Tunnel',
  category: 'portal',
  kind: 'echo',
  objects: ['recedingArches', 'nearArch'],
  use: 'A dramatic perspective pull along a marble colonnade archway: the nearest arch stays anchored while deeper arches crowd together into a thin bright vanishing line and snap shut like a shutter.',
  find: {
    en: ['dolly zoom', 'vertigo zoom', 'colonnade tunnel', 'marble archway', 'perspective pull', 'receding arches', 'portal shutter', 'corridor zoom'],
    zh: ['推拉变焦', '滑动变焦隧道', '大理石柱廊', '透视走廊', '拱门闭合', '空间隧道'],
  },
  events: ['teleport.out', 'teleport.in'],
  timing: 'once',
  duration: 1.3,
  center: [0, 1.21],
  extent: 2.25,
  extentMax: 3.4,
  elemental: true,
  source: 'dolly-zoom-tunnel/marble-colonnade-recede',
  params: {
    tunnelSize: {
      default: 1.55,
      min: 0.85,
      max: 2.35,
      about: 'Half-size of the anchored foreground marble archway frame in units.',
    },
    columnSpacing: {
      default: 1.0,
      min: 0.45,
      max: 1.85,
      about: 'Depth spacing between successive receding marble arches down the colonnade.',
    },
    lensTightness: {
      default: 1.0,
      min: 0.35,
      max: 1.85,
      about: 'How tightly the telephoto lens compresses and crowds the far arches together during the dolly pull.',
    },
    glideSpeed: {
      default: 1.0,
      min: 0.58,
      max: 1.65,
      about: 'How briskly the camera glides back and closes the final arch like a shutter.',
    },
    archWidth: {
      default: 1.0,
      min: 0.5,
      max: 1.75,
      about: 'Thickness of the fluted marble columns and archway frames.',
    },
    vanishGlow: {
      default: 1.0,
      min: 0.3,
      max: 1.8,
      about: 'Width and brightness of the thin converging light line down the centre of the colonnade.',
    },
    depthLines: {
      default: 1.0,
      min: 0.4,
      max: 1.8,
      about: 'Length and weight of the four perspective streaks converging toward the vanishing point.',
    },
    motes: {
      default: 16,
      min: 0,
      max: 38,
      about: 'Marble dust motes and perspective sparks pulled down the receding corridor; 0 for none.',
    },
  },
  variants: {
    ivoryMarble: {
      about: 'A sunlit classical ivory-and-gold marble colonnade with wide spaced arches and a warm vanishing slit.',
      colors: ['#f5e6c8', '#8c765a', '#ffcf70'],
      params: { columnSpacing: 1.3, archWidth: 1.25, vanishGlow: 1.35 },
    },
    vertigoSnap: {
      about: 'An intense rapid vertigo pull: aggressive telephoto compression, fast shutter slam and streaking magenta-cyan depth rails.',
      colors: ['#4ce0ff', '#28246e', '#ff3d9a'],
      speed: 1.26,
      zoom: 1.5,
      params: { lensTightness: 1.75, glideSpeed: 1.5, depthLines: 1.65, motes: 28 },
    },
    obsidianCrypt: {
      about: 'A slow subterranean violet-indigo stone arcade with heavy thick pillars, dim vanishing line and no floating motes.',
      colors: ['#7a5cff', '#1f163b', '#c6a6ff'],
      speed: 0.74,
      params: { columnSpacing: 0.58, archWidth: 1.65, vanishGlow: 0.45, motes: 0 },
      parts: { tunnelMotes: { off: true } },
    },
    infinityMirror: {
      about: 'A silver arch repeats into the distance like successively dimmer reflections in an infinity mirror.',
      colors: ['#e3ffff', '#99ede9', '#042334'],
      speed: 0.58,
      glow: 0.32,
      params: { tunnelSize: 2.15, columnSpacing: 0.98, lensTightness: 0.42, glideSpeed: 0.68, archWidth: 1.32, vanishGlow: 0.3, motes: 0 },
      parts: {
        recedingArches: { colors: ['#93e8ed', '#0b3a48'] },
        depthLines: { off: true },
        shutterSlit: { off: true },
      },
    },
    solarShutter: {
      about: 'A grand amber-gold temple corridor converging into a blazing solar slit with bold converging rays.',
      colors: ['#ffae38', '#9c361c', '#fff3a8'],
      params: { tunnelSize: 1.95, lensTightness: 1.45, vanishGlow: 1.7, depthLines: 1.5 },
    },
    whiteRimSolarShutter: {
      about: 'A white rim frames a sunlit orange portal that snaps shut into a golden slit.',
      colors: ['#ffae23', '#f65b09', '#ffcc32'],
      params: { tunnelSize: 2.05, columnSpacing: 0.75, archWidth: 0.78, vanishGlow: 1.25, motes: 24 },
      parts: {
        nearArch: { colors: ['#ffffff', '#fff6df'] },
        depthLines: { off: true },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
