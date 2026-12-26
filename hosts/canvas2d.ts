// Host for Canvas 2D games and pages. The bridge draws on a hidden canvas and copies the result into the game's
// own context at the point the game chooses. It uses WebGL2 when available and automatically falls back to
// Canvas 2D when WebGL2 is unavailable or its context is lost. The fallback simplifies shader shapes and skips scene warps.
//
// Effects use the coordinates the game is drawing in at that moment: `bridge.draw(ctx, fx)` reads the context's
// current transform. Call it inside the same save/translate/scale the world is drawn with and effects sit in world
// coordinates and follow the camera; call it with no transform and they sit in canvas pixels. x right, y down.
//
//   import { createVfx } from './vfx/core/player.ts';
//   import { createCanvas2dBridge } from './vfx/hosts/canvas2d.ts';
//   import { neon } from './vfx/themes/neon.ts';
//   import { BINDINGS } from './vfx/events/bindings.ts';
//   import { EFFECTS } from './vfx/effects/index.ts';
//
//   // unit: how many of the game's own length units make one effect unit (about one character's width).
//   // yDown: Canvas 2D's y axis points down. sceneImage: the bridge hands over what the game has drawn so far,
//   // so effects that bend the picture (a shockwave, heat haze) can.
//   const fx = createVfx({ theme: neon, effects: EFFECTS, events: BINDINGS, unit: 48, yDown: true, sceneImage: true });
//   const bridge = createCanvas2dBridge();
//   fx.cue('pickup.coin', { x: 200, y: 120, text: '+25' });
//
//   function frame(dt: number): void {              // dt in seconds, from the game's own loop
//     fx.update(dt);
//     drawWorld(ctx);                               // the game's own drawing
//     bridge.draw(ctx, fx);                         // effects on top of the world, in the world's coordinates
//     drawHud(ctx);
//   }
//
// `target`, what `follow()` returns, a `clip` box or circle and a `floor` are in those same coordinates, so a clip
// moves with the world under the camera transform. The player from createVfx has `fx.sequence(steps, shared)` and
// `fx.compose(steps, shared)` for chains and groups of effects.
//
// On WebGL2 the shaders are built at the first `bridge.draw`, so a first play does not stutter. `await bridge.warm(fx)`
// builds them earlier, on a loading screen (docs/WARM-UP.md).
import { liveAssets, livePath } from './lib/live-assets.ts';
import { installedPaths } from './lib/path-data.ts';
import { hostQuality, type Quality, type QualityLevel } from './lib/quality.ts';
import { warmList } from '../core/describe.ts';
import type { WarmOptions } from '../core/describe.ts';
import { createVfx } from '../core/player.ts';
import type { Vfx } from '../core/player.ts';
import type { EffectDef, VfxOptions } from '../core/types.ts';
import type { Frame } from '../core/frame.ts';
import { MARK_FLOATS, RIBBON_FLOATS } from '../core/glsl.ts';
import type { LightAmounts, LightMap } from '../render/canvas2d/renderer.ts';
import { createCanvas2dRenderer, createCanvasLightPass, createLightMap, localLayers } from '../render/canvas2d/renderer.ts';
import { createGl2Renderer, createSceneTexture, hasWarp, ortho2d } from '../render/gl2/renderer.ts';
import type { DrawOptions, Gl2Renderer, WarmReport } from '../render/gl2/renderer.ts';
import { SceneProbe, inView, through } from './lib/backdrop-probe.ts';
import { textureProbe } from './lib/backdrop-texture.ts';

export interface Canvas2dBridgeOptions {
  /** Accepted for shared configurations. The CPU fallback has no heavy rendering passes. */
  quality?: Quality;
  /** Optional field path directory, true for installed paths, or false to disable live path fetching. */
  paths?: boolean | string;
  /** Directory containing the optional field path pairs. */
  pathDirectory?: string;
  /**
   * Build the effects' shaders ahead of their first play (docs/WARM-UP.md). Default true: every shader the player's
   * installed effects need as its game is seen to play them. `{ blends: ['multiply', 'screen'] }` also builds them
   * for those blends, for a game that asks for a blend only as it plays an effect. false builds each at its first draw.
   */
  warm?: boolean | WarmOptions;
  /** Show the player's lights. Off unless set here and lights: true on the player. true uses the default amounts.
   * With sceneImage: true the lights brighten the game too. Without it only the bright parts of effects bloom. */
  lights?: boolean | LightAmounts;
}

