// Camera feel for games with no camera system of their own. Effects ask for shake, hit-stop and a zoom punch (an
// explosion shakes, a heavy hit freezes the game for a few frames); this turns those requests into numbers the game
// applies to its own drawing each frame. Engines that already have this (OpenGames) use their own instead.
//
//   const feel = createFeel();
//   const synth = createSynth();                                   // if you also use the sound host
//   const fx = createVfx({ ..., on: { ...synth.callbacks, ...feel.callbacks } });
//
//   function frame(realDt: number): void {                         // seconds since the last frame
//     const f = feel.update(realDt);
//     const dt = f.frozen ? 0 : realDt;                            // hit-stop: the game holds still, effects too
//     updateGame(dt);
//     fx.update(dt);
//     ctx.save();
//     ctx.translate(width / 2 + f.x, height / 2 + f.y);            // shake moves the world, not the HUD
//     ctx.scale(f.zoom, f.zoom);
//     ctx.translate(-width / 2, -height / 2);
//     drawWorld(ctx);
//     bridge.draw(ctx, fx);
//     ctx.restore();
//     drawHud(ctx);
//   }
//
// In a 3D game the numbers are the same but the unit is the world's: the default shake of 12 suits a game measured
// in pixels, so pass your own (`createFeel({ shake: 0.25 })` where 1 unit is about a metre). Each frame move the
// camera by `f.x` along its own right axis and `f.y` along its own up axis, and multiply `camera.zoom` by `f.zoom`
// (then `camera.updateProjectionMatrix()`), starting from the camera's unshaken pose every frame.
//
// Reduced motion needs nothing here: the core already sends no shake and no zoom, and only short hit-stops.
import { Rng } from '../core/rng.ts';
import type { FeelEvent } from '../core/types.ts';

export interface FeelOptions {
  /** How far a shake of strength 1 moves the picture, in the game's own length units. Default 12. */
  shake?: number;
  /** How much a zoom punch of strength 1 enlarges the picture. Default 0.06 (6%). */
  zoom?: number;
  /** Seconds a shake of strength 1 takes to die away; weaker shakes end sooner. Default 0.6. */
  decay?: number;
  /** Longest hit-stop honoured, in milliseconds. Default 120. */
  maxHitstop?: number;
  /** The same seed gives the same shake. Default 1. */
  seed?: number;
}

export interface FeelState {
  /** Offset to move the world by this frame, in the game's own length units. */
  x: number;
  y: number;
  /** Scale to draw the world at this frame; 1 is normal. */
  zoom: number;
  /** True while a hit-stop lasts: advance the game and the effects by 0 this frame. */
  frozen: boolean;
}

export interface Feel {
  /** Pass to the player: `createVfx({ ..., on: { ...feel.callbacks } })`. */
  readonly callbacks: { feel(e: FeelEvent): void };
  /** Ask for feel directly, for the game's own moments. Any field may be left out. */
  add(e: Partial<Pick<FeelEvent, 'shake' | 'hitstop' | 'zoom'>>): void;
  /** Advance by real seconds (not the frozen game time) and return what to apply this frame. */
  update(realDt: number): FeelState;
  /** Drop every shake, zoom and hit-stop at once, for a scene change. */
  reset(): void;
}

export function createFeel(options: FeelOptions = {}): Feel {
  const reach = options.shake ?? 12;
  const punch = options.zoom ?? 0.06;
  const decay = Math.max(0.05, options.decay ?? 0.6);
  const maxHitstop = options.maxHitstop ?? 120;
  const rng = new Rng(options.seed ?? 1);
  const state: FeelState = { x: 0, y: 0, zoom: 1, frozen: false };
  let trauma = 0;
  let zoom = 0;
  let freeze = 0;
  // The shake moves between random targets about 30 times a second, so it reads as a shake at any frame rate.
  let fromX = 0;
  let fromY = 0;
  let toX = 0;
  let toY = 0;
  let phase = 1;
  const add: Feel['add'] = (e) => {
    // Shakes do not add up without limit: several explosions in one frame shake a little more, not five times more.
    if (e.shake && e.shake > 0) trauma = Math.min(1.5, Math.max(trauma, e.shake) + Math.min(trauma, e.shake) * 0.3);
    if (e.zoom && e.zoom > 0) zoom = Math.min(1.5, Math.max(zoom, e.zoom));
    if (e.hitstop && e.hitstop > 0) freeze = Math.max(freeze, Math.min(maxHitstop, e.hitstop) / 1000);
  };
  return {
    callbacks: { feel: add },
    add,
    update(realDt) {
      const dt = Number.isFinite(realDt) ? Math.max(0, Math.min(0.1, realDt)) : 0;
      state.frozen = freeze > 0;
      freeze = Math.max(0, freeze - dt);
      trauma = Math.max(0, trauma - dt / decay);
      zoom = Math.max(0, zoom - dt / (decay * 0.6));
      if (trauma <= 0) {
        fromX = 0; fromY = 0; toX = 0; toY = 0; phase = 1;
        state.x = 0;
        state.y = 0;
      } else {
        phase += dt * 30;
        while (phase >= 1) {
          phase -= 1;
          fromX = toX;
          fromY = toY;
          toX = rng.range(-1, 1);
          toY = rng.range(-1, 1);
        }
        // The last tenth of a shake is eased out, so it ends softly instead of stopping dead.
        const k = reach * trauma * Math.min(1, trauma * 10);
        state.x = (fromX + (toX - fromX) * phase) * k;
        state.y = (fromY + (toY - fromY) * phase) * k;
      }
      state.zoom = 1 + punch * zoom * zoom;
      return state;
    },
    reset() {
      trauma = 0;
      zoom = 0;
      freeze = 0;
      fromX = 0;
      fromY = 0;
      toX = 0;
      toY = 0;
      phase = 1;
      state.x = 0;
      state.y = 0;
      state.zoom = 1;
      state.frozen = false;
    },
  };
}
