// Host for a canvas you give to OpenVFX to draw on: a game with no engine, a preview, the gallery. Host space is that
// canvas in CSS pixels, origin top left, y down, exactly like Canvas 2D. (To put effects over a game canvas or a web
// page you did not build for it, use the overlay host: hosts/overlay.ts.)
//
//   import { mountCanvas } from './vfx/hosts/canvas.ts';
//   import { neon } from './vfx/themes/neon.ts';
//   import { BINDINGS } from './vfx/events/bindings.ts';
//   import { EFFECTS } from './vfx/effects/index.ts';
//
//   const host = mountCanvas(canvas, { theme: neon, effects: EFFECTS, events: BINDINGS });
//   host.start();                                   // updates and draws every animation frame
//   const fx = host.vfx;
//   fx.cue('hit.heavy', { x: 320, y: 180 });        // say what happened; the binding picks the effect
//   fx.play('explosion.blast', { x: 320, y: 180 }); // or play one by name
//   const rain = fx.cue('weather.rain', { x: 320, y: 180 });
//   rain.stop();                                    // effects that run until stopped
//
// One effect unit is 48 CSS pixels unless you pass `unit`. Call host.resize() when the canvas changes size.
// A game with its own loop (a fixed step, a pause, hit-stop) leaves out host.start() and calls
// `fx.update(dt); host.render();` itself each frame, with dt in seconds.
// `target`, what `follow()` returns, a `clip` box or circle and a `floor` are in the same CSS pixels, so a floor of
// { y: -40 } lies 40 pixels under the effect. `fx.sequence(steps, shared)` and `fx.compose(steps, shared)` play
// chains and groups of effects under one shared style.
// The effects' shaders are built as the host is mounted, so a first play does not stutter: `await host.warmed` to
// be sure they are ready (docs/WARM-UP.md).
// When this canvas is the whole picture (a preview, a still, a game drawn by your own code first), pass `background`:
// the effects are then laid over it in one buffer and `blend: 'multiply'` and `'screen'` are exact.
// Pass `hdr: 1` for hotter light: a white-hot middle, coloured flanks and a halo on bolts, flashes and sparks
// (docs/INTEGRATIONS.md, Hotter light). Change it while the game runs with `host.hdr`.
import { warmList } from '../core/describe.ts';
import type { WarmOptions } from '../core/describe.ts';
import { pictureSize } from '../core/glsl.ts';
import { createVfx } from '../core/player.ts';
import { parseColor } from '../core/style.ts';
import type { Color, VfxOptions } from '../core/types.ts';
import { createGl2Renderer, createSceneTexture, hasWarp, ortho2d } from '../render/gl2/renderer.ts';
import type { Gl2Renderer, WarmReport } from '../render/gl2/renderer.ts';
import { liveAssets, livePath } from './lib/live-assets.ts';
import { installedPaths } from './lib/path-data.ts';
import { flatWarm, hostQuality, visibility, type Quality, type QualityOptions, type QualityLevel } from './lib/quality.ts';
import { frameClock } from './lib/clock.ts';
import { inView, luma } from './lib/backdrop-probe.ts';
import { textureProbe } from './lib/backdrop-texture.ts';
import { warmAdded } from './lib/warm.ts';

export { loadThemeSheets } from './lib/theme-sheets.ts';

export interface CanvasHost {
  quality: Quality;
  paused: boolean;
  readonly qualityLevel: QualityLevel;
  /** The player: play, cue, sequence, compose and the rest, in the canvas's CSS pixels. */
  vfx: ReturnType<typeof createVfx>;
  renderer: Gl2Renderer;
  gl: WebGL2RenderingContext;
  canvas: HTMLCanvasElement | OffscreenCanvas;
  /** Match the drawing buffer to the canvas's CSS size. Call when the layout changes. */
  resize(cssWidth?: number, cssHeight?: number, pixelRatio?: number): void;
  /** Advance the clock by `dt` seconds unless `paused` is true. Sounds, camera feel and signals fire here. */
  update(dt: number): void;
  /** Clear to transparent (or fill with `background`) and draw the current frame. */
  render(): void;
  /** Run update + render every animation frame. Returns a function that stops it. */
  start(): () => void;
  /** Stop the automatic animation loop started by `start()`. Safe to call when not running. */
  stop(): void;
  /**
   * Done when the shader programs the effects can need are built, so that no first play holds a frame up. The host
   * starts on them as it is mounted; effects can be played before it is done, and then build what they need at once.
   */
  warmed: Promise<WarmReport>;
  /**
   * The light path, 0 (off) to 2: set it at any time and the next frame is drawn with it. Starts as the `hdr` option.
   * See CanvasHostOptions.hdr.
   */
  hdr: number;
  dispose(): void;
}

