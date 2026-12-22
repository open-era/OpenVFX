// A standalone v1 reader. Draw over an opaque game canvas; the caller clears it and handles events and lights.
export async function loadPortable(url) {
  const base = new URL(url, document.baseURI);
  async function json(path) {
    const response = await fetch(new URL(path, base));
    if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
    return response.json();
  }
  const data = await json(base), sheets = new Map();
  if (data.format !== 'openvfx-portable' || data.version !== 1) throw new Error('Expected openvfx-portable v1');
  for (const { sheet } of data.layers) if (sheet) {
    const s = await json(sheet);
    const modes = ['multiply', 'screen'].includes(s.recommended) ? [s.recommended] : ['normal', 'add'];
    const pages = {};
    for (const mode of modes) {
      const source = s.images[mode] ?? s.images.split[mode];
      pages[mode] = await Promise.all(source.pages.map(async page => {
        const image = new Image();
        image.crossOrigin = 'anonymous';
        image.src = new URL(page.image, base).href;
        await image.decode();
        return image;
      }));
    }
    sheets.set(sheet, { ...s, pages });
  }
  return { data, draw: (ctx, t, options) => drawPortable(ctx, data, t, { ...options, sheets }) };
}

const rgb = (r, g, b, a = 1) => `rgba(${r * 255},${g * 255},${b * 255},${a})`;
const blend = (mode, add) => mode === 'multiply' || mode === 'screen' ? mode : add >= 0.5 ? 'lighter' : 'source-over';
export function sampleTrack(track, frame) {
  const i = frame - track.first;
  if (i < 0 || i >= track.count) return null;
  const t = track.count > 1 ? i / (track.count - 1) : 0;
  return track.curves.map(c => typeof c === 'number' ? c : c.length === 2 ? c[0] + (c[1] - c[0]) * t : c[i]);
}

function mark(ctx, layer, [x, y, , ux, uy, vx, vy, , r, g, b, alpha, add]) {
  ctx.save();
  ctx.transform(ux, uy, vx, vy, x, y);
  ctx.globalCompositeOperation = blend(layer.blend, add);
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.fillStyle = rgb(r, g, b);
  ctx.beginPath();
  const shape = layer.shape, radius = 0.86;
  if (shape === 'glow' || shape === 'smoke' || (shape === 'disc' && layer.soft > 0)) {
    const glow = shape === 'glow';
    const grad = ctx.createRadialGradient(0, 0, glow ? 0 : radius * Math.max(0, 1 - layer.soft), 0, 0, glow ? 1 : radius);
    grad.addColorStop(0, rgb(r, g, b));
    if (glow) grad.addColorStop(0.5, rgb(r, g, b, 0.24));
    grad.addColorStop(1, rgb(r, g, b, 0));
    ctx.fillStyle = grad;
    ctx.rect(-1, -1, 2, 2);
  } else if (shape === 'square') ctx.rect(-0.72, -0.72, 1.44, 1.44);
  else if (shape === 'cross') {
    ctx.rect(-radius, -0.27, 2 * radius, 0.54);
    ctx.rect(-0.27, -radius, 0.54, 2 * radius);
  } else if (shape === 'star' || shape === 'diamond' || shape === 'triangle') {
    const n = shape === 'star' ? 8 : shape === 'diamond' ? 4 : 3;
    for (let i = 0; i < n; i++) {
      const a = i * Math.PI * 2 / n, d = n === 8 && i % 2 ? 0.2 : radius;
      ctx.lineTo(d * Math.cos(a), d * Math.sin(a));
    }
  } else if (shape === 'streak' || shape === 'drop' || shape === 'petal') {
    const h = shape === 'streak' ? radius : 0.5;
    ctx.moveTo(-radius, 0);
    if (shape === 'petal') ctx.quadraticCurveTo(0, h * 2, radius, 0);
    else ctx.bezierCurveTo(0, h * 0.3, radius, h * 1.8, radius, 0);
    ctx.quadraticCurveTo(0.5, -h * 1.5, -radius, 0);
  } else {
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    if (shape === 'ring') ctx.arc(0, 0, radius * Math.max(0, 1 - layer.param), 0, Math.PI * 2, true);
  }
  ctx.fill();
  ctx.restore();
}

function strip(ctx, layer, s) {
  ctx.globalCompositeOperation = blend(layer.blend, s[1]);
  for (let i = 3; i + 7 < s.length; i += 7) {
    ctx.fillStyle = rgb(s[i + 4], s[i + 5], s[i + 6], s[0]);
    ctx.beginPath();
    for (const j of [i, i + 2, i + 9, i + 7]) ctx.lineTo(s[j], s[j + 1]);
    ctx.fill();
  }
}

function sheetFrame(ctx, s, screen, time) {
  const f = s.frames.findLast(frame => frame.start <= time + 1e-6);
  if (!f) return;
  const { width, height } = s.cell, k = s.pixelsPerUnit;
  if (screen) ctx.resetTransform();
  const dest = screen ? [0, 0, ctx.canvas.width, ctx.canvas.height] : [-s.pivot.x / k, -s.pivot.y / k, width / k, height / k];
  for (const [mode, pages] of Object.entries(s.pages)) {
    ctx.globalCompositeOperation = blend(mode, mode === 'add' ? 1 : 0);
    ctx.drawImage(pages[f.page], f.x, f.y, width, height, ...dest);
  }
}

// Default: intro, one loop and release. With stopAt: Infinity, hold until the caller supplies a stop time.
export function drawPortable(ctx, data, time, { x = data.pivot.x, y = data.pivot.y, unit = data.pixelsPerUnit,
  stopAt = data.timeline.stopAt, sheets = new Map() } = {}) {
  const tl = data.timeline, loop = tl.sections.loop, lights = [];
  if (loop && time >= stopAt) time = tl.stopAt + (time - stopAt);
  else if (loop && time >= tl.stopAt) time = loop.start + (time - loop.start) % loop.duration;
  if (time < 0 || time >= tl.length) return lights;
  const frame = tl.starts.findLastIndex(start => start <= time + 1e-9);
  if (frame < 0) return lights;
  for (const layer of data.layers) {
    if (layer.disabled) continue;
    ctx.save();
    try {
      ctx.translate(x, y);
      ctx.scale(unit, unit);
      if (layer.sheet) {
        if (!sheets.has(layer.sheet)) throw new Error(`Missing ${layer.sheet}`);
        sheetFrame(ctx, sheets.get(layer.sheet), layer.screen, tl.times[frame]);
      } else if (layer.tracks) {
        for (const track of layer.tracks) {
          const sample = sampleTrack(track, frame);
          if (sample) mark(ctx, layer, sample);
        }
      } else {
        const s = layer.samples.find(([i]) => i === frame)?.[1];
        if (!s) continue;
        if (layer.kind === 'light') lights.push(s);
        else if (layer.kind === 'text') {
          const [px, py, ux, uy, vx, vy, r, g, b, a] = s;
          ctx.transform(ux, uy, -vx, -vy, px, py);
          ctx.globalCompositeOperation = blend(layer.blend, 0);
          ctx.font = `${layer.weight} 64px ${layer.family}`;
          const scale = 2.6 / (1.7 + 2 * layer.outline) / 64;
          ctx.scale(scale, scale);
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillStyle = rgb(r, g, b, a);
          ctx.fillText(layer.text, 0, 0);
        } else strip(ctx, layer, s);
      }
    } finally { ctx.restore(); }
  }
  return lights;
}
