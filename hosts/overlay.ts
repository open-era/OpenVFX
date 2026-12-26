// Host for a game canvas OpenVFX did not create, or a web page with no game: a transparent WebGL2 canvas laid exactly over it, kept in step with
// its CSS box and the device pixel ratio, with a 2D camera that maps the game's world onto its screen. It never touches
// the game's own context, so it works over any engine and any renderer (WebGL1, WebGL2, WebGPU, Canvas 2D).
//
//   const fx = mountGameOverlay(gameCanvas, { theme: neon, effects: EFFECTS, events: BINDINGS });
//   fx.vfx.cue('hit.heavy', { x, y });             // world coordinates, the same as the game's sprites
//   // every frame, after the game has drawn:
//   fx.setCamera({ x: scrollX, y: scrollY, zoom });
//   fx.update(dt);
//   fx.render();
//
// For a web page with no game canvas, mountPageOverlay() covers the window and follows the page as it scrolls (the
// second example below).
//   const page = mountPageOverlay({ theme: neon, effects: EFFECTS });
//   page.start();
//   const r = button.getBoundingClientRect();
//   page.vfx.play('pickup.coin', { x: r.left + r.width / 2 + scrollX, y: r.top + scrollY });   // page coordinates
//
// Chains and groups: `fx.vfx.sequence(steps, shared)` plays effects one after another and `fx.vfx.compose(steps,
// shared)` several at once, each under one shared style, with one handle to restyle, move and stop them.
//   const chain = fx.vfx.sequence([{ effect: 'portal.swirl', hold: 0.6 }, { effect: 'explosion.blast' }], { x, y, scale: 1.5 });
//
// Positions, `target`, what `follow()` returns, a `clip` box or circle and a `floor` are all in the game's world
// coordinates, the ones the camera maps: a clip stays on the same part of the world while the camera scrolls, zooms
// and turns, and a floor of { y: -40 } lies 40 world units under the effect.
//
// Limits, by design: effects are always above everything on that canvas (they cannot sit between the game's layers),
// the game's post-processing does not reach them, and a screenshot of the game canvas alone does not contain them.
//
// The effects' shaders are built as the overlay is mounted, so a first play does not stutter: `await fx.warmed` to
// be sure they are ready (docs/WARM-UP.md).
import { compose, sequence } from '../core/compose.ts';
import { warmList } from '../core/describe.ts';
import type { WarmOptions } from '../core/describe.ts';
import type { ClipArea, Frame, Styled } from '../core/frame.ts';
import { MARK_FLOATS, RIBBON_FLOATS } from '../core/glsl.ts';
import { createVfx } from '../core/player.ts';
import { through } from './lib/backdrop-probe.ts';
import { textureProbe } from './lib/backdrop-texture.ts';
import { warmAdded } from './lib/warm.ts';
import type { Vfx } from '../core/player.ts';
import type { Handle, VfxOptions } from '../core/types.ts';
import { createGl2Renderer } from '../render/gl2/renderer.ts';
import type { Gl2Renderer, WarmReport } from '../render/gl2/renderer.ts';
import { frameClock } from './lib/clock.ts';

/** A 2D affine map, screen = [a c e; b d f] x world: the layout of Canvas 2D's setTransform, Phaser's and PixiJS's matrices. */
export interface Affine { a: number; b: number; c: number; d: number; e: number; f: number }

/** A 2D camera in Phaser's convention, which most 2D engines and hand-written Canvas 2D cameras share. */
export interface Camera2d {
  /** World point at the screen's top-left corner when zoom is 1 and rotation 0 (Phaser's scrollX and scrollY). */
  x: number;
  y: number;
  zoom?: number;
  /** Radians, clockwise on screen because y points down. */
  rotation?: number;
  /** The screen point zoom and rotation turn about, as a fraction of the screen. Default 0.5: the centre, as in Phaser. */
  originX?: number;
  originY?: number;
}

