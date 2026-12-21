import { defineEffect, ease } from '../../core/index.ts';
import { calendarStock, calendarLeaf, calendarLoops } from '../../shapes/new-year-calendar-flip.ts';

const unit = (x: number) => Math.max(0, Math.min(1, x));

export default defineEffect({
  id: 'celebration.new-year-calendar-flip',
  title: 'New Year calendar flip',
  category: 'celebration',
  use: 'Play over the date display at midnight to turn December 31 into January 1 of the next year.',
  find: {
    en: ['new year calendar flip', 'December 31 to January 1', 'tear off calendar page', 'midnight year change', 'New Year’s Eve countdown'],
    zh: ['新年日历翻页', '跨年倒计时', '十二月三十一日翻到元旦', '新年台历', '撕日历'],
  },
  events: ['scene.change', 'level.start'],
  timing: 'once', duration: 2.4, extent: 2.45, extentMax: 3.4,
  kind: 'peel', objects: ['backboard', 'binding', 'january'],
  params: {
    year: { default: 2027, min: 1001, max: 9999, about: 'Year on the incoming January page, rounded to a whole year.' },
    radius: { default: 1.74, min: 1.25, max: 2.1, about: 'Half-size of the calendar and its binding.' },
    depth: { default: 0.11, min: 0.06, max: 0.19, about: 'Thickness of the paper stack below the page.' },
    spacing: { default: 0.52, min: 0.39, max: 0.62, about: 'Distance of each wire loop from the middle of the binder.' },
    typeSize: { default: 1, min: 0.78, max: 1.14, about: 'Scale of the large day of the month.' },
    curl: { default: 0.24, min: 0.1, max: 0.4, about: 'Depth and diagonal sweep of the rolled paper edge.' },
    turnTime: { default: 0.69, min: 0.46, max: 0.89, about: 'Seconds the December sheet takes to turn.' },
    count: { default: 30, min: 8, max: 60, about: 'Number of confetti slips scattered from the binding.' },
    spread: { default: 1, min: 0.64, max: 1.25, about: 'How far the confetti fans out on each side.' },
  },
  variants: {
    pocket: { about: 'A compact pocket calendar with a quick flick and just a few paper slips.', params: { radius: 1.25, count: 10, turnTime: 0.46, spacing: 0.4, spread: 0.7 } },
    midnight: { about: 'An indigo and gold midnight calendar with a slow, deep curl.', colors: ['#edb949','#30204f','#fb7654','#fff1cb'], params: { depth: 0.18, curl: 0.4, turnTime: 0.89 } },
    parade: { about: 'A large scarlet parade calendar with oversized dates and a full confetti shower.', colors: ['#e54845','#21315d','#ffba42','#fff5d8'], params: { count: 60, spread: 1.2, radius: 2.05, typeSize: 1.12 } },
  },
  build(fx) {
    const { year, radius, depth, spacing, typeSize, curl, turnTime, count, spread } = fx.p as Record<
      'year' | 'radius' | 'depth' | 'spacing' | 'typeSize' | 'curl' | 'turnTime' | 'count' | 'spread', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const radiusNow = radius * k;
    const lean = Math.sin(fx.rand.angle()) * (calm ? 0.009 : 0.045);
    const start = 0.61;
    const finish = start + turnTime;
    const turn = (t: number) => ease.smooth(unit((t-start)/turnTime));
    const sizeAt = (t: number) => {
      const enter = unit(t/0.36);
      const bounce = calm ? 0 : 0.058 * Math.sin(Math.PI*unit((t-finish+0.1)/0.32));
      return radiusNow * (calm ? ease.outCubic(enter) : ease.outBack(enter)) * (1+bounce) * ease.smooth(unit((2.31-t)/0.43));
    };
    const rotAt = (t: number) => lean * (1-1.6*turn(t)) + (calm ? 0 : 0.065*Math.sin(Math.PI*turn(t)));
    const book = { dur: fx.duration, size: (u: number) => sizeAt(u*fx.duration), rot: (u: number) => rotAt(u*fx.duration), glow: 0 };
    const incoming = Math.round(year);
    fx.shape(calendarStock, { ...book, name: 'backboard', color: 'secondary', color2: 'primary', color3: 'accent', p: { depth } });
    fx.shape(calendarLeaf, { ...book, name: 'january', color: 'core', color2: 'secondary', color3: 'primary', p: { year: incoming, typeSize } });
    fx.shape(calendarLeaf, {
      name: 'december', dur: finish, size: u => sizeAt(u*finish), rot: u => rotAt(u*finish), glow: 0,
      color: 'core', color2: 'secondary', color3: 'accent',
      p: { old: 1, year: incoming-1, typeSize, curl: calm ? 0.035 : curl, turn: u => turn(u*finish) },
    });
    fx.shape(calendarLoops, { ...book, name: 'binding', color: 'primary', color2: 'secondary', color3: 'core', p: { spacing } });
    const launch = start + turnTime*0.65;
    const throwScale = (calm ? 0.27 : 1) * k * spread;
    for (const side of [-1,1]) {
      fx.sprites({
        name: 'confetti', sprite: 'square', count: count*fx.intensity/2, at: launch, emit: 0.11,
        from: { shape: 'box', w: 0.16*radiusNow, h: 0.56*radiusNow, at: [0.78*radiusNow*side,0.31*radiusNow] },
        dir: Math.PI/2-side*1.13, spread: 1.88, speed: [1.15*throwScale,2.65*throwScale],
        life: [0.43,0.88], gravity: 6.6*k, drag: 1.25, spin: [-9,9], rot: [-3,3],
        size: [0.065*k,0.104*k], aspect: [1.3,2.3], sizeOver: u => (1-u**3)*0.95,
        color: side<0 ? ['accent','primary','secondary'] : ['primary','accent','core'], glow: 0.14,
      });
    }
    fx.signal('newYear', finish);
    fx.sound('hit', { at: start, volume: 0.13, pitch: 1.55 });
    fx.sound('hit', { at: finish, volume: 0.24, pitch: 2.15 });
  },
});
