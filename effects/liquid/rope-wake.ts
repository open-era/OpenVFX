import { defineEffect } from '../../core/index.ts';

const turn = Math.PI * 2;
const duration = 1.8;
function smooth(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

function drag(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return fx => {
    const { reach, sag, gauge, travel, spread, persistence, ripples, foam } = fx.p as
      Record<'reach' | 'sag' | 'gauge' | 'travel' | 'spread' | 'persistence' | 'ripples' | 'foam', number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, 1) * turn;
    const width = gauge * k;
    const flat = fx.look.solid > 0;
    const wet = flat ? 1 : 0.74;
    const stroke = (flat ? 0.105 : 0.128) * foam * k;
    const drift = calm ? 0.34 : 1;
    // A single clock for the pull and its history. A ripple stays where the eye touched down.
    const x = (t: number) => travel * drift * (t - 0.37 + 0.025 * Math.sin(turn * t));
    const y = (t: number) => -0.45 + drift * (0.43 * t + 0.095 * Math.sin(turn * 1.45 * t + phase));
    const rope = (u: number) => smooth(u / 0.1) * smooth((0.79 - u) / 0.17);
    const water = (u: number) => smooth(u / 0.13) * smooth((0.76 + persistence * 0.24 - u) / 0.24);
    const tow = (s: number, u: number, offset: number): [number, number] => {
      const bow = sag * (1 + 0.17 * drift * Math.sin(turn * (u * 1.7 - s * 0.3) + phase));
      const lift = 0.58 + 0.28 * smooth((u - 0.51) / 0.25);
      const slope = lift + bow * (2 * s - 1);
      const normal = offset / Math.sqrt(1 + slope * slope);
      return [x(u) + reach * s - normal * slope, y(u) + reach * s * (lift - bow * (1 - s)) + normal];
    };

    // A narrow fan splits into two curved lips; the shorter inner crests break up the reflection.
    for (const side of [-1, 1]) {
      for (let j = 0; j < 3; j++) {
        const skip = j === 0 ? 0 : j === 1 ? 0.1 : 0.53;
        const length = j === 0 ? 1 : j === 1 ? 0.33 : 0.27;
        const wobble = fx.rand.range(0, 1) * turn;
        fx.ribbon({ name: 'wake', dur: duration, head: u => smooth((0.71 + 0.24 * persistence - u) / 0.15), tail: 0, segments: 22,
          path: (s, u) => {
            const a = (skip + s * length) * (1 - 0.42 * smooth((u - 0.69) / 0.26));
            const t = Math.min(u, 0.7) - a * Math.min(u, persistence * (calm ? 0.8 : 0.57));
            const distance = spread * (0.06 + Math.pow(a, 0.72) * (j ? 0.54 : 1)) * (0.58 + 0.42 * smooth(u / 0.24));
            return [x(t) - a * (calm ? 0.8 : 0.08), y(t) + side * distance + 0.033 * Math.sin(a * 11 + wobble - drift * u * 7)];
          },
          width: u => stroke * water(u) * (j ? 0.61 : 1), taper: s => Math.sin(Math.PI * s) ** 0.65 * (1.2 - s * 0.54),
          color: j ? ['primary', 'core', 'primary'] : ['core', 'primary', 'secondary'], alpha: wet, glow: 0.12,
        });
      }
    }

    const count = Math.max(2, Math.round(ripples * k));
    for (let i = 0; i < count; i++) {
      const t = 0.035 + (i + fx.rand.range(0, 1) * 0.42) / count * 0.64;
      const radius = spread * (0.67 + 0.49 * fx.rand.range(0, 1)) + gauge * 0.66;
      const angle = fx.rand.range(0, 1) * 0.7;
      const life = Math.min(0.98 - t, persistence * (0.36 + 0.13 * fx.rand.range(0, 1)));
      for (const side of [-1, 1]) {
        fx.ribbon({ name: 'ripples', at: t * duration, dur: life * duration, head: u => smooth((1 - u) / 0.28), tail: 0, segments: 14,
          path: (s, u) => {
            const a = angle + 0.35 + 2.45 * s;
            const r = radius * (0.18 + (calm ? 0.52 : 0.97) * (1 - (1 - u) ** 2));
            return [x(t) - 1.8 * gauge + r * Math.cos(a), y(t) - 0.23 * gauge + r * (side * 0.48 * Math.sin(a) + 0.09 * Math.cos(a))];
          },
          width: u => stroke * 0.79 * smooth(u / 0.16) * (1 - u ** 1.3), taper: s => Math.sin(Math.PI * s),
          color: side > 0 ? 'primary' : 'accent', alpha: wet, glow: 0.08,
        });
      }
    }

    // Twisted hawser: shadow edge, golden lay and diagonal turns following the local normal.
    for (const under of [true, false]) {
      fx.ribbon({ name: 'rope', dur: duration, head: u => smooth((0.79 - u) / 0.025), tail: 0, segments: 20,
        path: (s, u) => tow(s, u, under ? 0 : width * 0.085 * rope(u)),
        width: u => width * rope(u) * (under ? 1.13 : 0.78), taper: () => 1,
        color: under ? 'secondary' : 'accent', glow: 0,
      });
    }
    const turns = Math.round(reach / gauge * 1.12);
    for (let i = 1; i < turns; i++) {
      fx.ribbon({ name: 'rope', dur: duration, head: u => smooth((0.79 - u) / 0.025), tail: 0, segments: 4,
        path: (s, u) => tow((i + (s - 0.5) * 0.67) / turns, u, (s - 0.44) * width * 0.86 * rope(u)),
        width: u => width * 0.32 * rope(u), taper: s => 0.44 + 0.56 * Math.sin(Math.PI * s),
        color: ['secondary', 'primary', 'core'], glow: 0,
      });
    }
    // Spliced eye at the wet end, with a short whipping around the doubled cord.
    for (const under of [true, false]) {
      fx.ribbon({ name: 'rope', dur: duration, head: u => smooth((0.79 - u) / 0.025), tail: 0, segments: 24,
        path: (s, u) => {
          const r = width * rope(u);
          return [x(u) + r * 1.34 * (Math.cos(turn * s) - 1), y(u) + r * (0.78 * Math.sin(turn * s) + 0.23 * (Math.cos(turn * s) - 1))];
        },
        width: u => width * rope(u) * (under ? 0.87 : 0.52), taper: () => 1, color: under ? 'secondary' : ['accent', 'primary', 'accent'], glow: 0,
      });
    }
    for (let i = 0; i < 3; i++) {
      fx.ribbon({ name: 'rope', dur: duration, head: u => smooth((0.79 - u) / 0.025), tail: 0, segments: 4,
        path: (s, u) => tow(i * 0.32 * gauge / reach, u, (s - 0.5) * width * 1.46 * rope(u)),
        width: u => width * rope(u) * 0.37, color: i === 1 ? 'core' : 'primary', glow: 0,
      });
    }
    fx.ribbon({ name: 'foam', dur: duration, head: u => smooth((0.79 - u) / 0.025), tail: 0, segments: 20,
      path: (s, u) => {
        const a = (s - 0.5) * Math.PI * 1.31;
        return [x(u) + gauge * (2.5 * Math.cos(a) - 1.37), y(u) + gauge * (1.33 * Math.sin(a) - 0.24)];
      },
      width: u => stroke * 1.24 * rope(u), taper: s => Math.sin(Math.PI * s) ** 0.7,
      color: ['primary', 'core', 'primary'], glow: 0.22,
    });
    fx.sound('hit', { at: 0.09, volume: 0.08, pitch: 1.35 });
  };
}