/** The world-to-screen map of a Camera2d over a screen of `width` x `height` game pixels. */
export function cameraMatrix(camera: Camera2d, width: number, height: number, out?: Affine): Affine {
  const z = camera.zoom ?? 1;
  const r = camera.rotation ?? 0;
  const ox = width * (camera.originX ?? 0.5);
  const oy = height * (camera.originY ?? 0.5);
  const cos = Math.cos(r) * z;
  const sin = Math.sin(r) * z;
  // screen = O + R z (world - scroll - O), the order Phaser's Camera#preRender applies.
  const m = out ?? { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  const tx = -camera.x - ox;
  const ty = -camera.y - oy;
  m.a = cos; m.b = sin; m.c = -sin; m.d = cos;
  m.e = ox + cos * tx - sin * ty;
  m.f = oy + sin * tx + cos * ty;
  return m;
}

/** Column-major clip-space matrix for game pixels seen through `m` on a `width` x `height` screen, y down. */
export function screenViewProj(m: Affine, width: number, height: number, out = new Float32Array(16)): Float32Array {
  const sx = 2 / width;
  const sy = -2 / height;
  out.fill(0);
  out[0] = m.a * sx; out[1] = m.b * sy;
  out[4] = m.c * sx; out[5] = m.d * sy;
  out[10] = -1;
  out[12] = m.e * sx - 1; out[13] = m.f * sy + 1;
  out[15] = 1;
  return out;
}

/**
 * Apply `m` to every position and direction in a frame, in place. This is what a host does when it can only draw a
 * frame in screen space: positions and directions in a Frame are all linear in host space, so moving them is exactly
 * the same as multiplying the camera into the projection. Art pixels (the pixel theme) stay screen pixels, as in
 * every other host.
 */
export function transformFrame(frame: Frame, m: Affine): Frame {
  const { a, b, c, d, e, f } = m;
  const k = mean(m);
  const marks = frame.marks;
  for (let i = 0; i < frame.markCount; i += 1) {
    const o = i * MARK_FLOATS;
    const x = marks[o] ?? 0;
    const y = marks[o + 1] ?? 0;
    marks[o] = a * x + c * y + e;
    marks[o + 1] = b * x + d * y + f;
    // The mark's two half-axes, U at o+4 and V at o+8.
    const ux = marks[o + 4] ?? 0;
    const uy = marks[o + 5] ?? 0;
    marks[o + 4] = a * ux + c * uy;
    marks[o + 5] = b * ux + d * uy;
    const vx = marks[o + 8] ?? 0;
    const vy = marks[o + 9] ?? 0;
    marks[o + 8] = a * vx + c * vy;
    marks[o + 9] = b * vx + d * vy;
  }
  const verts = frame.verts;
  for (let i = 0; i < frame.vertCount; i += 1) {
    const o = i * RIBBON_FLOATS;
    const x = verts[o] ?? 0;
    const y = verts[o + 1] ?? 0;
    verts[o] = a * x + c * y + e;
    verts[o + 1] = b * x + d * y + f;
  }
  const point = (p: [number, number, number]): void => {
    const x = p[0];
    p[0] = a * x + c * p[1] + e;
    p[1] = b * x + d * p[1] + f;
  };
  const dir = (p: [number, number, number]): void => {
    const x = p[0];
    p[0] = a * x + c * p[1];
    p[1] = b * x + d * p[1];
  };
  for (const item of frame.items) {
    if (item.kind === 'shape') {
      // Screen shapes are already in clip space; the effect they are centred on moves, and their unit length scales as
      // the renderer measures it (the length of the map's y row), so the result equals a camera in the projection.
      if (item.screen) {
        if (item.anchor) point(item.anchor);
        point(item.pos);
        if (item.unit !== undefined) item.unit *= Math.hypot(b, d);
      } else {
        point(item.pos);
        dir(item.u);
        dir(item.v);
      }
    } else if (item.kind === 'mesh') {
      const t = item.instances;
      for (let j = 0; j < t.length; j += 12) {
        const px = t[j + 3]!, py = t[j + 7]!;
        t[j + 3] = a * px + c * py + e;
        t[j + 7] = b * px + d * py + f;
        t[j + 11] = t[j + 11]! * k;
        for (let i = j; i < j + 12; i += 4) {
          const x = t[i]!, y = t[i + 1]!;
          t[i] = a * x + c * y;
          t[i + 1] = b * x + d * y;
          t[i + 2] = t[i + 2]! * k;
        }
      }
      if (item.fallback) { point(item.fallback.pos); dir(item.fallback.u); dir(item.fallback.v); }
    } else if (item.kind === 'volume') {
      if (!item.sheet) {
        point(item.fallback.pos);
        dir(item.fallback.u);
        dir(item.fallback.v);
      }
    } else if (item.kind === 'field') {
      const fd = new Float32Array(item.data);
      const ox = fd[56]!, oy = fd[57]!;
      fd[56] = a * ox + c * oy + e;
      fd[57] = b * ox + d * oy + f;
      for (const o of [60, 64, 68, 72, 76]) {
        const vx = fd[o]!, vy = fd[o + 1]!;
        fd[o] = a * vx + c * vy;
        fd[o + 1] = b * vx + d * vy;
      }
      item.data = fd;
    } else if (item.kind === 'text') {
      point(item.pos);
      dir(item.u);
      dir(item.v);
    }
  }
  for (const light of frame.lights) {
    const x = light.x;
    light.x = a * x + c * light.y + e;
    light.y = b * x + d * light.y + f;
    light.radius *= k;
  }
  // A clip area (Styling.clip) is in host space too. The items of one play share its area, which is also the play's
  // own for the next frame, so each is replaced by a moved copy, one copy per area, never changed in place.
  let moved: Map<ClipArea, ClipArea> | null = null;
  for (const item of frame.items as Styled[]) {
    const area = item.clip;
    if (!area) continue;
    moved ??= new Map();
    let to = moved.get(area);
    if (!to) {
      to = clipThrough(area, m);
      moved.set(area, to);
    }
    item.clip = to;
  }
  return frame;
}

/**
 * A clip area moved by `m`. Exact for a box when `m` keeps the axes (scroll and zoom, as most 2D cameras), and for a
 * circle when it keeps shapes (scroll, uniform zoom and any turn). A box under a turned camera cannot stay a box: it
 * becomes the screen-aligned box around the turned one, which lets a little more through near its corners; a circle
 * under uneven zoom keeps the mean radius. A mask picture is stretched over the moved box, never turned or mirrored.
 */
export function clipThrough(area: ClipArea, m: Affine): ClipArea {
  const k = mean(m);
  const out: ClipArea = {
    ...area,
    cx: m.a * area.cx + m.c * area.cy + m.e,
    cy: m.b * area.cx + m.d * area.cy + m.f,
    soft: area.soft * k,
  };
  if (area.circle) {
    out.hx = area.hx * k;
    out.hy = out.hx;
  } else {
    out.hx = Math.abs(m.a) * area.hx + Math.abs(m.c) * area.hy;
    out.hy = Math.abs(m.b) * area.hx + Math.abs(m.d) * area.hy;
  }
  return out;
}

/** Mean scale of an affine map, for lengths that have no direction. */
function mean(m: Affine): number {
  return Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) || 1;
}

