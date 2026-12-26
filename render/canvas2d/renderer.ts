// Canvas 2D fallback for games where the bridge cannot acquire WebGL2. The player still owns timing,
// placement and styling. This renderer reads the same Frame as the shader renderers.
import { canvasCell } from '../../core/sheet-uniforms.ts';
import { meshGeometry } from '../../core/mesh-geometry.ts';
import { fieldMarks } from './field.ts';
import { Frame, PICTURE_MARK, reducedLights } from '../../core/frame.ts';
import type { ClipArea, DrawItem, LightItem, ShapeItem } from '../../core/frame.ts';
import { MARK_FLOATS, pictureSize, RIBBON_FLOATS } from '../../core/glsl.ts';
import { MARK_SHAPES } from '../../core/types.ts';
import type { Picture, ShapeDef, VfxOptions } from '../../core/types.ts';

type Ctx = CanvasRenderingContext2D;
const TAU = 2 * Math.PI;
const unit = (x: number) => Math.max(0, Math.min(1, x));
const paramKeysCache = new WeakMap<ShapeDef, readonly string[]>();
const paramKeys = (def: ShapeDef): readonly string[] => {
  let keys = paramKeysCache.get(def);
  if (!keys) {
    keys = Object.keys(def.params);
    paramKeysCache.set(def, keys);
  }
  return keys;
};
function colour(c: ArrayLike<number>, i = 0, alpha = 1): string {
  return `rgba(${Math.round(255 * c[i]!)},${Math.round(255 * c[i + 1]!)},${Math.round(255 * c[i + 2]!)},${unit(alpha)})`;
}
function rgba(r: number, g: number, b: number, alpha = 1): string {
  return `rgba(${Math.round(255 * r)},${Math.round(255 * g)},${Math.round(255 * b)},${unit(alpha)})`;
}
function context(canvas = document.createElement('canvas')): Ctx {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('OpenVFX could not create a Canvas 2D context.');
  return ctx;
}

function circle(ctx: Ctx, radius: number): void {
  if (!(radius > 0)) return;
  ctx.moveTo(radius, 0);
  ctx.arc(0, 0, radius, 0, TAU);
}

function spikes(ctx: Ctx, count: number, outer: number, inner: number, turn = 0): void {
  for (let i = 0; i < count * 2; i++) {
    const angle = turn + Math.PI * i / count;
    const r = i % 2 ? inner : outer;
    ctx.lineTo(r * Math.cos(angle), r * Math.sin(angle));
  }
}

function paint(ctx: Ctx, outline: number, ink: string): void {
  ctx.closePath();
  ctx.fill('evenodd');
  if (outline > 0) {
    ctx.strokeStyle = ink;
    ctx.lineJoin = 'round';
    ctx.lineWidth = outline;
    ctx.stroke();
  }
}

/** Marks are in a unit square, with the same right and up vectors the player supplied to WebGL. */
function mark(
  ctx: Ctx,
  m: Float32Array,
  i: number,
  ink: string,
  shade: typeof colour,
  gradients: Map<string, CanvasGradient> | null,
): void {
  const r = 0.86;
  const name = MARK_SHAPES[m[i + 3]!];
  ctx.beginPath();
  switch (name) {
    case 'glow': {
      let g: CanvasGradient | undefined;
      let key = '';
      if (gradients) {
        key = `g|${Math.round(255 * m[i + 12]!)}|${Math.round(255 * m[i + 13]!)}|${Math.round(255 * m[i + 14]!)}`;
        g = gradients.get(key);
      }
      if (!g) {
        g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        g.addColorStop(0, shade(m, i + 12));
        g.addColorStop(0.5, shade(m, i + 12, 0.25));
        g.addColorStop(1, shade(m, i + 12, 0));
        if (gradients) {
          if (gradients.size >= 64) gradients.delete(gradients.keys().next().value!);
          gradients.set(key, g);
        }
      }
      ctx.fillStyle = g;
      ctx.fillRect(-1, -1, 2, 2);
      return;
    }
    case 'ring':
      circle(ctx, r);
      circle(ctx, r * (1 - Math.max(0.04, unit(m[i + 11]!))));
      break;
    case 'square': ctx.rect(-0.72, -0.72, 1.44, 1.44); break;
    case 'diamond': spikes(ctx, 4, r, r / Math.SQRT2); break;
    case 'star': spikes(ctx, 4, r, 0.2); break;
    case 'triangle': ctx.moveTo(r, 0); ctx.lineTo(-0.56, 0.64); ctx.lineTo(-0.56, -0.64); break;
    case 'cross':
      ctx.rect(-r, -0.27, r * 2, 0.54);
      ctx.rect(-0.27, -r, 0.54, r * 2);
      ctx.fill();
      return;
    case 'petal':
      ctx.moveTo(-r, 0);
      ctx.quadraticCurveTo(0, r, r, 0);
      ctx.quadraticCurveTo(0, -r, -r, 0);
      break;
    case 'drop':
    case 'streak': {
      const h = name === 'drop' ? 0.5 : r;
      ctx.moveTo(-0.94, 0);
      ctx.quadraticCurveTo(-0.3, h * 0.25, 0.4, h);
      ctx.ellipse(0.4, 0, 0.5, h, 0, Math.PI / 2, -Math.PI / 2, true);
      ctx.quadraticCurveTo(-0.3, -h * 0.25, -0.94, 0);
      break;
    }
    case 'smoke':
    case 'disc': {
      const soft = unit(m[i + 7]!);
      if (soft > 0) {
        let g: CanvasGradient | undefined;
        let key = '';
        if (gradients) {
          key = `d|${Math.round(255 * m[i + 12]!)}|${Math.round(255 * m[i + 13]!)}|${Math.round(255 * m[i + 14]!)}|${Math.round(soft * 255)}`;
          g = gradients.get(key);
        }
        if (!g) {
          g = ctx.createRadialGradient(0, 0, r * (1 - soft), 0, 0, r);
          g.addColorStop(0, shade(m, i + 12));
          g.addColorStop(1, shade(m, i + 12, 0));
          if (gradients) {
            if (gradients.size >= 64) gradients.delete(gradients.keys().next().value!);
            gradients.set(key, g);
          }
        }
        ctx.fillStyle = g;
      }
      circle(ctx, r);
      break;
    }
  }
  paint(ctx, m[i + 17]!, ink);
}

