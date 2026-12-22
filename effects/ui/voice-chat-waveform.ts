import { bump, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { lobbySpeechBars, speechPeakCaps, voiceBarRail } from '../../shapes/ui-voice-chat-waveform.ts';

type Params =
  | 'barCount'
  | 'riseSpeed'
  | 'peakHold'
  | 'meterWidth'
  | 'barHeight'
  | 'barGap'
  | 'waveRibbon'
  | 'peakSparks';

/** One seamless voice loop: 2 s is an exact multiple of 1/3 s (30 frames in toon, 24 in pixel). */
const PERIOD = 2;
/** Clean release length after stop(). */
const RELEASE = 0.45;
/** Baseline rail y coordinate in effect units; bars rise upward from here. */
const BASE_Y = -0.45;

/**
 * Matches the GLSL speechBarLevel() formula in shapes/ui-voice-chat-waveform.ts so the
 * live contour ribbon tracks directly across the rising speech bar tips.
 */
function contourLevelAt(s: number, bars: number, u: number, cycles: number, phase: number, calm: boolean): number {
  const idx = s * Math.max(1, bars - 1);
  const t = (idx + 0.5) / Math.max(1, bars);
  const arch = 0.46 + 0.54 * Math.sin(t * Math.PI);
  if (calm) {
    return 0.22 + 0.46 * arch * (0.58 + 0.42 * Math.sin(u * TAU + t * Math.PI + phase * TAU));
  }
  const a = u * cycles * TAU;
  const syll = 0.48 + 0.34 * Math.sin(a + phase * TAU) + 0.18 * Math.sin(a * 2 - 1.2 + phase * 4.3);
  const band =
    0.5 +
    0.5 * Math.sin(a * 2 + idx * 1.37 + phase * 7.1) * 0.62 +
    0.5 * Math.cos(a - idx * 0.89 + phase * 3.7) * 0.38;
  const raw = Math.max(0, Math.min(1, arch * (0.18 + 0.88 * syll) * (0.22 + 0.92 * band)));
  return 0.1 + 0.86 * raw ** 1.15;
}

/** Shared builder for active speech and reduced-motion (`calm`) modes. */
function make(fx: Fx<Params>, calm: boolean): void {
  const bars = Math.round(fx.p.barCount);
  const cycles = Math.round(fx.p.riseSpeed);
  const hold = fx.p.peakHold;
  const W = fx.p.meterWidth;
  const H = fx.p.barHeight;
  const gap = fx.p.barGap;
  const rib = fx.p.waveRibbon;
  const sparks = fx.p.peakSparks;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const phase = fx.rand.next();

  // Map bar geometry cleanly into the shapes' quad coordinate frames:
  // In lobbySpeechBars / speechPeakCaps: x span is [-0.88, 0.88], y rises from yBot = -0.82 by maxH = 1.58.
  const quadX = W / (2 * 0.88);
  const quadY = H / 1.58;
  const barsCenterY = BASE_Y + 0.82 * quadY;

  // Bars and peak caps collapse downward straight into the baseline rail on stop(), then the rail zips shut.
  const closeBarsLevel = (e: number): number => {
    const v = 1 - ease.in(Math.min(1, e / 0.46));
    return v < 0.05 ? 0 : v;
  };
  const closeCapsLevel = (e: number): number => {
    const v = 1 - ease.in(Math.min(1, e / 0.40));
    return v < 0.06 ? 0 : v;
  };
  const closeRail = (e: number): number => {
    const v = 1 - ease.in(Math.min(1, Math.max(0, (e - 0.14) / 0.38)));
    return v < 0.22 ? 0 : Math.max(0, v);
  };
  const shrinkParticle = { size: keys([0, 1], [0.35, 0]) };

  // ---- 1. Lobby HUD baseline cradle rail & slot ticks (part: 'panel')
  // Generous quad headroom around span=0.72 so the rail and soft halo never clip the quad border.
  const railHalfW = (W * 0.52) / 0.72;
  const railHalfH = Math.max(0.20, H * 0.14);
  fx.shape(voiceBarRail, {
    name: 'panel',
    dur: PERIOD,
    pos: [0, BASE_Y - railHalfH * 0.32],
    size: [railHalfW, railHalfH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: flat ? 0 : 0.45,
    p: {
      bars,
      span: 0.72,
      cycles,
      phase,
      calm: calm ? 1 : 0,
      solid: flat ? 1 : 0,
    },
    close: { size: closeRail, alpha: keys([0, 1], [0.46, 1], [0.54, 0]) },
  });

  // Subtle ambient HUD light breathing with speech activity (part: 'panel').
  fx.light({
    name: 'panel',
    dur: PERIOD,
    pos: [0, BASE_Y + H * 0.45],
    color: 'primary',
    intensity: (u) => (calm ? 0.35 : 0.3 + 0.45 * (0.5 + 0.5 * Math.sin(u * cycles * TAU + phase * TAU))),
    radius: W * 1.15 + 0.8,
    close: { alpha: keys([0, 1], [0.6, 0]) },
  });

  // ---- 2. Row of rising lobby speech bars (part: 'bars')
  fx.shape(lobbySpeechBars, {
    name: 'bars',
    dur: PERIOD,
    pos: [0, barsCenterY],
    size: [quadX, quadY],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: flat ? 0 : 0.55,
    p: {
      bars,
      gap,
      cycles,
      phase,
      calm: calm ? 1 : 0,
      level: 1,
      solid: flat ? 1 : 0,
    },
    close: {
      size: (e) => (e >= 0.48 ? 0 : 1),
      p: { level: closeBarsLevel },
    },
  });

  // ---- 3. Floating peak-hold caps hovering above each bar (part: 'peakTicks')
  fx.shape(speechPeakCaps, {
    name: 'peakTicks',
    dur: PERIOD,
    pos: [0, barsCenterY],
    size: [quadX, quadY],
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: flat ? 0 : 0.85,
    p: {
      bars,
      gap,
      cycles,
      hold,
      phase,
      calm: calm ? 1 : 0,
      level: 1,
      solid: flat ? 1 : 0,
    },
    close: {
      size: (e) => (e >= 0.42 ? 0 : 1),
      p: { level: closeCapsLevel },
    },
  });

  // ---- 4. Live voice contour ribbon sweeping across the bar tips (part: 'waveLine')
  if (rib > 0) {
    const ribWidth = (0.045 + 0.032 * rib) * (pix ? 1.25 : 1);
    fx.ribbon({
      name: 'waveLine',
      dur: PERIOD,
      segments: Math.max(24, bars * 2),
      path: (s, u) => {
        const idx = s * Math.max(1, bars - 1);
        const x = ((idx + 0.5) / bars - 0.5) * W;
        const lvl = contourLevelAt(s, bars, u, cycles, phase, calm);
        return [x, BASE_Y + H * lvl + 0.03];
      },
      width: ribWidth,
      taper: (s) => 0.25 + 0.75 * Math.sin(s * Math.PI),
      color: ['accent', 'core', 'primary'],
      alpha: 0.95,
      glow: flat ? 0 : 0.85,
      close: { size: keys([0, 1], [0.40, 0]), alpha: keys([0, 1], [0.34, 1], [0.44, 0]) },
    });
  }

  // ---- 5. Buoyant vocal motes & gravity-falling peak sparks (part: 'voiceSparks')
  // Lives divide PERIOD (2 s) cleanly: 0.5 s and 1 s, so the loop closes seamlessly.
  if (sparks > 0) {
    const n = fx.intensity;
    const sparkRate = sparks * n;
    const moteSizeOver = pix ? keys([0, 0.4], [0.22, 1], [0.75, 0.7], [1, 0]) : bump(0.28);
    const moteAlphaOver = pix ? undefined : fade(0.1, 0.45);

    // Buoyant vocal motes lifting gently upward from the active speech bars (negative gravity).
    fx.sprites({
      name: 'voiceSparks',
      sprite: 'mote',
      rate: sparkRate * 0.55,
      life: [0.5, 1],
      from: { shape: 'box', w: W * 0.86, h: H * 0.28, at: [0, BASE_Y + H * 0.68] },
      dir: Math.PI / 2,
      spread: 0.55,
      speed: [0.28, 0.68],
      drag: 1.2,
      gravity: -1.35,
      size: [0.055, 0.095],
      sizeOver: moteSizeOver,
      alphaOver: moteAlphaOver,
      wobble: { amp: 0.07, freq: 1.4 },
      color: ['core', 'accent'],
      glow: flat ? 0 : 0.85,
      close: shrinkParticle,
    });

    // Crisp peak-tip sparks popping off high vocal crests and arcing gently downward (positive gravity).
    fx.sprites({
      name: 'voiceSparks',
      sprite: 'spark',
      rate: sparkRate * 0.45,
      life: [0.3, 0.5],
      from: { shape: 'box', w: W * 0.82, h: H * 0.22, at: [0, BASE_Y + H * 0.82] },
      dir: Math.PI / 2,
      spread: 1.35,
      speed: [0.85, 1.55],
      drag: 1.6,
      gravity: 4.8,
      size: [0.055, 0.085],
      aspect: pix ? [1, 1.4] : [1.8, 3.0],
      sizeOver: keys([0, 0.6], [0.2, 1], [0.78, 0.7], [1, 0]),
      alphaOver: pix ? undefined : fade(0.08, 0.35),
      color: ['core', 'primary', 'secondary'],
      glow: flat ? 0 : 0.9,
      close: shrinkParticle,
    });
  }

  // ---- Audio feedback (clean looping subtle chime/hum + crisp release pop, preserved in reduced motion)
  fx.sound('charge', { loop: true, volume: 0.22, pitch: 1.15 });
  fx.sound('pop', { when: 'stop', volume: 0.35, pitch: 1.25 });
}

export default defineEffect({
  id: 'ui.voice-chat-waveform',
  title: 'Lobby Speech Bars Rising',
  category: 'ui',
  kind: 'hud',
  objects: ['panel'],
  source: 'voice-chat-waveform/lobby-speech-bars-rising',
  use: 'A player is speaking in a lobby or voice channel: a row of level bars rises and falls with the voice while peak-hold caps linger briefly at each top. Place under a nameplate and stop when speech ends.',
  find: {
    en: [
      'voice chat',
      'waveform',
      'speech bars',
      'audio meter',
      'equalizer',
      'lobby mic',
      'level bars',
      'peak hold',
      'vu meter',
      'voice indicator',
    ],
    zh: ['语音波形', '麦克风音量条', '说话指示器', '均衡器', '音频条', '语音聊天', '峰值保持'],
  },
  events: ['ui.target', 'objective'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.16,
  extent: 2.35,
  center: [0, 0.35],
  extentMax: 3.3,
  params: {
    barCount: {
      default: 12,
      min: 6,
      max: 18,
      about: 'Number of vertical speech-level bars in the lobby waveform row; rounded to a whole number.',
    },
    riseSpeed: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Speech cadence cycles per 2 s loop; rounded to a whole number so the loop repeats seamlessly.',
    },
    peakHold: {
      default: 1,
      min: 0.15,
      max: 2,
      about: 'How long each peak-hold cap stays suspended above its bar before sliding back down.',
    },
    meterWidth: {
      default: 3.3,
      min: 1.8,
      max: 4.4,
      about: 'Total horizontal width of the lobby voice bar row and baseline rail, in units.',
    },
    barHeight: {
      default: 1.55,
      min: 0.85,
      max: 2.35,
      about: 'Maximum height the loudest speech bars reach above the baseline rail, in units.',
    },
    barGap: {
      default: 0.28,
      min: 0.12,
      max: 0.5,
      about: 'Gap share between neighbouring bars; lower values draw chunkier bars, higher values finer needles.',
    },
    waveRibbon: {
      default: 1,
      min: 0,
      max: 2,
      about: 'Thickness of the live voice contour ribbon sweeping across the rising bar tips; 0 for none.',
    },
    peakSparks: {
      default: 10,
      min: 0,
      max: 24,
      about: 'Buoyant vocal motes and peak-tip sparks emitted per second from active bars; 0 for none.',
    },
  },
  variants: {
    arcadeVu: {
      about: 'A classic green-to-amber-to-red arcade VU meter with sixteen crisp bars and longer peak holds.',
      colors: ['#2ee06c', '#f5b82e', '#ff3b4e', '#fff5cc'],
      params: { barCount: 16, riseSpeed: 3, peakHold: 1.45, barGap: 0.24, peakSparks: 14 },
    },
    whisperHud: {
      about: 'A compact, soft-spoken cyan lobby meter with gentle slow bars and no flying peak sparks.',
      colors: ['#42c4e8', '#2a6aa8', '#8cf2ff', '#ffffff'],
      params: { barCount: 8, riseSpeed: 1, barHeight: 1.0, meterWidth: 2.1, peakHold: 0.5, waveRibbon: 0.6, peakSparks: 0 },
      parts: { voiceSparks: { off: true } },
      volume: 0.5,
    },
    shoutOverload: {
      about: 'High-energy crimson-amber shout bars slamming rapidly to full height with long peak holds and dense sparks.',
      colors: ['#ff5e2b', '#c91c3e', '#ffd43b', '#fff8d6'],
      params: { barCount: 14, riseSpeed: 4, barHeight: 2.2, meterWidth: 3.8, peakHold: 1.85, waveRibbon: 1.6, peakSparks: 22 },
      pitch: 1.2,
    },
    retroMono: {
      about: 'A crisp amber-gold retro monitor equalizer with thick low-gap bars and no contour ribbon.',
      colors: ['#ffb020', '#b85c10', '#ffe07a'],
      params: { barCount: 10, barGap: 0.14, peakHold: 1.2, waveRibbon: 0, peakSparks: 6 },
      parts: { waveLine: { off: true } },
    },
    pastelLobby: {
      about: 'A wide lavender-and-mint party-call waveform with eighteen fine needle bars and a bright voice ribbon.',
      colors: ['#b078ff', '#48c4b4', '#ffd05c', '#ffffff'],
      params: { barCount: 18, meterWidth: 4.1, barGap: 0.44, riseSpeed: 2, peakHold: 1.1, waveRibbon: 1.5, peakSparks: 12 },
    },
    clipFlicker: {
      about: 'A hot red clipping meter with six chunky bars slamming near full height while bright peak caps blink rapidly like an overload warning.',
      colors: ['#f01616', '#78060c', '#e83a22', '#ffe4d8'],
      params: { barCount: 6, barGap: 0.12, barHeight: 2.35, meterWidth: 2.4, riseSpeed: 4, peakHold: 0.15, waveRibbon: 0, peakSparks: 6 },
      speed: 2,
      parts: {
        waveLine: { off: true },
        bars: { brightness: 1.05, glow: 1.1 },
        peakTicks: { brightness: 1.2, glow: 1.45 },
      },
    },
    detectorSmear: {
      about: 'A fast scanning detector meter whose green-amber signal bars flicker rapidly and smear sideways into hot amber trails.',
      colors: ['#a8ff2e', '#12a85a', '#ffcf33', '#fff4c4'],
      speed: 3,
      stretch: [2.2, 1],
      params: { barCount: 8, riseSpeed: 4, peakHold: 0.15, barHeight: 2.05, meterWidth: 2.8, barGap: 0.16, waveRibbon: 2, peakSparks: 20 },
      parts: {
        bars: { brightness: 1.15, glow: 1.55, size: 1.12 },
        peakTicks: { brightness: 1.35, glow: 1.7, delay: 0.2 },
        waveLine: { colors: ['#ffd23a', '#ff8f1f', '#a8ff2e'], brightness: 1.35, glow: 2, size: 1.5 },
        voiceSparks: { glow: 1.7, density: 1.6, size: 1.25 },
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
