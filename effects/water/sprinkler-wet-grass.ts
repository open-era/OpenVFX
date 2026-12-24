import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { lawnStrip } from '../../shapes/sprinkler-lawn-strip.ts';

export default defineEffect({
  id: 'water.sprinkler-wet-grass',
  title: 'Sprinkler sweep darkens grass',
  category: 'water',
  use: 'Play at the foot of a lawn sprinkler as its jets sweep left to right and leave a strip of wet grass.',
  find: {
    en: ['sprinkler sweep darkens grass', 'garden sprinkler', 'water the lawn', 'wet grass trail', 'irrigation spray', 'soaked turf'],
    zh: ['草坪洒水器', '喷头扫过草地变深', '浇灌草坪', '湿草痕迹', '喷灌水花'],
  },
  events: ['water.splash'],
  kind: 'spray', objects: ['grass', 'wetGrass', 'sprinkler'],
  timing: 'once', duration: 3.2,
  center: [0, 0.78], extent: 2.6, extentMax: 3.4,
  elemental: true,
  params: {
    reach: { default: 2.25, min: 1.4, max: 3, about: 'Distance from the head to either end of the sweep.' },
    height: { default: 1.85, min: 1, max: 2.5, about: 'Height of the central jet above its nozzle.' },
    sweep: { default: 1.65, min: 1, max: 1.95, about: 'Seconds the nozzle takes to turn across the lawn.' },
    width: { default: 0.135, min: 0.075, max: 0.2, about: 'Thickness of the main stream in units.' },
    drops: { default: 12, min: 5, max: 24, about: 'Drops scattered by each impact along the sweep.' },
    strip: { default: 0.68, min: 0.45, max: 0.94, about: 'Half depth of the patch of grass on the ground.' },
    wetness: { default: 0.63, min: 0.34, max: 0.83, about: 'How much darker the grass becomes as water soaks in.' },
    tufts: { default: 18, min: 10, max: 32, about: 'Number of tufts along each row of grass.' },
  },
  variants: {
    trickle: { about: 'A low, narrow spray for a small garden bed.', params: { reach: 1.5, height: 1.1, width: 0.08, drops: 6, strip: 0.46, sweep: 1.95 } },
    drench: { about: 'A heavy, fast pass that soaks a broad lawn.', params: { reach: 2.9, height: 2.4, width: 0.15, strip: 0.91, drops: 22, wetness: 0.8, sweep: 1.15 } },
    meadow: { about: 'A soft blue shower over tall spring grass.', parts: { grass: { colors: ['#88ce48', '#3d893b', '#ceef60'] }, wetGrass: { colors: ['#47ac52', '#175b46', '#baf5bd'] } }, params: { tufts: 15, height: 2.3, sweep: 1.9, strip: 0.86 } },
    moss: { about: 'A low shower over dark moss whose sweeping trail deepens the green behind the spray.', parts: { grass: { colors: ['#5a7a42', '#2e4726', '#93ad6e'] }, wetGrass: { colors: ['#334f33', '#12281c', '#7aa982'] } }, params: { reach: 2.4, height: 1.5, width: 0.12, drops: 16, strip: 0.84, wetness: 0.83, tufts: 24, sweep: 1.85 } },
    flatFan: { about: 'A low, wide fan of spray that skims flat across the whole lawn.', params: { reach: 2.75, height: 1, sweep: 1.5, width: 0.2, drops: 24, strip: 0.94, wetness: 0.5, tufts: 26 } },
  },
  build(fx) {
    const { reach, height, sweep, width, drops, strip, wetness, tufts } = fx.p as Record<'reach' | 'height' | 'sweep' | 'width' | 'drops' | 'strip' | 'wetness' | 'tufts', number>;
    const grain = fx.rand.range(0, 12);
    const calm = fx.reduced;
    const flight = calm ? 0.48 : 0.4;
    const turn = calm ? 1.92 : sweep;
    const rise = height * (calm ? 0.67 : 1);
    const nozzle = 0.34;
    const span = reach + 0.23;
    const end = turn + flight;
    const aim = (t: number) => -Math.cos(Math.PI * clamp01(t / turn));
    const open = keys([0, 0.03], [0.06, 1], [0.81, 1], [0.975, 0]);
    const base = { grain, blades: Math.round(tufts), open };
    fx.shape(lawnStrip, {
      name: 'grass', space: 'ground', size: [span, strip], dur: fx.duration,
      color: 'good', color2: 'secondary', color3: 'accent', p: base,
      alpha: u => clamp01((0.98 - u) * 6),
    });
    fx.shape(lawnStrip, {
      name: 'wetGrass', space: 'ground', size: [span, strip], dur: fx.duration,
      color: 'good', color2: 'secondary', color3: 'core',
      p: { ...base, wet: 1, depth: wetness, front: u => {
        const t = u * fx.duration - flight;
        return aim(t) * reach / span + 0.08 - 0.3 * clamp01(-t / 0.1);
      } }, alpha: u => clamp01((0.98 - u) * 6),
    });

    const stand = keys([0, 0], [0.045, 1], [0.79, 1], [0.93, 0]);
    fx.shape(disc, { name: 'sprinkler', space: 'ground', dur: fx.duration, size: [0.4, 0.2],
      color: 'secondary', color2: 'accent', p: { radius: 0.9, hole: -0.1, bloom: 0 }, alpha: stand });
    fx.ribbon({ name: 'sprinkler', dur: 2.98, path: s => [0, s * nozzle], width: u => 0.18 * stand(u * 2.98 / fx.duration),
      alpha: u => clamp01((1 - u) * 8), taper: () => 1, color: ['secondary', 'primary', 'accent'] });
    fx.shape(disc, { name: 'sprinkler', dur: fx.duration, pos: [0, nozzle], size: [0.235, 0.15],
      color: 'secondary', color2: 'primary', p: { radius: 0.91, hole: -0.1, bloom: 0 }, alpha: stand });

    // Each point retains the nozzle angle it had at launch, not the current angle of the head.
    for (let j = -1; j <= 1; j++) {
      const arc = rise * (1 - 0.14 * Math.abs(j));
      fx.ribbon({ name: 'jets', dur: end, segments: 40,
        path: (s, u) => {
          const x = aim(u * end - s * flight) * reach + j * 0.14;
          return [x * s, (nozzle + 4 * arc * s) * (1 - s)];
        },
        head: u => clamp01(u * end / flight), tail: u => clamp01((u * end - turn) / flight),
        width: width * (j === 0 ? 1 : 0.47) * Math.sqrt(fx.intensity),
        taper: s => (1 - 0.6 * s) * (1 + 0.13 * Math.sin(41 * s + grain + j)),
        color: j === 0 ? ['core', 'primary', 'core'] : ['primary', 'accent', 'primary'], glow: 0.34,
      });
    }

    // Short pulses trace the ballistic arc in space. Impact spray shares their landing positions.
    const pulses = 14;
    for (let i = 0; i < pulses; i++) {
      const at = turn * i / (pulses - 1);
      const x = reach * aim(at);
      const vy = (4 * rise - nozzle) / flight;
      const vx = x / flight;
      const g = 8 * rise / (flight * flight);
      const speed = Math.hypot(vx, vy);
      fx.field({ name: 'spray', at, emit: turn / pulses, count: drops * fx.intensity,
        sprite: 'spark', from3d: { shape: 'sphere', r: 0.035, at: [0, nozzle, 0] },
        dir: Math.atan2(vy, vx), spread: 0.075, tilt: fx.rand.range(-0.036, 0.036),
        speed: [speed * 0.94, speed * 1.01], gravity: g, life: [flight * 0.86, flight],
        size: [0.026, 0.055], aspect: [1.3, 2.5], rot: 'velocity', sizeOver: keys([0, 0.5], [0.6, 1], [1, 0]),
        color: ['primary', 'core', 'accent'], glow: 0.35,
      });
      fx.sprites({ name: 'splashes', at: at + flight, emit: 0.06, count: drops * fx.intensity,
        sprite: 'mote', from: { shape: 'point', at: [x, 0.045] },
        flight: { from3d: { shape: 'sphere', r: 0.1 * strip, at: [x, 0.045, 0] }, tilt: fx.rand.range(-0.32, 0.32) },
        dir: Math.PI / 2, spread: 2.25,
        speed: calm ? [0.75, 1.5] : [1.25, 3.15], gravity: 16, life: [0.14, 0.33],
        size: [0.043, 0.082], sizeOver: u => 1 - u * u, color: ['core', 'primary', 'accent'], glow: 0.26,
      });
    }
    fx.sound('water', { volume: 0.46 });
    fx.sound('splash', { at: flight, volume: 0.32 });
  },
});