/** For full-screen effects, draw only known layers. Keep transitions opaque at their scene-swap signal. */
function screen(ctx: Ctx, item: ShapeItem): boolean {
  const { width, height } = ctx.canvas;
  const { x, y } = item.anchor
    ? ctx.getTransform().transformPoint({ x: item.anchor[0], y: item.anchor[1] })
    : { x: width / 2, y: height / 2 };
  const keys = paramKeys(item.def);
  const p = (key: string) => item.p[keys.indexOf(key)] ?? 0;
  const reach = Math.hypot(Math.max(x, width - x), Math.max(y, height - y));
  ctx.resetTransform();
  ctx.fillStyle = colour(item.c);
  const wash = (amount: number) => {
    ctx.globalAlpha *= unit(amount);
    ctx.fillRect(0, 0, width, height);
    return amount > 0;
  };
  const outside = (cx: number, cy: number, radius: number) => {
    ctx.translate(cx, cy);
    ctx.beginPath();
    ctx.rect(-cx, -cy, width, height);
    circle(ctx, radius);
    ctx.fill('evenodd');
    return true;
  };
  // In the screen's own shape, so a wide view keeps a clear middle and its sides fall off instead of turning into
  // solid slabs: full colour only in the corners.
  const edge = (strength: number, radial = 1) => {
    const hw = width / 2;
    const hh = height / 2;
    const cx = x / hw - 1;
    const cy = y / hh - 1;
    ctx.setTransform(hw, 0, 0, hh, hw, hh);
    const g = ctx.createRadialGradient(cx, cy, 0.55, cx, cy, Math.SQRT2);
    g.addColorStop(0, colour(item.c, 0, 1 - radial));
    g.addColorStop(0.5, colour(item.c, 0, 1 - radial * 0.7));
    g.addColorStop(1, colour(item.c));
    ctx.fillStyle = g;
    ctx.globalAlpha *= unit(strength);
    ctx.fillRect(-1, -1, 2, 2);
    return strength > 0;
  };
  switch (item.def.name) {
    case 'cover':
    case 'fade-screen':
    case 'flash-wash': return wash(1);
    case 'iris':
    case 'iris-cover': return outside(x, y, reach * p('open'));
    case 'curtain-panels': {
      const panel = width * unit(1 - p('gap')) / 2;
      ctx.fillRect(0, 0, panel, height);
      ctx.fillRect(width - panel, 0, panel, height);
      return panel > 0;
    }
    case 'wipe-cover': {
      const progress = p('prog');
      ctx.fillRect(width * unit(progress - 1), 0, width * (1 - Math.abs(1 - progress)), height);
      return progress > 0 && progress < 2;
    }
    // Curtain and iris have simple paths. More elaborate transitions fade through the same colour and beat.
    case 'blinds-slats': return wash(p('close') - p('open'));
    case 'block-tiles': return wash(p('phase') < 0 ? 1 - p('prog') : p('prog'));
    case 'burn-char': return wash(p('burn') - p('crumble'));
    case 'clock-cover': return wash(p('phase') > 0 ? 1 - p('sweep') : p('sweep'));
    case 'ink-cover': return wash(p('spread') - p('recede'));
    case 'light-wash-veil': return wash(p('bloom'));
    case 'page-sheet': return wash(1 - p('prog'));
    case 'shatter-panes': return wash(p('cover') * (1 - p('prog')));
    case 'screen-tint': return edge(1, p('radial'));
    // Its layers stack, and its corner veins and rim (mode 2 and 3) have no wash that stands for them.
    case 'damage-vignette': return p('mode') < 2 && edge(0.6);
    case 'low-health-vignette':
    case 'drain-vignette': return edge(0.8);
    case 'speed-edge-tint': return edge(p('strength'));
    case 'focus-border': return edge(p('strength') * p('prog') * 0.6);
    case 'frost-tint': return edge(p('strength') * p('grow'));
    case 'lens-haze': return edge(p('haze') * 0.4);
    case 'scope-mask':
      return outside(x + p('sx') * height / 2, y - p('sy') * height / 2, p('radius') * p('open') * height / 2);
    case 'damage-arc': {
      const half = p('width') / 2;
      const angle = -p('angle');
      ctx.translate(width / 2, height / 2);
      ctx.scale(width / 2, height / 2);
      ctx.beginPath();
      ctx.arc(0, 0, 1.45, angle - half, angle + half);
      ctx.arc(0, 0, 1 - unit(p('depth')), angle + half, angle - half, true);
      ctx.fill();
      return true;
    }
    case 'splatter-blots': {
      const count = Math.min(6, Math.round(p('count')));
      for (let i = 0; i < count; i++) {
        const a = TAU * (i / count + item.t[2]);
        ctx.beginPath();
        ctx.arc(width * (0.5 + 0.4 * Math.cos(a)), height * (0.5 + 0.4 * Math.sin(a)),
          height * 0.06 * p('size'), 0, TAU);
        ctx.fill();
      }
      return count > 0;
    }
    case 'exposure': {
      // The shader's two beats: a bright tint of the first colour, then a dip into shadow tinted by the second.
      const u = item.t[1];
      const cut = Math.min(0.99, Math.max(0.01, p('split')));
      const step = (a: number, b: number, v: number) => { const k = unit((v - a) / (b - a)); return k * k * (3 - 2 * k); };
      if (u < cut) {
        ctx.fillStyle = colour([0, 1, 2].map((i) => 1 - (1 - item.c[i]!) * 0.28));
        return wash(p('peak') * (1 - step(0, cut, u)));
      }
      ctx.fillStyle = colour([4, 5, 6].map((i) => item.c[i]! * 0.08));
      return wash(p('dip') * step(cut, cut + (1 - cut) * 0.2, u) * (1 - step(cut, 1, u)));
    }
    default: return false; // An unknown screen shader must never turn into a solid flash.
  }
}

