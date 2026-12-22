import { defineEffect } from '../../core/index.ts';
import { passingProfile, raisedBlind, roomGlass, windowJoinery } from '../../shapes/window-silhouette.ts';

function smooth(t: number) {
  const v = Math.min(1, Math.max(0, t));
  return v * v * (3 - 2 * v);
}

export default defineEffect({
  id: 'light.window-silhouette',
  title: 'Shadow crossing a lit window',
  category: 'light',
  use: 'Centre on a window to hint that someone is moving through the room behind it.',
  find: {
    en: ['dark figure passing lit window', 'silhouette walking behind glass', 'person crossing a backlit pane', 'shadow in a window'],
    zh: ['亮着灯的窗户前有黑影走过', '窗后人影', '背光的行人剪影', '人影掠过窗户'],
  },
  events: ['footstep'],
  timing: 'once', duration: 2.8,
  extent: 2.4, extentMax: 2.95,
  kind: 'shadow', objects: ['glass', 'blind', 'frame'],
  params: {
    span: { default: 2.25, min: 1.8, max: 2.85, about: 'Horizontal half-size of the window including the sill.' },
    height: { default: 0.96, min: 0.81, max: 1.045, about: 'Height of the passerby relative to the glass.' },
    breadth: { default: 1, min: 0.75, max: 1.26, about: 'Width of the silhouette and coat.' },
    lean: { default: 0.085, min: -0.025, max: 0.24, about: 'Forward lean of the head and shoulders.' },
    crossing: { default: 0.76, min: 0.5, max: 0.86, about: 'Fraction of the play occupied by the walk.' },
    steps: { default: 4, min: 2, max: 6, about: 'Number of footfalls during the crossing.' },
    trim: { default: 0.09, min: 0.058, max: 0.14, about: 'Thickness of the moulding around the pane.' },
    shine: { default: 0.15, min: 0.05, max: 0.29, about: 'Width of the diagonal streak of reflected light.' },
  },
  variants: {
    prowler: { about: 'A hunched figure slips quickly past a narrow opening.', speed: 1.32, params: { span: 1.83, lean: 0.24, height: 0.82, crossing: 0.63, steps: 3 } },
    manor: { about: 'A broad shadow paces across a long amber picture window.', colors: ['#ffc256', '#ac4934', '#ffedac'], params: { span: 2.85, breadth: 1.21, trim: 0.14, steps: 6 }, speed: 0.84 },
    frost: { about: 'A slim visitor passes close behind icy blue glass.', colors: ['#91dbff', '#505aa7', '#dffcff'], params: { height: 1.04, breadth: 0.81, trim: 0.061, shine: 0.28, lean: 0.01 } },
    forerunner: { about: 'A tall, slim shadow leans far forward and races across the pane ahead of its unseen owner.', speed: 1.32, params: { height: 1.04, breadth: 0.86, lean: 0.24, crossing: 0.56, steps: 2, shine: 0.26 } },
    mural: { about: 'A lone walking shadow crosses a bare wall with no lit pane, blind or frame, ready to pass over a mural.', parts: { glass: { off: true }, blind: { off: true }, frame: { off: true }, shadow: { colors: '#6a6678' } } },
  },
  build(fx) {
    const { span, height, breadth, lean, crossing, steps, trim, shine } = fx.p as Record<
      'span' | 'height' | 'breadth' | 'lean' | 'crossing' | 'steps' | 'trim' | 'shine', number>;
    const calm = fx.reduced;
    const pace = Math.round(steps);
    const lamp = fx.rand.range(-0.34, 0.34);
    const build = breadth * fx.rand.range(0.95, 1.05);
    const reach = 0.78 + 0.55 * build * height * 2 / span;
    const progress = (u: number) => Math.max(-0.5, Math.min(0.5, (u - 0.48) / crossing));
    const across = (u: number) => calm ? 0.38 * progress(u) : 2 * reach * progress(u);
    const stride = (u: number) => calm ? 0.42 : Math.cos(Math.PI * pace * (0.5 + progress(u)));
    const envelope = (u: number) => smooth(u / 0.14) * smooth((0.96 - u) / 0.16);
    const size = (u: number) => Math.sqrt(fx.intensity) * (fx.look.solid ? envelope(u) : 1);
    const box = [(u: number) => span * size(u), (u: number) => 2 * size(u)] as const;
    const alpha = (u: number) => fx.look.solid ? 1 : envelope(u);
    const base = { size: box, alpha, dur: fx.duration, glow: 0 };
    fx.shape(roomGlass, {
      ...base, name: 'glass', color: 'primary', color2: 'secondary', color3: 'accent',
      p: { lamp, shine, across, power: u => 0.82 + 0.18 * envelope(u) },
    });
    fx.shape(passingProfile, {
      ...base, name: 'shadow', color: 'secondary', color2: 'primary',
      p: { across, stride, height: height * 0.94, breadth: build, lean, ratio: span / 2,
        bounce: u => calm ? 0 : 0.036 * (1 - stride(u) ** 2),
        tone: fx.recoloured('shadow', true) ? 0.8 : 0.105 },
    });
    fx.shape(raisedBlind, {
      ...base, name: 'blind', color: 'secondary', color2: 'primary', color3: 'accent',
      p: { drop: 0.044 + 0.55 * trim, cord: fx.rand.range(0.37, 0.6) },
    });
    fx.shape(windowJoinery, {
      ...base, name: 'frame', color: 'secondary', color2: 'primary', color3: 'accent', p: { trim },
    });
    for (let i = 1; i < pace; i++) {
      fx.sound('hit', { at: fx.duration * (0.48 + crossing * (i / pace - 0.5)),
        volume: 0.11 + 0.08 * Math.sin(Math.PI * i / pace), pitch: fx.rand.range(0.49, 0.62) });
    }
  },
});
