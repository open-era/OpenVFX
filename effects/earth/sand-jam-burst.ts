import { defineEffect, ease, keys } from '../../core/index.ts';
import { sandPlug } from '../../shapes/sand-plug.ts';

export default defineEffect({
  id: 'earth.sand-jam-burst',
  title: 'Sand jam burst',
  category: 'earth',
  use: 'Place at a hopper outlet when the sand flow clogs, backs up and breaks loose in a sudden spray.',
  find: {
    en: ['blue sand jamming then bursting', 'sand jam burst', 'clogged hourglass', 'grains blocking a funnel', 'sand plug breaking loose', 'hopper blowout'],
    zh: ['蓝沙堵塞后喷发', '沙漏堵塞', '漏斗积沙', '沙粒突然喷出', '砂流堵塞后疏通'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 1.65,
  extent: 2.35,
  extentMax: 2.95,
  center: [0, -0.25],
  elemental: true,
  kind: 'grains',
  objects: ['funnel'],
  params: {
    count: { default: 156, min: 80, max: 260, about: 'Number of loose grains in the main discharge.' },
    grain: { default: 0.055, min: 0.038, max: 0.078, about: 'Typical grain radius in the stream and packed bed.' },
    neck: { default: 0.17, min: 0.09, max: 0.32, about: 'Half-width of the opening where the sand catches.' },
    height: { default: 1.08, min: 0.78, max: 1.32, about: 'Height of backed-up sand above the outlet.' },
    jam: { default: 0.35, min: 0.19, max: 0.48, about: 'Seconds with no outflow before the plug ruptures.' },
    speed: { default: 7.8, min: 5.2, max: 9.6, about: 'Fastest grains leaving the plug in units per second.' },
    spread: { default: 2.55, min: 1.2, max: 3.5, about: 'Opening angle of the released sand fan in radians.' },
  },
  variants: {
    blueSand: {
      about: 'A dense cobalt sand jam that releases a wide fan of blue and turquoise grains.',
      colors: ['#218cff', '#153db9', '#63e1ff', '#e0faff'], params: { count: 212, spread: 3, height: 1.23 },
    },
    hourglass: {
      about: 'Fine amber sand sticks in a thin throat before pouring out in a narrow jet.',
      colors: ['#f4ae45', '#ac531e', '#ffdf86'], params: { neck: 0.09, spread: 1.2, grain: 0.041, jam: 0.47, speed: 6 },
    },
    gravel: {
      about: 'Coarse red grit briefly catches and scatters in a low, ragged arc.',
      colors: ['#d86547', '#802e42', '#feb97e'], params: { count: 92, neck: 0.28, jam: 0.21, grain: 0.076, spread: 3.46, height: 0.8 },
    },
  },
  build(fx) {
    const { count, grain, neck, height, jam, speed, spread } = fx.p as Record<
      'count' | 'grain' | 'neck' | 'height' | 'jam' | 'speed' | 'spread', number>;
    const scale = Math.sqrt(fx.intensity);
    const lip = neck * scale;
    const weight = fx.look.theme.pixel > 0 ? 1 : 1.43 - 0.36 * fx.look.solid;
    const radius = grain * scale * weight / Math.sqrt(fx.look.chunk);
    const tilt = fx.rand.range(-0.12, 0.12);
    const breakAt = 0.42 + jam;
    const drainTime = 0.24;
    const duration = breakAt + drainTime;
    const down = -Math.PI / 2;
    const impulse = speed * (fx.reduced ? 0.52 : 1);
    const pinch = fx.rand.range(-0.09, 0.09);

    // A stratified crest piles up inside a round 3D hopper; crossed upright fins give the draining bed full volume.
    const plugParams = {
      tilt, neck, grain: grain * 1.35,
      level: keys([0, 0.24], [0.3 / duration, 0.4], [(breakAt - 0.09) / duration, height], [1, height]),
      drain: (u: number) => ease.out(Math.max(0, (u * duration - breakAt) / drainTime)),
    };
    const plugFacings: readonly (readonly [number, number, number])[] = [
      [0.866, 0, 0.5],
      [-0.866, 0, 0.5],
      [0, 0, 1],
    ];
    for (let i = 0; i < plugFacings.length; i++) {
      fx.shape(sandPlug, {
        name: 'bank', dur: duration, pos: [0, 0.84 * scale, 0], facing: plugFacings[i]!, size: scale,
        color: 'primary', color2: 'secondary', color3: 'accent', glow: i === 2 ? 0.08 : 0,
        p: plugParams,
      });
    }
    const funnelDur = duration + 0.19;
    const strutWidth = keys([0, 0.065 * scale], [0.09, 0.15 * scale], [0.77, 0.15 * scale], [1, 0]);
    const hoopWidth = keys([0, 0.04 * scale], [0.09, 0.095 * scale], [0.77, 0.095 * scale], [1, 0]);
    for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
      fx.ribbon({
        name: 'funnel', dur: funnelDur, segments: 10,
        path: s => {
          const rad = lip + (0.04 + 0.86 * s) * scale;
          return [dx * rad, (0.98 * s - 0.025) * scale, dz * rad];
        },
        width: strutWidth, taper: s => 1 - s ** 5,
        color: ['accent', 'secondary', 'primary'], glow: 0.06,
      });
    }
    for (const [rHoop, yHoop] of [[lip + 0.90 * scale, 0.955 * scale], [lip + 0.05 * scale, -0.015 * scale]] as const) {
      fx.ribbon({
        name: 'funnel', dur: funnelDur, segments: 24,
        path: s => {
          const a = s * Math.PI * 2 + 0.06;
          return [Math.cos(a) * rHoop, yHoop, Math.sin(a) * rHoop];
        },
        width: hoopWidth, taper: () => 1,
        color: ['accent', 'secondary', 'primary'], glow: 0.05,
      });
    }

    // The trickle stops completely even though the feed above it keeps running.
    fx.sprites({
      name: 'trickle', sprite: 'disc', count: count * 0.2 * fx.intensity, emit: 0.18, life: [0.17, 0.24],
      from: { shape: 'line', from: [-lip * 0.6, 0], to: [lip * 0.6, 0] },
      depthOffset: p => (p.r[3] - 0.5) * lip * 1.4,
      dir: down, spread: 0.3, speed: [1.5, 3.2], gravity: 9, size: [radius * 0.62, radius * 1.15],
      color: ['primary', 'accent', 'secondary'], sizeOver: keys([0, 1], [0.62, 0.9], [1, 0]),
    });
    const feedTime = breakAt - 0.34;
    fx.sprites({
      name: 'feed', sprite: 'disc', count: count * fx.intensity * feedTime * 1.5, emit: feedTime, life: [0.21, 0.28],
      from: { shape: 'box', w: 0.36 * scale, h: 0.19 * scale, at: [0, 1.75 * scale] },
      depthOffset: p => (p.r[3] - 0.5) * 0.36 * scale,
      dir: down, spread: 0.43, speed: [3.9 * scale, 5 * scale], gravity: 8 * scale,
      size: [radius * 0.64, radius * 1.18], sizeOver: keys([0, 0.5], [0.18, 1], [0.86, 1], [1, 0]),
      color: ['accent', 'primary', 'secondary'], glow: 0.08,
    });

    // Fanned leading edge, with a slower narrow spine following from the draining bed.
    for (let i = 0; i < 5; i++) {
      const side = (i - 2) / 2;
      const edge = Math.abs(side);
      const force = impulse * fx.rand.range(0.87, 1);
      fx.sprites({
        name: 'fan', sprite: i % 2 ? 'shard' : 'disc', at: breakAt + edge * 0.026, emit: 0.09,
        count: count * fx.intensity / 5, life: [0.32, 0.57], from: { shape: 'disc', r: lip * 0.8 },
        depthOffset: p => (p.r[3] - 0.5) * (0.45 + 1.8 * p.u) * scale,
        dir: down + pinch + side * spread * 0.42, spread: spread * 0.26,
        speed: [force * 0.49, force], drag: 3.5, gravity: 6.4,
        size: [radius * 0.64, radius * 1.3], aspect: [0.94, 1.3], spin: [-6, 6],
        sizeOver: keys([0, 0.9], [0.22, 1.1], [0.65, 0.88], [1, 0]),
        color: i % 2 ? ['accent', 'primary', 'secondary'] : ['primary', 'secondary', 'accent'], glow: 0.09,
      });
    }
    fx.sprites({
      name: 'spill', sprite: 'disc', at: breakAt + 0.045, count: count * fx.intensity * 0.64,
      emit: 0.23, life: [0.29, 0.44], from: { shape: 'line', from: [-lip, 0.13], to: [lip, 0.13] },
      depthOffset: p => (p.r[3] - 0.5) * (0.35 + 1.3 * p.u) * scale,
      dir: down - pinch, spread: spread * 0.33, speed: [impulse * 0.28, impulse * 0.57], gravity: 7, drag: 1.6,
      size: [radius * 0.52, radius * 1.12], sizeOver: keys([0, 1], [0.52, 1], [1, 0]),
      color: ['secondary', 'primary', 'accent'], glow: 0.08,
    });
    fx.signal('burst', breakAt);
    fx.feel({ at: breakAt, shake: 0.13 });
    fx.sound('hit', { at: breakAt, volume: 0.46, pitch: 0.76 });
  },
});
