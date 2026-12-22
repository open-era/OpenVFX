import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Curve, Fx } from '../../core/index.ts';
import {
  snapshotCard,
  snapshotFinish,
  snapshotFlash,
  snapshotMarks,
  snapshotPlate,
  snapshotWarp,
} from '../../shapes/shrinking-snapshot.ts';

type Param = 'printSize' | 'border' | 'hold' | 'tilt' | 'tint' | 'marks' | 'shutter';

const DURATION = 1.9;
const EXTENT = 4;
/** Half-size, in half-frame units (the screen is 2 high), of the frozen photo opening; the fallback picture covers it. */
const FREEZE = 0.9;
/** Share of the play the shrink from the frozen frame to the finished print takes. */
const SHRINK = 0.34;
/** Shares of the play where the finished print starts to leave and where it is gone. */
const EXIT_A = 0.858;
const EXIT_B = 0.914;
/** Share of the play where the shutter flash that closes the print starts. */
const FLASH_AT = 0.835;

/** A quick shutter flash over local time u: rises to `peak`, falls to nothing by `end`. */
function flashCurve(u: number, peak: number, end: number): number {
  if (u <= 0 || u >= end) return 0;
  const rise = clamp01(u / peak);
  const fall = clamp01((u - peak) / (end - peak));
  return Math.pow(rise, 0.6) * Math.pow(1 - fall, 2.1);
}

/**
 * One builder for full and reduced motion. In `calm` the captured frame is shown as the drawn snapshot only (the core
 * drops scene warps in reduced motion), the shutter flashes are left out, and the same shrink plays without them.
 */
function snapshot(fx: Fx<Param>, calm: boolean): void {
  const { printSize, border, hold, tilt, tint, marks, shutter } = fx.p as Record<Param, number>;
  const phase = fx.rand.next();
  const k = Math.min(1.35, Math.sqrt(fx.intensity));
  const margin = 2 * border;
  const start = Math.min(1 - margin, FREEZE);
  const end = Math.min(printSize, start);
  const lean = (phase - 0.5) * 0.05;
  const tiltRad = (tilt * Math.PI) / 180 + lean;
  const tintAmount = clamp01(tint * (0.78 + 0.22 * k));
  const power = clamp01(shutter * (0.72 + 0.28 * k));

  // Calm (reduced motion): no table, no shrink motion and no flashes; the drawn print settles at its finished size and
  // dissolves away softly in staggered blocks, never sweeping a bright edge across the screen at once.
  const calmDissolve = (u: number): number => 1.12 * clamp01((u - 0.06) / 0.89);
  const calmAlpha = (u: number): number => 1 - clamp01((u - 0.955) / 0.015);

  const shrinkT = (u: number): number => ease.inOut(clamp01((u - hold) / SHRINK));
  const size: Curve = calm ? end : (u) => start + (end - start) * shrinkT(u);
  const turn: Curve = calm ? tiltRad * 0.35 : (u) => tiltRad * shrinkT(u);
  const shadow: Curve = calm ? 0.75 : (u) => ease.outCubic(clamp01((u - hold) / (SHRINK * 0.55)));
  const exitT = (u: number): number => clamp01((u - EXIT_A) / (EXIT_B - EXIT_A));
  const exitFade = (u: number): number => 1 - ease.in(exitT(u));
  const warpAlpha = (u: number): number => 1 - ease.in(clamp01((u - (EXIT_A + 0.012)) / (EXIT_B - EXIT_A)));
  const growIn = (u: number): number => ease.outCubic(clamp01(u / 0.06));
  const marksOut = (u: number): number => 1 - ease.inOut(clamp01((u - hold) / 0.11));

  const place = { size, turn, cx: 0, cy: 0 };

  // The captured frame: a scene warp where the host hands its picture over, the drawn snapshot everywhere else.
  if (calm) {
    fx.post(snapshotPlate, {
      name: 'photo', anchored: true, color: 'primary', color2: 'secondary', color3: 'accent', alpha: calmAlpha,
      p: { ...place, phase, screen: 1, dissolve: calmDissolve },
    });
  } else {
    fx.post(snapshotWarp, {
      name: 'photo', anchored: true, color: 'primary', color2: 'secondary', color3: 'accent', alpha: warpAlpha,
      p: { ...place },
      fallback: {
        shape: snapshotPlate,
        spec: {
          name: 'photo', size: [EXTENT, EXTENT], pos: [0, 0], color: 'primary', color2: 'secondary', color3: 'accent',
          alpha: exitFade, p: { ...place, phase, screen: 0, dissolve: 0 },
        },
      },
    });
  }

  // The paper print, table and shadow that open onto the captured frame.
  fx.post(snapshotCard, {
    name: 'card', anchored: true, color: 'core', color2: 'secondary', color3: 'accent',
    alpha: calm ? calmAlpha : exitFade,
    p: { ...place, margin, shadow, table: calm ? 0 : 1, phase, dissolve: calm ? calmDissolve : 0 },
  });

  // Printed-photo tone, edge burn, gloss band and grain over the capture.
  fx.post(snapshotFinish, {
    name: 'finish', anchored: true, color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: calm ? calmAlpha : exitFade,
    p: { ...place, tint: tintAmount, phase, dissolve: calm ? calmDissolve : 0 },
  });

  // Viewfinder corner brackets snapping round the frozen frame and retracting as the print starts to shrink.
  fx.post(snapshotMarks, {
    name: 'marks', anchored: true, color: 'accent', color2: 'core',
    alpha: calm ? calmAlpha : (u) => marksOut(u) * exitFade(u),
    p: { ...place, arm: marks, weight: 0.017, grow: calm ? 1 : growIn, phase, dissolve: calm ? calmDissolve : 0 },
  });

  // Shutter flash: one short flash that closes the print as it lifts away.
  if (!calm) {
    const shutAt = DURATION * FLASH_AT;
    fx.post(snapshotFlash, {
      name: 'flash', anchored: true, flash: true, at: shutAt, dur: DURATION - shutAt,
      color: 'core', color2: 'primary', color3: 'accent',
      alpha: (u) => Math.min(1, power * flashCurve(u, 0.36, 0.92)),
      p: { power: 1 },
    });
  }

  fx.sound('click', { volume: 0.55, pitch: 1.18 });
  fx.sound('sweep', { at: DURATION * hold, pitch: 0.78, volume: 0.42 });
  fx.sound('tick', { at: DURATION * (FLASH_AT + 0.05), pitch: 0.82, volume: 0.34 });
}

