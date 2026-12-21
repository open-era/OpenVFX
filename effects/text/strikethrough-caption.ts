import { clamp01, defineEffect, ease } from '../../core/index.ts';

const sweep = (t: number, a: number, b: number) => ease.smooth(clamp01((t - a) / (b - a)));

// Estimate advances without depending on a particular host's font metrics.
function advance(text: string) {
  let em = 0;
  for (const c of text) {
    if (/[ .,:!ilI'|]/.test(c)) em += 0.26;
    else if (/[MW@%]|[^\x00-\x7f]/.test(c)) em += 0.75;
    else em += /[a-z0-9]/.test(c) ? 0.43 : 0.52;
  }
  return Math.max(0.48, em);
}

type Control = 'height' | 'span' | 'weight' | 'slant' | 'drawTime' | 'pause' | 'spacing' | 'swash' | 'padding';

export default defineEffect({
  id: 'text.strikethrough-caption', title: 'Strikethrough caption', category: 'text',
  use: 'Centre on a corrected label and pass old|new as text, or give just the new caption to cross out CLOSED first.',
  find: {
    en: ['red strikethrough then replacement caption', 'cross out old text', 'strike through and rewrite', 'caption correction', 'red pen label change', 'revised subtitle'],
    zh: ['红色删除线后替换字幕', '划掉旧文字', '红笔改字', '字幕更正', '划线替换标签'],
  },
  events: ['ui.select', 'ui.ready'], needs: ['text'], kind: 'hud', objects: [],
  timing: 'once', duration: 2.2, extent: 2.22, extentMax: 2.95,
  params: {
    height: { default: 1.18, min: 0.76, max: 1.52, about: 'Maximum letter height before fitting each caption to the available width.' },
    span: { default: 3.55, min: 2.45, max: 4.8, about: 'Width available for the text between the pen strokes.' },
    weight: { default: 0.135, min: 0.075, max: 0.18, about: 'Thickness of the correction pen in letter heights.' },
    slant: { default: 0.15, min: -0.22, max: 0.32, about: 'Rise of the pen across the word in letter heights.' },
    drawTime: { default: 0.2, min: 0.12, max: 0.28, about: 'Share of the play spent crossing out the old caption.' },
    pause: { default: 0.095, min: 0.04, max: 0.125, about: 'Share of the play to hold the crossed-out word before its correction.' },
    spacing: { default: 0.94, min: 0.76, max: 1.32, about: 'Separation of the two lines in letter heights during the change.' },
    padding: { default: 0.18, min: 0.04, max: 0.26, about: 'Margin above and below the caption on the highlight strip in letter heights.' },
    swash: { default: 0.16, min: 0.065, max: 0.29, about: 'Extra reach past either end of the lettering in letter heights.' },
  },
  variants: {
    finePrint: { about: 'A small precise edit for a menu label with a fine, level stroke.', speed: 1.3, params: { height: 0.81, weight: 0.08, slant: 0, spacing: 0.8 } },
    marker: { about: 'A broad rising marker slash with a long hold for an emphatic correction.', params: { height: 1.41, weight: 0.18, slant: 0.29, swash: 0.26, pause: 0.125 } },
    bluePencil: { about: 'A brisk blue pencil edit with a descending stroke and no flourish below the new text.', parts: { strike: { colors: '#389aff' }, flourish: { off: true } }, params: { slant: -0.2, drawTime: 0.13, spacing: 1.25 }, speed: 1.14 },
  },
  build(fx) {
    const { height, span, weight, slant, drawTime, pause, spacing, swash, padding } = fx.p as Record<Control, number>;
    const cut = fx.label.indexOf('|');
    const old = (cut < 0 ? '' : fx.label.slice(0, cut)).trim() || 'CLOSED';
    const next = fx.label.slice(cut + 1).trim() || 'OPEN';
    const oldWidth = advance(old), newWidth = advance(next);
    const h = Math.min(height, span / oldWidth), n = Math.min(height * 1.08, span / newWidth);
    const reach = h * (oldWidth * 0.45 + swash), end = n * (newWidth * 0.45 + swash);
    const pressure = fx.rand.range(0.93, 1.08) * Math.sqrt(fx.intensity);
    const curl = fx.rand.range(-0.035, 0.035);
    const flat = fx.look.solid > 0, calm = fx.reduced;
    const start = 0.145, crossed = start + drawTime, change = crossed + pause;
    const gap = (spacing + 2 * padding) * (h + n) * 0.5;
    const slide = (u: number) => sweep(u, change - 0.025, change + 0.125);
    const settle = (u: number) => sweep(u, change + 0.135, change + 0.265);
    const oldY = (u: number) => gap * (calm ? 0.48 : 0.53 * slide(u));
    const newY = (u: number) => -gap * (calm ? 0.48 : 0.47 * (1 - settle(u)));
    const oldLife = (u: number) => sweep(u, 0, 0.085) * (1 - sweep(u, change + 0.105, change + 0.215));
    const newLife = (u: number) => sweep(u, change + 0.02, change + 0.13) * (1 - sweep(u, 0.825, 0.965));
    const scale = (v: number) => flat ? Math.sqrt(v) : 0.78 + 0.22 * v;
    const opacity = (v: number) => flat ? (v > 0.025 ? 1 : 0) : v;
    const draw = (u: number) => sweep(u, start, crossed);
    const line = (u: number) => Math.sqrt(oldLife(u)) * (calm ? draw(u) : sweep(u, start, start + 0.035));
    const stroke = h * weight * pressure * 1.18;

    // A chisel-edged strip keeps the letters distinct from a busy scene and travels with each line.
    for (const prior of [true, false]) {
      const life = prior ? oldLife : newLife;
      const y = prior ? oldY : newY;
      const half = prior ? reach : end;
      const cap = prior ? h : n;
      fx.ribbon({ name: 'highlight', color: prior ? 'secondary' : 'accent', segments: 24, glow: 0,
        path: (s, u) => [(2 * s - 1) * (half + 0.055 * cap) * scale(life(u)),
          y(u) + (0.02 + curl * (s - 0.5)) * cap * scale(life(u))],
        width: u => cap * (0.76 + 2 * padding) * scale(life(u)), alpha: u => opacity(life(u)),
        taper: s => 1 - 0.22 * (s ** 12 + (1 - s) ** 12),
      });
    }
    fx.text({ name: 'original', text: old, color: flat || fx.recoloured('original') ? 'accent' : 'core', pos: u => [0, oldY(u)],
      size: u => h * scale(oldLife(u)), alpha: u => opacity(oldLife(u)) });
    // A single pressure stroke: dry hairline at the start, a bowed belly and a flick off the right edge.
    for (const rim of [true, false]) {
      fx.ribbon({ name: 'strike', color: rim ? 'secondary' : 'bad', segments: 36, glow: 0,
        head: calm ? 1 : draw, width: u => stroke * line(u) * (rim ? 1.42 : 1), alpha: u => opacity(line(u)),
        path: (s, u) => [(2 * s - 1) * reach * scale(oldLife(u)), oldY(u) + h * scale(oldLife(u)) *
          (0.06 + slant * (s - 0.5) + curl * Math.sin(6.28 * s) - 0.025 * Math.sin(Math.PI * s))],
        taper: s => 0.62 + 0.52 * Math.sin(Math.PI * s) - 0.37 * s ** 6,
      });
    }
    fx.text({ name: 'correction', text: next, color: 'primary', pos: u => [0, newY(u)],
      size: u => n * scale(newLife(u)), alpha: u => opacity(newLife(u)) });
    // A separate pen pass under the replacement finishes with an upturned tip.
    fx.ribbon({ name: 'flourish', color: 'primary', segments: 32, glow: 0,
      alpha: u => opacity(newLife(u) * sweep(u, change + 0.08, change + 0.135)),
      head: calm ? 1 : u => sweep(u, change + 0.085, change + 0.235),
      width: u => n * weight * pressure * 0.88 * newLife(u) * sweep(u, change + 0.08, change + 0.135),
      path: (s, u) => [end * (2 * s - 1) * scale(newLife(u)), newY(u) - n * scale(newLife(u)) *
        (0.46 + padding + 0.075 * Math.sin(Math.PI * s) - 0.06 * s ** 5)],
      taper: s => (0.48 + 0.8 * Math.sin(Math.PI * Math.sqrt(s))) * (1 - s ** 5),
    });
    fx.sound('pop', { at: change * fx.duration, pitch: 1.35, volume: 0.36 });
  },
});