export type CanvasHostOptions = Omit<VfxOptions, 'yDown' | 'sceneImage'> & QualityOptions & {
  pixelRatio?: number;
  /**
   * Build the effects' shader programs as the host is mounted. Default true. False leaves each program to the first
   * draw that needs it. { blends: ['screen'] } also builds every program for a blend the game asks for only as it
   * plays (a play's own `blend`, a restyle): the blends named in `styles`, `events`, `combos` and variants are found.
   */
  warm?: boolean | WarmOptions;
  /**
   * The picture behind the effects, for effects that bend it: return the game's canvas (or an image or video frame)
   * covering the same area as this canvas, or null when there is none this frame. Asked only for a warp or a due
   * automatic backdrop measurement without a background. A WebGL game canvas reads as blank unless it was created with preserveDrawingBuffer, or this host is
   * rendered in the same task as the game's frame. Without this option warps draw their fallbacks.
   */
  scene?: () => TexImageSource | null;
  /**
   * What the canvas holds under the effects, put into it before each frame in place of clearing it to see-through:
   * a colour ('#e9ecef', 0xe9ecef), or a function returning a picture that fills the canvas (the game's canvas, an
   * image), or null for a frame with none, which is then see-through. Give it when this canvas is the whole picture,
   * as a preview or a still is: the effects are laid over that picture inside one buffer, so `blend: 'multiply'` and
   * `'screen'` are exact, as in an engine that draws effects in its own WebGL context. Left out, the canvas is cleared
   * to see-through for laying over a page, where the page's picture is not in the buffer and those two blends can only
   * be approximated: multiply darkens by the colour's brightness and screen lightens by it, without their hue (see
   * BLEND in core/glsl.ts). The function may be the same one as `scene`; it is then read once a frame. An opaque
   * picture gives exact blends; a picture with see-through parts stays see-through there. Not to be confused with
   * `backdrop`, which only tells effects whether what lies behind them is light or dark.
   */
  background?: Color | (() => TexImageSource | null);
  /**
   * The light path: how hard light burns, 0 (off) to 2. Defaults to theme.hdr or 0; 1 is
   * the look it was tuned for. Light is then gathered in a linear half-float buffer, so a bolt, a flash or a spark
   * gets a white-hot middle, coloured flanks and a halo, over a `background` and on a see-through canvas alike. Every
   * colour still comes from the effect's own colour roles, so `colors`, `hue` and the rest work as before, and
   * `glow: 0` on a play leaves it nothing to burn. Each frame costs a second pass over the effects and about a dozen
   * small ones. Change it while the game runs through `host.hdr`. A browser that cannot draw to a half-float buffer
   * draws the usual picture (`host.renderer.lit` says which the last frame was).
   */
  hdr?: number;
};

/** A `background` colour as channels in 0..1 for a clear. A colour the library cannot read is an error, not black. */
export function backgroundColor(value: Color): [number, number, number] {
  const rgb = parseColor(value);
  if (!rgb) throw new Error(`mountCanvas: background ${JSON.stringify(value)} is not a colour ('#e9ecef', 'rgb(233, 236, 239)' or 0xe9ecef)`);
  return [rgb[0], rgb[1], rgb[2]];
}

