import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { clockWallFaces, lobbyDawnSweep } from '../../shapes/ui-timezone-clock-wall.ts';

type Params =
  | 'faceCount'
  | 'dawnWarmth'
  | 'bezelGloss'
  | 'wallWidth'
  | 'faceScale'
  | 'bezelWidth'
  | 'dust'
  | 'gleams';

// Two seconds: exact whole frame count in both stepped themes (30 at 15 fps toon, 24 at 12 fps pixel).
const PERIOD = 2;
const OPEN = 0.34;
const RELEASE = 0.6;

/** Smooth closing scale over release (0 at stop, 1 at end): shrinks cleanly shut by e = 0.78. */
function closeScale(e: number): number {
  if (e < 0.1) return 1 + 0.04 * ease.out(e / 0.1);
  return 1.04 * (1 - ease.in(Math.min(1, (e - 0.1) / 0.68)));
}

/** Smooth closing width for the brass lobby frieze rails. */
function closeThin(e: number): number {
  return 1 - ease.in(Math.min(1, e / 0.74));
}

/** Balanced lobby grid dimensions (cols x rows) for 4..12 clock faces. */
function gridOf(n: number): readonly [number, number] {
  if (n <= 4) return [2, 2];
  if (n <= 6) return [3, 2];
  if (n <= 8) return [4, 2];
  if (n <= 9) return [3, 3];
  return [4, 3];
}

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const count = Math.round(fx.p.faceCount);
  const [cols, rows] = gridOf(count);
  const warmth = fx.p.dawnWarmth;
  const gloss = fx.p.bezelGloss;
  const wallW = fx.p.wallWidth;
  const wallH = wallW * (rows / cols) * 0.96;
  const faceScale = fx.p.faceScale;
  const bezelW = fx.p.bezelWidth;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next();

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const onLight = fx.look.backdrop === 'light';

  const flatCloseWall = { size: (e: number) => (closeScale(e) < (pix ? 0.50 : 0.40) ? 0 : closeScale(e)) };
  const flatCloseFaces = { size: (e: number) => (closeScale(e) < (pix ? 0.48 : 0.38) ? 0 : closeScale(e)) };
  const softClose = { size: closeScale, alpha: keys([0, 1], [0.76, 0]) };
  const sweep = calm ? 0 : 1;

  // ---- 1. Tall-Window Dawn Light Sweep across the lobby wall backing ----
  const dawnSize: readonly [number, number] = [wallW * 1.04, wallH * 1.08];
  const dawnParams = { warmth, sweep, solid: flat ? 1 : 0, phase };
  fx.shape(lobbyDawnSweep, {
    name: 'windowGlow',
    facing: 'upright',
    pos: [0, 0, -0.14],
    loop: false,
    dur: OPEN,
    size: [
      (u) => dawnSize[0] * (0.35 + 0.65 * ease.outCubic(u)),
      (u) => dawnSize[1] * (0.35 + 0.65 * ease.outCubic(u)),
    ],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.35 : 0,
    alpha: flat ? 1 : fade(0.35, 0),
    p: dawnParams,
  });
  fx.shape(lobbyDawnSweep, {
    name: 'windowGlow',
    facing: 'upright',
    pos: [0, 0, -0.14],
    at: OPEN,
    size: dawnSize,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.35 : 0,
    alpha: 1,
    p: dawnParams,
    close: flat ? flatCloseWall : softClose,
  });

  // ---- 2. Grid of Round Time-Zone Clock Faces catching the dawn rim and brass gleam in turn ----
  const faceSize: readonly [number, number] = [wallW, wallH];
  const faceParams = {
    cols,
    rows,
    count,
    warmth,
    gloss,
    faceScale,
    bezelW,
    sweep,
    calm: calm ? 1 : 0,
    solid: flat ? 1 : 0,
    phase,
  };
  fx.shape(clockWallFaces, {
    name: 'faces',
    facing: 'upright',
    pos: [0, 0, -0.02],
    loop: false,
    dur: OPEN,
    size: [
      (u) => faceSize[0] * (0.32 + 0.68 * ease.outBack(u)),
      (u) => faceSize[1] * (0.32 + 0.68 * ease.outBack(u)),
    ],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.25 : 0,
    alpha: flat ? 1 : fade(0.25, 0),
    p: faceParams,
  });
  fx.shape(clockWallFaces, {
    name: 'faces',
    facing: 'upright',
    pos: [0, 0, -0.02],
    at: OPEN,
    size: faceSize,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.25 : 0,
    alpha: 1,
    p: faceParams,
    close: flat ? flatCloseFaces : softClose,
  });

  // ---- 3. Brass Lobby Name-Plate & Frieze Rails framing the top and bottom of the clock wall ----
  const railW = (pix ? 0.095 : 0.072) * Math.max(0.85, Math.sqrt(chunk));
  const addRail = (yOff: number): void => {
    const railPath = (s: number): Vec3 => [-wallW * 0.92 + s * wallW * 1.84, yOff, 0.08];
    fx.ribbon({
      name: 'plates',
      loop: false,
      dur: OPEN,
      path: railPath,
      head: (u) => 0.5 + 0.5 * ease.outCubic(u),
      tail: (u) => 0.5 - 0.5 * ease.outCubic(u),
      width: railW,
      taper: (s) => 0.35 + 0.65 * Math.sin(Math.PI * s) ** 0.4,
      color: ['secondary', 'primary', 'accent'],
      alpha: flat ? 1 : fade(0.2, 0),
      glow: soft ? 0.45 : 0,
      segments: 14,
    });
    fx.ribbon({
      name: 'plates',
      at: OPEN,
      path: railPath,
      width: railW,
      taper: (s) => 0.35 + 0.65 * Math.sin(Math.PI * s) ** 0.4,
      color: ['secondary', 'primary', 'accent'],
      alpha: 1,
      glow: soft ? 0.45 : 0,
      segments: 14,
      close: flat
        ? {
            size: (e) => (closeThin(e) < 0.52 ? 0 : closeThin(e)),
            alpha: (e) => (closeThin(e) < 0.52 ? 0 : 1),
          }
        : { size: closeThin, alpha: keys([0, 1], [0.55, 0]) },
    });
  };
  addRail(wallH * 0.94);
  addRail(-wallH * 0.94);

  // ---- 4. Sunlit Lobby Dust Motes drifting through the morning window light ----
  // Longest life (1 s) divides PERIOD (2 s) cleanly; real upward thermal gravity (-0.95) responds to Styling.gravity & wind.
  const dustRate = fx.p.dust * fx.intensity;
  const dustPaint: readonly Role[] = onLight
    ? ['accent', 'primary', 'secondary']
    : ['core', 'accent', 'primary', 'secondary'];
  const dustSizeOver = pix
    ? keys([0, 0.35], [0.18, 1], [0.72, 0.85], [1, 0])
    : keys([0, 0.2], [0.18, 1], [0.75, 0.78], [1, 0.12]);
  const dustAlphaOver = pix ? undefined : fade(0.16, 0.38);

  if (dustRate > 0) {
    fx.sprites({
      name: 'dust',
      sprite: 'mote',
      rate: dustRate,
      life: [0.55, 1],
      from: { shape: 'box', w: wallW * 1.75, h: wallH * 1.45 },
      dir: Math.PI / 2,
      spread: 0.7,
      speed: [0.15, 0.45],
      gravity: -0.95,
      drag: 1.1,
      wobble: { amp: calm ? 0.01 : 0.08, freq: 1.0 },
      size: [0.055, 0.095],
      sizeOver: dustSizeOver,
      alphaOver: dustAlphaOver,
      color: dustPaint,
      glow: 0.88,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.75 + 0.25,
      close: { size: keys([0, 1], [0.32, 0]) },
    });
  }

  // ---- 5. Brass Bezel Specular Gleam Flares twinkling across the illuminated faces ----
  // Longest life (0.5 s) divides PERIOD (2 s) cleanly.
  const gleamRate = fx.p.gleams * fx.intensity;
  const gleamPaint: readonly Role[] = onLight ? ['accent', 'primary'] : ['core', 'accent'];
  if (gleamRate > 0) {
    fx.sprites({
      name: 'gleams',
      sprite: 'flare',
      rate: gleamRate,
      life: [0.32, 0.5],
      from: { shape: 'box', w: wallW * 1.65, h: wallH * 1.4 },
      speed: [0.05, 0.15],
      gravity: -0.25,
      size: [0.12 * Math.sqrt(gloss), 0.22 * Math.sqrt(gloss)],
      sizeOver: pix
        ? keys([0, 0.35], [0.25, 1], [0.72, 0.7], [1, 0])
        : keys([0, 0.1], [0.3, 1], [0.75, 0.6], [1, 0]),
      rot: pix ? 0 : [-0.25, 0.25],
      alphaOver: pix ? undefined : fade(0.15, 0.35),
      color: gleamPaint,
      glow: 0.95,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.14 + 0.06,
      close: { size: keys([0, 1], [0.3, 0]) },
    });

    // Final gentle brass twinkle as the lobby dims on stop().
    fx.sprites({
      name: 'gleams',
      when: 'stop',
      sprite: 'flare',
      count: Math.max(3, Math.round(fx.p.gleams * 0.4 * k)),
      emit: 0.12,
      life: [0.18, 0.28],
      from: { shape: 'box', w: wallW * 1.5, h: wallH * 1.2 },
      speed: [0.1, 0.35],
      gravity: -0.4,
      size: [0.11, 0.18],
      sizeOver: keys([0, 1], [0.65, 0.85], [1, 0]),
      rot: pix ? 0 : [-0.2, 0.2],
      alphaOver: pix ? undefined : fade(0.05, 0),
      color: gleamPaint,
      glow: 0.9,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.14 + 0.06,
    });
  }

  // ---- 6. Warm Lobby Morning Light ----
  fx.light({
    name: 'light',
    at: OPEN,
    color: 'primary',
    intensity: (u) => 0.65 + 0.35 * warmth * (0.5 + 0.5 * Math.sin(u * TAU)),
    radius: wallW * 2.4,
    close: { alpha: keys([0, 1], [0.78, 0]) },
  });

  // Gentle architectural reveal pull-in and quiet lobby chime ambience.
  fx.feel({ at: 0.04, zoom: 0.015 });
  fx.sound('sparkle', { loop: true, volume: 0.24, pitch: 0.92 });
  fx.sound('pop', { when: 'stop', volume: 0.3, pitch: 1.05 });
}