function shape(ctx: Ctx, item: ShapeItem, outline: number, ink: string, shade: typeof colour): boolean {
  if (item.def.warp) return false;
  if (item.screen) return screen(ctx, item);
  const { u, v, pos, p, c } = item;
  ctx.transform(u[0], u[1], v[0], v[1], pos[0], pos[1]);
  ctx.beginPath();
  const radius = Math.max(0, p[0]!);
  ctx.fillStyle = shade(c);
  switch (item.def.name) {
    case 'ring':
    case 'solid-ring':
      circle(ctx, radius + p[1]! / 2);
      circle(ctx, radius - p[1]! / 2);
      break;
    case 'disc':
      circle(ctx, radius);
      circle(ctx, p[1]!);
      break;
    case 'burst':
      spikes(ctx, Math.min(128, Math.round(p[1]!)), radius, radius * p[3]!, -item.t[2] * TAU);
      break;
    default: {
      // Arbitrary GLSL cannot run in a 2D context. Keep a local cue at its authored place, size and age.
      const glow = item.def.name === 'glow';
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, glow ? radius : 1);
      g.addColorStop(0, shade(c, glow ? 4 : 0, glow ? 1 : 0.6));
      g.addColorStop(0.5, shade(c, 0, glow ? 0.5 ** p[1]! : 0.14));
      g.addColorStop(1, shade(c, 0, 0));
      ctx.fillStyle = g;
      ctx.fillRect(-1, -1, 2, 2);
      return true;
    }
  }
  paint(ctx, outline, ink);
  return true;
}

// Pictures and masks use the same atlas coordinates. A picture still loading is skipped for this frame.
function picture(ctx: Ctx, pic: Picture, x: number, y: number, w: number, h: number): boolean {
  const size = pictureSize(pic.image);
  if (!size) return false;
  const [sx, sy, sw, sh] = pic.region ?? [0, 0, size[0], size[1]];
  ctx.drawImage(pic.image as CanvasImageSource, sx, sy, sw, sh, x, y, w, h);
  return true;
}