export interface Canvas2dBridge {
  quality?: Quality;
  readonly qualityLevel?: QualityLevel;
  /**
   * Draw the player's current frame into a 2D context, in the coordinates the context is drawing in now (its current
   * transform), over the whole canvas. Nothing about the context is left changed.
   * On WebGL2 frames that hold a warp, what the canvas shows at this moment is the picture that gets bent, so call this
   * after the world is drawn and before the HUD. Warps and relighting share a single upload of the picture; automatic
   * backdrops share a small snapshot on either path.
   *
   * `pixelRatio` is the canvas's drawing-buffer pixels per CSS pixel, which sizes the pixel theme's blocks. Without
   * it the bridge reads it from the canvas (its width over its CSS width; 1 for a canvas that is not on the page).
   *
   * `width` and `height` are the older fixed form and ignore the context's transform: host space is then `width` x
   * `height` with the origin at the top left, drawn into the top-left `width * pixelRatio` drawing-buffer pixels.
   */
  draw(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, vfx: Vfx, width?: number, height?: number, pixelRatio?: number): void;
  /** Draw calls used by the last draw. */
  readonly calls: number;
  /**
   * Build the shaders of this player's effects now. draw() does this by itself the first time it meets a player;
   * call it to start before the first frame. Resolves when they are built: draw() then gives each its first, empty
   * draw, one a call, on the bridge's hidden canvas. The same player gets the same promise. Never rejects.
   * A first warm-up on the Canvas 2D fallback resolves immediately with zero shaders.
   */
  warm(vfx: Vfx): Promise<WarmReport>;
  dispose(): void;
}

export interface Canvas2dHostOptions extends Omit<VfxOptions, 'lights'>, Omit<Canvas2dBridgeOptions, 'lights'> {
  /** Show effect lights on both the player and the bridge. Default false. */
  lights?: boolean | LightAmounts;
}

export interface Canvas2dHost {
  /** The player: play, cue, sequence, compose and the rest, in the context's coordinates. */
  readonly vfx: ReturnType<typeof createVfx>;
  /** The underlying Canvas 2D bridge (WebGL2 with automatic Canvas 2D fallback). */
  readonly bridge: Canvas2dBridge;
  /** While true, `update(dt)` does not advance the clock; `render()` still draws the frozen frame. */
  paused: boolean;
  /** Advance the clock by `dt` seconds unless `paused` is true. Sounds, camera feel and signals fire here. */
  update(dt: number): void;
  /** Draw the current frame into the 2D context under its current transform. */
  render(): void;
  /** No-op: the bridge reads the canvas size and transform from `ctx` on every `render()`. */
  resize(): void;
  /** No-op: `mountCanvas2D` is driven by the game's own loop. */
  stop(): void;
  /** Resolves when the installed effects' shaders are built. Never rejects. */
  readonly warmed: Promise<WarmReport>;
  dispose(): void;
}

/**
 * One-call host for a Canvas 2D game: wraps `createVfx` (defaulting to `unit: 48`, `yDown: true`, `sceneImage: true`)
 * and `createCanvas2dBridge`. Call `host.update(dt)` and `host.render()` inside the game's own loop.
 */
export function mountCanvas2D(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  options: Canvas2dHostOptions,
): Canvas2dHost {
  const { quality, paths, pathDirectory, warm, lights, ...vfxOptions } = options;
  const bridge = createBridge({ quality, paths, pathDirectory, warm, lights }, ctx.canvas.width, ctx.canvas.height);
  const vfx = createVfx({
    ...vfxOptions,
    unit: vfxOptions.unit ?? 48,
    yDown: vfxOptions.yDown ?? true,
    sceneImage: vfxOptions.sceneImage ?? true,
    lights: Boolean(lights),
  });
  const warmed = bridge.warm(vfx);
  let paused = false;
  let disposed = false;
  return {
    vfx,
    bridge,
    get paused() { return paused; },
    set paused(value) { paused = Boolean(value); },
    update(dt) {
      if (disposed || paused) return;
      vfx.update(dt);
    },
    render() {
      if (disposed) return;
      bridge.draw(ctx, vfx);
    },
    resize() {},
    stop() {},
    get warmed() { return warmed; },
    dispose() {
      if (disposed) return;
      disposed = true;
      vfx.clear();
      bridge.dispose();
    },
  };
}

export function createCanvas2dBridge(options: Canvas2dBridgeOptions = {}): Canvas2dBridge {
  return createBridge(options, 0, 0);
}