/**
 * The same player seen through a camera: frame() returns the frame moved by `matrix()`. Use it with a host that draws
 * frames in screen space and has no camera of its own, such as the Canvas 2D bridge in hosts/canvas2d.ts. Positions,
 * `target`, `follow()`, `clip` and `floor` stay in world coordinates; `sequence` and `compose` play each step through
 * this wrapper's own play and cue.
 */
export function withCamera(vfx: Vfx, matrix: () => Affine): ReturnType<typeof createVfx> {
  const groups = new Set<Handle>();
  const keep = (h: Handle): Handle => {
    if (groups.size >= 64) for (const g of groups) if (!g.alive) groups.delete(g);
    if (h.alive) groups.add(h);
    return h;
  };
  const seen: ReturnType<typeof createVfx> = {
    play: (effect, options) => vfx.play(effect, options),
    cue: (event, options) => vfx.cue(event, options),
    update: (dt) => vfx.update(dt),
    setTime: (t) => vfx.setTime(t),
    get needsBackdrop() { return vfx.needsBackdrop; },
    frame(view, seamless, options) {
      if (!options?.probe) return transformFrame(vfx.frame(view, seamless, options), matrix());
      const m = matrix();
      return transformFrame(vfx.frame(view, seamless, { ...options, probe: through(options.probe, m) }), m);
    },
    clear() {
      for (const g of groups) g.kill();
      groups.clear();
      vfx.clear();
    },
    sequence: (steps, shared) => keep(sequence(seen, steps, shared)),
    compose: (steps, shared) => keep(compose(seen, steps, shared)),
    has: (effect) => vfx.has(effect),
    // A player made before add() existed cannot take effects later: nothing is added.
    add: (defs) => vfx.add?.(defs) ?? [],
    get time() { return vfx.time; },
    get active() { return vfx.active; },
    get budgetLevel() { return vfx.budgetLevel ?? 1; },
    get look() { return vfx.look; },
    // Read through, not copied: setOptions() replaces the player's options object.
    get options() { return vfx.options; },
    setOptions: (o) => vfx.setOptions?.(o),
    // The host measures its screen; positions and sizes here are the world's, so the camera's zoom comes out of it.
    measureScreen: (read) => vfx.measureScreen?.(read && ((x, y, z) => read(x, y, z) / mean(matrix()))),
  };
  return seen;
}

