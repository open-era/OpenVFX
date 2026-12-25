// Host for PixiJS 8 games: the overlay from hosts/overlay.ts laid over app.canvas, following the container the game
// uses as its world (its camera: position, scale, rotation and pivot), clocked by app.ticker and drawn right after
// each PixiJS render.
//
//   const fx = mountPixi(app, { world: () => world, theme: neon, effects: EFFECTS, events: BINDINGS });
//   fx.vfx.cue('pickup.coin', { x: coin.x, y: coin.y, text: '+10' });   // the world container's own coordinates
//
// `target`, what `follow()` returns, a `clip` box or circle and a `floor` are in that container's coordinates too: a
// clip stays on the same part of the world as the camera moves. `fx.vfx.sequence` and `fx.vfx.compose` play chains
// and groups.
//
// Why an overlay rather than drawing inside PixiJS's context: PixiJS 8 may run on WebGL2, WebGPU or Canvas, and only
// the first could share a context (through a RenderContainer plus renderer.resetState()). The overlay does not depend
// on the renderer, though only WebGL has been checked. What it cannot do: put effects between the game's containers
// (they are always above the whole canvas, HUD included), run them through PixiJS filters, or appear in
// renderer.extract images.
//
// Typed by shape only: this file never imports pixi.js, so OpenVFX stays free of dependencies.
import { mountGameOverlay } from './overlay.ts';
import type { Affine, OverlayHost, OverlayOptions } from './overlay.ts';

/** PixiJS's Matrix: screen = [a c tx; b d ty] x local. */
export interface PixiMatrixLike { a: number; b: number; c: number; d: number; tx: number; ty: number }

export interface PixiRunnerLike {
  add(item: unknown): unknown;
  remove(item: unknown): unknown;
}

/** The parts of a PixiJS Application this host uses. */
export interface PixiAppLike {
  canvas: HTMLCanvasElement;
  renderer: {
    /** The screen in PixiJS's logical pixels, which autoDensity or CSS may show at a different size. */
    screen: { width: number; height: number };
    runners: { postrender: PixiRunnerLike };
    view: { renderTarget: unknown };
  };
  ticker: {
    add(fn: (ticker: { deltaMS: number }) => void): unknown;
    remove(fn: (ticker: { deltaMS: number }) => void): unknown;
  };
}

export interface PixiHostOptions extends Omit<OverlayOptions, 'screen'> {
  /**
   * The container the game moves as its camera; effect positions are in its coordinates, like the sprites inside it.
   * Omit it, or return null, for a game that draws straight onto the stage.
   */
  world?: () => { worldTransform: PixiMatrixLike } | null | undefined;
  /** Advance the effects clock with app.ticker. Default true. Set `paused` for hit-stop. */
  autoUpdate?: boolean;
}

export interface PixiHost extends OverlayHost {
  /** The world-to-screen map used for the last draw, in PixiJS's logical pixels. */
  readonly worldToScreen: Affine;
}

// profile.maxCover comes from the overlay, at the world container's zoom as last drawn: before the first render that zoom is 1.
export function mountPixi(app: PixiAppLike, options: PixiHostOptions): PixiHost {
  const { world, autoUpdate, ...rest } = options;
  const renderer = app.renderer;
  const overlay = mountGameOverlay(app.canvas, { ...rest, screen: () => ({ width: renderer.screen.width, height: renderer.screen.height }) });
  const worldToScreen: Affine = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  const tick = (ticker: { deltaMS: number }): void => {
    if (autoUpdate !== false && !host.paused) overlay.update(Math.min(0.1, Math.max(0, ticker.deltaMS) / 1000));
  };
  // PixiJS computes world transforms while it renders, so they are only current after the render: draw then.
  // Renders into a texture (generateTexture, a RenderTexture) also end with postrender; only the screen counts.
  const listener = {
    postrender(o?: { target?: unknown }): void {
      if (o?.target !== undefined && o.target !== renderer.view.renderTarget) return;
      const w = world?.();
      if (w) {
        const m = w.worldTransform;
        worldToScreen.a = m.a; worldToScreen.b = m.b; worldToScreen.c = m.c; worldToScreen.d = m.d;
        worldToScreen.e = m.tx; worldToScreen.f = m.ty;
      } else {
        worldToScreen.a = 1; worldToScreen.b = 0; worldToScreen.c = 0; worldToScreen.d = 1; worldToScreen.e = 0; worldToScreen.f = 0;
      }
      overlay.setMatrix(worldToScreen);
      overlay.render();
    },
  };
  app.ticker.add(tick);
  renderer.runners.postrender.add(listener);
  const dispose = overlay.dispose;
  const host: PixiHost = Object.assign(overlay, {
    worldToScreen,
    dispose() {
      app.ticker.remove(tick);
      renderer.runners.postrender.remove(listener);
      dispose();
    },
  });
  return host;
}