function createBridge(options: Canvas2dBridgeOptions, initW: number, initH: number): Canvas2dBridge {
  const canvas = document.createElement('canvas');
  if (initW > 0 && initH > 0) {
    canvas.width = Math.max(1, initW);
    canvas.height = Math.max(1, initH);
  }
  let gl: WebGL2RenderingContext | null;
  try {
    gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true });
  } catch {
    // Some browsers block context creation by throwing instead of returning null.
    gl = null;
  }
  const field = createLightMap(options.lights);
  if (!gl) return fallbackBridge(canvas, field);
  if (gl.isContextLost()) return fallbackBridge(document.createElement('canvas'), field);
  const renderer = createGl2Renderer(gl);
  const quality = hostQuality({ quality: options.quality ?? 'lite', lights: !!options.lights, paths: options.paths ?? options.pathDirectory });
  const assets = liveAssets(() => renderer.warm([{ kind: 'field', spatial: true }]),
    (name, dir) => (options.paths !== undefined || options.pathDirectory !== undefined || installedPaths.includes(name)) ? livePath(name, dir) : undefined);
  let disposed = false;
  const scene = createSceneTexture(gl, true);
  let pass: ReturnType<typeof createGlLightPass> | undefined;
  let extra = 0;
  const backdrop = textureProbe(gl);
  // A WebGL canvas cannot switch context types. After loss, keep drawing the same player's frames on a fresh canvas.
  let fallback: Canvas2dBridge | undefined;
  const backup = () => {
    if (!fallback && gl.isContextLost()) fallback = fallbackBridge(document.createElement('canvas'), field);
    return fallback;
  };
  const own = new Float32Array(16);
  own[10] = -1;
  own[15] = 1;
  const fixedProj = new Float32Array(16);
  const fixedCam = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  // Avoid per-frame forced layout reflow from reading ctx.canvas.clientWidth.
  let obsCanvas: object | null = null;
  let obsCw = 0;
  let obsBw = -1;
  let obsBh = -1;
  let hasObsCw = false;
  let resizeObserver: ResizeObserver | undefined;
  const clientWidthOf = (target: { width: number; height: number; clientWidth?: number }): number => {
    if (obsCanvas !== target) {
      resizeObserver?.disconnect();
      resizeObserver = undefined;
      obsCanvas = target;
      hasObsCw = false;
      obsBw = -1;
      obsBh = -1;
      if (typeof ResizeObserver === 'function' && typeof Element === 'function' && target instanceof Element) {
        resizeObserver = new ResizeObserver((entries) => {
          const w = entries[entries.length - 1]?.contentRect?.width ?? 0;
          if (w > 0) {
            obsCw = w;
            obsBw = target.width;
            obsBh = target.height;
            hasObsCw = true;
          } else {
            hasObsCw = false;
          }
        });
        resizeObserver.observe(target);
      }
    }
    if (!hasObsCw || target.width !== obsBw || target.height !== obsBh) {
      obsBw = target.width;
      obsBh = target.height;
      obsCw = target.clientWidth ?? 0;
      hasObsCw = true;
    }
    return obsCw;
  };
  // Track the screen-space dirty rect on the private WebGL canvas so local effects only clear & copy their bounds.
  let prevX0 = 0, prevY0 = 0, prevX1 = 0, prevY1 = 0;
  let lastW = 0, lastH = 0;
  let bridgePrimed = false;
  let lastCalls = 0;
  const boundsBuf: [number, number, number, number] = [0, 0, 0, 0];
  let measureShort = 0;
  const readMeasureShort = () => measureShort;
  const measuredVfx = new WeakSet<Vfx>();
  /** The warm-up of each player met so far. */
  const warmed = new WeakMap<Vfx, Promise<WarmReport>>();
  /** The effect list each player was last warmed for: a player that added effects since (vfx.add) gets them warmed. */
  const warmedFor = new WeakMap<Vfx, readonly EffectDef[]>();
  const warm = (vfx: Vfx): Promise<WarmReport> => {
    let done = warmed.get(vfx);
    if (!done) {
      if (disposed) {
        done = renderer.warm([]);
      } else {
        const cpu = backup();
        if (cpu) {
          done = cpu.warm(vfx);
        } else {
          const base = renderer.warm(warmList(vfx.options, options.warm));
          if (field && options.warm !== false) {
            pass ??= createGlLightPass(gl);
            done = pass ? Promise.all([base, pass.warm()]).then(([r]) => r) : base;
          } else {
            done = base;
          }
        }
      }
      warmed.set(vfx, done);
      warmedFor.set(vfx, vfx.options.effects);
    }
    return done;
  };
  const warmAdded = (vfx: Vfx): void => {
    const before = warmedFor.get(vfx);
    const now = vfx.options.effects;
    if (!before || before === now) return;
    warmedFor.set(vfx, now);
    const had = new Set(before);
    const added = now.filter((d) => !had.has(d));
    if (added.length > 0 && !disposed) void renderer.warm(warmList({ ...vfx.options, effects: added }, options.warm)).catch(() => undefined);
  };
  return {
    get quality() { return quality.preset; },
    set quality(value) { quality.preset = value ?? 'lite'; },
    get qualityLevel() { return quality.level; },
    warm,
    draw(ctx, vfx, width, height, pixelRatio) {
      if (disposed) return;
      const cpu = backup();
      if (cpu) return cpu.draw(ctx, vfx, width, height, pixelRatio);
      if (!warmed.has(vfx)) void warm(vfx);
      else warmAdded(vfx);
      let w: number;
      let h: number;
      let ratio: number;
      let viewProj: Float32Array;
      let camera: DOMMatrix | undefined;
      if (width === undefined || height === undefined) {
        // The game's own coordinates: device pixel = transform * (x, y), over the whole drawing buffer.
        w = Math.max(1, ctx.canvas.width);
        h = Math.max(1, ctx.canvas.height);
        const t = ctx.getTransform();
        camera = t;
        // Art pixels follow the screen, not the camera: the pixel theme's blocks keep their size when the game zooms.
        const shown = clientWidthOf(ctx.canvas as { width: number; height: number; clientWidth?: number });
        ratio = pixelRatio ?? (shown > 0 ? w / shown : 1);
        viewProj = own;
        own[0] = (2 * t.a) / w; own[1] = (-2 * t.b) / h;
        own[4] = (2 * t.c) / w; own[5] = (-2 * t.d) / h;
        own[12] = (2 * t.e) / w - 1; own[13] = 1 - (2 * t.f) / h;
      } else {
        const fw = Math.max(1, width);
        const fh = Math.max(1, height);
        ratio = pixelRatio ?? 1;
        w = Math.max(1, Math.round(fw * ratio));
        h = Math.max(1, Math.round(fh * ratio));
        viewProj = ortho2d(fw, fh, true, fixedProj);
        fixedCam.a = w / fw; fixedCam.b = 0; fixedCam.c = 0; fixedCam.d = h / fh;
      }
      const mt = camera ?? fixedCam;
      measureShort = Math.min(w, h) / Math.sqrt(Math.abs(mt.a * mt.d - mt.b * mt.c));
      if (!measuredVfx.has(vfx)) {
        measuredVfx.add(vfx);
        vfx.measureScreen?.(readMeasureShort);
      }
      const probe = vfx.needsBackdrop ? inView(backdrop.sample(vfx, ctx.canvas), viewProj, false, w / Math.max(1, ctx.canvas.width), h / Math.max(1, ctx.canvas.height)) : undefined;
      quality.sample(Math.min(w, h) / ratio);
      const [, lamps] = quality.grant(0, quality.lights);
      const pathDir = options.paths !== undefined ? quality.paths : (options.pathDirectory ?? (installedPaths.length > 0 && quality.paths));
      const frame = options.quality === undefined ? vfx.frame(undefined, false, { probe }) : vfx.frame(undefined, false, {
        probe, sheetLightLimit: lamps, deferSpatial: assets.pending && (quality.spatial || !!pathDir), flatParticles: !quality.spatial, skipPaths: !quality.paths, lazyPaths: !!pathDir, fieldScale: quality.limits[4],
      });
      if (options.quality !== undefined) quality.spend(0, assets.prepare(frame, quality.sixWay, pathDir, quality.upload));
      // The game's own canvas is the scene. It is the size of the target, so screen positions line up one to one.
      const same = ctx.canvas.width === w && ctx.canvas.height === h;
      const map = field?.(frame.lights, vfx.options, camera ?? {
        a: viewProj[0]! * w / 2, b: 0, c: 0, d: -viewProj[5]! * h / 2, e: 0, f: 0,
      }, w, h, same);
      if (map && pass === undefined) pass = createGlLightPass(gl);
      const lightPrime = !!(pass && pass.unprimed);
      if (frame.items.length === 0 && !map && renderer.unprimed === 0 && !lightPrime) {
        extra = 0;
        lastCalls = 0;
        return;
      }
      let resized = false;
      if (canvas.width < w) { canvas.width = w; resized = true; }
      if (canvas.height < h) { canvas.height = h; resized = true; }
      if (resized) {
        prevX0 = prevY0 = prevX1 = prevY1 = 0;
        lastW = w; lastH = h;
      } else if (lastW !== w || lastH !== h) {
        prevX0 = 0; prevY0 = 0; prevX1 = w; prevY1 = h;
        lastW = w; lastH = h;
      }
      if (frame.items.length === 0 && !map) {
        // Idle priming frame: prime one renderer program (or the light pass + bridge textures) without altering any pixel.
        extra = 0;
        lastCalls = 0;
        gl.viewport(0, 0, w, h);
        if (renderer.unprimed > 0) {
          renderer.draw(frame, { viewProj, width: w, height: h, pixelRatio: ratio, scene: null });
        } else if (lightPrime) {
          pass!.prime(w, h);
        }
        if (!bridgePrimed && prevX1 === prevX0) {
          bridgePrimed = true;
          if (vfx.options.sceneImage && same) scene.reserve?.(w, h);
          // One 1x1 transparent copy initializes Chromium's WebGL2->Canvas2D interop off the first-play critical path.
          copyRect(ctx, canvas, w, h, 0, 0, 1, 1);
        }
        return;
      }
      const warp = hasWarp(frame);
      let picture = null;
      if ((warp || (pass && map?.relight)) && same) {
        try {
          picture = scene.upload(ctx.canvas);
        } catch (error) {
          // A game with a cross-origin picture can still have bloom, but there is no scene to light or warp.
          if (!map || !(error instanceof DOMException && error.name === 'SecurityError')) throw error;
        }
      }
      const rect = !map && !warp ? framePixelBounds(frame, viewProj, w, h, ratio, boundsBuf) : null;
      gl.viewport(0, 0, w, h);
      if (prevX1 > prevX0 && prevY1 > prevY0) {
        const cx0 = rect ? Math.min(prevX0, w) : 0;
        const cy0 = rect ? Math.min(prevY0, h) : 0;
        const cx1 = rect ? Math.min(prevX1, w) : w;
        const cy1 = rect ? Math.min(prevY1, h) : h;
        if (cx1 > cx0 && cy1 > cy0) {
          gl.enable(gl.SCISSOR_TEST);
          gl.scissor(cx0, h - cy1, cx1 - cx0, cy1 - cy0);
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.disable(gl.SCISSOR_TEST);
        }
      }
      const draw = { viewProj, width: w, height: h, pixelRatio: ratio, scene: picture };
      extra = map && pass ? pass.draw(renderer, frame, draw, map, warp) : 0;
      renderer.draw(frame, draw);
      lastCalls = renderer.calls + extra;
      if (!lastCalls) {
        prevX0 = prevY0 = prevX1 = prevY1 = 0;
        return;
      }
      if (rect && !extra) {
        bridgePrimed = true;
        const [x0, y0, x1, y1] = rect;
        prevX0 = x0; prevY0 = y0; prevX1 = x1; prevY1 = y1;
        if (x1 > x0 && y1 > y0) copyRect(ctx, canvas, w, h, x0, y0, x1 - x0, y1 - y0);
      } else {
        bridgePrimed = true;
        prevX0 = 0; prevY0 = 0; prevX1 = w; prevY1 = h;
        copy(ctx, canvas, w, h);
      }
    },
    get calls() { return fallback?.calls ?? lastCalls; },
    dispose() {
      if (disposed) return;
      disposed = true;
      resizeObserver?.disconnect();
      resizeObserver = undefined;
      fallback?.dispose();
      pass?.dispose();
      scene.dispose();
      backdrop.dispose();
      renderer.dispose();
      if (!gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

/**
 * Conservative top-down pixel bounding box [x0, y0, x1, y1] on the bridge's canvas for local frames, or null to use
 * the full canvas. Every pixel outside the returned rect is guaranteed transparent (0,0,0,0).
 */
function framePixelBounds(
  frame: Frame,
  m: Float32Array,
  w: number,
  h: number,
  ratio: number,
  out: [number, number, number, number],
): [number, number, number, number] | null {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const ax = m[0]! * hw, cx = m[4]! * hw, ex = (m[12]! + 1) * hw;
  const ay = -m[1]! * hh, cy = -m[5]! * hh, ey = (1 - m[13]!) * hh;
  let minX = w, minY = h, maxX = 0, maxY = 0;
  let any = false;
  const expand = (x0: number, y0: number, x1: number, y1: number) => {
    if (x0 < minX) minX = x0;
    if (y0 < minY) minY = y0;
    if (x1 > maxX) maxX = x1;
    if (y1 > maxY) maxY = y1;
    any = true;
  };
  const basePx = frame.style[0] * ratio;
  const marks = frame.marks;
  const verts = frame.verts;
  for (let idx = 0; idx < frame.items.length; idx++) {
    const item = frame.items[idx]!;
    if (item.clip?.invert) return null;
    const artPx = item.art ? item.art.pixel * ratio : basePx;
    const pad = Math.ceil(16 * ratio + artPx * 2);
    if (item.kind === 'marks') {
      const end = item.first + item.count;
      for (let n = item.first; n < end; n++) {
        const o = n * MARK_FLOATS;
        const x = marks[o]!, y = marks[o + 1]!;
        const px = ax * x + cx * y + ex;
        const py = ay * x + cy * y + ey;
        const ux = marks[o + 4]!, uy = marks[o + 5]!;
        const vx = marks[o + 8]!, vy = marks[o + 9]!;
        const rx = Math.abs(ax * ux + cx * uy) + Math.abs(ax * vx + cx * vy) + pad;
        const ry = Math.abs(ay * ux + cy * uy) + Math.abs(ay * vx + cy * vy) + pad;
        expand(px - rx, py - ry, px + rx, py + ry);
      }
    } else if (item.kind === 'ribbon') {
      const end = item.first + item.count;
      for (let n = item.first; n < end; n++) {
        const o = n * RIBBON_FLOATS;
        const x = verts[o]!, y = verts[o + 1]!;
        const px = ax * x + cx * y + ex;
        const py = ay * x + cy * y + ey;
        expand(px - pad, py - pad, px + pad, py + pad);
      }
    } else if (item.kind === 'shape') {
      if (item.screen) return null;
      const [x, y] = item.pos;
      const [ux, uy] = item.u;
      const [vx, vy] = item.v;
      const px = ax * x + cx * y + ex;
      const py = ay * x + cy * y + ey;
      const rx = Math.abs(ax * ux + cx * uy) + Math.abs(ax * vx + cx * vy) + pad;
      const ry = Math.abs(ay * ux + cy * uy) + Math.abs(ay * vx + cy * vy) + pad;
      expand(px - rx, py - ry, px + rx, py + ry);
    } else if (item.kind === 'text') {
      const [x, y] = item.pos;
      const [ux, uy] = item.u;
      const [vx, vy] = item.v;
      const px = ax * x + cx * y + ex;
      const py = ay * x + cy * y + ey;
      const maxAspect = Math.max(2, item.text.length * 1.4 + 2 + item.outline * 4) * 1.4;
      const rx = Math.abs(ax * ux + cx * uy) * maxAspect + Math.abs(ax * vx + cx * vy) * 1.5 + pad;
      const ry = Math.abs(ay * ux + cy * uy) * maxAspect + Math.abs(ay * vx + cy * vy) * 1.5 + pad;
      expand(px - rx, py - ry, px + rx, py + ry);
    } else {
      return null;
    }
  }
  if (!any) {
    out[0] = out[1] = out[2] = out[3] = 0;
    return out;
  }
  const x0 = Math.max(0, Math.floor(minX));
  const y0 = Math.max(0, Math.floor(minY));
  const x1 = Math.min(w, Math.ceil(maxX));
  const y1 = Math.min(h, Math.ceil(maxY));
  if ((x1 - x0) * (y1 - y0) >= w * h * 0.72) return null;
  out[0] = x0; out[1] = y0; out[2] = x1; out[3] = y1;
  return out;
}

/** Copy the effects, preserving the game's current path, clip, transform, blend, filter, shadow and opacity. */
function copy(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, canvas: HTMLCanvasElement, w: number, h: number): void {
  copyRect(ctx, canvas, w, h, 0, 0, w, h);
}

function copyRect(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  _w: number,
  h: number,
  x: number,
  y: number,
  rw: number,
  rh: number,
): void {
  ctx.save();
  try {
    ctx.resetTransform();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    if ('filter' in ctx) ctx.filter = 'none';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    ctx.shadowColor = 'rgba(0, 0, 0, 0)';
    ctx.drawImage(canvas, x, canvas.height - h + y, rw, rh, x, y, rw, rh);
  } finally {
    ctx.restore();
  }
}

/**
 * profile.maxCover: the bridge learns the canvas, and the camera's zoom with it, only when it draws. Plays made before
 * the first draw are capped there, before they are first seen.
 */
function measure(vfx: Vfx, width: number, height: number, t: { a: number; b: number; c: number; d: number }): void {
  const short = Math.min(width, height) / Math.sqrt(Math.abs(t.a * t.d - t.b * t.c));
  vfx.measureScreen?.(() => short);
}

function fallbackBridge(canvas: HTMLCanvasElement, field: ReturnType<typeof createLightMap>): Canvas2dBridge {
  const renderer = createCanvas2dRenderer(canvas);
  let pass: ReturnType<typeof createCanvasLightPass> | undefined;
  const backdrop = new SceneProbe();
  let disposed = false;
  const ready = Promise.resolve<WarmReport>({ asked: 0, built: 0, failed: [], parallel: false, ms: 0 });
  let calls = 0;
  return {
    warm: () => ready,
    draw(ctx, vfx, width, height, pixelRatio = 1) {
      if (disposed) return;
      calls = 0;
      const fixed = width !== undefined && height !== undefined;
      const fw = fixed ? Math.max(1, width) : 1;
      const fh = fixed ? Math.max(1, height) : 1;
      const w = Math.max(1, fixed ? Math.round(fw * pixelRatio) : ctx.canvas.width);
      const h = Math.max(1, fixed ? Math.round(fh * pixelRatio) : ctx.canvas.height);
      const camera = () => fixed ? new DOMMatrix().scale(w / fw, h / fh) : ctx.getTransform();
      measure(vfx, w, h, camera());
      const measured = vfx.needsBackdrop ? camera() : null;
      const frame = measured
        ? vfx.frame(undefined, false, { probe: through(backdrop.sample(vfx, ctx.canvas), measured, Math.max(1, ctx.canvas.width), Math.max(1, ctx.canvas.height)) })
        : vfx.frame();
      if (!frame.items.length && !(field && frame.lights.length)) return;
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      const view = measured ?? camera();
      const map = field?.(frame.lights, vfx.options, view, w, h, ctx.canvas.width === w && ctx.canvas.height === h);
      if (map) pass ??= createCanvasLightPass();
      if (map?.relight && pass) {
        pass.relight(ctx, map);
        calls++;
      }
      const drawn = renderer.draw(frame, view);
      calls += drawn;
      if (drawn && map?.bloom && pass) calls += pass.bloom(ctx, map, canvas, frame, view);
      if (drawn) copy(ctx, canvas, w, h);
    },
    get calls() { return calls; },
    dispose() {
      if (disposed) return;
      disposed = true;
      pass?.dispose();
      renderer.dispose();
      calls = 0;
    },
  };
}

// The bridge owns this GL context. Use its drawing buffer as scratch before the normal draw. Only the local
// layers go into the small bright pass: neither the scene in a warp nor a full-screen flash can feed it.
const vertex = `#version 300 es
out vec2 uv;
void main() {
  uv = vec2(gl_VertexID == 1 ? 2.0 : 0.0, gl_VertexID == 2 ? 2.0 : 0.0);
  gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
}`;
const fragment = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 result;
uniform sampler2D picture, field, source;
uniform vec2 axis, strength;
uniform int pass;
void main() {
  if (pass < 2) {
    vec3 sum = vec3(0.0);
    for (int i = -5; i <= 5; ++i) {
      vec2 p = uv + axis * float(i);
      vec3 c = texture(source, p).rgb;
      if (pass == 0) {
        float peak = max(c.r, max(c.g, c.b));
        c = c * c * step(0.22, peak) * texture(field, vec2(p.x, 1.0 - p.y)).a;
      }
      sum += c * (6.0 - abs(float(i)));
    }
    result = vec4(sum / 36.0, 1.0);
    return;
  }
  vec3 halo = strength.x * texture(source, uv).rgb;
  if (strength.y == 0.0) {
    // Without a picture, use the same screen approximation as transparent GL overlays.
    result = vec4(halo, dot(halo, vec3(0.2126, 0.7152, 0.0722)));
    return;
  }
  vec4 scene = texture(picture, uv);
  vec4 light = texture(field, vec2(uv.x, 1.0 - uv.y));
  // Match Canvas colour dodge: limit the gain to available headroom before applying field opacity.
  vec3 gain = scene.rgb * (112.0 / 143.0) * light.rgb;
  vec3 lit = scene.rgb + strength.y * min(gain, (scene.a - scene.rgb) * light.a);
  vec3 screen = lit + (1.0 - lit) * halo;
  // This layer will go back over the original canvas. Do not composite a translucent surface twice.
  float a = scene.a == 1.0 ? 1.0 : dot(halo, vec3(0.2126, 0.7152, 0.0722));
  result = vec4(screen - scene.rgb * (1.0 - a), a);
}`;

const COMPLETION_STATUS_KHR = 0x91b1;

function createGlLightPass(gl: WebGL2RenderingContext) {
  const parallel = gl.getExtension('KHR_parallel_shader_compile') !== null;
  let program: WebGLProgram | null = gl.createProgram();
  if (!program) return null;
  const shaders: WebGLShader[] = [];
  for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type);
    if (shader) {
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      shaders.push(shader);
    }
  }
  gl.linkProgram(program);
  let ready: boolean | null = null; // null = pending, true = linked ok, false = failed
  let primed = false;
  let disposed = false;
  let passLoc: WebGLUniformLocation | null = null;
  let axisLoc: WebGLUniformLocation | null = null;
  let strengthLoc: WebGLUniformLocation | null = null;
  let field: WebGLTexture | null = null;
  let source: WebGLTexture | null = null;
  let warped: WebGLTexture | null = null;
  let fw = 0, fh = 0, sw = 0, sh = 0;
  let warmPromise: Promise<void> | null = null;

  const makeTexture = () => {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  };

  const finalize = (): boolean => {
    if (ready !== null) return ready;
    if (disposed || !program) return (ready = false);
    for (const shader of shaders) gl.deleteShader(shader);
    shaders.length = 0;
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      if (!gl.isContextLost()) console.warn('OpenVFX: light pass unavailable', gl.getProgramInfoLog(program));
      gl.deleteProgram(program);
      program = null;
      return (ready = false);
    }
    const loc = (name: string) => gl.getUniformLocation(program!, name);
    passLoc = loc('pass'); axisLoc = loc('axis'); strengthLoc = loc('strength');
    gl.useProgram(program);
    gl.uniform1i(loc('source'), 0);
    gl.uniform1i(loc('field'), 1);
    gl.uniform1i(loc('picture'), 2);
    field = makeTexture();
    source = makeTexture();
    return (ready = true);
  };

  const warm = (): Promise<void> => {
    if (ready !== null || disposed) return Promise.resolve();
    if (warmPromise) return warmPromise;
    warmPromise = new Promise<void>((resolve) => {
      const poll = () => {
        if (disposed || gl.isContextLost() || ready !== null) { resolve(); return; }
        if (parallel && program && !gl.getProgramParameter(program, COMPLETION_STATUS_KHR)) {
          setTimeout(poll, 4);
          return;
        }
        finalize();
        resolve();
      };
      setTimeout(poll, parallel ? 4 : 0);
    });
    return warmPromise;
  };

  const prime = (targetW = 0, targetH = 0): void => {
    if (primed || disposed || gl.isContextLost() || !finalize() || !program) return;
    primed = true;
    // Pre-allocate quarter-res bloom/field textures and issue zero-pixel scissor draws for all shader branches
    // so the driver finishes PSO creation on an idle frame without touching any pixel.
    const qw = targetW > 0 ? Math.ceil(targetW / 4) : 1;
    const qh = targetH > 0 ? Math.ceil(targetH / 4) : 1;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, source);
    if (sw !== qw || sh !== qh) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, qw, qh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); sw = qw; sh = qh; }
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, field);
    if (fw !== qw || fh !== qh) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, qw, qh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); fw = qw; fh = qh; }
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, field);
    gl.activeTexture(gl.TEXTURE0);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, 0, 0, 0);
    gl.disable(gl.BLEND);
    gl.useProgram(program);
    gl.uniform1i(passLoc, 0);
    gl.uniform2f(axisLoc, 1 / qw, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.uniform1i(passLoc, 2);
    gl.uniform2f(strengthLoc, 0.5, 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.SCISSOR_TEST);
  };

  return {
    warm,
    prime,
    get unprimed() { return ready === true && !primed; },
    draw(renderer: Gl2Renderer, frame: Frame, o: DrawOptions, map: LightMap, warp: boolean): number {
      if (!finalize() || !program) return 0;
      primed = true;
      const { width: w, height: h } = map;
      const local = map.bloom ? localLayers(frame) : null;
      const bloom = local?.items.length ? map.bloom : 0;
      const relight = o.scene ? map.relight : 0;
      if (!bloom && !relight) return 0;
      let calls = 0;
      if (local && bloom) {
        gl.viewport(0, 0, w, h);
        // Opaque black preserves the colour of pure additive sprites (their alpha can be zero).
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(0, 0, w, h);
        gl.clearColor(0, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.disable(gl.SCISSOR_TEST);
        renderer.draw(local, { ...o, width: w, height: h, pixelRatio: (o.pixelRatio ?? 1) * h / o.height, scene: null });
        calls += renderer.calls;
      }
      gl.disable(gl.BLEND);
      gl.useProgram(program);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, o.scene ?? field);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, field);
      if (fw !== w || fh !== h) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        fw = w; fh = h;
      }
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, map.data);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, bloom ? source : field);
      if (bloom) {
        if (sw !== w || sh !== h) {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
          sw = w; sh = h;
        }
        const step = Math.max(0.75, Math.min(w, h) / 100);
        for (let i = 0; i < 2; i++) {
          gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, w, h);
          gl.uniform1i(passLoc, i);
          gl.uniform2f(axisLoc, i ? 0 : step / w, i ? step / h : 0);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
        gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, w, h);
        calls += 2;
      }
      gl.viewport(0, 0, o.width, o.height);
      gl.uniform1i(passLoc, 2);
      gl.uniform2f(strengthLoc, bloom, relight);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (warp && o.scene && relight) {
        // A warp would otherwise paste the original unlit picture over the lit one.
        warped ??= makeTexture();
        gl.bindTexture(gl.TEXTURE_2D, warped);
        gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 0, 0, o.width, o.height, 0);
        o.scene = warped;
      }
      return calls + 1;
    },
    dispose() {
      disposed = true;
      for (const shader of shaders) gl.deleteShader(shader);
      shaders.length = 0;
      if (program) gl.deleteProgram(program);
      program = null;
      for (const tex of [field, source, warped]) if (tex) gl.deleteTexture(tex);
      field = source = warped = null;
    },
  };
}