// ---------------------------------------------------------------- the overlay host

/**
 * Player options without yDown (always true here) and sceneImage: the overlay draws into a separate canvas,
 * so warps use their fallback even when a readable target lets it measure the backdrop.
 */
export interface OverlayOptions extends Omit<VfxOptions, 'yDown' | 'sceneImage'> {
  /**
   * The game's screen in game pixels: what the camera maps the world onto. Default: the canvas's CSS size, right for a
   * Canvas 2D game. Engines that draw a fixed game size scaled by CSS (Phaser's Scale.FIT) pass that size instead.
   */
  screen?: () => { width: number; height: number };
  /** Highest device pixel ratio to draw at. Default 2, the same cap as hosts/canvas.ts. */
  maxPixelRatio?: number;
  /**
   * Build the effects' shaders ahead of their first play (docs/WARM-UP.md). Default true: every shader the installed
   * effects need as this game is seen to play them. `{ blends: ['multiply', 'screen'] }` also builds them for those
   * blends, for a game that asks for a blend only as it plays an effect. false builds each at its first draw.
   */
  warm?: boolean | WarmOptions;
}

/** Where the overlay is and how big its drawing buffer is, in CSS pixels relative to the viewport. */
export interface OverlayBox {
  left: number; top: number; width: number; height: number;
  bufferWidth: number; bufferHeight: number;
  /** Device pixels per game pixel, handed to the renderer. */
  pixelRatio: number;
  screenWidth: number; screenHeight: number;
}

export interface OverlayHost {
  /** The player: play, cue, sequence, compose and the rest, in the game's world coordinates. */
  readonly vfx: ReturnType<typeof createVfx>;
  readonly renderer: Gl2Renderer;
  /** The effects canvas, inserted right after the game canvas. */
  readonly canvas: HTMLCanvasElement;
  /** The game canvas (or any element) it covers. */
  readonly target: HTMLElement;
  /** While true neither update(dt) nor start() advances the clock; render() still draws the frozen frame. */
  paused: boolean;
  /** Follow a 2D camera. */
  setCamera(camera: Camera2d): void;
  /** Follow any world-to-screen map in game pixels, for engines that hand out their camera matrix. */
  setMatrix(m: Affine): void;
  /** Re-read the game canvas's box and the device pixel ratio. render() does this every time. */
  sync(): void;
  /** Alias for `sync()`: re-read the target element's box and the device pixel ratio. */
  resize(): void;
  /** Advance the clock by `dt` seconds unless `paused` is true. Sounds, camera feel and signals fire here. */
  update(dt: number): void;
  /** Draw the current frame. Call after the game has drawn, so the effects use this frame's camera. */
  render(): void;
  /** Run update + render every animation frame, for games with no hook of their own. Returns a function that stops it. */
  start(): () => void;
  /** Stop the automatic animation loop started by `start()`. Safe to call when not running. */
  stop(): void;
  readonly box: OverlayBox;
  /**
   * Resolves when the shaders asked for at mount are built. render() then gives each its first, empty draw, one a
   * call, on the overlay's own canvas: `renderer.unprimed` counts those still to come. Never rejects.
   */
  readonly warmed: Promise<WarmReport>;
  dispose(): void;
}

/**
 * Lay the effects canvas over `target`, usually the game's canvas; any element works, covering its content box. The
 * overlay is the target's next sibling, so it scrolls with it; a position: fixed target gets a fixed overlay.
 */