export default defineEffect({
  id: 'ui.timezone-clock-wall',
  title: 'Time Zone Clock Wall',
  category: 'ui',
  source: 'timezone-clock-wall/marrowick-face-dawn',
  use: 'A lobby wall grid of round time-zone clock faces catching sweeping dawn window light, thin warm rims and gleaming brass bezels in turn; place it on a lobby, station or HUD panel and stop it when the display dims.',
  find: {
    en: [
      'clock wall', 'time zone clocks', 'world clocks', 'lobby clocks', 'hotel lobby',
      'brass clocks', 'dawn light', 'clock faces', 'time display', 'world time',
    ],
    zh: ['时区钟墙', '世界时钟', '大堂时钟', '挂钟墙', '晨光钟表', '黄铜表盘', '时间显示'],
  },
  events: ['ui.target', 'objective'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 2.55,
  extentMax: 3.65,
  elemental: true,
  params: {
    faceCount: {
      default: 12, min: 4, max: 12,
      about: 'Number of round time-zone clock faces arranged on the lobby wall; rounded to a whole number.',
    },
    dawnWarmth: {
      default: 0.7, min: 0.1, max: 1.5,
      about: 'Warmth of the morning window light and thin amber rim catching each glass face.',
    },
    bezelGloss: {
      default: 1, min: 0.25, max: 1.8,
      about: 'Strength of the metallic specular gleam sweeping across the brass bezels in turn.',
    },
    wallWidth: {
      default: 2.2, min: 1.3, max: 3,
      about: 'Half-width of the clock wall display and brass frieze rails, in units.',
    },
    faceScale: {
      default: 0.84, min: 0.55, max: 1,
      about: 'Size of each round clock face relative to its grid cell.',
    },
    bezelWidth: {
      default: 1, min: 0.55, max: 1.7,
      about: 'Thickness of the gleaming brass bezel ring around each clock dial.',
    },
    dust: {
      default: 16, min: 0, max: 40,
      about: 'Sunlit dust motes drifting upward through the morning window light per second; 0 for none.',
    },
    gleams: {
      default: 8, min: 0, max: 24,
      about: 'Specular glint flares twinkling off the gleaming brass bezels per second; 0 for none.',
    },
  },
  variants: {
    marrowickDawn: {
      about: 'The signature warm brass-and-amber hotel lobby dawn: twelve gleaming gold-rimmed faces over cool slate morning light.',
      colors: ['#e0a84b', '#4d5d73', '#ffcf66'],
      params: { faceCount: 12, dawnWarmth: 1.15, bezelGloss: 1.4, dust: 22 },
    },
    nightDesk: {
      about: 'A quiet midnight concourse desk: eight cool indigo dials with pale silver-cyan bezels and sparse drifting dust.',
      colors: ['#7aa6ff', '#1b264f', '#9ef0ff'],
      params: { faceCount: 8, dawnWarmth: 0.3, bezelGloss: 0.7, dust: 8, gleams: 4 },
    },
    quartet: {
      about: 'A compact four-city executive clock wall: four large bold dials with thick copper bezels and lively glints.',
      colors: ['#ff7a45', '#3d2838', '#ffe066'],
      params: { faceCount: 4, wallWidth: 1.65, faceScale: 0.96, bezelWidth: 1.45, gleams: 14 },
    },
    minimalDial: {
      about: 'A crisp architectural wall with nine clean floating dials catching morning light and no brass rails or dust.',
      colors: ['#5ce1e6', '#283655', '#ffd166'],
      params: { faceCount: 9, dust: 0, bezelWidth: 0.75 },
      parts: { plates: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
