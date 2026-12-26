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
  const bridge = createCanvas2dBridge({ quality, paths, pathDirectory, warm, lights });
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
  const canvas = document.createElement('canvas');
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
  const scene = createSceneTexture(gl);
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
  /** The warm-up of each player met so far. */
  const warmed = new WeakMap<Vfx, Promise<WarmReport>>();
  /** The effect list each player was last warmed for: a player that added effects since (vfx.add) gets them warmed. */
  const warmedFor = new WeakMap<Vfx, readonly EffectDef[]>();
  const warm = (vfx: Vfx): Promise<WarmReport> => {
    let done = warmed.get(vfx);
    if (!done) {
      done = disposed ? renderer.warm([]) : backup()?.warm(vfx) ?? renderer.warm(warmList(vfx.options, options.warm));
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
        const shown = (ctx.canvas as { clientWidth?: number }).clientWidth ?? 0;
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
        viewProj = ortho2d(fw, fh);
      }
      measure(vfx, w, h, camera ?? { a: w / Math.max(1, width!), b: 0, c: 0, d: h / Math.max(1, height!) });
      if (canvas.width < w) canvas.width = w;
      if (canvas.height < h) canvas.height = h;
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
      gl.viewport(0, 0, w, h);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.disable(gl.SCISSOR_TEST);
      const draw = { viewProj, width: w, height: h, pixelRatio: ratio, scene: picture };
      extra = map && pass ? pass.draw(renderer, frame, draw, map, warp) : 0;
      renderer.draw(frame, draw);
      if (!renderer.calls && !extra) return;
      copy(ctx, canvas, w, h);
    },
    get calls() { return fallback?.calls ?? (renderer.calls + extra); },
    dispose() {
      if (disposed) return;
      disposed = true;
      fallback?.dispose();
      pass?.dispose();
      scene.dispose();
      backdrop.dispose();
      renderer.dispose();
      if (!gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

/** Copy the effects, preserving the game's current path, clip, transform, blend, filter, shadow and opacity. */
function copy(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, canvas: HTMLCanvasElement, w: number, h: number): void {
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
    ctx.drawImage(canvas, 0, canvas.height - h, w, h, 0, 0, w, h);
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

function createGlLightPass(gl: WebGL2RenderingContext) {
  const program = gl.createProgram();
  if (!program) return null;
  for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type);
    if (shader) {
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (!gl.isContextLost()) console.warn('OpenVFX: light pass unavailable', gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }
  const loc = (name: string) => gl.getUniformLocation(program, name);
  const pass = loc('pass'), axis = loc('axis'), strength = loc('strength');
  gl.useProgram(program);
  gl.uniform1i(loc('source'), 0);
  gl.uniform1i(loc('field'), 1);
  gl.uniform1i(loc('picture'), 2);
  const texture = () => {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  };
  const field = texture(), source = texture();
  let warped: WebGLTexture | null = null;
  let fw = 0, fh = 0, sw = 0, sh = 0;
  return {
    draw(renderer: Gl2Renderer, frame: Frame, o: DrawOptions, map: LightMap, warp: boolean): number {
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
          gl.uniform1i(pass, i);
          gl.uniform2f(axis, i ? 0 : step / w, i ? step / h : 0);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
        gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, w, h);
        calls += 2;
      }
      gl.viewport(0, 0, o.width, o.height);
      gl.uniform1i(pass, 2);
      gl.uniform2f(strength, bloom, relight);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (warp && o.scene && relight) {
        // A warp would otherwise paste the original unlit picture over the lit one.
        warped ??= texture();
        gl.bindTexture(gl.TEXTURE_2D, warped);
        gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 0, 0, o.width, o.height, 0);
        o.scene = warped;
      }
      return calls + 1;
    },
    dispose() {
      gl.deleteProgram(program);
      for (const tex of [field, source, warped]) gl.deleteTexture(tex);
    },
  };
}