export function mountGameOverlay(target: HTMLElement, options: OverlayOptions): OverlayHost {
  const { screen, maxPixelRatio, warm, ...vfxOptions } = options;
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.dataset.openvfx = 'overlay';
  // pointer-events: none lets clicks and touches fall through to the game underneath.
  canvas.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;margin:0;padding:0;border:0;';
  target.insertAdjacentElement('afterend', canvas);
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: false });
  if (!gl) {
    canvas.remove();
    throw new Error('OpenVFX needs WebGL2, which this browser or device does not provide.');
  }
  const renderer = createGl2Renderer(gl);
  // sceneImage is forced off even if a caller slips it in: with it on, a warp would draw neither itself nor its fallback.
  const vfx = warmAdded(createVfx({ unit: 48, ...vfxOptions, yDown: true, sceneImage: false }),
    (added) => renderer.warm(warmList({ ...vfxOptions, effects: added, sceneImage: false }, warm)));
  const warmed = renderer.warm(warmList({ ...vfxOptions, sceneImage: false }, warm));
  const matrix: Affine = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  // A camera is kept and turned into a matrix at draw time, after sync(), so a resize in the same frame is honoured.
  let camera: Camera2d | null = null;
  const viewProj = new Float32Array(16);
  const backdrop = textureProbe(gl);
  const box: OverlayBox = { left: 0, top: 0, width: 0, height: 0, bufferWidth: 0, bufferHeight: 0, pixelRatio: 1, screenWidth: 1, screenHeight: 1 };
  // Layout position plus a correction measured from the two boxes, for when the overlay's containing block is not the
  // game canvas's offset parent (a transformed ancestor, for example).
  let fixX = 0;
  let fixY = 0;
  // A live view of the game canvas's computed style, read at every sync.
  const cs = getComputedStyle(target);
  let laidOut = '';
  let drewLast = false;
  const clock = frameClock((dt) => {
    if (!host.paused) host.update(dt);
    host.render();
  });

  const host: OverlayHost = {
    vfx, renderer, canvas, target, box, warmed,
    paused: false,
    setCamera(c) {
      camera = { ...c };
    },
    setMatrix(m) {
      camera = null;
      matrix.a = m.a; matrix.b = m.b; matrix.c = m.c; matrix.d = m.d; matrix.e = m.e; matrix.f = m.f;
    },
    sync() {
      // The content box, read from computed style: clientWidth rounds to whole pixels, and Scale.FIT sizes are fractional.
      const px = (v: string): number => parseFloat(v) || 0;
      const padL = px(cs.paddingLeft) + px(cs.borderLeftWidth);
      const padT = px(cs.paddingTop) + px(cs.borderTopWidth);
      const padX = padL + px(cs.paddingRight) + px(cs.borderRightWidth);
      const padY = padT + px(cs.paddingBottom) + px(cs.borderBottomWidth);
      const inset = cs.boxSizing === 'border-box';
      const cssW = Math.max(0, px(cs.width) - (inset ? padX : 0));
      const cssH = Math.max(0, px(cs.height) - (inset ? padY : 0));
      const ratio = Math.min(maxPixelRatio ?? 2, typeof devicePixelRatio === 'number' && devicePixelRatio > 0 ? devicePixelRatio : 1);
      // A fixed target stays put while the page scrolls, so its overlay must be fixed too, or it would scroll away.
      const position = cs.position === 'fixed' ? 'fixed' : 'absolute';
      const left = target.offsetLeft + padL + fixX;
      const top = target.offsetTop + padT + fixY;
      const transform = target.style.transform;
      const key = `${position}|${left}|${top}|${cssW}|${cssH}|${ratio}|${transform}`;
      if (key !== laidOut) {
        laidOut = key;
        const style = canvas.style;
        style.position = position;
        style.left = `${left}px`;
        style.top = `${top}px`;
        style.width = `${cssW}px`;
        style.height = `${cssH}px`;
        // A CSS transform on the game canvas itself (a CSS screen shake, say) is copied, so the overlay moves with it.
        style.transform = transform;
        style.transformOrigin = target.style.transformOrigin;
        const z = cs.zIndex;
        style.zIndex = z === 'auto' ? '' : z;
      }
      const bw = Math.max(1, Math.round(cssW * ratio));
      const bh = Math.max(1, Math.round(cssH * ratio));
      if (canvas.width !== bw) canvas.width = bw;
      if (canvas.height !== bh) canvas.height = bh;
      const scr = screen?.() ?? { width: cssW, height: cssH };
      box.width = cssW; box.height = cssH;
      box.bufferWidth = bw; box.bufferHeight = bh;
      box.screenWidth = Math.max(1, scr.width);
      box.screenHeight = Math.max(1, scr.height);
      box.pixelRatio = bw / box.screenWidth;
      // Check the result against the game canvas on screen and correct it at once if a containing block got in the way
      // (a transformed ancestor, or a scrolling ancestor that is not positioned).
      const t = target.getBoundingClientRect();
      let o = canvas.getBoundingClientRect();
      const outerW = cssW + padX;
      const scale = outerW > 0 ? t.width / outerW : 1;
      const dx = t.left + padL * scale - o.left;
      const dy = t.top + padT * scale - o.top;
      if (Math.abs(dx) > 0.25 || Math.abs(dy) > 0.25) {
        fixX += dx / (scale || 1);
        fixY += dy / (scale || 1);
        canvas.style.left = `${target.offsetLeft + padL + fixX}px`;
        canvas.style.top = `${target.offsetTop + padT + fixY}px`;
        laidOut = '';
        o = canvas.getBoundingClientRect();
      }
      box.left = o.left; box.top = o.top;
    },
    resize() {
      host.sync();
    },
    update(dt) {
      if (clock.disposed || host.paused) return;
      vfx.update(dt);
    },
    render() {
      if (clock.disposed) return;
      host.sync();
      if (box.width < 1 || box.height < 1) return;
      const measure = vfx.needsBackdrop && (target instanceof HTMLCanvasElement || target instanceof HTMLImageElement || target instanceof HTMLVideoElement);
      if (measure && camera) cameraMatrix(camera, box.screenWidth, box.screenHeight, matrix);
      const frame = measure
        ? vfx.frame(undefined, false, { probe: through(backdrop.sample(vfx, target), matrix, box.screenWidth, box.screenHeight) })
        : vfx.frame();
      // An idle overlay clears once and then leaves its canvas alone, so it costs nothing while no effect plays.
      // Before that it draws for as long as a shader built at mount still waits for its first, empty draw.
      if (frame.items.length === 0 && !drewLast && renderer.unprimed === 0) return;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, box.bufferWidth, box.bufferHeight);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (!measure && camera) cameraMatrix(camera, box.screenWidth, box.screenHeight, matrix);
      screenViewProj(matrix, box.screenWidth, box.screenHeight, viewProj);
      renderer.draw(frame, { viewProj, width: box.bufferWidth, height: box.bufferHeight, pixelRatio: box.pixelRatio });
      drewLast = frame.items.length > 0;
    },
    start: clock.start,
    stop: clock.stop,
    dispose() {
      if (clock.disposed) return;
      clock.dispose();
      vfx.clear();
      backdrop.dispose();
      renderer.dispose();
      if (!gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext();
      canvas.remove();
    },
  };
  host.sync();
  // profile.maxCover: the game screen's shorter side in world units, at the camera or matrix in effect now.
  const seen: Affine = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  vfx.measureScreen?.(() => {
    if (box.width < 1 || box.height < 1) return 0;
    if (camera) cameraMatrix(camera, box.screenWidth, box.screenHeight, seen);
    return Math.min(box.screenWidth, box.screenHeight) / mean(camera ? seen : matrix);
  });
  return host;
}

