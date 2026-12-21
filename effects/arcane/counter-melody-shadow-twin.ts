import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { counterLyre } from '../../shapes/arcane-counter-melody-shadow-twin.ts';

type Params =
  | 'breathSize'
  | 'inkDensity'
  | 'spreadTime'
  | 'twinOffset'
  | 'echoCount'
  | 'stringHum'
  | 'breathMist'
  | 'motes';

const DURATION = 1.68;

/**
 * Computes the shadow twin's position and tilt at world time `worldT`:
 * 1. Peels smoothly off the luminous lyre's right outer edge over `spreadTime`
 * 2. Hangs poised for a beat (`holdDur`)
 * 3. Drifts forward on its own with a living counter-melody sway
 */
function twinPose(
  worldT: number,
  startAt: number,
  spreadTime: number,
  originX: number,
  twinOffset: number,
  breathSize: number,
  calm: boolean,
): { x: number; y: number; rot: number } {
  const dt = Math.max(0, worldT - startAt);
  const peelT = Math.min(1, dt / Math.max(0.14, spreadTime));
  const peel = ease.outCubic(peelT);

  const holdDur = 0.22;
  const driftStart = spreadTime + holdDur;
  const driftSpan = Math.max(0.28, 1.4 - driftStart);
  const driftT = dt <= driftStart ? 0 : Math.min(1, (dt - driftStart) / driftSpan);
  const drift = ease.inOut(driftT);

  const x = originX + twinOffset * (0.72 * peel + 0.34 * drift);
  const hoverBob = calm ? 0 : Math.sin(dt * 4.4) * 0.045 * breathSize * Math.min(1, peelT * 1.6);
  const y = 0.08 * breathSize * peel + 0.12 * breathSize * drift + hoverBob;
  const rot = (calm ? -0.04 : -0.07) * peel + (calm ? -0.05 : -0.12) * drift;
  return { x, y, rot };
}