function clear(ctx: Ctx, w: number, h: number): void {
  if (ctx.canvas.width !== w) ctx.canvas.width = w;
  if (ctx.canvas.height !== h) ctx.canvas.height = h;
  ctx.resetTransform();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, w, h);
}

/** Keep the tint on the picture alone. The original alpha also cuts out transparent parts of a sprite. */
function tinted(ctx: Ctx, scratch: Ctx, pic: Picture, tint: string): boolean {
  const size = pictureSize(pic.image);
  if (!size) return false;
  const w = Math.max(1, Math.ceil(pic.region?.[2] ?? size[0]));
  const h = Math.max(1, Math.ceil(pic.region?.[3] ?? size[1]));
  clear(scratch, w, h);
  picture(scratch, pic, 0, 0, w, h);
  scratch.globalCompositeOperation = pic.matter ? 'source-in' : 'multiply';
  scratch.fillStyle = tint;
  scratch.fillRect(0, 0, w, h);
  if (!pic.matter) {
    scratch.globalCompositeOperation = 'destination-in';
    picture(scratch, pic, 0, 0, w, h);
  }
  ctx.drawImage(scratch.canvas, -1, -1, 2, 2);
  return true;
}

function area(ctx: Ctx, clip: ClipArea, pad = 0): void {
  const { cx, cy, hx, hy } = clip;
  if (hx + pad <= 0 || hy + pad <= 0) return;
  if (clip.circle) {
    ctx.moveTo(cx + hx + pad, cy);
    ctx.arc(cx, cy, hx + pad, 0, TAU);
  } else ctx.rect(cx - hx - pad, cy - hy - pad, 2 * (hx + pad), 2 * (hy + pad));
}

/** Build alpha in isolation so a soft or picture clip never erases earlier items. */
function mask(ctx: Ctx, clip: ClipArea): void {
  const steps = clip.soft > 0 ? 16 : 1;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 1 / steps;
  ctx.fillStyle = '#fff';
  for (let i = 0; i < steps; ++i) {
    ctx.beginPath();
    area(ctx, clip, clip.soft * ((i + 0.5) / steps - 0.5));
    ctx.fill();
  }
  if (clip.mask) {
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'destination-in';
    picture(ctx, clip.mask, clip.cx - clip.hx, clip.cy - clip.hy, clip.hx * 2, clip.hy * 2);
  }
}

/** Draw into the bridge's private canvas. Allocate extra surfaces only for a tint or a soft or picture clip. */
export function createCanvas2dRenderer(canvas: HTMLCanvasElement) {
  return canvasRenderer(canvas, false);
}

