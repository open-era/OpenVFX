// Shared browser canvas, ResizeObserver and WebGL2 context helpers for hosts.

/** Acquire a WebGL2 context with OpenVFX's standard premultiplied-alpha settings, or throw. */
export function acquireWebgl2(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  preserveDrawingBuffer: boolean,
): WebGL2RenderingContext {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    preserveDrawingBuffer,
  }) as WebGL2RenderingContext | null;
  if (!gl) throw new Error('OpenVFX needs WebGL2, which this browser or device does not provide.');
  return gl;
}

/** Release a private WebGL2 context owned by a host so browser context slots are freed immediately. */
export function releaseWebgl2(gl: WebGL2RenderingContext): void {
  if (!gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext();
}

/**
 * Copy a rectangle from `source` onto a 2D context while preserving its transform, composite mode,
 * opacity, filter and shadow state.
 */
export function blitCanvas2d(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  source: CanvasImageSource,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  dx = sx,
  dy = sy,
  dw = sw,
  dh = sh,
): void {
  ctx.save();
  try {
    if (typeof ctx.resetTransform === 'function') ctx.resetTransform();
    else ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    if ('filter' in ctx) ctx.filter = 'none';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    ctx.shadowColor = 'rgba(0, 0, 0, 0)';
    ctx.drawImage(source, sx, sy, sw, sh, dx, dy, dw, dh);
  } finally {
    ctx.restore();
  }
}

export interface CanvasSizeTarget {
  width: number;
  height: number;
  clientWidth?: number;
  clientHeight?: number;
}

/**
 * Cache a canvas's CSS layout size via ResizeObserver to avoid per-frame forced layout reflows
 * from reading `clientWidth` / `clientHeight`. Invalidates automatically when backing dimensions change.
 */
export function createCssSizeCache(initial?: CanvasSizeTarget) {
  let current: CanvasSizeTarget | null = null;
  let cw = 0;
  let ch = 0;
  let bw = -1;
  let bh = -1;
  let valid = false;
  let disconnected = false;
  let observer: ResizeObserver | undefined;
  const out = { width: 0, height: 0 };

  function observe(target: CanvasSizeTarget): void {
    observer?.disconnect();
    observer = undefined;
    current = target;
    valid = false;
    bw = -1;
    bh = -1;
    if (typeof ResizeObserver === 'function' && typeof Element === 'function' && target instanceof Element) {
      observer = new ResizeObserver((entries) => {
        if (disconnected || current !== target) return;
        const rect = entries[entries.length - 1]?.contentRect;
        if (rect && rect.width > 0 && rect.height > 0) {
          cw = rect.width;
          ch = rect.height;
          bw = target.width;
          bh = target.height;
          valid = true;
        } else {
          valid = false;
        }
      });
      observer.observe(target);
    }
  }

  if (initial) observe(initial);

  return {
    read(target: CanvasSizeTarget): { readonly width: number; readonly height: number } {
      if (disconnected) {
        out.width = target.clientWidth ?? 0;
        out.height = target.clientHeight ?? 0;
        return out;
      }
      if (current !== target) observe(target);
      if (!valid || target.width !== bw || target.height !== bh) {
        bw = target.width;
        bh = target.height;
        cw = target.clientWidth ?? 0;
        ch = target.clientHeight ?? 0;
        valid = true;
      }
      out.width = cw;
      out.height = ch;
      return out;
    },
    disconnect(): void {
      disconnected = true;
      observer?.disconnect();
      observer = undefined;
      current = null;
      valid = false;
    },
  };
}
