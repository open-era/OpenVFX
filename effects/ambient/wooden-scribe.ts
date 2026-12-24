import { defineEffect, keys } from '../../core/index.ts';
import { penStroke, script, turnedWood, writingPaper } from '../../shapes/wooden-scribe.ts';

type Point = readonly [number, number, number];
type Motion = (u: number) => Point;
const unit = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => unit(x) ** 2 * (3 - 2 * unit(x));
function between(a: Point, b: Point, t: number): Point {
  return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2])];
}


export default defineEffect({
  id: 'ambient.wooden-scribe', category: 'ambient', title: 'Wooden scribe drawing dark letters',
  use: 'Centre on a new journal entry to have a jointed wooden figure write INK on a scroll and underline it.',
  find: {
    en: ['wooden figure drawing dark letters', 'wooden puppet writing in black ink', 'wind-up scribe', 'mannequin lettering a scroll', 'hand drawn ink calligraphy'],
    zh: ['木偶书写黑色字母', '木头人写字', '木偶蘸墨写字', '卷轴上的手写字母'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 4, extent: 2.25, extentMax: 2.9,
  kind: 'glyph', objects: ['scribe', 'scroll', 'arm', 'brush'],
  params: {
    radius: { default: 1, min: .68, max: 1.25, about: 'Size of the puppet and its writing desk together.' },
    width: { default: .107, min: .085, max: .143, about: 'Half-width of the brush under pressure.' },
    height: { default: 1, min: .68, max: 1.13, about: 'Height of the capitals relative to the ruled margin.' },
    slant: { default: .09, min: -.17, max: .28, about: 'Lean of the upright strokes towards the right.' },
    pace: { default: .65, min: .47, max: .72, about: 'Fraction of the play spent putting down the strokes.' },
    head: { default: .56, min: .43, max: .65, about: 'Radius of the turned wooden head.' },
    count: { default: 6, min: 2, max: 14, about: 'Droplets flicked out at each fresh dip of the brush.' },
    reach: { default: 1, min: .72, max: 1.23, about: 'Length of the handle above the nib.' },
  },
  variants: {
    copperplate: { about: 'A small meticulous hand forms tall fine italic letters.', speed: .8, params: { head: .45, width: .085, slant: .27, height: 1.12, pace: .72, count: 2 } },
    stamp: { about: 'A big-headed toy dashes off squat, heavy strokes of vermilion.', speed: 1.34, params: { head: .65, width: .142, height: .8, pace: .48, count: 14 }, parts: { letters: { colors: '#a5212b' }, drops: { colors: '#b02439' } } },
    nightSchool: { about: 'A moonlit puppet draws luminous writing on a midnight scroll.', colors: ['#78c6ec','#5f5899','#e2efff'], parts: { scroll: { colors: ['#22213b','#303467','#6d97bb'] }, letters: { colors: '#94fff6' } }, params: { reach: 1.22, slant: -.16, count: 10 } },
    neonLetters: { about: 'Hot magenta neon letters glow inside an aqua tube frame on a black sign board, for a night-market sign or arcade marquee.', colors: ['#ff2d95', '#7a00ff', '#00e5ff', '#fff0fb'], speed: 1.1, params: { width: .143, height: 1.02, slant: .12, pace: .68, count: 12 }, parts: { scribe: { colors: ['#a13cff', '#3b0d6b', '#ff4fd8'] }, arm: { colors: ['#a13cff', '#3b0d6b', '#ff4fd8'] }, brush: { colors: ['#a13cff', '#3b0d6b', '#ff4fd8'] }, scroll: { colors: ['#070714', '#10102c', '#00e5ff'] }, letters: { colors: ['#ff2d95', '#fff2ff'], blend: 'add' }, drops: { colors: ['#00e5ff', '#ff2d95'], blend: 'add' } } },
  },
  build(fx) {
    const { radius, width, height, slant, pace, head, count, reach } = fx.p as Record<
      'radius' | 'width' | 'height' | 'slant' | 'pace' | 'head' | 'count' | 'reach', number>;
    const scale = radius * Math.sqrt(fx.intensity);
    const seed = fx.rand.range(1, 15);
    const tilt = fx.rand.range(-.085, .085);
    const calm = fx.reduced;
    const size = (u: number) => scale * (.78 + .22 * smooth(u / .08)) * (1 - smooth((u - .85) / .13));
    const page = (x: number, y: number): Point => [x + slant * y, -.72 + y * height, 0];
    const strokes = script.map(([x,y,xx,yy]) => [page(x,y), page(xx,yy)] as const);
    const clock = (u: number) => (u - .08) / pace * 11;
    const pen: Motion = u => {
      const t = clock(u);
      const i = Math.max(0, Math.min(9, Math.floor(t)));
      const [a,b] = strokes[i]!;
      const dt = t - i;
      if (t < 0) return between([-.94,.08,.25], a, smooth(u / .08));
      if (i === 9) return between(a,b,smooth(dt / 1.58));
      if (dt <= .73) return between(a,b,smooth(dt / .73));
      const v = smooth((dt - .73) / .27);
      const [x,y] = between(b, strokes[i + 1]![0], v);
      return [x,y,.32*Math.sin(Math.PI*v)];
    };
    const tip: Motion = u => calm ? [1.33,-1.18,.25] : between(pen(u),[1.52,-.17,.39],smooth((clock(u)-10.58)/.78));
    // The scroll defines z=0. Foreshorten the shoulder behind it and lift the wrist towards the viewer.
    const project = ([x,y,z]: Point, u: number): [number, number] => {
      const k = size(u) * (1 + .07*z);
      return [k*x, k*(y+.23*z)];
    };
    const handle = (s: number): Motion => u => {
      const [x,y,z] = tip(u);
      return [x + s * reach * (.36 - .31*x + tilt), y + s * reach * .94, z + .26*s];
    };
    const wrist = handle(.43);
    const shoulder: Motion = u => [.245+.045*wrist(u)[0],.64,-.26];
    const elbow: Motion = u => {
      const a = shoulder(u), b = wrist(u);
      const mid = between(a,b,.5);
      const bend = Math.sqrt(Math.max(.08, 1.07 - ((b[0]-a[0])**2 + (b[1]-a[1])**2 + (b[2]-a[2])**2)/4));
      return [mid[0]+.73*bend,mid[1]+.20*bend,mid[2]+.65*bend];
    };
    const natural = (name: string) => fx.recoloured(name) ? 'primary' : 'gold';
    const timber = (name: string, where: Motion, w: number, h: number, peg = 0, face = 0) => {
      fx.shape(turnedWood, { name, pos: u => project(where(u), u), size: [u => size(u)*w, u => size(u)*h],
        color: natural(name), color2: 'secondary', color3: 'accent', glow: 0,
        rot: u => face ? tilt - .11*wrist(u)[0] : 0,
        p: { seed: seed + w, peg, face, gaze: u => .14*wrist(u)[0], blink: keys([0,1],[.36,1],[.38,.06],[.4,1],[1,1]) } });
    };
    const rod = (name: string, a: Motion, b: Motion, w: number) => {
      fx.shape(turnedWood, { name, pos: u => project(between(a(u),b(u),.5),u),
        size: [u => size(u)*w, u => {
          const [x,y] = project(a(u),u), [xx,yy] = project(b(u),u);
          return .56*Math.hypot(xx-x,yy-y) + .045*size(u);
        }], rot: u => {
          const [x,y] = project(a(u),u), [xx,yy] = project(b(u),u);
          return Math.atan2(x-xx,yy-y);
        }, color: natural(name), color2: 'secondary', color3: 'accent', glow: 0, p: { seed } });
    };
    timber('scribe', () => [-.19,.43,-.36],.52,.59);
    rod('scribe', () => [-.62,.68,-.32], () => [-1.46,.13,-.08],.175);
    timber('scribe', () => [-.58,.65,-.25],.2,.2,1);
    timber('scribe', u => [-.25+.18*wrist(u)[0],1.36+.045*wrist(u)[1],-.22],head,head*1.06,0,1);
    fx.shape(writingPaper, { name: 'scroll', pos: u => project([0,-.72,0],u), size: [u => 2.11*size(u), u => 1.03*size(u)],
      color: fx.recoloured('scroll') ? 'primary' : fx.look.backdrop === 'light' ? 'gold' : 'core',
      color2: fx.recoloured('scroll') ? 'secondary' : 'primary', color3: 'accent', p: { seed }, glow: 0 });
    timber('scribe', () => [-1.48,.085,.09],.22,.21,1);
    fx.shape(penStroke, { name: 'letters', pos: u => project([0,-.72,0],u),
      size: [u => 1.72*size(u), u => .92*size(u)], glow: 0, color: 'primary', color2: 'secondary',
      p: { clock: calm ? 11 : clock, weight: width, slant, height, seed,
        tone: fx.recoloured('letters', true) ? 1 : fx.recoloured() ? .24 : .095 } });
    for (const i of [0,3,6,9]) {
      const [a] = strokes[i]!;
      const at = (.08 + i*pace/11)*fx.duration;
      if (!calm) fx.field({ name: 'drops', at, from3d: { shape: 'sphere', at: [a[0]*scale,a[1]*scale,.016*scale], r: .03*scale },
        count: Math.round(count*fx.intensity), life: [.15,.31], sprite: 'mote', gravity: 4.3*scale, speed: [.48*scale,1.58*scale],
        drag: 1, dragZ: 1.3, size: [.033*scale,.063*scale], sizeOver: u => 1-u*u, color: ['secondary','accent'], glow: 0 });
      fx.sound('hit', { at, volume: .09, pitch: 1.3 + i*.03 });
    }
    rod('arm',shoulder,elbow,.164);
    timber('arm',shoulder,.197,.197,1);
    rod('arm',elbow,wrist,.137);
    timber('arm',elbow,.17,.17,1);
    rod('brush',handle(.18),handle(1.12),.08);
    fx.ribbon({ name: 'brush', path: (s,u) => project(handle(.23*s)(u),u), width: u => size(u)*width*1.32,
      alpha: u => 1 - smooth((u-.85)/.12), taper: s => .09+.91*Math.sin(s*2.13), color: ['secondary','primary','accent'], glow: 0, segments: 8 });
    timber('arm',wrist,.165,.154,1);
  },
});
