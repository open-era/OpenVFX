// Plain WebGL2 renderer: puts a core Frame on screen. No engine, no dependencies.
// Used for a game's own canvas, for drawing inside another WebGL2 engine, and for baking sprite sheets.
// A shader program is built the first time something is drawn with it, which holds that frame up; warm() builds the
// programs a game's effects can need ahead of their first play, off the page's thread where the browser can, and
// draw() then gives each one its first, empty draw, which is where a driver finishes its own share (docs/WARM-UP.md).
import type { FieldPath } from '../../core/field-paths.ts';
import { meshAttributes, meshFragment, meshVertex } from '../../core/glsl-mesh.ts';
import { meshBuffers } from './mesh.ts';
import type { Art, ClipArea, DrawItem, Frame, ShapeItem, TextItem } from '../../core/frame.ts';
import {
  MARK_FLOATS, RIBBON_FLOATS, blendDefine, clipUniforms, fieldVertex, marksFragment, marksVertex, pictureSize, pictureUv, programKey, quadVertex,
  ribbonFragment, ribbonVertex, screenToPlane, shapeFragment, textFragment, warpFragment, withDefine, LIGHT_FRAGMENTS, LIGHT_VERTEX,
} from '../../core/glsl.ts';
import type { ProgramUse, WarmReport } from '../../core/glsl.ts';
import { NO_PANEL, SHEET_FLOATS, sheetUniforms } from '../../core/sheet-uniforms.ts';
import type { Picture } from '../../core/types.ts';

export type { WarmReport } from '../../core/glsl.ts';

export interface DrawOptions {
  /** Column-major 4x4 matrix from host space to clip space. */
  viewProj: ArrayLike<number>;
  /** Target size in device pixels. */
  width: number;
  height: number;
  /** Device pixels per host pixel, so the pixel theme stays chunky on dense screens. Default 1. */
  pixelRatio?: number;
  /**
   * The picture already drawn, for warps: a texture the size of the target, bottom row first (as WebGL renders it).
   * Without it warp items are skipped; say so to the core (VfxOptions.sceneImage) and it draws their fallbacks.
   */
  scene?: WebGLTexture | null;
  /** Save and restore the GL state this renderer touches. Set when drawing inside another engine's frame. */
  isolate?: boolean;
  /**
   * The light path: how hard light burns, 0 (the default, and anything not above 0) to 2. Off, a frame is drawn
   * exactly as it always was. On, every item is drawn twice: its body as always but without its light share, and that
   * share alone into a linear half-float target the size of this one, lifted above 1.0 where it is bright (a ribbon's
   * spine most). That target is then bloomed, rolled off toward white and screened over the picture, so a bolt or a
   * flash gets a white-hot middle, coloured flanks and a halo, over a game's picture and on a see-through canvas
   * alike. Text and layers over the whole screen are not lit; multiply and screen blends and warps are drawn as
   * always and neither hide the light nor bloom. 1 is the look it was tuned for. A context that cannot draw to a
   * half-float target, or a frame with nothing to light, is drawn the usual way (see Gl2Renderer.lit).
   */
  hdr?: number;
}

export interface Gl2Renderer {
  draw(frame: Frame, options: DrawOptions): void;
  /**
   * Build shader programs before anything is drawn with them, so the first play of an effect does not hold a frame
   * up: pass `programsOf(options)` from core/describe.ts, the programs a game's effects can need. Where the browser
   * has KHR_parallel_shader_compile they are built off the page's thread; elsewhere one is built at a time, a turn of
   * the page's event loop apart. The list is read a little at a time, and no GL state is touched. draw() works all the while: a program
   * it needs that is not ready yet is finished on the spot, as it was before there was a warm-up. Programs already
   * built are reused. An overlapping call waits for the builds it shares without starting a second copy. Never rejects.
   *
   * A driver leaves part of its work to a program's first draw. So after this, each draw() also draws once with one
   * warmed program that has not drawn yet: a draw of nothing, in the state and into the target of that draw(), which
   * leaves the picture as it is. `unprimed` counts those still to come; a host that does not draw while nothing plays
   * can go on calling draw() with an empty frame until it is 0.
   */
  warm(programs: Iterable<ProgramUse>): Promise<WarmReport>;
  /**
   * Build the light path's own four programs now (DrawOptions.hdr), where a host mounts, in place of in the first
   * lit draw. They are small and built on the spot. False when this context cannot draw to a half-float target or
   * the programs would not build: frames are then drawn the usual way whatever `hdr` says. The next draw() gives the
   * four their first draw, over empty targets of that draw's size, which leaves the picture as it is.
   */
  prepareHdr(): boolean;
  /**
   * Build the light path's own four programs asynchronously (off-thread with KHR_parallel_shader_compile) so mounting
   * a host with `hdr > 0` does not block the main thread. Never rejects.
   */
  warmHdr?(): Promise<boolean>;
  /** Shader programs built so far (those still being built by a warm-up are not counted). The light path's four count once built. */
  readonly programs: number;
  /**
   * Warmed programs that have not drawn yet. Each draw() gives one of them its first draw. The light path's four
   * count until the first draw() after they were built, which draws all of them.
   */
  readonly unprimed: number;
  /** Draw calls made by the last draw: with the light path, both passes over the items and the passes that follow. */
  readonly calls: number;
  /** True when the last draw went through the light path (DrawOptions.hdr above 0, a float target, something to light). */
  readonly lit: boolean;
  dispose(): void;
}

/**
 * `pass`: the draw whose matrix uViewProj holds. `style`, `ink`: what uStyle and uInk hold. `clip`: the clip area
 * its clip uniforms were set for (undefined: never set), and `clipPass` the draw they were set in. A program keeps
 * its uniforms, so a value it already holds is not sent again: an ordinary item after another costs no extra call.
 */
interface Program {
  program: WebGLProgram; uniforms: Map<string, WebGLUniformLocation | null>; pass: number; style: number[]; ink: number[];
  clip: ClipArea | null | undefined; clipPass: number; maskUnit: boolean;
  /** Something has been drawn with it: the driver has done what it leaves for a program's first draw. */
  drawn: boolean;
  /** What uLight holds: the pass and the gain (0, 0 in a program the light path never drew with). */
  light: [number, number];
  /** Direct uniform location slots for hot-path uniforms (undefined = not looked up yet). */
  uViewProj?: WebGLUniformLocation | null;
  uStyle?: WebGLUniformLocation | null;
  uInk?: WebGLUniformLocation | null;
  uLight?: WebGLUniformLocation | null;
  uClipA?: WebGLUniformLocation | null;
  uClipB?: WebGLUniformLocation | null;
  uClipUv?: WebGLUniformLocation | null;
  uClipM?: WebGLUniformLocation | null;
  uClipMask?: WebGLUniformLocation | null;
  uPos?: WebGLUniformLocation | null;
  uU?: WebGLUniformLocation | null;
  uV?: WebGLUniformLocation | null;
  uP0?: WebGLUniformLocation | null;
  uP1?: WebGLUniformLocation | null;
  uP2?: WebGLUniformLocation | null;
  uP3?: WebGLUniformLocation | null;
  uC0?: WebGLUniformLocation | null;
  uC1?: WebGLUniformLocation | null;
  uC2?: WebGLUniformLocation | null;
  uT?: WebGLUniformLocation | null;
  uQ?: WebGLUniformLocation | null;
  uScene?: WebGLUniformLocation | null;
  uViewport?: WebGLUniformLocation | null;
  uTex?: WebGLUniformLocation | null;
  uTexUv?: WebGLUniformLocation | null;
  uSheet?: WebGLUniformLocation | null;
  uSixWay?: WebGLUniformLocation | null;
  uField?: WebGLUniformLocation | null;
  uPath?: WebGLUniformLocation | null;
  uTint?: WebGLUniformLocation | null;
  uMesh?: WebGLUniformLocation | null;
}