/** Shared builder for full and reduced-motion versions (`calm` softens sway, vibration and camera feel). */
function make(fx: Fx<Params>, calm: boolean): void {
  const B = fx.p.breathSize;
  const ink = fx.p.inkDensity;
  const spread = fx.p.spreadTime;
  const offset = fx.p.twinOffset;
  const echoes = Math.max(0, Math.round(fx.p.echoCount));
  const hum = fx.p.stringHum;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const solidFlag = flat ? 1 : 0;

  const originX = -offset * 0.42;
  const lyreSize = B * 1.1;
  const twinStart = 0.14;
  const twinDur = 1.38; // ends at 1.52 s

  // Helper so flat/pixel themes snap cleanly to 0 on close without thin residual fragments.
  const closeScale = (u: number, closeAt: number): number => {
    if (u <= closeAt) return 1;
    const p = Math.min(1, (u - closeAt) / Math.max(0.05, 1 - closeAt));
    const s = 1 - ease.inCubic(p);
    return flat && s < 0.25 ? 0 : s;
  };

  // ---- 1. Cold breath condensation mist peeling off the lyre's rim behind the separating voices
  // Buoyant negative gravity so the cold breath drifts gently upward and responds to gravity: 0 & wind.
  if (fx.p.breathMist > 0) {
    const mistCount = Math.max(1, Math.round(fx.p.breathMist * fx.intensity));
    const mistSizeOver = pix
      ? keys([0, 0.35], [0.22, 1], [0.74, 0.62], [1, 0])
      : keys([0, 0.35], [0.24, 1], [0.84, 0.78], [1, 0.18]);
    fx.sprites({
      name: 'breath',
      sprite: 'puff',
      at: twinStart,
      emit: Math.min(0.76, spread + 0.3),
      count: mistCount,
      life: [0.34, 0.56],
      from: { shape: 'box', w: B * 0.42, h: B * 0.92, at: [originX + offset * 0.38, 0.04] },
      dir: 0.28,
      spread: 1.25,
      speed: [0.65 * B, 1.55 * B],
      drag: 2.2,
      gravity: -1.7,
      size: [0.15 * B * (0.75 + 0.25 * ink), 0.28 * B * (0.75 + 0.25 * ink)],
      sizeOver: mistSizeOver,
      alpha: soft ? Math.min(0.9, 0.56 + 0.22 * ink) : 0.92,
      alphaOver: pix ? undefined : fade(0.14, 0.45),
      color: ['secondary', 'secondary', 'accent'],
      glow: soft ? 0.38 : 0,
    });
  }

  // ---- 2. Faint trailing echo outlines stepping behind the detaching shadow twin
  if (echoes > 0) {
    for (let i = 0; i < echoes; i += 1) {
      const step = i + 1;
      const lag = step * 0.105;
      const echoAt = twinStart + lag * 0.6;
      const echoDur = Math.max(0.48, 1.44 - echoAt);
      const echoScale = 1 + 0.045 * step;
      const echoAlpha = Math.max(0.22, 0.68 - 0.11 * i);

      fx.shape(counterLyre, {
        name: 'echoes',
        at: echoAt,
        dur: echoDur,
        pos: (u) => {
          const wt = Math.max(twinStart, echoAt + u * echoDur - lag);
          const p = twinPose(wt, twinStart, spread, originX, offset, B, calm);
          return [p.x, p.y];
        },
        rot: (u) => {
          const wt = Math.max(twinStart, echoAt + u * echoDur - lag);
          return twinPose(wt, twinStart, spread, originX, offset, B, calm).rot;
        },
        size: (u) => {
          const openS = Math.min(1, 0.55 + 0.45 * ease.outCubic(Math.min(1, u / 0.16)));
          return lyreSize * echoScale * openS * closeScale(u, 0.74);
        },
        color: 'secondary',
        color2: 'accent',
        color3: 'primary',
        glow: soft ? 0.55 : 0,
        alpha: flat ? 1 : keys([0, 0], [0.16, echoAlpha], [0.72, echoAlpha * 0.8], [1, 0]),
        p: {
          mode: 2,
          ink,
          hum: calm ? hum * 0.35 : hum,
          phase: (u) => (calm ? 0.2 : u * 2.2 - step * 0.35),
          solid: solidFlag,
        },
      });
    }
  }

  // ---- 3. Bridging harmonic counter-strands stretching between the bright lyre and peeling shadow twin
  const bridgeAt = twinStart + 0.02;
  const bridgeDur = Math.min(1.18, spread + 0.58);
  const strandConfigs: readonly [number, number][] = [
    [0.32, 1],
    [-0.24, -1],
  ];
  for (let s = 0; s < strandConfigs.length; s += 1) {
    const cfg = strandConfigs[s];
    if (!cfg) {
      throw new Error('Missing strand config');
    }
    const sy = cfg[0] * B * 0.85;
    const bowSign = cfg[1];
    fx.ribbon({
      name: 'bridge',
      at: bridgeAt,
      dur: bridgeDur,
      path: (f, u): Vec2 => {
        const wt = bridgeAt + u * bridgeDur;
        const p = twinPose(wt, twinStart, spread, originX, offset, B, calm);
        const x0 = originX + B * 0.28;
        const y0 = sy;
        const x1 = p.x - B * 0.22;
        const y1 = p.y + sy * 0.92;
        const waveAmp = (0.045 + 0.065 * hum) * B * bowSign * (calm ? 0.4 : 1);
        const arch = Math.sin(f * Math.PI) * waveAmp * (0.65 + 0.35 * Math.sin(u * 10 + f * 4 + s));
        return [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f + arch];
      },
      width: (u) => {
        const env = keys([0, 0], [0.16, 1], [0.72, 0.82], [0.95, 0], [1, 0])(u);
        if (flat && env < 0.22) return 0;
        return (0.032 + 0.028 * hum) * B * env;
      },
      taper: (f) => 0.35 + 0.65 * Math.sin(f * Math.PI),
      color: ['accent', 'core'],
      glow: soft ? 0.85 : 0,
      alpha: flat ? 1 : keys([0, 0], [0.16, 0.85], [0.75, 0.72], [1, 0]),
    });
  }

  // ---- 4. Main Luminous Lyre humming in the niche
  fx.shape(counterLyre, {
    name: 'lyre',
    at: 0,
    dur: 1.48,
    pos: (u) => [originX, calm ? 0 : Math.sin(u * Math.PI * 2) * 0.03 * B],
    size: (u) => {
      const openS = 0.25 + 0.75 * ease.outBack(Math.min(1, u / 0.14));
      return lyreSize * openS * closeScale(u, 0.8);
    },
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.72 : 0,
    alpha: flat ? 1 : keys([0, 0], [0.1, 1], [0.8, 0.96], [1, 0]),
    p: {
      mode: 0,
      ink: 1,
      hum: calm ? hum * 0.35 : hum,
      phase: (u) => (calm ? 0.15 : u * 3.4),
      solid: solidFlag,
    },
  });

  // ---- 5. Dark Inverted Shadow Twin peeling off the lyre's edge, hovering, then drifting free
  fx.shape(counterLyre, {
    name: 'shadowTwin',
    at: twinStart,
    dur: twinDur,
    pos: (u) => {
      const p = twinPose(twinStart + u * twinDur, twinStart, spread, originX, offset, B, calm);
      return [p.x, p.y];
    },
    rot: (u) => twinPose(twinStart + u * twinDur, twinStart, spread, originX, offset, B, calm).rot,
    size: (u) => {
      const openS = Math.min(1, 0.6 + 0.4 * ease.outCubic(Math.min(1, u / 0.14)));
      const densityScale = 0.92 + 0.1 * Math.min(2, ink);
      return lyreSize * densityScale * openS * closeScale(u, 0.78);
    },
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.45 : 0,
    alpha: flat ? 1 : keys([0, 0], [0.1, 0.95], [0.78, 0.92], [1, 0]),
    p: {
      mode: 1,
      ink,
      hum: calm ? hum * 0.35 : hum,
      phase: (u) => (calm ? -0.15 : -u * 3.1 + 0.7),
      solid: solidFlag,
    },
  });

  // ---- 6. Plucked harmonic spark motes drifting off the vibrating strings
  // Downward gravity so motes arc and settle naturally (forces-kept).
  if (fx.p.motes > 0) {
    const moteCount = Math.max(1, Math.round(fx.p.motes * fx.intensity));
    const moteSizeOver = pix
      ? keys([0, 0.45], [0.2, 1], [0.74, 0.6], [1, 0])
      : keys([0, 0.4], [0.2, 1], [0.78, 0.62], [1, 0.15]);
    fx.sprites({
      name: 'motes',
      sprite: 'spark',
      at: 0.12,
      emit: 0.72,
      count: moteCount,
      life: [0.28, 0.54],
      from: { shape: 'box', w: B * 0.65 + offset * 0.45, h: B * 0.85, at: [originX + offset * 0.32, 0.04] },
      speed: [0.9 * B, 2.3 * B],
      drag: 2.6,
      gravity: 2.4,
      size: [0.045 * (0.75 + 0.25 * B), 0.08 * (0.75 + 0.25 * B)],
      aspect: [2, 3.6],
      sizeOver: moteSizeOver,
      alphaOver: pix ? undefined : fade(0.1, 0.38),
      color: ['core', 'accent', 'primary'],
      glow: 1,
    });
  }

  // ---- 7. Ambient resonant niche light, subtle peel feel and timed sound cues
  fx.light({
    name: 'light',
    at: 0,
    dur: 1.5,
    pos: [originX + offset * 0.32, 0.04],
    color: 'primary',
    intensity: keys([0, 0], [0.18, 0.9 * k], [0.55, 1.15 * k], [1, 0]),
    radius: B * 1.9 + offset + 1.1,
  });

  if (!calm) {
    fx.feel({ at: twinStart + 0.02, shake: 0.032, zoom: 0.018 });
  }

  fx.sound('rise', { at: 0.04, volume: 0.46, pitch: 1.18 });
  fx.sound('whoosh', { at: twinStart + 0.02, volume: 0.48, pitch: 0.88 });
  fx.sound('coin', { at: Math.min(1.05, twinStart + spread), volume: 0.44, pitch: 1.42 });
}

