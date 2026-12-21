import { defineEffect, fade, type Fx } from '../../core/index.ts';
import { slideStar } from '../../shapes/linked-star-slide.ts';

function build(fx: Fx) {
  const { radius, spacing, travel, wave, width, waist, dust, turn } = fx.p as Record<
    'radius' | 'spacing' | 'travel' | 'wave' | 'width' | 'waist' | 'dust' | 'turn', number>;
  const calm = fx.reduced ? 0.18 : 1;
  const phase = fx.rand.range(-0.5, 0.5);
  const k = Math.pow(fx.intensity, 0.24);
  const envelope = fade(0.17, 0.22);
  const show = (u: number) => envelope(Math.min(1, u / 0.95));

  // A shallow helix across the viewing axis. Sample it continuously between the
  // three seats so the projected ribbons always meet the centres of the gems.
  function track(seat: number, u: number): [number, number, number] {
    const t = (2 * u - 1) * calm;
    const angle = phase + seat * 1.65 + t * 2.7;
    const x = travel * (0.75 * t + 0.25 * t ** 3) + spacing * seat;
    const y = wave * Math.cos(angle) + t * 0.32;
    const z = wave * Math.sin(angle);
    return [x, y + 0.26 * z, z];
  }
  function position(seat: number, u: number): [number, number] {
    const [x, y] = track(seat, u);
    return [x, y];
  }

  for (let i = 0; i < 5; i++) {
    const u = 0.17 + i * 0.14;
    const at = track(-1, u);
    fx.field({ name: 'stardust', sprite: 'mote', at: u * fx.duration, count: dust * fx.intensity,
      from3d: { shape: 'sphere', at, r: radius * 0.38 }, life: [0.14, 0.32],
      speed: [0.5 * calm, 2.3 * calm], drag: 3, size: [0.045 * k, 0.095 * k],
      sizeOver: fade(0.08, 0.85), color: ['core', 'accent', 'secondary'], glow: 0.68 });
  }

  const strand = (u: number) => width * k * envelope(u) ** 1.5;
  for (const seat of [-1, 0]) {
    const path = (s: number, u: number) => position(seat + s, u * 0.95);
    const dur = fx.duration * 0.95;
    fx.ribbon({ name: 'links', dur, path, segments: 16, taper: () => 1,
      width: strand, color: ['secondary', 'primary', 'secondary'], glow: 0.24 });
    fx.ribbon({ name: 'thread', dur, path, segments: 16, taper: () => 1,
      width: u => 0.42 * strand(u), color: ['accent', 'core', 'accent'], glow: 0.72 });
  }

  for (const seat of [-1, 0, 1]) {
    const tilt = fx.rand.range(-0.15, 0.15);
    const peak = 0.5 - seat * 0.16;
    const span = (u: number) => radius * k * show(u) * (seat === 0 ? 1.12 : 0.91)
      * (1 + 0.24 * track(seat, u)[2]);
    const pos = (u: number) => position(seat, u);
    const rot = (u: number) => tilt + turn * calm * Math.sin(4 * u + seat * 1.2);
    fx.shape(slideStar, { name: 'stars', pos, size: span, rot, glow: 0.14,
      color: seat === 0 ? 'accent' : 'primary', color2: 'secondary', color3: 'core',
      p: { waist, gleam: u => (u - peak) * 8 * calm } });
  }
  fx.sound('whoosh', { at: 0.06, volume: 0.28, pitch: 1.18 });
  fx.sound('sparkle', { at: fx.duration * 0.45, volume: 0.46, pitch: 1.06 });
}

export default defineEffect({
  id: 'cosmic.linked-star-slide', category: 'cosmic', title: 'Three linked stars sliding past',
  use: 'Place at the midpoint of a passing constellation to slide three joined stars from left to right.',
  find: {
    en: ['three linked stars sliding past', 'moving constellation', 'trio of stars on a string', 'star chain flyby'],
    zh: ['三颗相连的星星滑过', '星链掠过', '移动的星座', '三星连线'],
  },
  events: ['level.complete'], timing: 'once', duration: 1.6,
  extent: 3.55, extentMax: 4.7, kind: 'sweep', objects: [], elemental: true,
  params: {
    radius: { default: 0.57, min: 0.38, max: 0.68, about: 'Radius of the five-pointed stars.' },
    spacing: { default: 1.45, min: 1.24, max: 1.85, about: 'Horizontal distance between neighbours.' },
    travel: { default: 1.85, min: 0.95, max: 2.55, about: 'Half the distance the constellation slides.' },
    wave: { default: 0.43, min: 0.12, max: 0.75, about: 'Radius of the curve in height and depth.' },
    width: { default: 0.15, min: 0.085, max: 0.23, about: 'Thickness of the connecting strands.' },
    waist: { default: 0.44, min: 0.33, max: 0.56, about: 'Inner radius between the five tips.' },
    dust: { default: 7, min: 3, max: 15, about: 'Motes shed by the trailing star at each beat.' },
    turn: { default: 0.38, min: 0.08, max: 0.86, about: 'Rocking angle of the stars in radians.' },
  },
  variants: {
    garland: { about: 'A slow golden garland bends in a deep wave.', speed: 0.73, colors: ['#ffb224', '#b63e28', '#fff07a'],
      params: { wave: 0.74, travel: 1.1, width: 0.17, radius: 0.64 } },
    shooting: { about: 'A swift line of narrow stars scatters a dense wake.', speed: 1.4,
      params: { wave: 0.14, travel: 2.5, radius: 0.63, waist: 0.38, width: 0.18, dust: 15 } },
    homeward: { about: 'A violet strand slides back to the left with a gentle roll.', reverse: true,
      colors: ['#c387ff', '#5939bc', '#ff91bf'], params: { spacing: 1.76, turn: 0.78, width: 0.11 } },
  },
  build, reduced: build,
});