/** A half-float target of the light path. */
interface LightTarget { fbo: WebGLFramebuffer; texture: WebGLTexture; width: number; height: number }
/** One of the light path's own programs, with the uniforms it has been asked for. */
interface LightProgram {
  program: WebGLProgram; tex: WebGLUniformLocation | null; texel: WebGLUniformLocation | null; k: WebGLUniformLocation | null;
  /** The `out` program's second texture. */
  bloom: WebGLUniformLocation | null;
}
/** What the light path keeps: its four programs, the layer the light is drawn into and the bloom's smaller targets. */
interface LightPass {
  bright: LightProgram; down: LightProgram; up: LightProgram; out: LightProgram;
  vao: WebGLVertexArrayObject | null;
  layer: LightTarget | null; chain: LightTarget[];
  /** The four have drawn once. */
  drawn: boolean;
}
/** The light path's own programs. */
const LIGHT_PROGRAMS = 4;
/** Bloom levels, each half the size of the one before, the first half the size of the picture. */
const LIGHT_LEVELS = 6;
/** At `hdr` 1: the emissive gain, the bloom's strength, the linear value over which a texel blooms and the width of the knee above it, where the roll-off begins. */
const LIGHT_GAIN = 3;
const LIGHT_BLOOM = 0.5;
const LIGHT_THRESHOLD = 1;
const LIGHT_KNEE = 1.2;
const LIGHT_SHOULDER = 0.62;
/** The linear level the picture under the light is taken to have (a dark scene): see LIGHT_FRAGMENTS.out. */
const LIGHT_UNDER = 0.04;
const NO_COLOUR = new Float32Array(4);

/** A program's two sources and the attributes bound to its first locations. */
type Recipe = readonly [vs: string, fs: string, attribs: readonly string[]];
/** A program sent to be compiled and linked, whose result has not been read yet. Null parts: the context is lost. */
interface Pending { key: string; use: ProgramUse; program: WebGLProgram | null; v: WebGLShader | null; f: WebGLShader | null }
/** A warmed program waiting for its first draw. */
interface Unprimed { use: ProgramUse; program: Program }

const MARK_ATTRIBS: readonly string[] = ['a0', 'a1', 'a2', 'a3', 'a4'];
const RIBBON_ATTRIBS: readonly string[] = ['b0', 'b1', 'b2'];
const NO_ATTRIBS: readonly string[] = [];
/** A warm-up reads its list and starts programs for at most this many milliseconds at a time. */
const WARM_SLICE = 4;
/** Milliseconds between a warm-up's looks at whether its programs are ready. */
const WARM_POLL = 4;
/**
 * Programs a warm-up has being built at once. A game that installs the whole library lists hundreds of programs, and
 * each look at whether they are ready asks about every one still waiting. Measured with 403 effects (685 programs):
 * all at once held the page's thread for up to 129 ms; 32 at a time for 37 ms, in the same 3.3 s overall. Fewer than
 * that only takes longer (8 at a time: 8.1 s).
 */
const WARM_AHEAD = 32;
/** COMPLETION_STATUS_KHR of KHR_parallel_shader_compile. */
const COMPLETION_STATUS = 0x91b1;

/** The sources of the program an item of this kind, shape and blend is drawn with. */
function recipe(use: ProgramUse): Recipe {
  if (use.kind === 'shape' && use.shape) {
    // A warp redraws the picture under it, so it is never multiplied or screened.
    if (use.shape.warp) return [quadVertex('gl2'), warpFragment(use.shape), NO_ATTRIBS];
    return [quadVertex('gl2'), withDefine(shapeFragment('gl2', use.shape), blendDefine(use.blend)), NO_ATTRIBS];
  }
  const d = blendDefine(use.blend);
  if (use.kind === 'mesh') return [meshVertex('gl2'), withDefine(meshFragment('gl2'), d), meshAttributes];
  if (use.kind === 'ribbon') return [ribbonVertex('gl2'), withDefine(ribbonFragment('gl2'), d), RIBBON_ATTRIBS];
  if (use.kind === 'text') return [quadVertex('gl2'), withDefine(textFragment('gl2'), d), NO_ATTRIBS];
  if (use.kind === 'field') return [fieldVertex('gl2', false, use.spatial), withDefine(marksFragment('gl2'), d), NO_ATTRIBS];
  return [marksVertex('gl2'), withDefine(marksFragment('gl2'), d), MARK_ATTRIBS];
}

const now = (): number => (typeof performance === 'object' ? performance.now() : Date.now());

/** A texture made from a picture of the game's own, and the size of its image then. */
interface PictureTexture { texture: WebGLTexture; size: readonly [number, number] }

const TEXT_PX = 64;
const TEXT_CACHE = 96;
/** Pictures kept as textures at once; the one drawn longest ago goes first. */
const PICTURE_CACHE = 64;
/** The blend factors an item is drawn with: 0 the usual mix, 1 multiply, 2 screen (see BLEND in core/glsl.ts). */
const blendOf = (item: DrawItem): number => (item.blend === 'multiply' ? 1 : item.blend === 'screen' ? 2 : 0);

/** Run a texture upload with clean WebGL2 pixel-unpack state, restoring everything in a finally block. */
export function withUnpack<T>(
  gl: WebGL2RenderingContext,
  opts: { flip?: boolean; premul?: boolean; colorspace?: number },
  fn: () => T,
): T {
  const flip = gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL) as boolean;
  const premul = gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL) as boolean;
  const buffer = gl.getParameter(gl.PIXEL_UNPACK_BUFFER_BINDING) as WebGLBuffer | null;
  const rowLength = gl.getParameter(gl.UNPACK_ROW_LENGTH) as number;
  const skipRows = gl.getParameter(gl.UNPACK_SKIP_ROWS) as number;
  const skipPixels = gl.getParameter(gl.UNPACK_SKIP_PIXELS) as number;
  const alignment = gl.getParameter(gl.UNPACK_ALIGNMENT) as number;
  const conversion = gl.getParameter(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL) as number;
  const targetConversion = opts.colorspace ?? gl.NONE;
  try {
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, opts.flip ?? false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, opts.premul ?? false);
    if (buffer) gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
    if (rowLength) gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
    if (skipRows) gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
    if (skipPixels) gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0);
    if (typeof alignment === 'number' && alignment !== 4) gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    if (typeof conversion === 'number' && conversion !== targetConversion) {
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, targetConversion);
    }
    return fn();
  } finally {
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flip);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premul);
    if (buffer) gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, buffer);
    if (rowLength) gl.pixelStorei(gl.UNPACK_ROW_LENGTH, rowLength);
    if (skipRows) gl.pixelStorei(gl.UNPACK_SKIP_ROWS, skipRows);
    if (skipPixels) gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, skipPixels);
    if (typeof alignment === 'number' && alignment !== 4) gl.pixelStorei(gl.UNPACK_ALIGNMENT, alignment);
    if (typeof conversion === 'number' && conversion !== targetConversion) {
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, conversion);
    }
  }
}

