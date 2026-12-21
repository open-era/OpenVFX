import { defineEffect } from '../../core/index.ts';
import { appPane, appPreview } from '../../shapes/app-window-rise.ts';

function padded(w: (u: number) => number, h = w) {
  return [(u: number) => w(u) * 1.1, (u: number) => h(u) * 1.1] as const;
}

function smooth(t: number) {
  const v = Math.max(0, Math.min(1, t));
  return v * v * (3 - 2 * v);
}

export default defineEffect({
  id: 'ui.app-window-rise', category: 'ui', title: 'App window expanding upward',
  use: 'Play at the bottom centre of a desktop window when a player opens an app from the dock.',
  find: {
    en: ['app window expanding upward', 'open app from dock', 'desktop window grows from bottom edge', 'pop up media panel', 'restore minimized window'],
    zh: ['应用窗口向上展开', '从底部弹出窗口', '打开应用程序', '还原最小化窗口', '媒体面板展开'],
  },
  kind: 'hud', objects: [], events: ['ui.select', 'ui.confirm'],
  timing: 'once', duration: 1.4, center: [0, 1.12], extent: 1.78, extentMax: 2.28,
  params: {
    width: { default: 3.2, min: 2.4, max: 4.2, about: 'Full width of the window in units.' },
    height: { default: 2.24, min: 1.65, max: 3, about: 'Height above the stationary bottom edge.' },
    opening: { default: 0.52, min: 0.28, max: 0.76, about: 'Seconds for the title bar to reach its crest.' },
    header: { default: 0.21, min: 0.16, max: 0.29, about: 'Share of the height reserved for window controls.' },
    radius: { default: 0.17, min: 0.04, max: 0.26, about: 'Outer corner radius in units.' },
    rows: { default: 3, min: 2, max: 5, about: 'Number of description lines alongside the preview.' },
    tile: { default: 0.34, min: 0.23, max: 0.46, about: 'Share of the panel width given to the media tile.' },
  },
  variants: {
    compact: { about: 'A quick little two-line player for the corner of a screen.', params: { width: 2.4, height: 1.65, opening: 0.28, rows: 2, radius: 0.22 } },
    inspector: { about: 'A tall utility window with a long list of properties.', params: { width: 2.6, height: 3, rows: 5, tile: 0.24, radius: 0.06 }, hue: 65 },
    widescreen: { about: 'A wide media preview that opens deliberately from a low strip.', params: { width: 4.2, height: 2, tile: 0.46, opening: 0.74, header: 0.18 }, hue: -55 },
  },
  build(fx) {
    const { width, height, opening, header, radius, rows, tile } = fx.p as Record<'width' | 'height' | 'opening' | 'header' | 'radius' | 'rows' | 'tile', number>;
    const calm = fx.reduced;
    const dur = fx.duration;
    const bar = height * header;
    const weight = Math.sqrt(fx.intensity);
    const pad = Math.min(width, height) * 0.028 * weight;
    const count = Math.round(rows);
    const progress = (u: number) => u * dur / opening;
    const open = (u: number) => {
      const t = progress(u);
      return calm ? 0.82 + 0.18 * smooth(t) : 1.045 * smooth(t) - 0.045 * smooth((t - 1) / 0.36);
    };
    const leave = (u: number) => 1 - smooth((u - 0.72) / 0.22);
    const scale = (u: number) => calm && !fx.look.solid ? 1 : leave(u) * (calm ? 1 : smooth(progress(u) * 5));
    const top = (u: number) => bar + pad * 2 + (height - bar - pad * 2) * open(u);
    const alpha = (u: number) => fx.look.solid ? 1 : leave(u) * smooth(u * 10);
    const base = { dur, alpha, glow: 0 };
    fx.shape(appPane, {
      ...base, name: 'frame', color: 'secondary', color2: 'primary', color3: 'core',
      pos: u => [0, top(u) * scale(u) / 2], size: padded(u => width * scale(u) / 2, u => top(u) * scale(u) / 2),
      p: { radius: u => radius * scale(u), rim: u => pad * scale(u), shade: 0.16 },
    });
    const titleY = (u: number) => (top(u) - pad - bar / 2) * scale(u);
    fx.shape(appPane, {
      ...base, name: 'titleBar', color: 'primary', color2: 'core', pos: u => [0, titleY(u)],
      size: padded(u => (width / 2 - pad) * scale(u), u => bar * scale(u) / 2),
      p: { radius: u => radius * 0.7 * scale(u), shade: 0.29 },
    });
    const dot = Math.min(bar * 0.2, width * 0.032);
    for (let i = 0; i < 3; i++) {
      const x = -width / 2 + pad + dot * (2.2 + i * 2.9);
      fx.shape(appPane, {
        ...base, name: 'controls', color: i === 0 ? 'accent' : i === 1 ? 'core' : 'secondary',
        pos: u => [x * scale(u), titleY(u)], size: padded(u => dot * scale(u)), p: { radius: dot },
      });
    }
    const title = width * fx.rand.range(0.14, 0.28);
    fx.shape(appPane, {
      ...base, name: 'controls', color: 'secondary', pos: u => [(width / 2 - 3 * pad - title / 2) * scale(u), titleY(u)],
      size: padded(u => title * scale(u) / 2, u => dot * 0.48 * scale(u)), p: { radius: dot },
    });
    const bodyY = (u: number) => (top(u) - bar) * scale(u) / 2;
    const room = height - bar - 2 * pad;
    const reveal = (u: number) => calm ? scale(u) : smooth((progress(u) - 0.16) / 0.77) * scale(u);
    const thumb = width * tile;
    const inset = width * 0.067;
    fx.shape(appPreview, {
      ...base, name: 'thumbnail', color: 'accent', color2: 'primary', color3: 'core',
      pos: u => [(-width / 2 + inset + thumb / 2) * scale(u), bodyY(u)],
      size: padded(u => thumb * reveal(u) / 2, u => Math.min(thumb, room * 0.73) * reveal(u) / 2),
      p: { radius: radius * 1.3 },
    });
    const start = -width / 2 + 2 * inset + thumb;
    const step = room * 0.72 / count;
    for (let i = 0; i < count; i++) {
      const length = (width / 2 - inset - start) * (i === 0 ? 1 : fx.rand.range(0.48, 0.91));
      const line = (u: number) => calm ? scale(u) : scale(u) * smooth((progress(u) - 0.42 - 0.35 * i / count) / 0.48);
      const halfStroke = Math.min(step * 0.29, 0.085 * weight) * (i === 0 ? 1 : 0.8);
      fx.shape(appPane, {
        ...base, name: 'lines', color: i === 0 ? 'core' : 'primary', color2: 'core',
        pos: u => [start * scale(u) + length * line(u) / 2, bodyY(u) + ((count - 1) / 2 - i) * step * reveal(u)],
        size: padded(u => length * line(u) / 2, u => halfStroke * line(u)), p: { radius: step / 2, shade: 0.75 },
      });
    }
    fx.sound('sweep', { volume: 0.32, pitch: 1.45 });
  },
});
