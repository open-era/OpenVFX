import { defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  dreamFogBay,
  dreamFogCurtain,
  dreamFogLanterns,
  dreamFogWake,
} from '../../shapes/transition-dream-fog-memory-island.ts';

type Param = 'lanternCount' | 'fadeSpeed' | 'wakeLength' | 'fogDensity' | 'sway' | 'horizon' | 'islandFade';

const EXTENT = 4;
const DURATION = 1.8;
// Clean 1.5% margin at both ends so age 0 and the last 2 ms before duration draw zero pixels in every theme and speed.
const PAD = 0.015;

/** Smoothly maps global progress u (0..1) into active transition window [0..1], strictly 0 outside [PAD, 1 - PAD]. */
const active = (u: number): number => Math.max(0, Math.min(1, (u - PAD) / (1 - 2 * PAD)));

/**
 * Shared transition builder for normal and reduced-motion plays.
 * `calm` keeps the full coverage, timing, horizon, island silhouette and sounds, while replacing rolling fog motion
 * and swinging lantern oscillation with a steady dream-fog dissolve and a still lantern glow over the bay.
 */
function crossing(fx: Fx<Param>, calm: boolean): void {
  const { lanternCount, fadeSpeed, wakeLength, fogDensity, sway, horizon, islandFade } = fx.p;
  // Higher fadeSpeed closes and opens the mist faster (leaving a longer full-cover hold); lower drifts gently.
  const rampShare = Math.max(0.18, Math.min(0.44, 0.32 / Math.sqrt(fadeSpeed)));
  const a = rampShare;
  const b = 1 - rampShare;

  /**
   * Fog cover 0..1: 0 at both ends, 1.0 everywhere across [a, b] where 'covered' fires.
   * Uses ease.outQuad on entry/exit so rolling mist banks enter cleanly and linger gracefully before clearing.
   */
  const cover = (u: number): number => {
    const w = active(u);
    if (w <= 0 || w >= 1) return 0;
    if (w < a) return ease.out(w / a);
    if (w > b) return ease.out((1 - w) / (1 - b));
    return 1;
  };

  /**
   * Sweep direction for the rolling mist front: -1 during closing (sweeps left -> right across the bay),
   * smoothly transitioning during full cover (where cover=1 hides the flip!) to +1 during opening (lifts left -> right
   * behind the ferry's wake so the departing ferry stays veiled inside the retreating mist).
   */
  const dir = (u: number): number => {
    const w = active(u);
    return w < 0.5 ? -1 : 1;
  };

  /**
   * Ferry crossing x in screen uv (-1..1): enters from the left bay mist (-0.78) and glides smoothly across to the
   * far right mist (+0.78) while the bay is veiled.
   */
  const ferryX = (u: number): number => {
    if (calm) return 0.06;
    const w = active(u);
    const travel = Math.max(0, Math.min(1, (w - 0.12) / 0.74));
    return -0.78 + 1.56 * ease.inOut(travel);
  };

  /**
   * Visibility envelope for the ferry lanterns and wake trail: strictly veiled inside the established fog cover
   * and dissolved back into the right-hand mist before the fog lifts away.
   */
  const ferryVis = (u: number): number => {
    const w = active(u);
    const c = cover(u);
    if (c <= 0.3 || w <= 0.1 || w >= 0.86) return 0;
    const enter = ease.outCubic(Math.min(1, (w - 0.1) / Math.max(0.12, a * 0.65)));
    const leave = ease.outCubic(Math.min(1, (0.86 - w) / Math.max(0.14, (1 - b) * 0.75)));
    const fogGate = Math.min(1, (c - 0.3) / 0.45);
    return enter * leave * fogGate;
  };

  /** Slow lateral fog drift over the crossing, scaled gently by fadeSpeed. */
  const drift = (u: number): number => active(u) * (1.25 + 0.55 * fadeSpeed);

  const px = fx.look.theme.pixel;
  const phase = fx.rand.next();
  const calmFlag = calm ? 1 : 0;

  // 1. Rolling full-screen dream-fog curtain: guarantees 100% opaque screen coverage during [a, b].
  fx.post(dreamFogCurtain, {
    name: 'fog',
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    p: {
      cover,
      drift,
      density: fogDensity,
      horizon,
      ferryX,
      phase,
      whole: fx.recoloured('fog') ? 1 : 0,
      px,
      calm: calmFlag,
      dir,
    },
  });

  // 2. Grey bay water plane and distant memory-island ridge masked by the exact same fog curtain sweep.
  fx.post(dreamFogBay, {
    name: 'bay',
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    p: {
      cover,
      drift,
      density: fogDensity,
      horizon,
      island: islandFade,
      phase,
      whole: fx.recoloured('bay') ? 1 : 0,
      px,
      calm: calmFlag,
      dir,
    },
  });

  // 3. Thin reflected lantern-light trail across the bay water that pales and drops out behind the ferry hull.
  fx.post(dreamFogWake, {
    name: 'wake',
    anchored: true,
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    p: {
      ferryX,
      wakeLen: wakeLength,
      sway,
      horizon,
      lanterns: Math.round(lanternCount),
      phase,
      whole: fx.recoloured('wake') ? 1 : 0,
      px,
      calm: calmFlag,
      vis: ferryVis,
    },
  });

  // 4. Ferry hull silhouette and swinging hanging lanterns casting warm pools into the dream fog.
  fx.post(dreamFogLanterns, {
    name: 'lanterns',
    anchored: true,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    p: {
      ferryX,
      lanterns: Math.round(lanternCount),
      sway,
      horizon,
      phase,
      whole: fx.recoloured('lanterns') ? 1 : 0,
      px,
      calm: calmFlag,
      vis: ferryVis,
      intensity: fx.intensity,
    },
  });

  // Scene swap happens at the exact midpoint of full screen coverage.
  fx.signal('covered', fx.duration * 0.5);

  if (!calm) {
    fx.feel({ at: fx.duration * 0.46, zoom: 0.025 });
  }

  fx.sound('sweep', { at: 0.04, pitch: 0.72, volume: 0.65 });
  fx.sound('sparkle', { at: fx.duration * 0.42, pitch: 0.62, volume: 0.42 });
  fx.sound('whoosh', { at: fx.duration * 0.68, pitch: 0.82, volume: 0.52 });
}