export default defineEffect({
  id: 'liquid.rope-wake', title: 'Rope dragging through water', category: 'liquid',
  use: 'Place at the middle of a tow stroke as a rope end skims right across the surface and leaves a faint forked wake.',
  find: {
    en: ['rope dragging faint water trail', 'tow rope wake', 'wet line skimming the surface', 'rope end leaving ripples'],
    zh: ['绳索拖过水面留下浅浅水痕', '拖绳尾波', '绳头掠过水面', '细小涟漪'],
  },
  events: ['water.splash'], timing: 'once', duration, extent: 2.55, extentMax: 3.3, center: [0.75, 0.28],
  kind: 'trail', objects: ['rope'], elemental: true,
  params: {
    reach: { default: 1.86, min: 1.2, max: 2.35, about: 'Horizontal length from the wet eye to the towing end.' },
    sag: { default: 0.53, min: 0.18, max: 0.93, about: 'How deeply the line bows between its ends.' },
    gauge: { default: 0.16, min: 0.1, max: 0.22, about: 'Thickness of the rope and size of its spliced eye.' },
    travel: { default: 3.2, min: 2.1, max: 3.95, about: 'Distance swept per full stroke of the line.' },
    spread: { default: 0.59, min: 0.34, max: 0.86, about: 'Width of the wake and the ripples it sheds.' },
    persistence: { default: 0.78, min: 0.48, max: 1, about: 'How far back the water remembers the path of the rope.' },
    ripples: { default: 5, min: 3, max: 8, about: 'Number of broken ripples left along the tow path.' },
    foam: { default: 1, min: 0.62, max: 1.52, about: 'Weight of the crests catching light on the water.' },
  },
  variants: {
    fishingLine: { about: 'A fine taut line cuts a narrow track across still water.', params: { gauge: 0.13, reach: 2.28, spread: 0.42, sag: 0.19, ripples: 4, foam: 1.1 }, colors: ['#148fbc', '#294483', '#32d4b0'], speed: 1.2 },
    harborTow: { about: 'A heavy ochre hawser drags slowly across a broad blue wake.', params: { gauge: 0.22, spread: 0.82, foam: 1.38, sag: 0.85 }, speed: 0.8, parts: { rope: { colors: ['#d39246', '#623b2d', '#f9ce86'] } } },
    moonlit: { about: 'Long silver ripples linger behind a short line at night.', colors: ['#89dcff', '#3862ac', '#d7fbff'], params: { reach: 1.25, persistence: 1, ripples: 8, travel: 3.85 } },
    netDrag: { about: 'A dark net edge drags a broad row of ripples through shallow green water.', params: { gauge: 0.11, reach: 1.95, sag: 0.3, travel: 3.5, spread: 0.86, persistence: 0.95, ripples: 8, foam: 0.85 }, colors: ['#3f9f86', '#1c4f5e', '#c8f4dd'], speed: 0.85, parts: { rope: { colors: ['#20443f', '#0c2628', '#7fbfa6'] } } },
  },
  build: drag(false), reduced: drag(true),
});
