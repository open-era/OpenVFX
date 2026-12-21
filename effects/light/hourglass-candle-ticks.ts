import { defineEffect, ease } from '../../core/index.ts';
import { candleScale, candleTongue, clockGlass, clockSand, timeWax } from '../../shapes/hourglass-candle-ticks.ts';

type Control = 'timer' | 'breadth' | 'spacing' | 'wax' | 'flame' | 'ticks' | 'turn' | 'chase' | 'heat';

export default defineEffect({
  id: 'light.hourglass-candle-ticks', title: 'Hourglass lights the candle marks', category: 'light',
  use: 'Centre on a timed puzzle when turning the hourglass starts a new countdown on the two marked candles.',
  find: {
    en: ['hourglass flips candle markings glow', 'turn over sand timer', 'candle clock graduations light up', 'enchanted countdown candles'],
    zh: ['沙漏翻转点亮蜡烛刻度', '沙漏倒计时', '烛钟刻度发光', '计时蜡烛'],
  },
  events: ['scene.change'], timing: 'once', duration: 3.2, extent: 2.1, extentMax: 2.45,
  kind: 'glow', objects: ['hourglass', 'candles'], elemental: true,
  params: {
    timer: { default: 1.48, min: 1.15, max: 1.62, about: 'Scale of the rotating sand timer including its frame.' },
    breadth: { default: 1, min: 0.79, max: 1.17, about: 'Width of the bulbs and their turned end caps.' },
    spacing: { default: 1.52, min: 1.38, max: 1.79, about: 'Distance from the axle to each candle.' },
    wax: { default: 0.32, min: 0.24, max: 0.4, about: 'Half-width of each wax pillar and its graduated scale.' },
    flame: { default: 0.34, min: 0.2, max: 0.46, about: 'Size of the flame above each wick.' },
    ticks: { default: 5, min: 3, max: 7, about: 'Number of engraved time divisions on each candle.' },
    turn: { default: 0.98, min: 0.62, max: 1.27, about: 'Seconds for the timer to turn over.' },
    chase: { default: 0.81, min: 0.42, max: 1.03, about: 'Seconds for light to climb from the lowest mark to the highest.' },
    heat: { default: 1, min: 0.42, max: 1.43, about: 'Strength of the flare in the candle flames and illuminated engravings.' },
  },
  variants: {
    sundial: { about: 'A broad amber timer with three heavy divisions lights in quick succession.',
      colors: ['#e79838', '#883e29', '#ffda65', '#fff7c0'], params: { ticks: 3, wax: 0.39, breadth: 1.16, chase: 0.48 } },
    midnight: { about: 'Seven fine blue lines count a long watch under low flames.',
      colors: ['#5175ce', '#322660', '#58deee', '#d9ffff'], params: { ticks: 7, turn: 1.24, flame: 0.23, chase: 1.02, timer: 1.22 } },
    lastChance: { about: 'A hurried turn sets off tall scarlet flames and an abrupt blaze of light.',
      colors: ['#e53f42', '#691c46', '#ff9438', '#fff6ce'], speed: 1.24, params: { flame: 0.45, turn: 0.64, chase: 0.43, heat: 1.41, spacing: 1.7 } },
  },
  build(fx) {
    const { timer, breadth, spacing, wax, flame, ticks, turn, chase, heat } = fx.p as Record<Control, number>;
    const smooth = (x: number) => ease.smooth(Math.min(1, Math.max(0, x)));
    const calm = fx.reduced;
    const phase = fx.rand.angle();
    const grain = fx.rand.range(1, 35);
    const count = Math.round(ticks);
    const dur = fx.duration;
    const lock = 0.38 + turn;
    const strength = Math.sqrt(fx.intensity);
    const scale = (u: number) => strength*smooth(u/0.11)*smooth((0.98-u)/0.17);
    const flip = (u: number) => smooth((u*dur-0.38)/turn);
    const rot = (u: number) => calm ? 0 : Math.PI*flip(u) - 0.13*Math.sin(Math.PI*smooth((u*dur-0.19)/0.27));
    const size = (u: number) => timer*scale(u)*(1-(calm ? 0 : 0.31)*Math.sin(Math.PI*flip(u)));
    const drain = (u: number) => smooth((u*dur-lock+0.03)/(dur*0.91-lock));
    const rise = (u: number) => (u*dur-lock)/chase;
    const front = (u: number) => (count-1)*rise(u);
    const flare = (u: number) => smooth((rise(u)+0.12)*6)*smooth((1.28-rise(u))*4);
    fx.shape(clockSand, { name: 'sand', dur, size, rot, color: 'accent', color2: 'primary', color3: 'core', glow: 0.22,
      p: { breadth, grain, tipped: u => smooth((flip(u)-0.58)/0.39), drain, calm: calm ? 1 : 0,
        flow: u => smooth((u*dur-lock+0.1)/0.16)*smooth((0.91-u)/0.06) } });
    fx.shape(clockGlass, { name: 'hourglass', dur, size, rot, color: 'primary', color2: 'secondary', color3: 'core',
      p: { breadth } });
    for (const side of [-1, 1]) {
      const offset = fx.rand.angle();
      const drip = fx.rand.range(0.08, 0.18);
      const flicker = (u: number) => calm ? 0 : 0.64*Math.sin(34*u+offset)+0.36*Math.sin(51*u+phase);
      const height = (u: number) => flame*(1+0.09*flicker(u)+(calm ? 0.05 : 0.23)*heat*flare(u));
      const pillar = { dur, size: scale, pos: (u: number): [number, number] => [side*spacing*scale(u), -0.32*scale(u)] };
      fx.shape(timeWax, { ...pillar, name: 'candles', color: 'primary', color2: 'secondary', color3: 'accent', p: { breadth: wax, drip } });
      fx.shape(candleScale, { ...pillar, name: 'markings', color: 'accent', color2: 'secondary', color3: 'core',
        glow: 0.24*heat, p: { count, breadth: wax, front, heat } });
      fx.shape(candleTongue, { name: 'flames', dur, size: u => 1.52*height(u)*scale(u),
        pos: u => [side*spacing*scale(u), (0.45+0.66*height(u))*scale(u)],
        alpha: u => smooth((u-0.045)/0.085)*smooth((0.905-u)/0.105),
        color: 'accent', color2: 'primary', color3: 'core', glow: 0.4*heat,
        p: { bend: u => 0.22*flicker(u)-0.07*side, burn: heat } });
    }
    fx.signal('turned', lock);
    fx.sound('hit', { at: lock, volume: 0.24 });
  },
});
