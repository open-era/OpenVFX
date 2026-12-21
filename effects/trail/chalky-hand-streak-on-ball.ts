import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { gripBall, gripChalk } from '../../shapes/chalky-hand-streak-on-ball.ts';

export default defineEffect({
  id: 'trail.chalky-hand-streak-on-ball',
  title: 'Chalky hand streak on ball',
  category: 'trail',
  use: 'Place at the ball centre as a powdered hand slips across the leather and lifts away.',
  find: {
    en: ['chalky hand streak on ball', 'dry chalk grip smear', 'powdered finger trails on basketball', 'palm slides off ball'],
    zh: ['球面上的粉笔手痕', '篮球防滑粉拖痕', '手掌擦过球面', '指尖粉末划痕'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: 1.36,
  extent: 1.68,
  extentMax: 2.32,
  kind: 'trace',
  objects: ['ball'],
  params: {
    radius: { default: 1.14, min: 0.78, max: 1.46, about: 'Radius of the leather surface and its chalk print.' },
    dragTime: { default: 0.42, min: 0.22, max: 0.59, about: 'Seconds from first contact to the fingertips lifting.' },
    reach: { default: 1, min: 0.52, max: 1.06, about: 'How far the fingertips slide past the middle of the ball.' },
    spread: { default: 1, min: 0.82, max: 1.26, about: 'Splay between the tracks at release.' },
    pressure: { default: 1, min: 0.68, max: 1.18, about: 'Width of the palm and the loaded pads of chalk.' },
    curl: { default: 0.42, min: 0.15, max: 0.72, about: 'Curvature of the sweep over the round surface.' },
    dust: { default: 32, min: 10, max: 58, about: 'Loose grains kicked up as the grip breaks.' },
    throwSpeed: { default: 1.65, min: 0.8, max: 2.35, about: 'Release speed of the escaping powder.' },
    seam: { default: 0.018, min: 0.009, max: 0.036, about: 'Width of the recessed ball seams.' },
  },
  variants: {
    fingertip: { about: 'A quick narrow brush with little loose chalk.', params: { pressure: 0.7, reach: 0.59, dragTime: 0.23, dust: 12 }, scale: 0.82 },
    loadedGrip: { about: 'A heavy grip leaves broad prints and scatters a cloud at release.', params: { pressure: 1.17, spread: 1.22, dragTime: 0.56, dust: 57, throwSpeed: 2.28 }, colors: ['#ca642d', '#4d231d', '#efb56b', '#fff7d9'] },
    backspin: { about: 'A mirrored swipe hooks sharply around the far side.', mirror: true, params: { curl: 0.7, reach: 1.06, spread: 0.86 }, speed: 1.28 },
  },
  build(fx) {
    const { radius, dragTime, reach, spread, pressure, curl, dust, throwSpeed, seam } = fx.p as Record<
      'radius' | 'dragTime' | 'reach' | 'spread' | 'pressure' | 'curl' | 'dust' | 'throwSpeed' | 'seam', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const tilt = fx.rand.range(0.18, 0.46);
    const salt = fx.rand.range(0.1, 6.2);
    const duration = fx.duration;
    const drag = (u: number) => ease.out(clamp01((u * duration - 0.065) / dragTime));
    const size = (u: number) => r / 0.94 * (0.83 + 0.17 * ease.out(clamp01(u * 12)))
      * (1 - ease.inOut(clamp01((u - 0.72) / 0.25)));
    fx.shape(gripBall, {
      name: 'ball', dur: duration, size, rot: tilt - 0.79, color: 'primary', color2: 'secondary', color3: 'accent',
      p: { seam }, glow: 0,
    });
    fx.shape(gripChalk, {
      name: 'chalk', dur: duration, size, rot: tilt, color: 'core', color2: 'primary', color3: 'accent', glow: 0,
      p: {
        front: u => calm ? 0.73 + 0.27 * drag(u) : drag(u), reach, spread, pressure, curl, salt,
        wear: u => clamp01((u - 0.54) / 0.3),
      },
    });
    // Powder lifts off the four pads in sequence; the thumb keeps its grip below them.
    for (let i = 0; i < 4; i++) {
      const x = (0.79 - 0.094 * (i - 1.2) ** 2) * reach;
      const y = ((0.335 - i * 0.176) * spread * 1.1 + 0.024 * Math.sin(5 + i + salt))
        * (1 - 0.32 * x * x) - curl * (x * x - 0.28);
      const speed = throwSpeed * (calm ? 0.28 : 1);
      fx.sprites({
        name: 'powder', sprite: 'mote', at: 0.04 + dragTime * (0.78 + i * 0.06), emit: 0.09,
        count: dust * fx.intensity / 4, life: [0.23, 0.48],
        from: { shape: 'disc', r: 0.06 * r, at: [r * (x * Math.cos(tilt) - y * Math.sin(tilt)), r * (x * Math.sin(tilt) + y * Math.cos(tilt))] },
        dir: tilt - Math.atan(2 * curl * x) + 0.42, spread: 1.85, speed: [speed * 0.34, speed], drag: 2.5, gravity: 2.1,
        size: [0.016 * r, 0.042 * r], sizeOver: u => 1 - u * u, color: ['core', 'core', 'primary'], glow: 0,
      });
    }
    fx.sound('hit', { volume: 0.16, pitch: 0.82 });
    fx.sound('sweep', { at: 0.06 + dragTime * 0.24, volume: 0.26, pitch: 1.3 });
  },
});