export default defineEffect({
  id: 'transition.dream-fog-memory-island',
  title: 'Dream Fog Memory Island',
  category: 'transition',
  kind: 'fog',
  objects: ['bay', 'lanterns'],
  use: 'Change scenes or dream regions: fog rolls over a grey bay as a ferry swings its lantern across the water, leaving a pale reflection wake; swap scenes on the "covered" signal.',
  find: {
    en: ['fog transition', 'dream transition', 'ferry lantern', 'mist wipe', 'memory island', 'water transition', 'scene change', 'bay fog'],
    zh: ['迷雾转场', '梦境转场', '渡船灯笼', '记忆岛屿', '水雾过渡', '场景切换'],
  },
  events: ['scene.change', 'level.start', 'level.complete', 'checkpoint'],
  timing: 'transition',
  duration: DURATION,
  extent: EXTENT,
  source: 'dream-fog-memory-island/memory-island-ferry-lantern',
  params: {
    lanternCount: {
      default: 2,
      min: 1,
      max: 5,
      about: 'Number of hanging lanterns swinging along the ferry rigging as it crosses the bay; rounded to a whole number.',
    },
    fadeSpeed: {
      default: 1,
      min: 0.45,
      max: 2.2,
      about: 'How briskly the fog banks close in and clear out: low drifts slowly with a brief full cover, high sweeps shut swiftly and holds the mist longer.',
    },
    wakeLength: {
      default: 0.55,
      min: 0.15,
      max: 1.15,
      about: 'Length of the pale lantern-light reflection trail stretching across the water behind the hull, as a share of the bay width.',
    },
    fogDensity: {
      default: 0.72,
      min: 0.3,
      max: 1.2,
      about: 'Weight and billow contrast of the layered fog banks drifting across the screen: lower is airy mist, higher builds heavy cloud ridges.',
    },
    sway: {
      default: 1,
      min: 0.15,
      max: 2.4,
      about: 'How widely and briskly the ferry lanterns swing on their chains across the swells.',
    },
    horizon: {
      default: -0.14,
      min: -0.42,
      max: 0.22,
      about: 'Vertical height of the bay waterline across the screen: lower opens a tall misty sky, higher brings the dark water and wake closer.',
    },
    islandFade: {
      default: 0.75,
      min: 0.15,
      max: 1,
      about: 'How clearly the distant memory-island headland surfaces through the mist at the midpoint of the crossing.',
    },
  },
  variants: {
    loneSkiff: {
      about: 'A solitary midnight crossing: one amber lantern swaying gently over a deep indigo bay with a long, pale wake.',
      colors: ['#4a6b8a', '#162238', '#ffcf70'],
      params: { lanternCount: 1, wakeLength: 1.05, horizon: -0.26, sway: 0.6 },
    },
    spiritProcession: {
      about: 'A glowing spirit crossing: five lanterns swinging briskly through violet dream mist with a stark island ridge.',
      colors: ['#9b72ff', '#2a1854', '#70ffd8'],
      params: { lanternCount: 5, sway: 1.9, fogDensity: 1.1, islandFade: 1 },
    },
    quickMist: {
      about: 'A brisk harbour wipe at nearly twice the speed, sweeping the fog shut swiftly for rapid scene changes.',
      speed: 1.75,
      params: { fadeSpeed: 2, wakeLength: 0.32 },
    },
    dawnHarbour: {
      about: 'A pale rose-gold morning crossing: soft sunlit mist lifting over a high waterline with three gentle lanterns.',
      colors: ['#d9a89a', '#5e506b', '#ffe08a'],
      params: { horizon: 0.12, fogDensity: 0.52, fadeSpeed: 0.65, lanternCount: 3 },
    },
    ghostWake: {
      about: 'An eerie, lanternless crossing where only the pale reflection trail glides across the dark fogged bay.',
      colors: ['#4c7a78', '#15292e', '#aef7ec'],
      params: { wakeLength: 1.1, fogDensity: 0.95 },
      parts: { lanterns: { off: true } },
    },
  },
  build(fx) {
    crossing(fx, false);
  },
  reduced(fx) {
    crossing(fx, true);
  },
});
