// Shrink a scene texture on the GPU. Keep the last complete snapshot while its replacement is in flight.
import { pictureSize } from '../../core/glsl.ts';
import type { BackdropProbe } from '../../core/backdrop.ts';
import { withUnpack } from '../../render/gl2/renderer.ts';
import type { Clock } from './backdrop-probe.ts';
import { HEIGHT, WIDTH, SceneProbe, Snapshot, inView, pixelsProbe, unavailable } from './backdrop-probe.ts';

export function textureProbe(gl: WebGL2RenderingContext) {
  let src: WebGLFramebuffer | null = null;
  const levels = new Map<number, { fb: WebGLFramebuffer; color: WebGLRenderbuffer }>();
  function level(scale: number): WebGLFramebuffer | null {
    const existing = levels.get(scale);
    if (existing) return existing.fb;
    const fb = gl.createFramebuffer();
    const color = gl.createRenderbuffer();
    if (!fb || !color) {
      gl.deleteFramebuffer(fb);
      gl.deleteRenderbuffer(color);
      return null;
    }
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb);
    gl.bindRenderbuffer(gl.RENDERBUFFER, color);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, WIDTH * scale, HEIGHT * scale);
    gl.framebufferRenderbuffer(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color);
    if (gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      gl.deleteFramebuffer(fb);
      gl.deleteRenderbuffer(color);
      return null;
    }
    levels.set(scale, { fb, color });
    return fb;
  }
  const snapshot = new Snapshot();
  let bytes: Uint8Array<ArrayBuffer> | undefined;
  let pbo: WebGLBuffer | null = null;
  let pending: { fence: WebGLSync; probe: BackdropProbe } | undefined;
  let syncOnly = false;

  function cancel() {
    if (pending) gl.deleteSync(pending.fence);
    pending = undefined;
  }

  // Called only when an automatic play asks. Never wait for the GPU; in particular, several draws in one
  // browser task cannot observe a signalled WebGL fence. Don't ask the stage for another scene while busy.
  function cached(clock: Clock): BackdropProbe | undefined {
    if (snapshot.cold(clock)) cancel();
    if (pending && bytes) {
      const status = gl.clientWaitSync(pending.fence, 0, 0);
      if (status === gl.TIMEOUT_EXPIRED) return snapshot.current;
      if (status === gl.WAIT_FAILED) syncOnly = true;
      else {
        const pack = gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING);
        try {
          gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo);
          gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, bytes);
          snapshot.current = pending.probe;
        } finally {
          gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack);
        }
      }
      cancel();
    }
    return snapshot.due(clock) ? undefined : snapshot.current;
  }

  function read(scene: WebGLTexture | null, width: number, height: number, view?: Float32Array, defer = false): BackdropProbe {
    if (!scene || width <= 0 || height <= 0 || gl.isContextLost()) return unavailable;
    const read = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
    const draw = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
    const buffer = gl.getParameter(gl.RENDERBUFFER_BINDING);
    const scissor = gl.isEnabled(gl.SCISSOR_TEST);
    // A stage can leave a pack buffer or a subrectangle bound. readPixels into a typed array needs neither.
    // Each row is 256 bytes, already aligned for every legal PACK_ALIGNMENT.
    const pack = gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING);
    const stride = gl.getParameter(gl.PACK_ROW_LENGTH);
    const rows = gl.getParameter(gl.PACK_SKIP_ROWS);
    const pixels = gl.getParameter(gl.PACK_SKIP_PIXELS);
    try {
      src ??= gl.createFramebuffer();
      if (!src) return unavailable;
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, src);
      gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, scene, 0);
      if (gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return unavailable;
      if (scissor) gl.disable(gl.SCISSOR_TEST);
      // Each 2:1 linear blit averages a 2x2 box. Cap the pyramid at 512x320 even for a 4K source.
      // Canvas sources already arrive as an RGBA8 thumbnail. Read it directly, without another blit.
      let scale = scene === thumbnail ? 0 : 1;
      while (scale && scale < 8 && width >= 2 * scale * WIDTH && height >= 2 * scale * HEIGHT) scale *= 2;
      for (; scale >= 1; scale /= 2) {
        const dst = level(scale);
        if (!dst) return unavailable;
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, dst);
        gl.blitFramebuffer(0, 0, width, height, 0, 0, WIDTH * scale, HEIGHT * scale, gl.COLOR_BUFFER_BIT, gl.LINEAR);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, dst);
        width = WIDTH * scale;
        height = HEIGHT * scale;
      }
      bytes ??= new Uint8Array(WIDTH * HEIGHT * 4);
      if (stride) gl.pixelStorei(gl.PACK_ROW_LENGTH, 0);
      if (rows) gl.pixelStorei(gl.PACK_SKIP_ROWS, 0);
      if (pixels) gl.pixelStorei(gl.PACK_SKIP_PIXELS, 0);
      const pixelsAt = pixelsProbe(bytes, WIDTH, HEIGHT, true);
      const probe: BackdropProbe = view ? inView(pixelsAt, view, true) : (x, y, rx, ry) => pixelsAt(x, 1 - y, rx, ry);
      if (defer && !syncOnly && typeof gl.fenceSync === 'function'
        && typeof gl.clientWaitSync === 'function' && typeof gl.getBufferSubData === 'function') {
        const allocate = !pbo;
        pbo ??= gl.createBuffer();
        if (pbo) {
          gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo);
          if (allocate) gl.bufferData(gl.PIXEL_PACK_BUFFER, bytes.byteLength, gl.STREAM_READ);
          gl.readPixels(0, 0, WIDTH, HEIGHT, gl.RGBA, gl.UNSIGNED_BYTE, 0);
          const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          if (fence) {
            cancel();
            pending = { fence, probe };
            gl.flush();
            return snapshot.current;
          }
          // A failed fence still leaves a valid transfer. Finish it once, then use the synchronous path.
          syncOnly = true;
          gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, bytes);
          return probe;
        }
      }
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      gl.readPixels(0, 0, WIDTH, HEIGHT, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
      return probe;
    } finally {
      // Do not keep a stage-owned texture alive, including on an incomplete framebuffer or a failed read.
      if (src) {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, src);
        gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0);
      }
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack);
      if (stride) gl.pixelStorei(gl.PACK_ROW_LENGTH, stride);
      if (rows) gl.pixelStorei(gl.PACK_SKIP_ROWS, rows);
      if (pixels) gl.pixelStorei(gl.PACK_SKIP_PIXELS, pixels);
      if (scissor) gl.enable(gl.SCISSOR_TEST);
      gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, read);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, draw);
    }
  }

  // Canvas-backed hosts can share an already uploaded background. Otherwise transfer only a thumbnail,
  // not a second full-size scene. The CPU fallback also handles ImageData and unreadable sources.
  const cpu = new SceneProbe();
  let thumbnail: WebGLTexture | null = null;
  function picture(source: TexImageSource | null, defer: boolean): BackdropProbe {
    if (!source || gl.isContextLost()) return unavailable;
    if (typeof ImageData !== 'undefined' && source instanceof ImageData) return cpu.read(source);
    const small = cpu.shrink(source as CanvasImageSource);
    if (!small) return unavailable;
    thumbnail ??= gl.createTexture();
    if (!thumbnail) return cpu.read(source);
    const bound = gl.getParameter(gl.TEXTURE_BINDING_2D);
    try {
      gl.bindTexture(gl.TEXTURE_2D, thumbnail);
      withUnpack(gl, { flip: true, premul: true }, () => {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, small.canvas);
      });
    } catch {
      // A tainted canvas cannot be uploaded or reused for the next frame.
      cpu.reset();
      return unavailable;
    } finally {
      gl.bindTexture(gl.TEXTURE_2D, bound);
    }
    return read(thumbnail, WIDTH, HEIGHT, undefined, defer);
  }

  return {
    read,
    cached,
    sample(clock: Clock, source: TexImageSource | (() => TexImageSource | null), texture?: WebGLTexture | null): BackdropProbe {
      const cachedProbe = cached(clock);
      if (cachedProbe) return cachedProbe;
      const defer = !snapshot.cold(clock);
      return snapshot.sample(clock, () => {
        const image = typeof source === 'function' ? source() : source;
        const size = texture && pictureSize(image);
        return size ? read(texture, size[0], size[1], undefined, defer) : picture(image, defer);
      });
    },
    stage(clock: Clock, draw: { scene: WebGLTexture | null; width: number; height: number; viewProj: Float32Array }) {
      const defer = !snapshot.cold(clock);
      return snapshot.sample(clock, () => read(draw.scene, draw.width, draw.height, draw.viewProj, defer));
    },
    dispose() {
      cancel();
      if (pbo) { gl.deleteBuffer(pbo); pbo = null; }
      if (thumbnail) { gl.deleteTexture(thumbnail); thumbnail = null; }
      if (src) { gl.deleteFramebuffer(src); src = null; }
      for (const { fb, color } of levels.values()) {
        gl.deleteFramebuffer(fb);
        gl.deleteRenderbuffer(color);
      }
      levels.clear();
      cpu.reset();
    },
  };
}