export function mountCanvas(canvas: HTMLCanvasElement | OffscreenCanvas, options: CanvasHostOptions): CanvasHost {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true }) as WebGL2RenderingContext | null;
  if (!gl) throw new Error('OpenVFX needs WebGL2, which this browser or device does not provide.');
  const renderer = createGl2Renderer(gl);
  const quality = hostQuality(options),
    assets = liveAssets(() => renderer.warm([{ kind: 'field', spatial: true }]),
      (name, dir) => options.paths !== undefined || installedPaths.includes(name) ? livePath(name, dir) : undefined),
    visible = visibility(canvas);
  const scene = createSceneTexture(gl, true);
  const backdrop = textureProbe(gl);
  // Effects added later (vfx.add) are warmed as they are added.
  const vfx = warmAdded(createVfx({ unit: 48, ...options, lights: options.lights || options.sixWay === true || options.quality === 'best', budget: { ...options.budget, frameMs: undefined }, yDown: true, sceneImage: options.scene !== undefined }),
    (added) => renderer.warm(flatWarm(warmList({ ...options, effects: added, sceneImage: options.scene !== undefined }, options.warm))));
  // One game unit is one CSS pixel here, so the screen's size is the canvas's (profile.maxCover).
  vfx.measureScreen?.(() => Math.min(cssW, cssH));
  const hdr = options.hdr ?? options.theme.hdr ?? 0;
  const baseWarm = renderer.warm(flatWarm(warmList({ ...options, sceneImage: options.scene !== undefined }, options.warm)));
  // The light path's own programs are built asynchronously with the rest of the warm-up instead of blocking mountCanvas.
  const warmed = hdr > 0 && options.warm !== false && renderer.warmHdr
    ? Promise.all([baseWarm, renderer.warmHdr()]).then(([report]) => report)
    : baseWarm;
  const back = options.background;
  const fillColor = back === undefined || typeof back === 'function' ? null : backgroundColor(back);
  const backTexture = typeof back === 'function' ? createSceneTexture(gl, true) : null;
  const viewProjBuf = new Float32Array(16);
  let readBuffer: WebGLFramebuffer | null = null;
  /** Copy a picture over the whole drawing buffer; its texture, or null when there was nothing to copy. */
  const fill = (source: TexImageSource): WebGLTexture | null => {
    const size = pictureSize(source);
    const texture = size && backTexture ? backTexture.upload(source) : null;
    readBuffer ??= gl.createFramebuffer();
    if (!size || !texture || !readBuffer) return null;
    // A straight copy, scaled only when the picture is not the buffer's size. The upload is flipped to GL's bottom-up
    // rows, so the copy lands upright.
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, readBuffer);
    gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    const same = size[0] === canvas.width && size[1] === canvas.height;
    gl.blitFramebuffer(0, 0, size[0], size[1], 0, 0, canvas.width, canvas.height, gl.COLOR_BUFFER_BIT, same ? gl.NEAREST : gl.LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return texture;
  };
  let cssW = 1;
  let cssH = 1;
  let ratio = 1;
  const clock = frameClock((dt) => {
    if (host.paused || !visible.visible) return;
    vfx.update(dt);
    host.render();
  }, options.sharedGovernor !== false);
  const host: CanvasHost = {
    vfx, renderer, gl, canvas, warmed,
    paused: false,
    get quality() { return quality.preset; },
    set quality(value) {
      quality.preset = value;
      vfx.options.lights = options.lights || options.sixWay === true || value === 'best';
    },
    get qualityLevel() { return quality.level; },
    hdr: hdr > 0 ? hdr : 0,
    resize(w, h, pixelRatio) {
      const el = 'clientWidth' in canvas ? canvas : null;
      cssW = Math.max(1, w ?? (el?.clientWidth || canvas.width));
      cssH = Math.max(1, h ?? (el?.clientHeight || canvas.height));
      ratio = pixelRatio ?? options.pixelRatio ?? (typeof devicePixelRatio === 'number' ? Math.min(2, devicePixelRatio) : 1);
      const bw = Math.max(1, Math.round(cssW * ratio));
      const bh = Math.max(1, Math.round(cssH * ratio));
      if (canvas.width !== bw) canvas.width = bw;
      if (canvas.height !== bh) canvas.height = bh;
    },
    update(dt) {
      if (clock.disposed || host.paused) return;
      vfx.update(dt);
    },
    render() {
      if (!visible.visible || clock.disposed) return;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      const picture = typeof back === 'function' ? back() : null;
      const filled = picture ? fill(picture) : null;
      if (!filled) {
        gl.clearColor(fillColor?.[0] ?? 0, fillColor?.[1] ?? 0, fillColor?.[2] ?? 0, fillColor ? 1 : 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      const viewProj = ortho2d(cssW, cssH, true, viewProjBuf);
      // Never ask a scene provider twice for a measurement and a warp on the same frame, even if it returns null.
      let sampled: TexImageSource | null | undefined;
      const probe = !vfx.needsBackdrop ? null : fillColor ? () => luma(...fillColor)
        : inView(backdrop.sample(vfx, () => picture ?? (sampled = options.scene === back ? null : options.scene?.() ?? null), filled), viewProj);
      quality.sample(Math.min(cssW, cssH));
      const [, sheetLightLimit] = quality.grant(0, quality.lights);
      const pathDir = options.paths !== undefined ? quality.paths : (installedPaths.length > 0 && quality.paths);
      const frame = vfx.frame(undefined, false, { probe: probe ?? undefined, sheetLightLimit, fieldScale: quality.limits[4],
        deferSpatial: assets.pending && (quality.spatial || !!pathDir), flatParticles: !quality.spatial, skipPaths: !quality.paths, lazyPaths: !!pathDir });
      quality.spend(0, assets.prepare(frame, quality.sixWay, pathDir, quality.upload));
      const warp = options.scene !== undefined && hasWarp(frame);
      // The background's picture is the scene's too when both come from one function: it is not uploaded twice.
      const source = warp && !(filled && options.scene === back) ? (sampled === undefined ? options.scene?.() ?? null : sampled) : null;
      renderer.draw(frame, {
        viewProj, width: canvas.width, height: canvas.height, pixelRatio: ratio,
        scene: warp && filled && options.scene === back ? filled : source ? scene.upload(source) : null,
        hdr: host.hdr,
      });
    },
    start: clock.start,
    stop: clock.stop,
    dispose() {
      if (clock.disposed) return;
      visible.dispose();
      clock.dispose();
      vfx.clear();
      scene.dispose();
      backTexture?.dispose();
      if (readBuffer) gl.deleteFramebuffer(readBuffer);
      backdrop.dispose();
      renderer.dispose();
    },
  };
  host.resize();
  return host;
}
