import { clamp01, defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { fadeScreen } from '../../shapes/fade.ts';

type Param = 'outTime' | 'hold' | 'inTime' | 'curve' | 'tint' | 'wash';

const DURATION = 1.0;
// Clean margins at the exact start and end so transition-clean holds at any playback speed or curve steepness.
const START_PAD = 0.004;
const END_PAD = 0.008;

/**
 * Plain screen fade: ease-in to full dark cover, hold while the game swaps scenes on 'covered', then ease-out.
 * No moving edge, no shape and no motion, so it works identically as the calm reduced-motion choice.
 */
function buildFade(fx: Fx<Param>): void {
  const { outTime, hold, inTime, curve, tint, wash } = fx.p;
  const total = outTime + hold + inTime;
  const span = 1 - START_PAD - END_PAD;
  const a = START_PAD + span * (outTime / total);
  const b = a + span * (hold / total);
  const end = 1 - END_PAD;

  // Coverage 0..1: ease-in on fade-out, solid 1 during hold, ease-out on fade-in (strictly 0 at both ends).
  const coverAlpha = (u: number): number => {
    if (u <= START_PAD || u >= end) return 0;
    if (u < a) return ((u - START_PAD) / Math.max(1e-4, a - START_PAD)) ** curve;
    if (u <= b) return 1;
    const x = clamp01((u - b) / Math.max(1e-4, end - b));
    return (1 - x) ** curve;
  };

  // Normalized progression across fade-out (0..0.38), hold (0.38..0.64) and fade-in (0.64..1).
  // Reaches 1 well before coverAlpha vanishes so the third colour of a 3-colour list is clearly seen on fade-in.
  const phase = (u: number): number => {
    if (u <= a) return 0.38 * clamp01((u - START_PAD) / Math.max(1e-4, a - START_PAD));
    if (u <= b) return 0.38 + 0.26 * clamp01((u - a) / Math.max(1e-4, b - a));
    return 0.64 + 0.36 * clamp01((u - b) / Math.max(1e-4, (end - b) * 0.65));
  };

  // Soft flat opacity cushion behind the main cover during fade-out and fade-in; hidden under full hold.
  // Plain plays stay in the theme's dark role (blended toward secondary by `tint`); recoloured plays carry the
  // accent/highlight tone so a game can layer a distinct twilight tint behind the fade.
  if (wash > 0.001) {
    const washAlpha = (u: number): number => {
      if (u <= START_PAD || u >= end) return 0;
      if (u < a) {
        const x = (u - START_PAD) / Math.max(1e-4, a - START_PAD);
        return wash * Math.sin(x * Math.PI) ** 2;
      }
      if (u <= b) return 0;
      const x = clamp01((u - b) / Math.max(1e-4, end - b));
      return wash * Math.sin(x * Math.PI) ** 2;
    };
    const recolouredWash = fx.recoloured('wash');
    fx.post(fadeScreen, {
      name: 'wash',
      color: recolouredWash ? 'accent' : 'dark',
      color2: 'secondary',
      color3: 'primary',
      alpha: washAlpha,
      p: { recoloured: recolouredWash ? 1 : 0, tint, phase: (u) => (u < a ? 0.85 : 0.1) },
    });
  }

  // Main full-screen cover: theme's dark role by default (optionally tinted toward secondary), or the game's
  // own colours when recoloured (through Styling.colors or parts.cover.colors).
  const recolouredCover = fx.recoloured('cover');
  fx.post(fadeScreen, {
    name: 'cover',
    color: recolouredCover ? 'primary' : 'dark',
    color2: 'secondary',
    color3: 'accent',
    alpha: coverAlpha,
    p: { recoloured: recolouredCover ? 1 : 0, tint, phase },
  });

  // Fire 'covered' halfway through the solid hold so the game swaps scenes while fully concealed.
  fx.signal('covered', fx.duration * ((a + b) / 2));

  fx.sound('sweep', { volume: 0.45, pitch: 0.85 });
  fx.sound('sweep', { at: fx.duration * b, volume: 0.35, pitch: 1.12 });
}

export default defineEffect({
  id: 'transition.fade',
  title: 'Fade',
  category: 'transition',
  kind: 'transition',
  objects: [],
  use: 'Change scenes or end a run with the plainest transition: the screen fades smoothly to dark, signals "covered" to swap scenes, and fades back in.',
  find: {
    en: ['fade', 'fade to black', 'screen fade', 'scene transition', 'scene change', 'crossfade', 'blackout', 'fade out', 'fade in'],
    zh: ['淡入淡出', '黑屏转场', '渐黑', '场景切换', '转场', '黑幕'],
  },
  events: ['scene.change', 'player.death', 'game.over'],
  timing: 'transition',
  duration: DURATION,
  extent: 4,
  params: {
    outTime: { default: 0.4, min: 0.1, max: 0.8, about: 'Relative time spent fading out to full cover; 0.4 s at default timing.' },
    hold: { default: 0.2, min: 0.05, max: 0.6, about: 'Relative time the screen stays fully covered while the scene swaps; 0.2 s at default timing.' },
    inTime: { default: 0.4, min: 0.1, max: 0.8, about: 'Relative time spent fading back in to reveal the new scene; 0.4 s at default timing.' },
    curve: { default: 2, min: 1, max: 4.5, about: 'Steepness of the fade easing: 1 is linear, 2 smooth quadratic, 4.5 lingers softly before snapping to cover.' },
    tint: { default: 0, min: 0, max: 0.65, about: 'How much the un-recoloured cover blends from the theme\'s dark role toward its secondary colour; 0 is pure dark.' },
    wash: { default: 0.22, min: 0, max: 0.7, about: 'Opacity of the soft cushioning wash behind the main fade during entry and exit; 0 for none.' },
  },
  variants: {
    quick: {
      about: 'A brisk fade at nearly twice the speed with a brief hold, for snappy room changes.',
      speed: 1.8, params: { hold: 0.1, curve: 2.5, wash: 0.12 },
    },
    whiteout: {
      about: 'A cool blue haze that fades to pure white, for dreams, memories or gentle scene reveals.',
      colors: ['#729ae5', '#ffffff', '#90afff'],
      params: { outTime: 0.35, hold: 0.25, inTime: 0.55, curve: 1.8, wash: 0.5 },
    },
    defeat: {
      about: 'A slow, heavy fade through deep crimson that lingers in darkness, for player death or game over.',
      colors: ['#2b060d', '#5c0a18', '#140307'],
      speed: 0.72, params: { outTime: 0.55, hold: 0.35, inTime: 0.3, curve: 2.8, wash: 0.45 },
    },
    pure: {
      about: 'A stark fade to the theme\'s dark role with no cushioning wash behind it.',
      params: { wash: 0, tint: 0, curve: 1.5 }, parts: { wash: { off: true } },
    },
    dusk: {
      about: 'A warm twilight cross-fade passing through deep plum and amber, for resting or passage of time.',
      colors: ['#261438', '#140b24', '#c96a38'],
      speed: 0.82, params: { outTime: 0.45, hold: 0.28, inTime: 0.45, wash: 0.5 },
    },
    blink: {
      about: 'An abrupt blackout that snaps shut fast and eases slowly back in, for waking up or stun recovery.',
      params: { outTime: 0.14, hold: 0.3, inTime: 0.65, curve: 3.4, tint: 0.4 },
    },
    daybreak: {
      about: 'A brief dip into near-black night, then a slow, even lift of soft morning light across the screen.',
      colors: ['#120c10', '#2a1712', '#ffe6c2'],
      speed: 0.5, params: { outTime: 0.1, hold: 0.05, inTime: 0.8, curve: 1, wash: 0.4 },
    },
    roseScarlet: {
      about: 'A full-screen veil that blends soft rose into rich scarlet and back, for a warm, romantic scene change.',
      colors: ['#ff85ad', '#ff2a18', '#ff7fa6'],
      params: { outTime: 0.42, hold: 0.1, inTime: 0.48, curve: 1.1, tint: 0.3, wash: 0.35 },
    },
  },
  build(fx) {
    buildFade(fx);
  },
});
