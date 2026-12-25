// Host for Phaser 3 and Phaser 4 games: the overlay from hosts/overlay.ts laid over game.canvas, following one Phaser
// camera through its own matrix (scroll, zoom and rotation, and with them the viewport position and the camera's
// shake), clocked and drawn by Phaser's loop.
//
//   const fx = mountPhaser(this.game, { camera: () => this.cameras.main, theme: neon, effects: EFFECTS, events: BINDINGS });
//   fx.vfx.cue('hit.heavy', { x: enemy.x, y: enemy.y });   // world coordinates, like the game's sprites
//
// `target`, what `follow()` returns, a `clip` box or circle and a `floor` are world coordinates too: a clip stays on
// the same part of the world as the camera moves. `fx.vfx.sequence` and `fx.vfx.compose` play chains and groups.
//
// Why an overlay rather than Phaser's own WebGL context: Phaser 3.90 and 4.2 both create a WebGL1 context and the
// OpenVFX renderer needs WebGL2, and Phaser 4 forbids raw GL calls outside an Extern object. The overlay does not
// depend on Phaser's renderer, though only the WebGL one has been checked. What it cannot do: put effects between
// the game's layers (they are always above the whole game canvas, HUD included), run them through camera filters,
// or appear in game.renderer.snapshot().
//
// Typed by shape only: this file never imports phaser, so OpenVFX stays free of dependencies and one file serves both
// major versions.
import { mountGameOverlay } from './overlay.ts';
import type { Affine, OverlayHost, OverlayOptions } from './overlay.ts';

/** Phaser's TransformMatrix: screen = [a c e; b d f] x local. Both majors have these fields. */
export interface PhaserMatrixLike { a: number; b: number; c: number; d: number; e: number; f: number }

/** The parts of a Phaser camera this host reads. */
export interface PhaserCameraLike {
  scrollX: number;
  scrollY: number;
  /** Phaser 4: the full world-to-canvas map (rotation, zoom, scroll, shake and viewport position). Public API. */
  matrixCombined?: PhaserMatrixLike;
  /**
   * Phaser 3: viewport position, rotation, zoom and shake, without scroll. Phaser 3's typings mark it private, so it is
   * optional here, but it is the only place Phaser 3 keeps the shake offset; it exists at run time in 3.0 to 3.90.
   */
  matrix?: PhaserMatrixLike;
  /** Public fields used only when neither matrix exists. Shake is then not followed. */
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  zoomX?: number;
  zoomY?: number;
  rotation?: number;
  originX?: number;
  originY?: number;
}

/** The parts of a Phaser.Game this host uses. */
export interface PhaserGameLike {
  canvas: HTMLCanvasElement;
  /** The game size in game pixels, which Phaser's scale manager may stretch to a different CSS size. */
  scale: { width: number; height: number };
  events: {
    on(event: string, fn: (a: number, b: number) => void): unknown;
    off(event: string, fn: (a: number, b: number) => void): unknown;
  };
}

export interface PhaserHostOptions extends Omit<OverlayOptions, 'screen'> {
  /** The camera effects follow, read every frame. Usually `() => scene.cameras.main`. */
  camera: () => PhaserCameraLike | null | undefined;
  /** Advance the effects clock with Phaser's own frame time. Default true. Set `paused` for hit-stop. */
  autoUpdate?: boolean;
}

export interface PhaserHost extends OverlayHost {
  /** The world-to-canvas map used for the last draw, in game pixels. */
  readonly worldToScreen: Affine;
}

/** World-to-canvas map of a Phaser camera, for either major version. */
export function phaserCameraMatrix(camera: PhaserCameraLike, out: Affine = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }): Affine {
  const combined = camera.matrixCombined;
  if (combined) {
    // Phaser 4 builds the full map itself, scroll and shake included.
    out.a = combined.a; out.b = combined.b; out.c = combined.c; out.d = combined.d; out.e = combined.e; out.f = combined.f;
    return out;
  }
  // Phaser 3 draws a sprite at matrix x (world - scroll), so append the scroll as a translation.
  const m = camera.matrix ?? fromFields(camera);
  out.a = m.a; out.b = m.b; out.c = m.c; out.d = m.d;
  out.e = m.e - m.a * camera.scrollX - m.c * camera.scrollY;
  out.f = m.f - m.b * camera.scrollX - m.d * camera.scrollY;
  return out;
}

/** Phaser 3's camera matrix rebuilt from public fields, as Camera#preRender does, without the shake offset. */
function fromFields(c: PhaserCameraLike): PhaserMatrixLike {
  const zx = c.zoomX ?? 1;
  const zy = c.zoomY ?? 1;
  const r = c.rotation ?? 0;
  const ox = (c.width ?? 0) * (c.originX ?? 0.5);
  const oy = (c.height ?? 0) * (c.originY ?? 0.5);
  const cos = Math.cos(r);
  const sin = Math.sin(r);
  const a = cos * zx;
  const b = sin * zx;
  const cc = -sin * zy;
  const d = cos * zy;
  const tx = Math.floor((c.x ?? 0) + ox + 0.5);
  const ty = Math.floor((c.y ?? 0) + oy + 0.5);
  return { a, b, c: cc, d, e: tx - a * ox - cc * oy, f: ty - b * ox - d * oy };
}

// profile.maxCover comes from the overlay, at the camera's zoom as last drawn: before the first render that zoom is 1.
export function mountPhaser(game: PhaserGameLike, options: PhaserHostOptions): PhaserHost {
  const { camera, autoUpdate, ...rest } = options;
  const overlay = mountGameOverlay(game.canvas, { ...rest, screen: () => ({ width: game.scale.width, height: game.scale.height }) });
  const worldToScreen: Affine = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  // Phaser's step runs: scenes update, POST_STEP, render (camera matrices are rebuilt here), POST_RENDER. Advancing
  // after the scenes lets an effect started in update() show on this frame; drawing after the render uses this frame's
  // camera, so effects never trail the sprites by a frame.
  const onStep = (_time: number, delta: number): void => {
    if (autoUpdate !== false && !host.paused) overlay.update(Math.min(0.1, Math.max(0, delta) / 1000));
  };
  const onRender = (): void => {
    const cam = camera();
    if (cam) phaserCameraMatrix(cam, worldToScreen);
    overlay.setMatrix(worldToScreen);
    overlay.render();
  };
  game.events.on('poststep', onStep);
  game.events.on('postrender', onRender);
  const dispose = overlay.dispose;
  const host: PhaserHost = Object.assign(overlay, {
    worldToScreen,
    dispose() {
      game.events.off('poststep', onStep);
      game.events.off('postrender', onRender);
      dispose();
    },
  });
  return host;
}
