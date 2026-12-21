import { clamp01, defineEffect } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { channelBed, channelCoil, slipNozzle } from '../../shapes/ceramic-channel-print.ts';

function smooth(t: number) {
  const x = clamp01(t);
  return x*x*(3 - 2*x);
}

// Four strokes and three half turns on the ground build plate. Reflect across the bed's midline on
// alternate courses so the last point of one is the first of the next.
function tip(distance: number, span: number, turn: number, direction: number): Vec2 {
  const stride = 2*span + Math.PI*turn;
  const row = Math.min(3, Math.floor(distance / stride));
  const along = distance - row*stride;
  const theta = Math.max(0, along - 2*span) / turn;
  const x = (row % 2 ? -1 : 1) * (Math.min(span, along-span) + turn*Math.sin(theta));
  const y = direction * turn * (2 - 2*row + Math.cos(theta));
  return [x, y];
}

export default defineEffect({
  id: 'tech.ceramic-channel-print', category: 'tech', title: 'Ceramic channels printing in layers',
  use: 'Place at the centre of a fabrication station as the nozzle stacks clay walls around open flow channels.',
  find: {
    en: ['ceramic channels printing in layers', 'extrude clay walls', '3D print open channels', 'serpentine ceramic print', 'layered slip deposition'],
    zh: ['陶瓷流道逐层打印', '挤出陶泥', '陶瓷三维打印', '蛇形槽打印', '泥条层层堆叠'],
  },
  kind: 'trace', objects: ['bed', 'nozzle'], events: ['spawn'],
  timing: 'once', duration: 5.4, extent: 2.4, extentMax: 2.95,
  params: {
    span: { default: 1.02, min: 0.64, max: 1.38, about: 'Half the length of each straight run.' },
    turn: { default: 0.34, min: 0.3, max: 0.42, about: 'Radius of the returns, setting the channel spacing.' },
    bead: { default: 0.115, min: 0.09, max: 0.14, about: 'Radius of each ribbon of wet clay.' },
    layers: { default: 3, min: 2, max: 4, about: 'Number of courses stacked on the plate.' },
    lift: { default: 0.085, min: 0.055, max: 0.11, about: 'Vertical rise between courses in effect units.' },
    barrel: { default: 0.43, min: 0.3, max: 0.54, about: 'Half the height of the dispensing head.' },
    printTime: { default: 3.95, min: 3, max: 4.25, about: 'Seconds spent laying down all courses before retracting.' },
  },
  variants: {
    terracotta: { about: 'Lay two thick earthen coils at a leisurely pace.', colors: ['#ed9654','#873e31','#ffd5a2'], params: { layers: 2, bead: 0.14, barrel: 0.52, printTime: 4.25 } },
    porcelain: { about: 'Build a tall compact porcelain insert with fine blue seams.', colors: ['#dae6ff','#36547c','#68b7de'], params: { layers: 4, span: 0.7, bead: 0.095, lift: 0.1 } },
    wideBore: { about: 'Print long, widely spaced runs for a large flow plate.', params: { turn: 0.42, span: 1.38, printTime: 3.35, barrel: 0.34 }, parts: { bed: { off: true } } },
  },
  build(fx) {
    const { span, turn, bead, layers, lift, barrel, printTime } = fx.p as Record<
      'span' | 'turn' | 'bead' | 'layers' | 'lift' | 'barrel' | 'printTime', number>;
    const count = Math.round(layers);
    const grain = fx.rand.range(1, 24);
    const pitch = Math.min(lift, (1.49*turn - 1.65*bead)/(count-1));
    const box = span + 2.44*turn + 0.49;
    const length = 8*span + 3*Math.PI*turn;
    const start = 0.32;
    const duration = fx.duration;
    const course = printTime / count;
    const size = (u: number) => Math.sqrt(fx.intensity) * smooth(u*duration/0.27) * smooth((duration*(1-u)-0.12)/0.6);
    const base = 0.04;
    const progress = (u: number) => clamp01((u*duration-start)/printTime);
    const calm = fx.reduced;
    const direction = (i: number) => i % 2 ? -1 : 1;
    const amount = (u: number, i: number) => calm ? smooth(progress(u)) : clamp01((progress(u)*count-i)/0.96);
    fx.shape(channelBed, {
      name: 'bed', space: 'ground', dur: duration, pos: [0, 0, base], size: u => box*size(u),
      color: 'primary', color2: 'secondary', color3: 'accent', p: { box, span, turn, flat: 1 },
    });
    fx.shape(channelCoil, {
      name: 'walls', space: 'ground', dur: duration, pos: [0, 0, base + 0.02],
      size: u => amount(u,0) > 0 ? box*size(u) : 0,
      color: 'secondary', color2: 'secondary', color3: 'secondary',
      p: { box, span, turn, bead: bead*1.09, direction: 1, travel: u => length*amount(u,0), grain, flat: 1 },
    });
    for (let i = 0; i < count; i++) {
      const top = i === count - 1;
      const riseY = pitch * 0.72 * i;
      const riseZ = base + 0.045 + pitch * 1.65 * i;
      fx.shape(channelCoil, {
        name: top ? 'rim' : 'walls', space: 'ground', dur: duration, pos: u => [0, riseY*size(u), riseZ*size(u)],
        size: u => amount(u,i) > 0 ? box*size(u) : 0,
        color: top ? 'accent' : 'primary', color2: 'secondary', color3: top ? 'core' : 'accent',
        p: { box, span, turn, bead, direction: calm ? 1 : direction(i), travel: u => length*amount(u,i), grain: grain+i, flat: 1 },
      });
    }
    const headSize = (u: number) => barrel*size(u)*smooth((start+printTime+0.48-u*duration)/0.32);
    const head = (u: number): [number, number, number] => {
      const n = progress(u)*count;
      const i = Math.min(count-1,Math.floor(n));
      const [x,y] = tip(length*amount(u,i),span,turn,calm ? 1 : direction(i));
      const step = calm ? count-1 : i + (i<count-1 ? smooth((n-i-0.96)/0.04) : 0);
      const retract = smooth((u*duration-start-printTime)/0.42);
      return [
        x*size(u),
        (y + pitch*0.72*step)*size(u),
        (base + 0.045 + pitch*1.65*step + retract*barrel)*size(u) + 0.9*headSize(u),
      ];
    };
    const barrelWidth = fx.rand.range(0.62, 0.72);
    fx.shape(slipNozzle, {
      name: 'nozzle', space: 'ground', facing: 'upright', dur: duration, pos: head, size: [u => barrelWidth*headSize(u),headSize],
      color: 'primary', color2: 'secondary', color3: 'accent', p: { fillLevel: u => 1-progress(u) },
    });
    for (let i=0; i<count; i++) fx.sound('hit', { at: start+course*i, volume: 0.13, pitch: 0.8+0.11*i });
    fx.signal('printed',start+printTime);
    fx.feel({ at: start+printTime, shake: 0.03 });
  },
});