export interface PageOverlayOptions extends Omit<OverlayOptions, 'screen'> {
  /**
   * 'page' (default): effects are placed in page coordinates (a viewport point plus scrollX, scrollY) and move with the
   * page when it scrolls, like the element they were started on. 'window': effects stay where they are on the screen.
   */
  follow?: 'page' | 'window';
}

/**
 * An overlay over the whole window, for a web page with no game canvas. Clicks fall through to the page. The canvas
 * is fixed, so a long page never makes a page-tall canvas; with follow 'page' the window's scroll is the camera.
 */
export function mountPageOverlay(options: PageOverlayOptions): OverlayHost {
  const { follow, ...rest } = options;
  // A fixed, invisible box the size of the window for the overlay to cover.
  const sizer = document.createElement('div');
  sizer.setAttribute('aria-hidden', 'true');
  sizer.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:2147483647;pointer-events:none;visibility:hidden;margin:0;padding:0;border:0;';
  document.body.appendChild(sizer);
  const host = mountGameOverlay(sizer, rest);
  host.canvas.style.zIndex = '2147483647';
  const render = host.render;
  const dispose = host.dispose;
  return Object.assign(host, {
    render() {
      if (follow !== 'window') host.setCamera({ x: scrollX, y: scrollY, zoom: 1 });
      render();
    },
    dispose() {
      dispose();
      sizer.remove();
    },
  });
}