export function createGl2Renderer(gl: WebGL2RenderingContext): Gl2Renderer {
  const programs = new Map<string, Program | null>();
  /** Programs a warm-up has sent to be built and nobody has read the result of yet, by key. */
  const pending = new Map<string, Pending>();
  // With this extension the browser compiles and links off the page's thread and says when it is done; without it,
  // asking for a result waits for it.
  const parallel = gl.getExtension('KHR_parallel_shader_compile') !== null;
  let calls = 0;
  let disposed = false;

  /** Send a program to be compiled and linked. Nothing is waited for: no result is read here. */
  const begin = (key: string, use: ProgramUse): Pending => {
    const [vs, fs, attribs]: Recipe = recipe(use);
    const make = (type: number, source: string): WebGLShader | null => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return shader;
    };
    const v = make(gl.VERTEX_SHADER, vs);
    const f = make(gl.FRAGMENT_SHADER, fs);
    const program = v && f ? gl.createProgram() : null;
    if (program && v && f) {
      gl.attachShader(program, v);
      gl.attachShader(program, f);
      attribs.forEach((name, i) => gl.bindAttribLocation(program, i, name));
      gl.linkProgram(program);
    }
    const p: Pending = { key, use, program, v, f };
    pending.set(key, p);
    return p;
  };

  /** Read a program's result, waiting for it if it is still being built, and keep it. A failure is reported once. */
  const finish = (p: Pending): Program | null => {
    pending.delete(p.key);
    let result: Program | null = null;
    if (p.program && p.v && p.f) {
      if (gl.getProgramParameter(p.program, gl.LINK_STATUS)) {
        result = {
          program: p.program, uniforms: new Map(), pass: -1, style: [NaN, NaN, NaN, NaN], ink: [NaN, NaN, NaN],
          clip: undefined, clipPass: -1, maskUnit: false, drawn: false, light: [0, 0],
        };
      } else if (!gl.isContextLost()) {
        // A program does not link when one of its shaders did not compile: say which, with the compiler's own words.
        const stage = !gl.getShaderParameter(p.v, gl.COMPILE_STATUS) ? p.v : !gl.getShaderParameter(p.f, gl.COMPILE_STATUS) ? p.f : null;
        if (stage) console.error(`OpenVFX: shader "${p.key}" failed to compile:\n${gl.getShaderInfoLog(stage) ?? ''}`);
        else console.error(`OpenVFX: program "${p.key}" failed to link:\n${gl.getProgramInfoLog(p.program) ?? ''}`);
      }
    }
    if (p.v) gl.deleteShader(p.v);
    if (p.f) gl.deleteShader(p.f);
    if (!result && p.program) gl.deleteProgram(p.program);
    if (result || !gl.isContextLost()) programs.set(p.key, result);
    return result;
  };

  /** The program an item of this kind, shape and blend is drawn with, built now if it has not been (and finished now if a warm-up began it). */
  const compile = (use: ProgramUse): Program | null => {
    const key = programKey(use);
    const cached = programs.get(key);
    if (cached !== undefined) return cached;
    return finish(pending.get(key) ?? begin(key, use));
  };

  /** Warmed programs that have not drawn yet, oldest first. One that has drawn since is dropped when it is met. */
  let meshes: ReturnType<typeof meshBuffers> | undefined;
  const unprimed: Unprimed[] = [];
  const zeros = new Float32Array(Math.max(MARK_FLOATS, 3 * RIBBON_FLOATS));

  const warm = (uses: Iterable<ProgramUse>): Promise<WarmReport> => {
    const started = now();
    const report: WarmReport = { asked: 0, built: 0, failed: [], parallel, ms: 0 };
    const list = uses[Symbol.iterator]();
    const asked = new Set<string>();
    /** The programs this warm-up began and has still to see ready. */
    const mine: Pending[] = [];
    // Only the caller that started a link polls the driver and primes the first draw.
    const shared = new Set<string>();
    const limit = parallel ? WARM_AHEAD : 1;
    let listed = false;
    return new Promise((resolve) => {
      const done = (): void => {
        report.ms = now() - started;
        resolve(report);
      };
      const step = (): void => {
        if (disposed) {
          done();
          return;
        }
        if (gl.isContextLost()) {
          // Nothing more can be built, and a game should know why its effects will not draw.
          report.lost = true;
          console.warn(`OpenVFX: the WebGL context was lost while the shaders were warming up, after ${report.asked} of them were asked for${mine.length > 0 ? ` (being built then: ${mine.map((p) => p.key).join(', ')})` : ''}.`);
          done();
          return;
        }
        // Take the programs that are ready. With the extension the browser says which are. Without it nothing does,
        // and reading a result waits for it and for everything asked for before it: so there one program is asked
        // for each turn (below) and read the turn after, when the browser has had that long to build it.
        for (let i = 0; i < mine.length; i += 1) {
          const p = mine[i];
          if (!p) continue;
          // draw() finished it in the meantime (it needed the program at once).
          const taken = pending.get(p.key) !== p;
          if (!taken && parallel && p.program && !gl.getProgramParameter(p.program, COMPLETION_STATUS)) continue;
          const result = taken ? programs.get(p.key) : finish(p);
          if (result) {
            report.built += 1;
            if (!result.drawn) unprimed.push({ use: p.use, program: result });
          } else report.failed.push(p.key);
          mine.splice(i, 1);
          i -= 1;
        }
        for (const key of shared) {
          if (pending.has(key)) continue;
          if (!programs.get(key)) report.failed.push(key);
          shared.delete(key);
        }
        // The whole renderer shares a single budget, including concurrent calls from multiple players.
        const until = now() + WARM_SLICE;
        while (!listed && pending.size < limit && now() < until) {
          let next: IteratorResult<ProgramUse>;
          try {
            next = list.next();
          } catch (error) {
            console.warn(`OpenVFX: the list of programs to warm up stopped early: ${error instanceof Error ? error.message : String(error)}`);
            next = { done: true, value: undefined };
          }
          if (disposed) {
            done();
            return;
          }
          if (next.done) {
            listed = true;
            break;
          }
          const key = programKey(next.value);
          if (asked.has(key)) continue;
          asked.add(key);
          report.asked += 1;
          if (programs.has(key)) {
            if (!programs.get(key)) report.failed.push(key);
            continue;
          }
          if (pending.has(key)) {
            shared.add(key);
            continue;
          }
          mine.push(begin(key, next.value));
          if (!parallel) break;
        }
        if (listed && mine.length === 0 && shared.size === 0) done();
        else setTimeout(step, parallel && (listed || pending.size >= limit) ? WARM_POLL : 0);
      };
      // Not in the caller's own turn: mounting a host costs nothing, and the game goes on setting itself up.
      setTimeout(step, 0);
    });
  };

  const loc = (p: Program, name: string): WebGLUniformLocation | null => {
    let l = p.uniforms.get(name);
    if (l === undefined) {
      l = gl.getUniformLocation(p.program, name);
      p.uniforms.set(name, l);
    }
    return l;
  };

  const marksVao = gl.createVertexArray();
  const marksBuffer = gl.createBuffer();
  const ribbonVao = gl.createVertexArray();
  const ribbonBuffer = gl.createBuffer();
  const quadVao = gl.createVertexArray();
  let lastMarksFirst = -1;
  gl.bindVertexArray(marksVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, marksBuffer);
  for (let i = 0; i < 5; i += 1) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribDivisor(i, 1);
  }
  gl.bindVertexArray(ribbonVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, ribbonBuffer);
  for (let i = 0; i < 3; i += 1) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 4, gl.FLOAT, false, RIBBON_FLOATS * 4, i * 16);
  }
  gl.bindVertexArray(null);
  gl.bindBuffer(gl.ARRAY_BUFFER, null);

  let textCanvas: HTMLCanvasElement | null = null;
  let textCtx: CanvasRenderingContext2D | null = null;
  const texts = new Map<string, { texture: WebGLTexture; aspect: number }>();
  const textTexture = (item: TextItem): { texture: WebGLTexture; aspect: number } | null => {
    const key = `${item.family}|${item.weight}|${item.outline}|${item.text}`;
    const hit = texts.get(key);
    if (hit) {
      texts.delete(key);
      texts.set(key, hit);
      return hit;
    }
    if (!textCanvas) {
      textCanvas = document.createElement('canvas');
      textCtx = textCanvas.getContext('2d');
    }
    const canvas = textCanvas;
    const ctx = textCtx;
    if (!ctx) return null;
    const font = `${item.weight} ${TEXT_PX}px ${item.family}`;
    ctx.font = font;
    const pad = Math.ceil(TEXT_PX * (0.2 + item.outline));
    const tw = Math.max(4, Math.ceil(ctx.measureText(item.text).width) + pad * 2);
    const th = Math.ceil(TEXT_PX * 1.3) + pad * 2;
    if (canvas.width !== tw || canvas.height !== th) {
      canvas.width = tw;
      canvas.height = th;
    } else {
      ctx.clearRect(0, 0, tw, th);
    }
    ctx.font = font;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    if (item.outline > 0) {
      ctx.lineWidth = TEXT_PX * item.outline * 2;
      ctx.strokeStyle = '#000';
      ctx.strokeText(item.text, tw / 2, th / 2);
    }
    ctx.fillStyle = '#fff';
    ctx.fillText(item.text, tw / 2, th / 2);
    const texture = gl.createTexture();
    if (!texture) return null;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    withUnpack(gl, { flip: false, premul: false }, () => {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    });
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const made = { texture, aspect: tw / th };
    texts.set(key, made);
    if (texts.size > TEXT_CACHE) {
      const oldest = texts.keys().next().value;
      const old = oldest === undefined ? undefined : texts.get(oldest);
      if (old && oldest !== undefined) {
        gl.deleteTexture(old.texture);
        texts.delete(oldest);
      }
    }
    return made;
  };

  // Pictures of the game's own (picture marks and clip masks): one texture per image object, made the first time the
  // image can be drawn and kept. An image still loading draws nothing until it has loaded. A canvas the game draws on
  // again is not uploaded again: to show new content, hand over another image (a new canvas or an ImageBitmap).
  const pictures = new Map<object, PictureTexture>();
  const refused = new WeakSet<object>();
  const pictureTexture = (picture: Picture): PictureTexture | null => {
    const image = picture.image;
    if (typeof image !== 'object' || image === null || refused.has(image)) return null;
    const hit = pictures.get(image);
    if (hit) {
      pictures.delete(image);
      pictures.set(image, hit);
      return hit;
    }
    const size = pictureSize(image);
    const texture = size ? gl.createTexture() : null;
    if (!size || !texture) return null;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    // Premultiplied, so its edges filter without dark fringes; its colours as they are, as effect colours are; and the
    // top row first, as text is. three's Texture is set up to upload it exactly so.
    let ok = true;
    try {
      withUnpack(gl, { flip: false, premul: true, colorspace: gl.NONE }, () => {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image as TexImageSource);
      });
    } catch (error) {
      // A picture from another origin without CORS, or something no texture can be made from: say so once, skip it.
      ok = false;
      refused.add(image);
      const why = error instanceof Error ? error.message : String(error);
      console.warn(`OpenVFX: a picture could not be made into a texture and is skipped: ${why}`);
    }
    if (!ok) {
      gl.deleteTexture(texture);
      return null;
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const made = { texture, size };
    pictures.set(image, made);
    if (pictures.size > PICTURE_CACHE) {
      const oldest = pictures.keys().next().value;
      const old = oldest === undefined ? undefined : pictures.get(oldest);
      if (old && oldest !== undefined) {
        gl.deleteTexture(old.texture);
        pictures.delete(oldest);
      }
    }
    return made;
  };

  /** Draws so far: a program's matrix is sent once per draw. */
  let pass = 0;
  /** The blend factors set now (see blendOf). */
  let blendNow = 0;
  /** What the item programs' uLight is given now: 0 the usual output, 1 the light path's body pass, 2 its light pass; and the gain. */
  let lightPass = 0;
  let lightGain = 0;
  const clipValues = new Float32Array(12);
  const planeValues = new Float32Array(9);
  const sheet = new Float32Array(SHEET_FLOATS);
  const uvValues = new Float32Array(4);
  /** With `isolate`: what unit 1 held before this draw first bound a mask there (undefined: untouched). */
  let savedUnit1: WebGLTexture | null | undefined;
  let savedUnit1Sampler: WebGLSampler | null = null;
  let savedSheetUnit: WebGLTexture | null | undefined;
  let savedSheetSampler: WebGLSampler | null = null;
  let savedPathSampler: WebGLSampler | null = null;
  let savedPath: WebGLTexture | null | undefined;
  const paths = new Map<FieldPath, WebGLTexture>();
  const bindPath = (path: FieldPath, isolate?: boolean): void => {
    gl.activeTexture(gl.TEXTURE3);
    if (isolate && savedPath === undefined) {
      savedPath = gl.getParameter(gl.TEXTURE_BINDING_2D);
      savedPathSampler = gl.getParameter(gl.SAMPLER_BINDING);
      gl.bindSampler(3, null);
    }
    let texture = paths.get(path);
    if (!texture) {
      const created = gl.createTexture();
      if (!created) {
        gl.activeTexture(gl.TEXTURE0);
        return;
      }
      texture = created;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      withUnpack(gl, { flip: false, premul: false }, () => {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, path.samples, path.particles * path.takes, 0, gl.RGBA, gl.UNSIGNED_BYTE, path.bytes);
      });
      paths.set(path, texture);
    } else gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.activeTexture(gl.TEXTURE0);
  };

  /**
   * What an item needs besides its art style: its blend factors (its program was built for its blend), its clip area
   * and mask, and for a full-screen shape where its screen meets the effect's plane. False when it must not be drawn
   * yet: its mask is loading.
   */
  const useExtras = (p: Program, item: DrawItem, o: DrawOptions, warp: boolean): boolean => {
    const clip = item.clip ?? null;
    const mask = clip?.mask ? pictureTexture(clip.mask) : null;
    if (clip?.mask && !mask) return false;
    // A warp redraws the picture under it, so it is never multiplied or screened.
    const blend = warp ? 0 : blendOf(item);
    if (blend !== blendNow) {
      if (blend === 1) gl.blendFuncSeparate(gl.DST_COLOR, gl.ZERO, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      else if (blend === 2) gl.blendFuncSeparate(gl.ONE_MINUS_DST_COLOR, gl.ONE, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      blendNow = blend;
    }
    // A clip area's uniforms depend on the matrix (through its mask's orientation), so they are sent again each draw
    // while one is set.
    if (p.clip !== clip || (clip !== null && p.clipPass !== pass)) {
      clipUniforms(clip ?? undefined, mask ? mask.size : null, o.viewProj, clipValues);
      if (p.uClipA === undefined) {
        p.uClipA = loc(p, 'uClipA'); p.uClipB = loc(p, 'uClipB'); p.uClipUv = loc(p, 'uClipUv');
      }
      gl.uniform4f(p.uClipA, clipValues[0]!, clipValues[1]!, clipValues[2]!, clipValues[3]!);
      gl.uniform4f(p.uClipB!, clipValues[4]!, clipValues[5]!, clipValues[6]!, clipValues[7]!);
      gl.uniform4f(p.uClipUv!, clipValues[8]!, clipValues[9]!, clipValues[10]!, clipValues[11]!);
      p.clip = clip;
      p.clipPass = pass;
    }
    if (clip && item.kind === 'shape' && item.screen) {
      screenToPlane(o.viewProj, item.pos[2], planeValues);
      if (p.uClipM === undefined) p.uClipM = loc(p, 'uClipM');
      gl.uniformMatrix3fv(p.uClipM, false, planeValues);
    }
    if (mask) {
      // The mask on unit 1: unit 0 holds a picture, a text or the scene.
      if (!p.maskUnit) {
        if (p.uClipMask === undefined) p.uClipMask = loc(p, 'uClipMask');
        gl.uniform1i(p.uClipMask, 1);
        p.maskUnit = true;
      }
      if (savedUnit1 === undefined && o.isolate) {
        gl.activeTexture(gl.TEXTURE1);
        savedUnit1 = gl.getParameter(gl.TEXTURE_BINDING_2D) as WebGLTexture | null;
        savedUnit1Sampler = gl.getParameter(gl.SAMPLER_BINDING) as WebGLSampler | null;
        gl.bindSampler(1, null);
      }
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, mask.texture);
      gl.activeTexture(gl.TEXTURE0);
    }
    return true;
  };
  /** `art`: the item's own art style, carried by items of a play drawn in another style; else the frame's is used. */
  const useProgram = (p: Program, frame: Frame, o: DrawOptions, art: Art | undefined): void => {
    gl.useProgram(p.program);
    if (p.pass !== pass) {
      if (p.uViewProj === undefined) p.uViewProj = loc(p, 'uViewProj');
      gl.uniformMatrix4fv(p.uViewProj, false, o.viewProj as Float32Array);
      p.pass = pass;
    }
    const x = (art ? art.pixel : frame.style[0]) * (o.pixelRatio ?? 1);
    const y = art ? art.edge : frame.style[1];
    const z = art ? art.outline : frame.style[2];
    const s = p.style;
    if (s[0] !== x || s[1] !== y || s[2] !== z || s[3] !== o.height) {
      s[0] = x; s[1] = y; s[2] = z; s[3] = o.height;
      if (p.uStyle === undefined) p.uStyle = loc(p, 'uStyle');
      gl.uniform4f(p.uStyle, x, y, z, o.height);
    }
    const ink = art ? art.ink : frame.ink;
    const k = p.ink;
    if (k[0] !== ink[0] || k[1] !== ink[1] || k[2] !== ink[2]) {
      k[0] = ink[0]; k[1] = ink[1]; k[2] = ink[2];
      if (p.uInk === undefined) p.uInk = loc(p, 'uInk');
      gl.uniform4f(p.uInk, ink[0], ink[1], ink[2], 1);
    }
    // A program the light path never drew with holds zeros, the usual output, and is never sent anything here.
    const l = p.light;
    if (l[0] !== lightPass || l[1] !== lightGain) {
      l[0] = lightPass; l[1] = lightGain;
      if (p.uLight === undefined) p.uLight = loc(p, 'uLight');
      gl.uniform4f(p.uLight, lightPass, lightGain, 0, 0);
    }
  };

  let drewUnprimed = false;
  const markDrawn = (p: Program): void => {
    if (!p.drawn) {
      p.drawn = true;
      drewUnprimed = true;
    }
  };

  const drawShape = (item: ShapeItem, frame: Frame, o: DrawOptions): void => {
    const warp = item.def.warp === true;
    // A warp redraws the picture: it is no part of the light.
    if (warp && (!o.scene || lightPass === 2)) return;
    const p = compile({ kind: 'shape', shape: item.def, blend: item.blend });
    if (!p) return;
    useProgram(p, frame, o, item.art);
    if (!useExtras(p, item, o, warp)) return;
    if (p.uPos === undefined) {
      p.uPos = loc(p, 'uPos'); p.uU = loc(p, 'uU'); p.uV = loc(p, 'uV');
      p.uP0 = loc(p, 'uP0'); p.uP1 = loc(p, 'uP1'); p.uP2 = loc(p, 'uP2'); p.uP3 = loc(p, 'uP3');
      p.uC0 = loc(p, 'uC0'); p.uC1 = loc(p, 'uC1'); p.uC2 = loc(p, 'uC2');
      p.uT = loc(p, 'uT'); p.uQ = loc(p, 'uQ');
    }
    let ax = 0;
    let ay = 0;
    let unit = item.c[11] ?? 0;
    if (item.screen) {
      // One effect unit at the effect's origin, measured in half screen heights: what GLSL reads as UNIT.
      const m = o.viewProj;
      const w = Math.abs((m[3] ?? 0) * item.pos[0] + (m[7] ?? 0) * item.pos[1] + (m[11] ?? 0) * item.pos[2] + (m[15] ?? 1)) || 1;
      unit = ((item.unit ?? 0) * Math.hypot(m[1] ?? 0, m[5] ?? 0, m[9] ?? 0)) / w;
      gl.uniform4f(p.uPos, 0, 0, 0, 1);
      gl.uniform3f(p.uU!, 1, 0, 0);
      gl.uniform3f(p.uV!, 0, 1, 0);
      if (item.anchor) {
        const m = o.viewProj;
        const [x, y, z] = item.anchor;
        const w = (m[3] ?? 0) * x + (m[7] ?? 0) * y + (m[11] ?? 0) * z + (m[15] ?? 1) || 1;
        ax = ((m[0] ?? 0) * x + (m[4] ?? 0) * y + (m[8] ?? 0) * z + (m[12] ?? 0)) / w;
        ay = ((m[1] ?? 0) * x + (m[5] ?? 0) * y + (m[9] ?? 0) * z + (m[13] ?? 0)) / w;
      }
    } else {
      gl.uniform4f(p.uPos, item.pos[0], item.pos[1], item.pos[2], 0);
      gl.uniform3f(p.uU!, item.u[0], item.u[1], item.u[2]);
      gl.uniform3f(p.uV!, item.v[0], item.v[1], item.v[2]);
    }
    const ip = item.p;
    const ic = item.c;
    gl.uniform4f(p.uP0!, ip[0]!, ip[1]!, ip[2]!, ip[3]!);
    gl.uniform4f(p.uP1!, ip[4]!, ip[5]!, ip[6]!, ip[7]!);
    gl.uniform4f(p.uP2!, ip[8]!, ip[9]!, ip[10]!, ip[11]!);
    gl.uniform4f(p.uP3!, ip[12]!, ip[13]!, ip[14]!, ip[15]!);
    gl.uniform4f(p.uC0!, ic[0]!, ic[1]!, ic[2]!, ic[3]!);
    gl.uniform4f(p.uC1!, ic[4]!, ic[5]!, ic[6]!, ic[7]!);
    gl.uniform4f(p.uC2!, ic[8] ?? 0, ic[9] ?? 0, ic[10] ?? 0, unit);
    gl.uniform4f(p.uT!, item.t[0], item.t[1], item.t[2], item.t[3]);
    gl.uniform4f(p.uQ!, item.add, item.screen ? o.width / Math.max(1, o.height) : item.aspect, ax, ay);
    if (warp && o.scene) {
      if (p.uScene === undefined) { p.uScene = loc(p, 'uScene'); p.uViewport = loc(p, 'uViewport'); }
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, o.scene);
      gl.uniform1i(p.uScene, 0);
      gl.uniform2f(p.uViewport!, o.width, o.height);
    }
    gl.bindVertexArray(quadVao);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    markDrawn(p);
    calls += 1;
  };

  const drawText = (item: TextItem, frame: Frame, o: DrawOptions): void => {
    const tex = textTexture(item);
    const p = compile({ kind: 'text', blend: item.blend });
    if (!tex || !p) return;
    useProgram(p, frame, o, item.art);
    if (!useExtras(p, item, o, false)) return;
    if (p.uPos === undefined) {
      p.uPos = loc(p, 'uPos'); p.uU = loc(p, 'uU'); p.uV = loc(p, 'uV');
      p.uTint = loc(p, 'uTint'); p.uTex = loc(p, 'uTex');
    }
    const k = tex.aspect * 1.3;
    gl.uniform4f(p.uPos, item.pos[0], item.pos[1], item.pos[2], 0);
    gl.uniform3f(p.uU!, item.u[0] * k, item.u[1] * k, item.u[2] * k);
    gl.uniform3f(p.uV!, item.v[0] * 1.3, item.v[1] * 1.3, item.v[2] * 1.3);
    gl.uniform4f(p.uTint!, item.rgba[0], item.rgba[1], item.rgba[2], item.rgba[3]);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex.texture);
    gl.uniform1i(p.uTex!, 0);
    gl.bindVertexArray(quadVao);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    markDrawn(p);
    calls += 1;
  };

  /**
   * The first draw of one warmed program: a draw of nothing, in the state this draw() has set, so the driver does now
   * what it leaves for a program's first draw and no play has to wait for it. The program has never been used, so
   * every uniform of it is still zero, its matrix included: each corner lands on the same point and no pixel is
   * touched. `marks`, `verts`: how much of the frame's own data the two buffers hold.
   */
  const prime = (marks: number, verts: number): void => {
    let next = unprimed.shift();
    while (next && next.program.drawn) next = unprimed.shift();
    if (!next) return;
    const { use, program: p } = next;
    p.drawn = true;
    gl.useProgram(p.program);
    const warp = use.kind === 'shape' && use.shape?.warp === true;
    const blend = warp ? 0 : use.blend === 'multiply' ? 1 : use.blend === 'screen' ? 2 : 0;
    if (blend === 1) gl.blendFuncSeparate(gl.DST_COLOR, gl.ZERO, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    else if (blend === 2) gl.blendFuncSeparate(gl.ONE_MINUS_DST_COLOR, gl.ONE, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (use.kind === 'field') {
      gl.bindVertexArray(quadVao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, 1);
    } else if (use.kind === 'marks') {
      gl.bindVertexArray(marksVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, marksBuffer);
      // The buffer has to hold one mark for the draw to be allowed; an empty frame left it without.
      if (marks < 1) gl.bufferData(gl.ARRAY_BUFFER, zeros, gl.DYNAMIC_DRAW, 0, MARK_FLOATS);
      if (lastMarksFirst !== 0) {
        for (let i = 0; i < 5; i += 1) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, MARK_FLOATS * 4, i * 16);
        lastMarksFirst = 0;
      }
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, 1);
    } else if (use.kind === 'mesh') {
      (meshes ??= meshBuffers(gl)).prime();
    } else if (use.kind === 'ribbon') {
      gl.bindVertexArray(ribbonVao);
      if (verts < 3) {
        gl.bindBuffer(gl.ARRAY_BUFFER, ribbonBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, zeros.subarray(0, 3 * RIBBON_FLOATS), gl.DYNAMIC_DRAW);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    } else {
      // The first text a page draws also pays for the browser's first copy of a 2D canvas into a texture, and for the
      // font: make one text now, as drawText does, so that cost is not left to the first real one either.
      if (use.kind === 'text' && use.font && typeof document === 'object') {
        textTexture({ kind: 'text', text: '0', ...use.font, pos: [0, 0, 0], u: [1, 0, 0], v: [0, 1, 0], rgba: [1, 1, 1, 1] });
      }
      gl.bindVertexArray(quadVao);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    if (blend !== 0) gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  };

  // ---------------------------------------------------------------- the light path (DrawOptions.hdr)

  /** The light path's programs and targets. undefined: not asked for yet. null: this context cannot have it. */
  let light: LightPass | null | undefined;
  let lit = false;
  interface PendingLight { program: WebGLProgram | null; v: WebGLShader | null; f: WebGLShader | null }
  let pendingLight: PendingLight[] | null = null;
  let lightWarmPromise: Promise<boolean> | null = null;

  const beginLightProgram = (fs: string): PendingLight => {
    const make = (type: number, source: string): WebGLShader | null => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return shader;
    };
    const v = make(gl.VERTEX_SHADER, LIGHT_VERTEX);
    const f = make(gl.FRAGMENT_SHADER, fs);
    const program = v && f ? gl.createProgram() : null;
    if (program && v && f) {
      gl.attachShader(program, v);
      gl.attachShader(program, f);
      gl.linkProgram(program);
    }
    return { program, v, f };
  };

  const finishLightProgram = (p: PendingLight): LightProgram | null => {
    const ok = p.program !== null && (gl.getProgramParameter(p.program, gl.LINK_STATUS) as boolean);
    if (p.program && !ok && !gl.isContextLost()) {
      console.warn(`OpenVFX: the light path is off, one of its programs did not build:\n${(p.f && gl.getShaderInfoLog(p.f)) || gl.getProgramInfoLog(p.program) || ''}`);
    }
    if (p.v) gl.deleteShader(p.v);
    if (p.f) gl.deleteShader(p.f);
    if (!p.program || !ok) {
      if (p.program) gl.deleteProgram(p.program);
      return null;
    }
    return {
      program: p.program, tex: gl.getUniformLocation(p.program, 'uTex'), texel: gl.getUniformLocation(p.program, 'uTexel'),
      k: gl.getUniformLocation(p.program, 'uK'), bloom: gl.getUniformLocation(p.program, 'uBloom'),
    };
  };

  const canFloatTarget = (): boolean =>
    !gl.isContextLost() && (!!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float'));

  const finalizeLight = (items: PendingLight[]): LightPass | null => {
    pendingLight = null;
    const built = items.map(finishLightProgram);
    const [bright, down, up, out] = built;
    if (!bright || !down || !up || !out) {
      for (const p of built) if (p) gl.deleteProgram(p.program);
      return gl.isContextLost() ? null : (light = null);
    }
    return (light = { bright, down, up, out, vao: gl.createVertexArray(), layer: null, chain: [], drawn: false });
  };

  /** The light path, built the first time it is asked for. No binding is touched. */
  const lightOf = (): LightPass | null => {
    if (light !== undefined) return light;
    // A lost context can build nothing, and is not the reason to give the light path up for good.
    if (gl.isContextLost()) return null;
    if (pendingLight) return finalizeLight(pendingLight);
    // WebGL2 can sample a half-float texture but draws into one only with one of these.
    if (!canFloatTarget()) return (light = null);
    return finalizeLight([
      beginLightProgram(LIGHT_FRAGMENTS.bright),
      beginLightProgram(LIGHT_FRAGMENTS.down),
      beginLightProgram(LIGHT_FRAGMENTS.up),
      beginLightProgram(LIGHT_FRAGMENTS.out),
    ]);
  };

  /** Build the light path's four programs asynchronously so mounting with hdr > 0 never blocks the main thread. */
  const warmHdr = (): Promise<boolean> => {
    if (disposed) return Promise.resolve(false);
    if (light !== undefined) return Promise.resolve(light !== null);
    if (lightWarmPromise) return lightWarmPromise;
    lightWarmPromise = new Promise<boolean>((resolve) => {
      const done = (ok: boolean): void => {
        lightWarmPromise = null;
        resolve(ok);
      };
      setTimeout(() => {
        if (disposed || gl.isContextLost()) { done(false); return; }
        if (light !== undefined) { done(light !== null); return; }
        if (!canFloatTarget()) { light = null; done(false); return; }
        pendingLight ??= [
          beginLightProgram(LIGHT_FRAGMENTS.bright),
          beginLightProgram(LIGHT_FRAGMENTS.down),
          beginLightProgram(LIGHT_FRAGMENTS.up),
          beginLightProgram(LIGHT_FRAGMENTS.out),
        ];
        const poll = (): void => {
          if (disposed || gl.isContextLost()) { done(false); return; }
          if (light !== undefined) { done(light !== null); return; }
          if (!pendingLight) { done(false); return; }
          if (parallel && pendingLight.some((p) => p.program && !gl.getProgramParameter(p.program, COMPLETION_STATUS))) {
            setTimeout(poll, WARM_POLL);
            return;
          }
          done(finalizeLight(pendingLight) !== null);
        };
        setTimeout(poll, parallel ? WARM_POLL : 0);
      }, 0);
    });
    return lightWarmPromise;
  };

  const freeTargets = (l: LightPass): void => {
    for (const t of l.layer ? [l.layer, ...l.chain] : l.chain) {
      gl.deleteFramebuffer(t.fbo);
      gl.deleteTexture(t.texture);
    }
    l.layer = null;
    l.chain.length = 0;
  };

  /** A half-float target. It leaves its texture bound on the active unit and itself as the framebuffer. */
  const lightTarget = (width: number, height: number): LightTarget | null => {
    const texture = gl.createTexture();
    const fbo = gl.createFramebuffer();
    if (texture && fbo) {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) return { fbo, texture, width, height };
    }
    if (texture) gl.deleteTexture(texture);
    if (fbo) gl.deleteFramebuffer(fbo);
    return null;
  };

  /**
   * The targets for a picture of this size: the layer the light is drawn into, and the bloom's, each half the one
   * before. Kept until the size changes. False when one cannot be made; the frame is then drawn the usual way, and
   * unless the context was lost the light path is given up, so that it is not tried again every frame.
   */
  const fitTargets = (l: LightPass, width: number, height: number): boolean => {
    if (l.layer && l.layer.width === width && l.layer.height === height) return true;
    freeTargets(l);
    l.layer = lightTarget(width, height);
    for (let i = 0, w = width, h = height; l.layer && i < LIGHT_LEVELS; i += 1) {
      w = Math.max(1, w >> 1);
      h = Math.max(1, h >> 1);
      const t = lightTarget(w, h);
      if (!t) {
        freeTargets(l);
        break;
      }
      l.chain.push(t);
      if (Math.min(w, h) <= 2) break;
    }
    if (l.layer) return true;
    if (!gl.isContextLost()) {
      console.warn('OpenVFX: the light path is off, this context would not draw to a half-float target.');
      disposeLight();
      light = null;
    }
    return false;
  };

  const disposeLight = (): void => {
    if (!light) return;
    freeTargets(light);
    for (const p of [light.bright, light.down, light.up, light.out]) gl.deleteProgram(p.program);
    gl.deleteVertexArray(light.vao);
  };

  /** True when a frame holds something the light path lights: a mark, a ribbon or a shape of its own size, in the usual blend. */
  const hasLight = (frame: Frame): boolean => {
    for (const item of frame.items) {
      if (blendOf(item) !== 0 || item.kind === 'text') continue;
      if (item.kind !== 'shape' || (!item.screen && item.def.warp !== true)) return true;
    }
    return false;
  };

  /**
   * What follows the light pass: the bright part of the layer goes down the chain of smaller targets and back up,
   * each level added to the one above (a wide soft light under a tight bright one), and the layer with that bloom is
   * screened over the picture in `to`, whose alpha is left alone: on a see-through canvas the light is then added to
   * the page under it, as an item's light share always was.
   */
  const bloom = (l: LightPass, layer: LightTarget, o: DrawOptions, amount: number, to: { draw: WebGLFramebuffer | null; read: WebGLFramebuffer | null; viewport: Int32Array }): void => {
    const run = (p: LightProgram, target: LightTarget, from: LightTarget, k0: number, k1: number): void => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
      gl.viewport(0, 0, target.width, target.height);
      gl.useProgram(p.program);
      gl.bindTexture(gl.TEXTURE_2D, from.texture);
      gl.uniform1i(p.tex, 0);
      gl.uniform2f(p.texel, 1 / from.width, 1 / from.height);
      gl.uniform4f(p.k, k0, k1, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      calls += 1;
    };
    const chain = l.chain;
    const first = chain[0];
    gl.bindVertexArray(l.vao);
    gl.activeTexture(gl.TEXTURE0);
    gl.disable(gl.BLEND);
    if (first) {
      run(l.bright, first, layer, LIGHT_THRESHOLD, LIGHT_KNEE);
      for (let i = 1; i < chain.length; i += 1) {
        const a = chain[i - 1];
        const b = chain[i];
        if (a && b) run(l.down, b, a, 0, 0);
      }
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      for (let i = chain.length - 1; i > 0; i -= 1) {
        const a = chain[i];
        const b = chain[i - 1];
        if (a && b) run(l.up, b, a, 0.85, 0);
      }
    }
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.draw);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, to.read);
    gl.viewport(to.viewport[0] ?? 0, to.viewport[1] ?? 0, to.viewport[2] ?? o.width, to.viewport[3] ?? o.height);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE_MINUS_DST_COLOR, gl.ONE, gl.ZERO, gl.ONE);
    gl.useProgram(l.out.program);
    if (savedUnit1 === undefined && o.isolate) {
      gl.activeTexture(gl.TEXTURE1);
      savedUnit1 = gl.getParameter(gl.TEXTURE_BINDING_2D) as WebGLTexture | null;
      savedUnit1Sampler = gl.getParameter(gl.SAMPLER_BINDING) as WebGLSampler | null;
      gl.bindSampler(1, null);
    }
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, first ? first.texture : layer.texture);
    gl.uniform1i(l.out.bloom, 1);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, layer.texture);
    gl.uniform1i(l.out.tex, 0);
    gl.uniform2f(l.out.texel, 1 / layer.width, 1 / layer.height);
    gl.uniform4f(l.out.k, first ? LIGHT_BLOOM * amount : 0, LIGHT_SHOULDER, 1, LIGHT_UNDER);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    calls += 1;
    // Neither target may stay bound where a later draw into it could read it.
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE0);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    blendNow = 0;
  };

  const draw = (frame: Frame, o: DrawOptions): void => {
    calls = 0;
    lit = false;
    if (disposed || gl.isContextLost()) return;
    pass += 1;
    // The light path's own programs, built ahead (prepareHdr), take their first draw in the next draw of any frame.
    const unlit = light !== undefined && light !== null && !light.drawn;
    if (frame.items.length === 0 && unprimed.length === 0 && !unlit) return;
    const saved = o.isolate
      ? {
          program: gl.getParameter(gl.CURRENT_PROGRAM) as WebGLProgram | null,
          vao: gl.getParameter(gl.VERTEX_ARRAY_BINDING) as WebGLVertexArrayObject | null,
          buffer: gl.getParameter(gl.ARRAY_BUFFER_BINDING) as WebGLBuffer | null,
          unit: gl.getParameter(gl.ACTIVE_TEXTURE) as number,
          blend: gl.isEnabled(gl.BLEND),
          depth: gl.isEnabled(gl.DEPTH_TEST),
          cull: gl.isEnabled(gl.CULL_FACE),
          scissor: gl.isEnabled(gl.SCISSOR_TEST),
          src: gl.getParameter(gl.BLEND_SRC_RGB) as number, dst: gl.getParameter(gl.BLEND_DST_RGB) as number,
          srcA: gl.getParameter(gl.BLEND_SRC_ALPHA) as number, dstA: gl.getParameter(gl.BLEND_DST_ALPHA) as number,
        }
      : null;
    let savedTexture: WebGLTexture | null = null;
    let savedTextureSampler: WebGLSampler | null = null;
    gl.activeTexture(gl.TEXTURE0);
    if (saved) {
      savedTexture = gl.getParameter(gl.TEXTURE_BINDING_2D) as WebGLTexture | null;
      savedTextureSampler = gl.getParameter(gl.SAMPLER_BINDING) as WebGLSampler | null;
      gl.bindSampler(0, null);
    }
    // The light path, decided before anything is drawn: the target this draw was given is where its light ends up.
    const amount = o.hdr !== undefined && o.hdr > 0 ? Math.min(2, o.hdr) : 0;
    const wanted = amount > 0 && hasLight(frame);
    let l = wanted || unlit ? lightOf() : null;
    let to: { draw: WebGLFramebuffer | null; read: WebGLFramebuffer | null; viewport: Int32Array } | null = null;
    if (l) {
      to = {
        draw: gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING) as WebGLFramebuffer | null,
        read: gl.getParameter(gl.READ_FRAMEBUFFER_BINDING) as WebGLFramebuffer | null,
        viewport: gl.getParameter(gl.VIEWPORT) as Int32Array,
      };
      gl.activeTexture(gl.TEXTURE0);
      if (!fitTargets(l, Math.max(1, Math.round(o.width)), Math.max(1, Math.round(o.height)))) l = null;
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.draw);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, to.read);
    }
    const layer = l ? l.layer : null;
    lit = wanted && layer !== null;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    blendNow = 0;
    savedUnit1 = savedSheetUnit = savedPath = undefined;
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.SCISSOR_TEST);
    if (frame.markCount > 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, marksBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, frame.marks, gl.DYNAMIC_DRAW, 0, frame.markCount * MARK_FLOATS);
    }
    if (frame.vertCount > 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, ribbonBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, frame.verts, gl.DYNAMIC_DRAW, 0, frame.vertCount * RIBBON_FLOATS);
    }
    // Lit, the items are drawn twice: here as always but without their light share, then that share alone below.
    drewUnprimed = false;
    lightPass = lit ? 1 : 0;
    lightGain = lit ? LIGHT_GAIN * amount : 0;
    drawItems(frame, o);
    if (l && layer && to) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, layer.fbo);
      gl.viewport(0, 0, layer.width, layer.height);
      gl.clearBufferfv(gl.COLOR, 0, NO_COLOUR);
      if (lit) {
        lightPass = 2;
        drawItems(frame, o);
      }
      bloom(l, layer, o, amount, to);
      l.drawn = true;
    }
    lightPass = 0;
    lightGain = 0;
    if (!drewUnprimed && unprimed.length > 0) prime(frame.markCount, frame.vertCount);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    if (saved) {
      if (savedSheetUnit !== undefined) {
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, savedSheetUnit);
        gl.bindSampler(2, savedSheetSampler);
        gl.activeTexture(gl.TEXTURE0);
      }
      if (savedPath !== undefined) {
        gl.activeTexture(gl.TEXTURE3);
        gl.bindTexture(gl.TEXTURE_2D, savedPath);
        gl.bindSampler(3, savedPathSampler);
        gl.activeTexture(gl.TEXTURE0);
      }
      if (savedUnit1 !== undefined) {
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, savedUnit1);
        gl.bindSampler(1, savedUnit1Sampler);
        gl.activeTexture(gl.TEXTURE0);
      }
      gl.useProgram(saved.program);
      gl.bindVertexArray(saved.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, saved.buffer);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, savedTexture);
      gl.bindSampler(0, savedTextureSampler);
      gl.activeTexture(saved.unit);
      gl.blendFuncSeparate(saved.src, saved.dst, saved.srcA, saved.dstA);
      if (!saved.blend) gl.disable(gl.BLEND);
      if (saved.depth) gl.enable(gl.DEPTH_TEST);
      if (saved.cull) gl.enable(gl.CULL_FACE);
      if (saved.scissor) gl.enable(gl.SCISSOR_TEST);
    }
  };

  /** Every item of the frame, in order, into the target bound now, in the pass `lightPass` says. */
  const drawItems = (frame: Frame, o: DrawOptions): void => {
    for (const packet of frame.items) {
      const item = packet.kind === 'volume' && packet.sheet ? packet.sheet : packet;
      // A multiply or a screen blend works on the picture under it: it is no light, and it hides none.
      if (lightPass === 2 && blendOf(item) !== 0) continue;
      if (item.kind === 'marks' || item.kind === 'field') {
        const spatial = item.kind === 'field' && !!item.data[90];
        const p = compile({ kind: item.kind, blend: item.blend, spatial });
        if (!p) continue;
        // Picture marks: their item's picture on unit 0. One still loading draws nothing until it has loaded.
        const picture = item.tex ? pictureTexture(item.tex) : null;
        if (item.tex && !picture) continue;
        useProgram(p, frame, o, item.art);
        if (!useExtras(p, item, o, false)) continue;
        if (item.tex && picture) {
          if (p.uTexUv === undefined) {
            p.uTexUv = loc(p, 'uTexUv'); p.uSheet = loc(p, 'uSheet[0]'); p.uSixWay = loc(p, 'uSixWay');
          }
          const panel = sheetUniforms(sheet, item.tex, frame.lights, frame);
          if (panel) {
            gl.activeTexture(gl.TEXTURE2);
            if (o.isolate && savedSheetUnit === undefined) {
              savedSheetUnit = gl.getParameter(gl.TEXTURE_BINDING_2D);
              savedSheetSampler = gl.getParameter(gl.SAMPLER_BINDING);
              gl.bindSampler(2, null);
            }
            const six = pictureTexture(panel);
            if (six) {
              gl.bindTexture(gl.TEXTURE_2D, six.texture);
              gl.uniform1i(p.uSixWay!, 2);
              sheet[3] = 2;
            } else sheetUniforms(sheet, item.tex, frame.lights, NO_PANEL);
          }
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, picture.texture);
          pictureUv(item.tex, picture.size, uvValues);
          gl.uniform4f(p.uTexUv, uvValues[0]!, uvValues[1]!, uvValues[2]!, uvValues[3]!);
          gl.uniform4fv(p.uSheet!, sheet);
        }
        if (item.kind === 'field') {
          if (p.uField === undefined) { p.uField = loc(p, 'uField[0]'); p.uPath = loc(p, 'uPath'); }
          if (spatial) {
            if (item.path) bindPath(item.path, o.isolate);
            gl.uniform1i(p.uPath!, item.path ? 3 : 0);
          }
          gl.uniform4fv(p.uField, item.data);
          gl.bindVertexArray(quadVao);
          gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, item.count);
          if (item.path) gl.uniform1i(p.uPath!, 0);
          if (item.tex && sheet[3] === 2) gl.uniform1i(p.uSixWay!, 0);
          markDrawn(p);
          calls += 1;
          continue;
        }
        gl.bindVertexArray(marksVao);
        if (item.first !== lastMarksFirst) {
          gl.bindBuffer(gl.ARRAY_BUFFER, marksBuffer);
          const stride = MARK_FLOATS * 4;
          const base = item.first * stride;
          for (let i = 0; i < 5; i += 1) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, stride, base + i * 16);
          lastMarksFirst = item.first;
        }
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, item.count);
        // A host may render into the image it keeps on unit 2 on the next draw.
        if (item.tex && sheet[3] === 2) gl.uniform1i(p.uSixWay!, 0);
        markDrawn(p);
        calls += 1;
      } else if (item.kind === 'ribbon') {
        const p = compile({ kind: 'ribbon', blend: item.blend });
        if (!p) continue;
        useProgram(p, frame, o, item.art);
        if (!useExtras(p, item, o, false)) continue;
        gl.bindVertexArray(ribbonVao);
        gl.drawArrays(gl.TRIANGLES, item.first, item.count);
        markDrawn(p);
        calls += 1;
      } else if (item.kind === 'mesh') {
        if (item.silhouette && item.fallback) {
          drawShape({ ...item.fallback, art: item.art, clip: item.clip, blend: item.blend }, frame, o);
          continue;
        }
        const p = compile({ kind: 'mesh', blend: item.blend });
        if (!p) continue;
        useProgram(p, frame, o, item.art);
        if (!useExtras(p, item, o, false)) continue;
        if (p.uMesh === undefined) p.uMesh = loc(p, 'uMesh[0]');
        (meshes ??= meshBuffers(gl)).draw(frame, item, p.uMesh);
        markDrawn(p);
        calls += 1;
      } else if (item.kind === 'volume') drawShape(item.fallback, frame, o);
      else if (item.kind === 'shape') drawShape(item, frame, o);
      else drawText(item, frame, o);
    }
    if (blendNow !== 0) {
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      blendNow = 0;
    }
  };

  return {
    draw,
    warm,
    prepareHdr: () => !disposed && lightOf() !== null,
    warmHdr,
    get programs() {
      let n = light ? LIGHT_PROGRAMS : 0;
      for (const p of programs.values()) if (p) n += 1;
      return n;
    },
    get unprimed() {
      let n = light && !light.drawn ? LIGHT_PROGRAMS : 0;
      for (const u of unprimed) if (!u.program.drawn) n += 1;
      return n;
    },
    get calls() { return calls; },
    get lit() { return lit; },
    dispose() {
      if (disposed) return;
      disposed = true;
      unprimed.length = 0;
      if (pendingLight) {
        for (const p of pendingLight) {
          if (p.v) gl.deleteShader(p.v);
          if (p.f) gl.deleteShader(p.f);
          if (p.program) gl.deleteProgram(p.program);
        }
        pendingLight = null;
      }
      disposeLight();
      light = null;
      if (textCanvas) { textCanvas.width = 0; textCanvas.height = 0; textCanvas = null; textCtx = null; }
      for (const p of pending.values()) {
        if (p.v) gl.deleteShader(p.v);
        if (p.f) gl.deleteShader(p.f);
        if (p.program) gl.deleteProgram(p.program);
      }
      pending.clear();
      for (const p of programs.values()) if (p) gl.deleteProgram(p.program);
      for (const t of texts.values()) gl.deleteTexture(t.texture);
      for (const texture of paths.values()) gl.deleteTexture(texture);
      paths.clear();
      for (const t of pictures.values()) gl.deleteTexture(t.texture);
      pictures.clear();
      programs.clear();
      texts.clear();
      meshes?.dispose();
      gl.deleteBuffer(marksBuffer);
      gl.deleteBuffer(ribbonBuffer);
      gl.deleteVertexArray(marksVao);
      gl.deleteVertexArray(ribbonVao);
      gl.deleteVertexArray(quadVao);
    },
  };
}

