import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { frostLetter, snowSeal } from '../../shapes/snowflake-shadows.ts';

// Leftmost flake is bit 4. Each row can drift independently before it registers.
const letters: Record<string, number[]> = {
  A: [14,17,17,31,17,17,17], B: [30,17,17,30,17,17,30], C: [15,16,16,16,16,16,15],
  D: [30,17,17,17,17,17,30], E: [31,16,16,30,16,16,31], F: [31,16,16,30,16,16,16],
  G: [14,17,16,23,17,17,14], H: [17,17,17,31,17,17,17], I: [31,4,4,4,4,4,31],
  J: [15,2,2,2,2,18,12], K: [17,18,20,24,20,18,17], L: [16,16,16,16,16,16,31],
  M: [17,27,21,21,17,17,17], N: [17,25,25,21,19,19,17], O: [14,17,17,17,17,17,14],
  P: [30,17,17,30,16,16,16], Q: [14,17,17,17,21,18,13], R: [30,17,17,30,20,18,17],
  S: [15,16,16,14,1,1,30], T: [31,4,4,4,4,4,4], U: [17,17,17,17,17,17,14],
  V: [17,17,17,17,17,10,4], W: [17,17,17,21,21,21,10], X: [17,17,10,4,10,17,17],
  Y: [17,17,10,4,4,4,4], Z: [31,1,2,4,8,16,31],
  '0': [14,17,19,21,25,17,14], '1': [4,12,4,4,4,4,14], '2': [14,17,1,2,4,8,31],
  '3': [30,1,1,14,1,1,30], '4': [2,6,10,18,31,2,2], '5': [31,16,16,30,1,1,30],
  '6': [14,16,16,30,17,17,14], '7': [31,1,2,4,8,8,8], '8': [14,17,17,14,17,17,14],
  '9': [14,17,17,15,1,1,14], '!': [4,4,4,4,4,0,4], '?': [14,17,1,2,4,0,4],
  '+': [0,4,4,31,4,4,0], '-': [0,0,0,31,0,0,0], '.': [0,0,0,0,0,0,4],
};