export default defineEffect({
  id: 'arcane.counter-melody-shadow-twin',
  title: 'Counter Melody Shadow Twin',
  category: 'arcane',
  kind: 'echo',
  objects: ['lyre'],
  source: 'counter-melody-shadow-twin/umbral-lyre-first-breath',
  use: 'A glowing lyre hums while a dark inverted copy peels off its rim with faint echo outlines, hangs poised, then drifts free; use for bardic shadow spells or spirit-split casts.',
  find: {
    en: [
      'counter melody',
      'shadow twin',
      'umbral lyre',
      'sound magic',
      'echo outline',
      'bard spell',
      'mirror ghost',
      'inverted shadow',
    ],
    zh: ['对位旋律', '暗影孪生', '幽影竖琴', '音律魔法', '回声轮廓', '吟游施法'],
  },
  events: ['spell.cast', 'charge.release', 'spawn'],
  timing: 'once',
  duration: DURATION,
  center: [0.08, 0.05],
  extent: 2.05,
  // At breathSize 1.75, twinOffset 1.85 and echoCount 5, the twin, echoes and drifting mist stay inside 3.6.
  extentMax: 3.6,
  elemental: true,
  params: {
    breathSize: {
      default: 1,
      min: 0.5,
      max: 1.75,
      about: 'Overall scale of the luminous lyre, its peeling shadow twin and the cold breath plume, in units.',
    },
    inkDensity: {
      default: 1,
      min: 0.35,
      max: 1.85,
      about: 'Depth and velvety richness of the shadow twin dark ink core, negative rim and mist.',
    },
    spreadTime: {
      default: 0.45,
      min: 0.18,
      max: 0.85,
      about: 'Seconds the dark copy takes to peel off the lyre edge before hanging poised and drifting free.',
    },
    twinOffset: {
      default: 1.24,
      min: 0.55,
      max: 1.85,
      about: 'Lateral separation distance the shadow twin drifts away from the luminous lyre, in units.',
    },
    echoCount: {
      default: 3,
      min: 0,
      max: 5,
      about: 'Number of faint trailing lyre echo outlines stepping behind the shadow twin; 0 for none.',
    },
    stringHum: {
      default: 1,
      min: 0.2,
      max: 2,
      about: 'Vibration amplitude and glow of the plucked lyre strings and connecting harmonic threads.',
    },
    breathMist: {
      default: 16,
      min: 0,
      max: 36,
      about: 'Cold breath condensation puffs peeling off the lyre rim as the shadow separates; 0 for none.',
    },
    motes: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Plucked harmonic spark motes drifting off the vibrating strings during separation; 0 for none.',
    },
  },
  variants: {
    umbralLute: {
      about: 'A nocturnal gold-and-indigo cathedral lyre exhaling a dense velvety shadow with wide separation and four trailing echoes.',
      colors: ['#ffd966', '#2e1d5e', '#c96bff', '#fff9e6'],
      params: { inkDensity: 1.65, twinOffset: 1.55, echoCount: 4, breathMist: 24 },
    },
    frostBreath: {
      about: 'A crisp glacial-cyan lyre releasing a swift translucent frost twin wrapped in dense mist with no spark motes.',
      colors: ['#7cf2ff', '#1b4f78', '#ff70c8', '#f2ffff'],
      speed: 1.25,
      params: { inkDensity: 0.55, spreadTime: 0.25, breathMist: 30, motes: 0, echoCount: 2 },
    },
    crimsonAria: {
      about: 'A dramatic slow-motion scarlet-and-amber duet: oversized resonating frame, heavy vibrating strings and wide drift.',
      colors: ['#ff5c5c', '#5e172e', '#ffcb47', '#fff2d6'],
      speed: 0.78,
      params: { breathSize: 1.45, stringHum: 1.85, twinOffset: 1.6, motes: 26 },
    },
    silentChord: {
      about: 'A compact chamber resonance: tight offset, delicate strings, zero echo outlines and no breath mist.',
      speed: 1.15,
      params: { breathSize: 0.75, twinOffset: 0.72, echoCount: 0, breathMist: 0, motes: 8 },
    },
    eclipseDuet: {
      about: 'Two dusky shadow lyres glide through each other, merging into one silhouette before drifting apart again.',
      colors: ['#7f73b8', '#191430', '#c9b6ff', '#f3ecff'],
      scale: 1.25,
      params: { twinOffset: 1.85, spreadTime: 0.6, inkDensity: 1.85, echoCount: 0, breathMist: 12, motes: 10 },
      parts: {
        shadowTwin: { size: 0.48, speed: 1.1 },
        lyre: { size: 0.45, offset: [1.16, 0] },
        breath: { offset: [1.16, 0] },
        motes: { offset: [1.16, 0] },
        light: { offset: [1.16, 0] },
        bridge: { off: true },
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