export interface SceneTexture {
  /** Copy a canvas, image or video frame into the texture and return it, ready for DrawOptions.scene. */
  upload(source: TexImageSource): WebGLTexture | null;
  /** Pre-allocate texture storage at (width, height) on an idle frame so the first warp/relight uses texSubImage2D. */
  reserve?(width: number, height: number): void;
  dispose(): void;
}

/** A texture that holds the host's picture. Upload only on frames that use the scene: it copies the picture. */
export function createSceneTexture(gl: WebGL2RenderingContext, owned = false): SceneTexture {
  let texture: WebGLTexture | null = null;
  let texW = 0;
  let texH = 0;
  return {
    upload(source) {
      let fresh = false;
      if (!texture) {
        texture = gl.createTexture();
        if (!texture) return null;
        fresh = true;
      }
      const size = pictureSize(source);
      const sameSize = !fresh && size !== null && size[0] === texW && size[1] === texH;
      const doUpload = (): void => {
        if (sameSize) {
          gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);
        } else {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
          texW = size ? size[0] : 0;
          texH = size ? size[1] : 0;
        }
      };
      if (owned) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        if (fresh) {
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        }
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
        try {
          doUpload();
        } finally {
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        }
        return texture;
      }
      const unit = gl.getParameter(gl.ACTIVE_TEXTURE) as number;
      gl.activeTexture(gl.TEXTURE0);
      const bound = gl.getParameter(gl.TEXTURE_BINDING_2D) as WebGLTexture | null;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      try {
        if (fresh) {
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        }
        withUnpack(gl, { flip: true, premul: true }, doUpload);
      } finally {
        gl.bindTexture(gl.TEXTURE_2D, bound);
        gl.activeTexture(unit);
      }
      return texture;
    },
    reserve(width, height) {
      if (!(width > 0 && height > 0) || gl.isContextLost()) return;
      if (texture && texW === width && texH === height) return;
      let fresh = false;
      if (!texture) {
        texture = gl.createTexture();
        if (!texture) return;
        fresh = true;
      }
      const unit = owned ? gl.TEXTURE0 : (gl.getParameter(gl.ACTIVE_TEXTURE) as number);
      gl.activeTexture(gl.TEXTURE0);
      const bound = owned ? null : (gl.getParameter(gl.TEXTURE_BINDING_2D) as WebGLTexture | null);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      try {
        if (fresh) {
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        }
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        texW = width;
        texH = height;
      } finally {
        if (!owned) {
          gl.bindTexture(gl.TEXTURE_2D, bound);
          gl.activeTexture(unit);
        }
      }
    },
    dispose() {
      if (texture) gl.deleteTexture(texture);
      texture = null;
      texW = 0;
      texH = 0;
    },
  };
}

/** True when a frame holds a warp, so the host has to hand over its picture this frame. */
export function hasWarp(frame: Frame): boolean {
  for (const item of frame.items) if (item.kind === 'shape' && item.def.warp === true) return true;
  return false;
}

/** Matrix for a flat host whose space is `width` x `height` host pixels with the origin at the top left, y down. */
export function ortho2d(width: number, height: number, yDown = true, out = new Float32Array(16)): Float32Array {
  out.fill(0);
  out[0] = 2 / width;
  out[5] = yDown ? -2 / height : 2 / height;
  out[10] = -1;
  out[12] = -1;
  out[13] = yDown ? 1 : -1;
  out[15] = 1;
  return out;
}