export default defineEffect({
  id: 'text.snowflake-shadows', title: 'Snowflake shadow lettering', category: 'text',
  use: 'Centre a wintry clue or ready cue on the screen; pass a short word or score as text for the flakes to spell.',
  find: {
    en: ['snowflake shadows spell out words', 'snowflakes forming letters', 'winter message reveal', 'frost writing', 'snow crystal lettering'],
    zh: ['雪花影子拼成文字', '雪花聚成字母', '冰晶文字', '冬日提示'],
  },
  events: ['ui.ready', 'score.gain'], needs: ['text'], timing: 'once', duration: 2.6,
  extent: 4.4, extentMax: 5.6, kind: 'glyph', objects: [], elemental: true,
  params: {
    span: { default: 3.2, min: 2.4, max: 4.1, about: 'Half the space reserved for the message in units.' },
    flake: { default: 0.62, min: 0.48, max: 0.74, about: 'Radius of a snow crystal in letter grid cells.' },
    cast: { default: 0.19, min: 0.08, max: 0.32, about: 'Diagonal distance from each lit crystal to its shadow in cells.' },
    scatter: { default: 2.2, min: 0.65, max: 2.8, about: 'Distance in cells that rows travel into the letters.' },
    gather: { default: 0.36, min: 0.22, max: 0.5, about: 'Share of the play spent aligning the crystals.' },
    seal: { default: 0.77, min: 0.5, max: 1.05, about: 'Size of the large snow crystals above and below the word.' },
    count: { default: 24, min: 8, max: 48, about: 'Number of loose ice grains shed by the settling letters.' },
  },
  variants: {
    midnight: { about: 'Deep blue shadows under a slow, wide swirl of silver frost.', colors: ['#b9e6ff','#273879','#78bbfb'], params: { scatter: 2.8, gather: 0.5, cast: 0.3, seal: 1 } },
    whisper: { about: 'A compact hint with fine crystals and very little loose snow.', params: { span: 2.4, flake: 0.51, seal: 0.52, count: 8, scatter: 0.8 }, speed: 1.2 },
    sunrise: { about: 'Broad pink and gold snowflakes lock together quickly for a reward.', colors: ['#ffc555','#883b70','#fff3ce'], params: { gather: 0.24, count: 44, flake: 0.72, span: 3.9 } },
  },
  build(fx) {
    const { span, flake, cast, scatter, gather, seal, count } = fx.p as Record<
      'span' | 'flake' | 'cast' | 'scatter' | 'gather' | 'seal' | 'count', number>;
    const word = fx.label.trim() || 'SNOW';
    const chars = Array.from(word.toUpperCase());
    const grid = chars.length <= 8 && chars.every(c => c === ' ' || letters[c]);
    const cell = Math.min(span / 8, span / (chars.length * 3.2));
    const travel = fx.reduced ? 0.12 : 1;
    const spin = fx.rand.range(-0.45,0.45);
    const open = (u: number) => ease.smooth(clamp01(u / 0.14));
    const close = (u: number) => ease.smooth(clamp01((u - 0.72) / 0.24));
    const drift = (u: number) => travel * (1 - ease.smooth(clamp01(u / gather)) + 0.7 * close(u));
    const envelope = (u: number) => open(u) * (1 - close(u));
    if (grid) {
      chars.forEach((c,index) => {
        if (c === ' ') return;
        const [r0,r1,r2,r3,r4,r5,r6] = letters[c]! as [number,number,number,number,number,number,number];
        const phase = fx.rand.range(0,6.28);
        const x = (index - (chars.length - 1)/2) * 6.4 * cell;
        fx.shape(frostLetter, {
          name: 'letters', dur: fx.duration * 0.96, size: 6*cell,
          pos: u => [x, drift(u)*cell*1.6*Math.sin(phase)],
          color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.08,
          alpha: envelope,
          p: { r0,r1,r2,r3,r4,r5,r6, phase, cast, scale: flake,
            spread: u => drift(u)*scatter, turn: u => drift(u)*2.6 + spin,
            melt: u => 1 - envelope(u) },
        });
      });
    } else {
      // Let the host font keep the original script when there is no crystal stencil.
      const cap = Math.min(span * 0.52, 1.4*span/chars.length);
      for (const shadow of [true,false]) {
        fx.text({ name: 'letters', text: word, dur: fx.duration*0.96,
          pos: u => shadow ? [cap*cast*0.45,-cap*cast*0.45] : [0,cap*drift(u)*0.32],
          color: shadow ? 'secondary' : 'primary', size: u => cap*envelope(u), alpha: envelope });
      }
    }
    const height = grid ? 3.6*cell : span*0.34;
    for (const side of [-1,1]) {
      fx.shape(snowSeal, { name: 'crystals', dur: fx.duration * 0.96,
        size: u => seal*envelope(u)*(1+0.12*Math.sin(Math.PI*u)),
        pos: u => [side*span*0.63*drift(u),side*(height+seal*(0.91+0.36*drift(u)))],
        rot: u => side*(spin+drift(u)*1.8), color: 'secondary', color2: 'accent', color3: 'primary',
        p: { cast: 0.72*cast, weight: flake*0.12 }, alpha: envelope, glow: 0.15 });
    }
    fx.sprites({ name: 'iceDust', sprite: 'mote', count: count*fx.intensity,
      from: { shape: 'box', w: 1.85*span, h: height*2.4 }, at: gather*1.45, emit: 0.62,
      life: [0.44,0.94], speed: [0.08,0.52], gravity: 0.84, drag: 1.2,
      size: [0.038,0.089], sizeOver: keys([0,0],[0.22,1],[0.63,0.74],[1,0]),
      color: ['core','accent','primary'], glow: 0.38 });
    fx.sound('hit', { at: gather*fx.duration*0.96, pitch: 1.65, volume: 0.19 });
  },
});