export default defineEffect({
  id: 'screen.shrinking-snapshot',
  title: 'Shrinking snapshot',
  category: 'screen',
  kind: 'transition',
  objects: [],
  use: 'Play across the screen when a run ends or a moment is captured: the current frame freezes into a paper photo print that shrinks down onto the table.',
  find: {
    en: ['scene freezes into shrinking photo', 'freeze frame photo', 'shrinking snapshot', 'frozen screen to photo', 'photo print shrink', 'game over snapshot'],
    zh: ['画面定格成照片', '场景冻结缩小照片', '定格快照', '照片缩小', '游戏结束照片'],
  },
  events: ['player.death', 'game.over', 'victory'],
  needs: ['scene-image'],
  timing: 'once',
  duration: DURATION,
  extent: EXTENT,
  params: {
    printSize: { default: 0.58, min: 0.52, max: 0.82, about: 'Half-height of the finished print as a share of the screen height; the freeze starts at 0.9.' },
    border: { default: 0.034, min: 0.014, max: 0.075, about: 'Width of the paper margin around the photo, as a share of the screen height.' },
    hold: { default: 0.24, min: 0.06, max: 0.46, about: 'Share of the play the frozen frame holds before the print starts to shrink.' },
    tilt: { default: 4, min: -9, max: 10, about: 'Tilt of the finished print in degrees; negative tilts the other way.' },
    tint: { default: 0.42, min: 0.12, max: 0.8, about: 'Strength of the print tone, edge burn, gloss band and grain over the captured frame.' },
    marks: { default: 0.16, min: 0.05, max: 0.3, about: 'Arm length of the viewfinder corner brackets as a share of the photo half-height.' },
    shutter: { default: 0.72, min: 0.2, max: 1, about: 'Strength of the shutter flash that closes the print as it lifts away.' },
  },
  variants: {
    instant: {
      about: 'A quick click: the frozen frame snaps into a slightly tilted print almost at once.',
      speed: 1.35,
      params: { hold: 0.07, printSize: 0.54, tilt: 7, border: 0.024, tint: 0.34 },
    },
    polaroid: {
      about: 'A thick instant-print border with a warm tone and a large, slow print that lingers on the table.',
      colors: ['#8fd0e8', '#6a4a3a', '#ffd27a'],
      params: { hold: 0.32, printSize: 0.72, tilt: -3, border: 0.07, tint: 0.62, marks: 0.1 },
    },
    noir: {
      about: 'A deep indigo print with a heavy burn, a steep tilt and no viewfinder brackets for a tense ending.',
      colors: ['#7f8cff', '#1a1f4a', '#d9e6ff'],
      params: { tilt: -8, printSize: 0.54, border: 0.026, tint: 0.72, hold: 0.2 },
      parts: { marks: { off: true } },
    },
    memory: {
      about: 'A slow, softly toned print that holds the frozen frame a long moment before settling.',
      speed: 0.82,
      params: { hold: 0.42, printSize: 0.68, tilt: 2, border: 0.046, tint: 0.26, marks: 0.24 },
    },
  },
  build(fx) {
    snapshot(fx, false);
  },
  reduced(fx) {
    snapshot(fx, true);
  },
});
