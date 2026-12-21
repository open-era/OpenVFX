import { defineEffect, ease, fall, TAU } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { scentRoad } from '../../shapes/ambient-scent-road.ts';

const UP = Math.PI / 2;
// The period of the steady road, in seconds. The foragers run a whole number of laps in it, so it closes.
const PERIOD = 2;
// Seconds the road takes to build: the first ant lays the thread (LAY), then the foragers come back one after another.
const LAY = 0.9;
const BUILD = 3.2;
const RELEASE = 0.6;
// Margins of the road's quad past the thread, in units, so its glow is never cut off by the quad's edge.
const SIDE = 0.55;
const MAX_FORAGERS = 8;

export default defineEffect({
  id: 'ambient.ant-colonies',
  title: 'Scent road',
  category: 'ambient',
  kind: 'pathpulse',
  objects: [],
  use: 'A winding scent trail across the ground that one ant lays and returning foragers brighten into a busy glowing highway. Play it along the ground and feed it a live traffic number.',
  find: {
    en: ['scent road', 'ant trail', 'ant colony', 'pheromone', 'termites', 'foragers', 'glowing path', 'busy highway', 'trail of light', 'ants'],
    zh: ['气味路径', '蚂蚁', '蚁群', '白蚁', '信息素', '发光小路', '觅食'],
  },
  events: ['objective'],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 2.9,
  extentMax: 4.2,
  source: 'ant-colonies/scent-road-ignites',
  params: {
    foragers: { default: 5, min: 1, max: 8, about: 'Foragers running the road once it is busy, each brightening the thread behind it; the game can drive this live with handle.set("traffic", n). Rounded to a whole number.' },
    scent: { default: 1, min: 0.4, max: 1.6, about: 'How bright the thread glows for the traffic it has: low is a faint thread, high a blazing highway.' },
    lane: { default: 1, min: 0.5, max: 2, about: 'How wide the lane is, as a share of the usual width.' },
    length: { default: 2.2, min: 1.2, max: 3.2, about: 'Half the length of the road, in units.' },
    meander: { default: 1, min: 0, max: 1.6, about: 'How much the road winds from side to side; 0 for a straight road.' },
    pace: { default: 1, min: 1, max: 3, about: 'Laps each forager runs in a period of two seconds; faster traffic is a busier road. Rounded to a whole number so the loop has no jump.' },
    wake: { default: 0.25, min: 0.08, max: 0.6, about: 'How far behind each forager the thread stays bright, as a share of the road: short is a sparkling dash, long a glowing stream.' },
    motes: { default: 14, min: 0, max: 30, about: 'Specks of scent that lift off the busy road per second; 0 for none.' },
  },
  variants: {
    highway: {
      about: 'A rush-hour highway: eight foragers racing a wide, blazing lane.',
      params: { foragers: 8, scent: 1.5, lane: 1.6, pace: 2, wake: 0.45 },
    },
    trickle: {
      about: 'A lone trickle: two foragers on a narrow, faint thread with no scent specks.',
      params: { foragers: 2, scent: 0.5, lane: 0.6, motes: 0 },
    },
    ember: {
      about: 'A fire-ant trail: hot orange foragers on a red glowing lane, with plenty of sparks.',
      colors: ['#ff8a1f', '#e0301a', '#ffd35e', '#fff1c4'], params: { motes: 28, scent: 1.2 },
    },
    winding: {
      about: 'A long winding road: a far longer, curving lane with a slow mist of specks.',
      params: { length: 3.2, meander: 1.6, wake: 0.15, motes: 22 }, scale: 0.8,
    },
    glowworm: {
      about: 'A lone glowworm tracing a curving bioluminescent path that fades behind it.',
      colors: ['#3ef2b0', '#0c5268', '#a6ff6b', '#ecfff7'],
      glow: 1.4,
      speed: 0.85,
      params: { foragers: 1, scent: 0.4, lane: 1.3, length: 2.5, meander: 1.5, pace: 1, wake: 0.55, motes: 16 },
      parts: { nest: { off: true } },
    },
    driftingFile: {
      about: 'Small luminous insects drift in a loose row that bends from side to side.',
      colors: ['#9fdf94', '#143346', '#076361', '#ffc143'],
      speed: 0.7,
      glow: 0.22,
      scale: 1.1,
      params: { foragers: 7, lane: 1.15, length: 2.45, meander: 1.6, motes: 0 },
      parts: { road: { off: true }, nest: { off: true }, light: { off: true } },
    },
    sandTrail: {
      about: 'A single file of dark brown ants winds across sand without a glowing trail.',
      colors: ['#cda568', '#cba161', '#362013', '#130d08'],
      glow: 0,
      speed: 0.85,
      scale: 1.1,
      params: { foragers: 8, lane: 0.5, length: 2.35, meander: 1.15, motes: 0 },
      parts: { road: { off: true }, nest: { off: true }, light: { off: true } },
    },
    snowChase: {
      about: 'Tiny blue-black bugs chase each other across snow in a winding file.',
      colors: ['#effaff', '#c4e7fa', '#254666', '#081223'],
      glow: 0,
      speed: 1.15,
      scale: 1.12,
      params: { foragers: 8, lane: 0.7, length: 2.55, meander: 1.6, pace: 2, motes: 0 },
      parts: { road: { off: true }, nest: { off: true }, light: { off: true } },
    },
  },
  build(fx) {
    const n = Math.max(1, Math.min(MAX_FORAGERS, Math.round(fx.p.foragers)));
    const W = fx.p.length;
    const amp = 0.5 * fx.p.meander;
    const H = SIDE + 0.72 * amp;
    const pace = Math.round(fx.p.pace);
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;
    const phase = fx.rand.next() * TAU;
    const scent = fx.p.scent;
    // Roles: the thread is the main colour turning hot, its glow the deep colour, the foragers the highlight.
    const antRim: Role = 'accent';
    const roadY = (x: number): number => amp * (0.5 * Math.sin(0.9 * x + phase) + 0.22 * Math.sin(2.3 * x + 2 * phase));

    // How many foragers are out: the traffic number the game sets live, or the parameter, once the road is built.
    const traffic = (): number => Math.max(0, Math.min(MAX_FORAGERS, fx.input('traffic', n)));
    const bright = (count: number): number => Math.min(1.2, scent * (0.14 + 0.62 * (count / MAX_FORAGERS) * (MAX_FORAGERS / 5)));
    const built = (t: number): number => ease.inOut(Math.min(1, Math.max(0, (t - LAY) / (BUILD - LAY - 0.4))));
    const width = 0.05 * fx.p.lane * Math.sqrt(chunk);
    const dot = 0.125 * Math.sqrt(chunk) * (0.8 + 0.3 * fx.p.lane);

    const common = { len: W, amp, phase, pace, wake: fx.p.wake, width, dot, gain: 0.8 };
    const size = [W + SIDE, H] as const;
    const wipe = fall(0, ease.in);
    // The road is rubbed out from its right end and the foragers leave it, so nothing is left as a stub.
    const last = (e: number): number => (e < 0.85 ? 1 : Math.max(0, 1 - (e - 0.85) / 0.15));
    const rub = { size: last, alpha: last, p: { reveal: (e: number) => 1 - ease.in(Math.min(1, e / 0.85)), count: (e: number) => 1 - Math.min(1, e / 0.6) } };

    // ---- the road being laid, and the foragers coming back to it one by one
    fx.shape(scentRoad, {
      name: 'road', space: 'ground', pos: [0, 0, 0.015], loop: false, dur: BUILD, size, color: 'primary', color2: 'core', color3: 'secondary', glow: 0.7,
      p: {
        ...common, thread: 1, dots: 0, t0: 0,
        reveal: (u) => Math.min(1.1, (u * BUILD) / LAY * 1.1), count: (u) => n * built(u * BUILD),
        base: (u) => Math.min(1, bright(n * built(u * BUILD)) + 0.12 * Math.min(1, (u * BUILD) / LAY)),
      },
    });
    fx.shape(scentRoad, {
      name: 'foragers', space: 'ground', pos: [0, 0, 0.035], loop: false, dur: BUILD, size, color: antRim, color2: 'core', color3: 'secondary', glow: 0.8,
      p: { ...common, thread: 0, dots: 1, t0: 0, lead: 1, reveal: (u) => Math.min(1.1, (u * BUILD) / LAY * 1.1), count: (u) => n * built(u * BUILD), base: 0 },
    });
    // ---- the busy road, steady, following the live traffic number
    fx.shape(scentRoad, {
      name: 'road', space: 'ground', pos: [0, 0, 0.015], at: BUILD, size, color: 'primary', color2: 'core', color3: 'secondary', glow: 0.7,
      close: rub,
      p: { ...common, thread: 1, dots: 0, t0: BUILD, reveal: 1.1, count: traffic, base: () => Math.min(1, bright(traffic())) },
    });
    fx.shape(scentRoad, {
      name: 'foragers', space: 'ground', pos: [0, 0, 0.035], at: BUILD, size, color: antRim, color2: 'core', color3: 'secondary', glow: 0.8,
      close: rub,
      p: { ...common, thread: 0, dots: 1, t0: BUILD, reveal: 1.1, count: traffic, base: 0 },
    });

    // ---- the nest at the road's left end, warming as the road fills
    const nestAt: [number, number, number] = [-W, roadY(-W), 0.025];
    const nestBright = (t: number): number => 0.25 + 0.75 * built(t);
    if (soft) {
      fx.shape(glow, {
        name: 'nest', space: 'ground', loop: false, dur: BUILD, pos: nestAt, size: 0.55 + 0.3 * Math.sqrt(chunk), color: 'secondary', color2: 'primary', glow: 1,
        alpha: (u) => 0.6 * nestBright(u * BUILD), p: { power: 1.4 },
      });
      fx.shape(glow, {
        name: 'nest', space: 'ground', at: BUILD, pos: nestAt, size: 0.85, color: 'secondary', color2: 'primary', glow: 1, alpha: 0.6,
        close: { size: wipe, alpha: wipe }, p: { power: 1.4 },
      });
    } else {
      fx.shape(disc, {
        name: 'nest', space: 'ground', loop: false, dur: BUILD, pos: nestAt, size: (u) => 0.14 + 0.1 * nestBright(u * BUILD), color: 'secondary', color2: 'primary', glow: 0,
        p: { radius: 0.8, hole: -1, bloom: 0 },
      });
      fx.shape(disc, {
        name: 'nest', space: 'ground', at: BUILD, pos: nestAt, size: 0.24, color: 'secondary', color2: 'primary', glow: 0, close: { size: wipe },
        p: { radius: 0.8, hole: -1, bloom: 0 },
      });
    }

    // ---- specks of scent lifting off the busy road along its winding curve on the floor
    fx.sprites({
      name: 'motes', sprite: 'mote', rate: fx.p.motes * (n / 5) * fx.intensity, at: LAY + 0.4, life: [0.6, 1],
      depthOffset: (p) => -roadY(p.x) + (p.r[3]! - 0.5) * 0.22,
      from: { shape: 'box', w: 2 * W, h: 0.08, at: [0, 0.08] }, dir: UP, spread: 0.7, speed: [0.15, 0.5], gravity: -0.4, drag: 0.6,
      size: [0.05, 0.1], sizeOver: pix ? (u) => 1 - u : (u) => Math.sin(Math.PI * Math.min(1, u)), alphaOver: pix ? undefined : (u) => Math.min(1, u * 6) * Math.min(1, (1 - u) * 2.5),
      color: ['primary', 'accent', 'core'], glow: 1, close: { size: (e) => Math.max(0, 1 - e * 3) },
    });

    fx.light({
      name: 'light', pos: [0, 0.2], color: 'primary', radius: W + 1.5,
      intensity: (u) => 0.2 + 0.6 * Math.min(1, built(u * BUILD)), dur: BUILD, loop: false,
    });
    fx.light({
      name: 'light', at: BUILD, pos: [0, 0.2], color: 'primary', radius: W + 1.5, intensity: () => 0.2 + 0.6 * Math.min(1, traffic() / 5), close: { alpha: wipe },
    });

    fx.sound('rise', { volume: 0.25 });
    fx.sound('sparkle', { at: BUILD - 0.6, volume: 0.35 });
  },
});