function canvasRenderer(canvas: HTMLCanvasElement, bloom: boolean) {
  const target = context(canvas);
  let tint: Ctx | undefined;
  let layer: Ctx | undefined;
  let alpha: Ctx | undefined;
  const targetGradients = bloom ? null : new Map<string, CanvasGradient>();
  let layerGradients: Map<string, CanvasGradient> | null = null;
  const ribbonColor = new Float32Array(3);

  // For bloom, threshold each local paint in a second small draw instead of reading back the
  // composited effects image. Ordinary draws keep their original paint.
  const pixel = bloom ? new Uint8ClampedArray(4) : null;
  let coverage = 1;
  const shade: typeof colour = pixel ? (c, i = 0, alpha = 1) => {
    pixel[0] = 255 * c[i]!; pixel[1] = 255 * c[i + 1]!; pixel[2] = 255 * c[i + 2]!;
    pixel[3] = 255 * coverage * unit(alpha);
    bright(null, pixel);
    return `rgba(${pixel[0]},${pixel[1]},${pixel[2]},${pixel[3]! / 255})`;
  } : colour;
  function opacity(ctx: Ctx, alpha: number) {
    if (bloom) coverage = unit(alpha);
    else ctx.globalAlpha = unit(alpha);
  }

  let subset: Frame | undefined;
  function drawItem(ctx: Ctx, frame: Frame, item: DrawItem, view: DOMMatrix): number {
    if (bloom) coverage = 1;
    const ink = bloom ? 'transparent' : colour(item.art?.ink ?? frame.ink);
    const blend = (add: number) => item.blend ?? (add >= 0.5 ? 'lighter' : 'source-over');
    switch (item.kind) {
      case 'field': {
        subset ??= new Frame();
        fieldMarks(item, subset);
        subset.style = frame.style;
        subset.ink = frame.ink;
        return drawItem(ctx, subset, { ...item, kind: 'marks', first: 0, count: subset.markCount }, view);
      }
      case 'marks': {
        let calls = 0;
        const m = frame.marks;
        const va = view.a, vb = view.b, vc = view.c, vd = view.d, ve = view.e, vf = view.f;
        const gradients = bloom ? null : ctx === target ? targetGradients : (layerGradients ??= new Map());
        let lastOp: GlobalCompositeOperation | '' = '';
        let lastAlpha = -1;
        let lastFill = '';
        let lastR = -1, lastG = -1, lastB = -1;
        const end = item.first + item.count;
        for (let n = item.first; n < end; n++) {
          const i = n * MARK_FLOATS;
          const shapeId = m[i + 3]!;
          const image = shapeId === PICTURE_MARK;
          const sign = image ? -1 : 1;
          const ma = m[i + 4]!, mb = m[i + 5]!;
          const mc = sign * m[i + 8]!, md = sign * m[i + 9]!;
          const me = m[i]!, mf = m[i + 1]!;
          // Combine view * markMatrix directly instead of pushing/popping ctx.save()/restore() per particle.
          ctx.setTransform(
            va * ma + vc * mb, vb * ma + vd * mb,
            va * mc + vc * md, vb * mc + vd * md,
            va * me + vc * mf + ve, vb * me + vd * mf + vf,
          );
          const a = unit(m[i + 15]!);
          if (bloom) coverage = a;
          else if (a !== lastAlpha) { ctx.globalAlpha = a; lastAlpha = a; }
          const op = blend(m[i + 16]!);
          if (op !== lastOp) { ctx.globalCompositeOperation = op; lastOp = op; }
          if (image && item.tex) {
            ctx.fillStyle = shade(m, i + 12);
            lastFill = '';
            const smooth = (item.art?.pixel ?? frame.style[0]) <= 0.5;
            ctx.imageSmoothingEnabled = smooth;
            const size = item.tex.grid ? pictureSize(item.tex.image) : null;
            const pic = size ? canvasCell(item.tex, m[i + 7]!, size) : item.tex;
            const tinting = pic.matter || m[i + 11]! > 0.5;
            let filtered = false;
            if (pixel) {
              // The tint is multiplied into the picture. Apply its coverage separately, or a
              // transparent tint would leave the original image at full brightness.
              if (tinting) {
                ctx.fillStyle = `rgb(${pixel[0]},${pixel[1]},${pixel[2]})`;
                ctx.globalAlpha = pixel[3]! / 255;
                lastAlpha = -1;
              } else {
                ctx.globalAlpha = coverage < 0.22 ? 0 : coverage * coverage;
                lastAlpha = -1;
              }
              if (typeof ctx.filter === 'string') { ctx.filter = 'contrast(150%)'; filtered = true; }
            }
            const drawn = tinting
              ? tinted(ctx, tint ??= context(), pic, ctx.fillStyle as string)
              : picture(ctx, pic, -1, -1, 2, 2);
            if (filtered) ctx.filter = 'none';
            if (drawn) calls++;
          } else if (!image) {
            // Skip fillStyle string formatting for radial-gradient marks (glow, soft disc/smoke) that set their own gradient.
            const needsSolid = shapeId !== 1 && ((shapeId !== 0 && shapeId !== 8) || !(unit(m[i + 7]!) > 0));
            if (needsSolid) {
              if (bloom) {
                const fill = shade(m, i + 12);
                if (fill !== lastFill) { ctx.fillStyle = fill; lastFill = fill; }
              } else {
                const r = Math.round(255 * m[i + 12]!);
                const g = Math.round(255 * m[i + 13]!);
                const b = Math.round(255 * m[i + 14]!);
                if (r !== lastR || g !== lastG || b !== lastB || lastFill === '') {
                  lastR = r; lastG = g; lastB = b;
                  lastFill = `rgba(${r},${g},${b},1)`;
                  ctx.fillStyle = lastFill;
                }
              }
            } else {
              lastFill = '';
            }
            mark(ctx, m, i, ink, shade, gradients);
            calls++;
          }
        }
        return calls;
      }
      case 'ribbon': {
        const v = frame.verts;
        const stride = RIBBON_FLOATS;
        const end = item.first + item.count;
        let lastOp: GlobalCompositeOperation | '' = '';
        // Draw the player's triangle mesh in order. Use the mean vertex colour for each face.
        for (let n = item.first; n + 2 < end; n += 3) {
          const i = n * stride;
          const j = i + stride;
          const k = j + stride;
          const op = blend(v[i + 3]!);
          if (op !== lastOp) { ctx.globalCompositeOperation = op; lastOp = op; }
          const mr = (v[i + 8]! + v[j + 8]! + v[k + 8]!) / 3;
          const mg = (v[i + 9]! + v[j + 9]! + v[k + 9]!) / 3;
          const mb = (v[i + 10]! + v[j + 10]! + v[k + 10]!) / 3;
          const ma = (v[i + 11]! + v[j + 11]! + v[k + 11]!) / 3;
          if (bloom) {
            ribbonColor[0] = mr; ribbonColor[1] = mg; ribbonColor[2] = mb;
            ctx.fillStyle = shade(ribbonColor, 0, ma);
          } else {
            ctx.fillStyle = rgba(mr, mg, mb, ma);
          }
          ctx.beginPath();
          ctx.moveTo(v[i]!, v[i + 1]!);
          ctx.lineTo(v[j]!, v[j + 1]!);
          ctx.lineTo(v[k]!, v[k + 1]!);
          ctx.fill();
        }
        return Math.floor(item.count / 3);
      }
      case 'volume': return drawItem(ctx, frame, item.sheet ?? item.fallback, view);
      case 'mesh': {
        if (item.fallback) return drawItem(ctx, frame, { ...item.fallback, art: item.art, blend: item.blend }, view);
        if (typeof item.geometry === 'string') return 0;
        const points = meshGeometry(item.geometry, true), t = item.instances;
        ctx.globalCompositeOperation = blend(item.add);
        opacity(ctx, item.alpha * (1 - item.erode));
        ctx.fillStyle = shade(item.colors[0]);
        for (let j = 0; j < t.length; j += 12) {
          ctx.save();
          ctx.transform(t[j]!, t[j+1]!, t[j+8]!, t[j+9]!, t[j+3]!, t[j+7]!);
          ctx.beginPath();
          for (let i = 0; i < points.length; i += 18) {
            ctx.moveTo(points[i]!, points[i+2]!);
            ctx.lineTo(points[i+6]!, points[i+8]!);
            ctx.lineTo(points[i+12]!, points[i+14]!);
            ctx.closePath();
          }
          ctx.fill();
          ctx.restore();
        }
        return item.count;
      }
      case 'shape':
        ctx.globalCompositeOperation = blend(item.add);
        opacity(ctx, item.t[3]);
        return shape(ctx, item, item.art?.outline ?? frame.style[2], ink, shade) ? 1 : 0;
      case 'text': {
        const { u, v, pos, rgba, outline } = item;
        ctx.globalCompositeOperation = blend(0);
        ctx.transform(u[0], u[1], -v[0], -v[1], pos[0], pos[1]);
        const scale = 2.6 / (1.7 + 2 * outline) / 64;
        ctx.scale(scale, scale);
        ctx.font = `${item.weight} 64px ${item.family}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        opacity(ctx, rgba[3]);
        if (outline > 0) {
          ctx.strokeStyle = ink;
          ctx.lineWidth = 128 * outline;
          ctx.lineJoin = 'round';
          ctx.strokeText(item.text, 0, 0);
        }
        ctx.fillStyle = shade(rgba);
        ctx.fillText(item.text, 0, 0);
        return 1;
      }
    }
  }

  return {
    draw(frame: Frame, view: DOMMatrix): number {
      const { width, height } = canvas;
      clear(target, width, height);
      let calls = 0;
      let lastMask: ClipArea | undefined;
      for (const item of frame.items) {
        const clip = item.clip;
        const masked = clip && (clip.mask || clip.soft > 0);
        const ctx = masked ? (layer ??= context()) : target;
        if (masked) clear(ctx, width, height);
        ctx.save();
        ctx.setTransform(view);
        if (clip && !masked) {
          ctx.beginPath();
          if (clip.invert) {
            ctx.resetTransform();
            ctx.rect(0, 0, width, height);
            ctx.setTransform(view);
          }
          area(ctx, clip);
          ctx.clip('evenodd');
        }
        calls += drawItem(ctx, frame, item, view);
        ctx.restore();
        if (clip && masked) {
          alpha ??= context();
          if (clip !== lastMask) {
            clear(alpha, width, height);
            alpha.setTransform(view);
            mask(alpha, clip);
            lastMask = clip;
          }
          ctx.globalCompositeOperation = clip.invert ? 'destination-out' : 'destination-in';
          ctx.drawImage(alpha.canvas, 0, 0);
          target.globalCompositeOperation = item.blend ?? 'source-over';
          target.drawImage(ctx.canvas, 0, 0);
        }
      }
      return calls;
    },
    dispose() {
      targetGradients?.clear();
      layerGradients?.clear();
      for (const ctx of [target, layer, alpha, tint]) if (ctx) ctx.canvas.width = ctx.canvas.height = 0;
    },
  };
}

// A small light field shared by the two Canvas bridge paths. Rows run down, as on the game's canvas.
export interface LightAmounts {
  /** Soft light from the bright parts of the effects, 0..1. Default 0.65. */
  bloom?: number;
  /** How much the lights brighten the scene, 0..1. Default 1. Needs sceneImage. */
  relight?: number;
}

export interface LightMap {
  width: number;
  height: number;
  /** Channel maxima, with the strongest channel in alpha. */
  data: Uint8ClampedArray;
  bloom: number;
  relight: number;
}

export type Camera = Pick<DOMMatrix, 'a' | 'b' | 'c' | 'd' | 'e' | 'f'>;
const amount = (n: number | undefined, fallback: number) => n === undefined ? fallback : Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0;

/** Allocate no surfaces until there is a light in view. Reuse the field even if the game switches players. */
export function createLightMap(options: boolean | LightAmounts | undefined) {
  if (!options) return;
  const bloom = amount(options === true ? undefined : options.bloom, 0.65);
  const relight = amount(options === true ? undefined : options.relight, 1);
  if (!bloom && !relight) return;
  let data = new Uint8ClampedArray(0);
  return (lights: readonly LightItem[], player: VfxOptions, view: Camera, w: number, h: number, sameSize: boolean): LightMap | undefined => {
    const surface = player.sceneImage && sameSize ? relight : 0;
    if (!lights.length || player.reducedMotion || (!surface && !bloom)) return;
    const width = Math.ceil(w / 4), height = Math.ceil(h / 4);
    const sx = width / w, sy = height / h;
    const a = view.a * sx, b = view.b * sy, c = view.c * sx, d = view.d * sy;
    const det = a * d - b * c;
    if (!det) return;
    const length = width * height * 4;
    let started = false;
    for (const l of lights) {
      if (reducedLights.has(l) || !(l.radius > 0 && l.intensity > 0)) continue;
      // Bound the transformed disc, then step the inverse camera along each row. Also handles shear and reflections.
      const cx = a * l.x + c * l.y + view.e * sx, cy = b * l.x + d * l.y + view.f * sy;
      const rx = l.radius * Math.hypot(a, c), ry = l.radius * Math.hypot(b, d);
      const x0 = Math.max(0, Math.floor(cx - rx)), x1 = Math.min(width, Math.ceil(cx + rx));
      const y0 = Math.max(0, Math.floor(cy - ry)), y1 = Math.min(height, Math.ceil(cy + ry));
      if (x1 <= x0 || y1 <= y0) continue;
      if (!started) {
        if (data.length !== length) data = new Uint8ClampedArray(length);
        else data.fill(0);
        started = true;
      }
      const inv = 1 / (det * l.radius), dx = d * inv, dy = -b * inv;
      const peak = 255 * l.intensity / (l.intensity + 0.65);
      for (let y = y0; y < y1; y++) {
        let u = dx * (x0 + 0.5 - cx) - c * inv * (y + 0.5 - cy);
        let v = dy * (x0 + 0.5 - cx) + a * inv * (y + 0.5 - cy);
        let i = 4 * (y * width + x0);
        for (let x = x0; x < x1; x++, i += 4, u += dx, v += dy) {
          const f = 1 - u * u - v * v;
          if (f <= 0) continue;
          const k = peak * f * f;
          data[i] = Math.max(data[i]!, k * l.r);
          data[i + 1] = Math.max(data[i + 1]!, k * l.g);
          data[i + 2] = Math.max(data[i + 2]!, k * l.b);
          data[i + 3] = Math.max(data[i]!, data[i + 1]!, data[i + 2]!);
        }
      }
    }
    if (!started) return;
    // A zoomed-in light or a crowd of lights must not turn into an extra full-screen flash. Keep the brightest
    // local tenth at full strength, tapering the whole field when its integrated coverage exceeds that budget.
    let total = 0;
    for (let i = 3; i < length; i += 4) total += data[i]!;
    if (!total) return;
    const safe = player.flashSafe === false ? 1 : Math.min(1, 0.1 * 255 * width * height / total);
    return { width, height, data, bloom: bloom * safe, relight: surface * safe };
  };
}

/** Screen layers include the game's picture (warps), transitions and safety-limited flashes. None emits bloom. */
export function localLayers(frame: Frame): Frame {
  if (!frame.items.some((item) => item.kind === 'shape' && item.screen)) return frame;
  // Share the player's marks and ribbon storage. Do not edit the frame, which another view may still draw.
  const local: Frame = Object.create(frame);
  local.items = frame.items.filter((item) => item.kind !== 'shape' || !item.screen);
  return local;
}

// Canvas fallback: use the game's current picture as the destination for colour dodge, then screen a
// blurred mask of bright local effects over it. Never read a full-sized image back into JavaScript.
type Game = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** With opacity a, dodge adds surface * a * c / (1 - c). Solve for c per channel so another colour
 * raising a cannot dim this one. Even at full strength c <= 112/255, giving a gain below 1.8. */
export function dodge(map: LightMap, out: Uint8ClampedArray): void {
  const light = map.data;
  const channel = (n: number, a: number) => n ? 255 * (112 * n) / (143 * a + 112 * n) : 0;
  for (let i = 0; i < light.length; i += 4) {
    const a = light[i + 3]!;
    out[i] = channel(light[i]!, a);
    out[i + 1] = channel(light[i + 1]!, a);
    out[i + 2] = channel(light[i + 2]!, a);
    out[i + 3] = a;
  }
}

/** Square premultiplied colour. When shading paints the light mask is applied later, with destination-in. */
export function bright(map: LightMap | null, rgba: Uint8ClampedArray): void {
  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i]!, g = rgba[i + 1]!, b = rgba[i + 2]!, a = rgba[i + 3]! / 255;
    const peak = Math.max(r, g, b);
    const energy = peak * a / 255;
    if (energy < 0.22 || (map && !map.data[i + 3])) {
      rgba[i + 3] = 0;
      continue;
    }
    const k = 255 / (peak * peak);
    rgba[i] = r * r * k;
    rgba[i + 1] = g * g * k;
    rgba[i + 2] = b * b * k;
    rgba[i + 3] = (map ? map.data[i + 3]! : 255) * energy * energy;
  }
}

export function createCanvasLightPass() {
  let small: CanvasRenderingContext2D | undefined;
  let tint: CanvasRenderingContext2D | undefined;
  let localRenderer: ReturnType<typeof canvasRenderer> | undefined;
  let halo: CanvasRenderingContext2D | undefined;
  let mask: ImageData | undefined;
  let game: Game | undefined;
  let opaque = false;
  const fit = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    if (ctx.canvas.width !== width) ctx.canvas.width = width;
    if (ctx.canvas.height !== height) ctx.canvas.height = height;
    return ctx;
  };
  const blend = (ctx: Game, layer: HTMLCanvasElement, w: number, h: number, mode: GlobalCompositeOperation, strength: number) => {
    ctx.save();
    try {
      ctx.resetTransform();
      ctx.globalCompositeOperation = mode;
      ctx.globalAlpha = strength;
      if ('filter' in ctx) ctx.filter = 'none';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
      ctx.shadowColor = 'rgba(0, 0, 0, 0)';
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(layer, 0, 0, w, h);
    } finally {
      ctx.restore();
    }
  };
  return {
    relight(ctx: Game, map: LightMap) {
      const { width, height } = map;
      const source = fit(tint ??= context(), width, height);
      if (!mask || mask.width !== width || mask.height !== height) mask = source.createImageData(width, height);
      dodge(map, mask.data);
      source.putImageData(mask, 0, 0);
      if (game !== ctx) {
        game = ctx;
        opaque = 'getContextAttributes' in ctx && ctx.getContextAttributes?.().alpha === false;
      }
      // An opaque game needs no copy. Otherwise mask out holes on a normal compositing surface,
      // not a CPU readback canvas. The light mask itself stays available for bloom.
      if (!opaque) {
        source.globalCompositeOperation = 'destination-in';
        source.drawImage(ctx.canvas, 0, 0, width, height);
      }
      blend(ctx, source.canvas, ctx.canvas.width, ctx.canvas.height, 'color-dodge', map.relight);
    },
    bloom(ctx: Game, map: LightMap, effects: HTMLCanvasElement, frame: Frame, view: DOMMatrix): number {
      const local = localLayers(frame);
      if (!local.items.length) return 0;
      const { width, height } = map;
      const { width: w, height: h } = effects;
      const source = fit(small ??= context(), width, height);
      localRenderer ??= canvasRenderer(source.canvas, true);
      const calls = localRenderer.draw(local, new DOMMatrix().scale(width / w, height / h).multiply(view));
      if (!calls) return 0;
      const field = fit(tint ??= context(), width, height);
      if (!mask || mask.width !== width || mask.height !== height) mask = field.createImageData(width, height);
      if (!map.relight) mask.data.set(map.data);
      if (!map.relight || !opaque) field.putImageData(mask, 0, 0);
      source.resetTransform();
      source.globalCompositeOperation = 'destination-in';
      source.drawImage(field.canvas, 0, 0);
      // On browsers without filter use an extra smooth downsample and bilinear upsample for a soft tent blur.
      const scale = typeof source.filter === 'string' ? 1 : 4;
      const blur = fit(halo ??= context(), Math.ceil(width / scale), Math.ceil(height / scale));
      blur.globalCompositeOperation = 'copy';
      if (scale === 1) blur.filter = `blur(${Math.max(1.5, Math.min(width, height) / 42)}px)`;
      else blur.imageSmoothingQuality = 'high';
      blur.drawImage(source.canvas, 0, 0, blur.canvas.width, blur.canvas.height);
      blend(ctx, blur.canvas, w, h, 'screen', map.bloom);
      return calls + 1;
    },
    dispose() {
      localRenderer?.dispose();
      for (const ctx of [tint, small, halo]) if (ctx) ctx.canvas.width = ctx.canvas.height = 0;
      localRenderer = tint = small = halo = mask = game = undefined;
    },
  };
}
