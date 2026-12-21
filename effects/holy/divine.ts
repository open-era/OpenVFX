import { bump, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Curve, Fx, Role } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'radius' | 'crownHeight' | 'breaths' | 'tighten' | 'tilt' | 'thickness' | 'softness' | 'glow' | 'motes' | 'sparkles';

/** One round of breaths. 3 s is a whole number of drawings at 12 fps (pixel) and 15 fps (toon), so stepped themes loop exactly. */
const PERIOD = 3;
/** Seconds the ending takes after stop(). */
const RELEASE = 0.6;
/** Where in one breath the exhale ends and the inhale begins (a share of the breath): the exhale is the shorter. */
const TURN = 0.42;

/**
 * How far open the ring is over a breath, 0 (drawn in tight round the crown) to 1 (swollen round the shoulders).
 * It is 0 at both ends, so every loop joins up. `amp` below 1 keeps it near the middle, for the reduced-motion version.
 */
function breathOf(n: number, amp: number): (u: number) => number {
  return (u) => {
    const ph = (u * n) % 1;
    const e = Math.sin(Math.PI * Math.pow(ph, Math.log(0.5) / Math.log(TURN))) ** 2;
    return 0.5 + (e - 0.5) * amp;
  };
}

/** Both versions share one builder; `calm` is the reduced-motion one: the ring only sways a little, with no motes. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const H = fx.p.crownHeight;
  const n = Math.max(1, Math.round(fx.p.breaths));
  const per = PERIOD / n;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const e = breathOf(n, calm ? 0.3 : 1);

  // Unrecoloured, the halo is gold with a white-hot line, as its meaning asks. Given colours of its own (the whole
  // play or the part), every part takes its own role, so a game's list of colours shows in full.
  const hot: Role = fx.look.backdrop === 'light' ? 'gold' : 'core';
  const own = (part: string, role: Role): Role => (fx.recoloured(part) ? role : 'gold');
  const haloPaint = own('halo', 'primary');
  const haloEdge = own('halo', 'secondary');
  const glowPaint = own('glow', 'accent');
  const motePaint = own('motes', 'accent');
  const sparklePaint: Role = fx.recoloured('sparkles') ? 'accent' : hot;

  // The ring, as it is over one breath: its half-width and half-height, and its centre. Tight, it is a thin flat
  // ellipse round the crown; swollen, a wide round ring that has dropped back to the shoulders.
  const ROOM = soft ? 1.5 : 1.15;
  // Flat themes draw nothing under a pixel or two, so there the drawn-in ring keeps a little more room.
  const smallest = flat ? Math.max(fx.p.tighten, 0.4) : fx.p.tighten;
  const flatness = flat ? Math.max(fx.p.tilt, 0.42) : fx.p.tilt;
  const rx = (u: number): number => R * (smallest + (1 - smallest) * e(u));
  const ry = (u: number): number => rx(u) * (flatness + (0.85 - flatness) * e(u));
  const cy = (u: number): number => H + (0.1 * R - H) * e(u);
  const pos = (u: number): [number, number] => [0, cy(u)];
  const quad = (grow: number): [Curve, Curve] => [(u) => rx(u) * ROOM * grow, (u) => ry(u) * ROOM * grow + 0.05];
  // Width of the band as a share of its quad (the quad is wider than the ring, and flatter on the up-down axis). The
  // soft ring is broad and faint when swollen and a fine line when tight. Flat themes draw nothing under about one and a
  // half pixels, so there the band keeps a floor of 0.09 units.
  const thick = fx.p.thickness;
  const band = (u: number): number => {
    const w = thick * (0.03 + 0.085 * e(u));
    if (soft) return Math.min(0.17, w);
    return Math.min(0.45, Math.max(w * chunk * 0.8, (0.085 * chunk) / Math.max(0.2, ry(u) * ROOM + 0.05)));
  };
  // How tight the ring is right now, 0 swollen to 1 tight: what brightens the line.
  const tight = (u: number): number => 1 - e(u);

  // Closing in flat themes: they have no see-through paint, so the ring shrinks shut instead of fading.
  const shut = flat ? { size: (r: number): number => Math.max(0, 1 - ease.in(r) * 1.2) } : undefined;
  const shrinkOut = { size: keys([0, 1], [0.35, 0]) };

  // ---- the light the halo throws: a pool that swells and settles with the ring
  if (soft && fx.p.glow > 0) {
    fx.shape(glow, {
      name: 'glow', pos, size: [(u) => rx(u) * 1.35 + 0.2, (u) => ry(u) * 1.5 + 0.35], color: glowPaint, color2: haloPaint, glow: 1,
      alpha: (u) => fx.p.glow * (0.1 + 0.2 * e(u) + 0.1 * tight(u)), p: { power: 1.7 },
    });
  }

  // ---- the ring: broad, faint and round on the exhale, drawn in to a thin ellipse on the inhale
  if (flat) {
    fx.shape(solidRing, {
      name: 'halo', pos, size: quad(1), color: haloPaint, color2: haloEdge, glow: 0, close: shut,
      p: { radius: 1 / ROOM, width: band },
    });
  } else {
    fx.shape(ring, {
      name: 'halo', pos, size: quad(1), color: haloPaint, color2: haloEdge, glow: 0.9, alpha: (u) => 0.45 + 0.4 * tight(u),
      p: { radius: 1 / ROOM, width: band, bloom: fx.p.softness },
    });
  }
  // The thin bright line the ring tightens into. It rides the same path, only a hair inside it so it sits in the band.
  if (flat) {
    fx.shape(solidRing, {
      name: 'line', pos, size: quad(1), color: hot, color2: hot, glow: 0, close: shut,
      p: { radius: 1 / ROOM, width: (u) => band(u) * 0.3 * Math.min(1, Math.max(0, (tight(u) - 0.3) / 0.4)) },
    });
  } else {
    fx.shape(ring, {
      name: 'line', pos, size: quad(1), color: hot, color2: hot, glow: 1, alpha: (u) => Math.pow(tight(u), 1.4),
      p: { radius: 1 / ROOM, width: (u) => Math.min(0.17, thick * 0.028) * (0.7 + 0.3 * tight(u)), bloom: fx.p.softness * 0.7 },
    });
  }

  // ---- what rises off it on every exhale: light dust that drifts outward from the shoulders and thins away. One burst
  // per breath, so a faster breath is a faster rhythm of dust.
  if (!calm) {
    for (let i = 0; i < n; i++) {
      fx.sprites({
        name: 'motes', at: i * per, sprite: 'mote', count: (fx.p.motes / n) * k, emit: TURN * per, life: [0.45 * per, 0.9 * per],
        from: { shape: 'ring', r: 0.5 * R, at: [0, 0.1 * R] }, dir: Math.PI / 2, spread: 1.9, speed: [0.3 * R, 0.9 * R], drag: 1.6, gravity: -0.5,
        size: [0.05, 0.1], sizeOver: pix ? keys([0, 0.4], [0.2, 1], [0.8, 0.8], [1, 0]) : bump(0.3), alphaOver: pix ? undefined : fade(0.15, 0.45),
        color: [motePaint, haloEdge], glow: 1, close: shrinkOut,
      });
    }
  }
  // Stars that twinkle on the ring while it is swollen.
  for (let i = 0; i < n; i++) {
    fx.sprites({
      name: 'sparkles', at: i * per + 0.12 * per, sprite: 'flare', count: (fx.p.sparkles / n) * (calm ? 0.5 : 1) * k, emit: 0.3 * per, life: [0.25 * per, 0.45 * per],
      from: { shape: 'ring', r: R * 0.95, at: [0, 0.1 * R] }, speed: 0, size: [0.1, 0.17], sizeOver: bump(0.45),
      alphaOver: pix ? undefined : fade(0.25, 0.4), color: [sparklePaint, hot], glow: 1, close: shrinkOut,
    });
  }

  fx.light({ name: 'light', pos: [0, 0.5], color: haloPaint, intensity: (u) => 0.35 + 0.4 * e(u) + 0.2 * tight(u), radius: 3 * R + 1 });
  fx.sound('heal', { loop: true, volume: 0.3 });
}

export default defineEffect({
  id: 'holy.divine',
  title: 'Halo breath',
  category: 'holy',
  kind: 'glow',
  objects: [],
  use: 'A holy, blessed or divine character holds still: a ring of light breathes round them, swelling out from the shoulders and drawing in to a thin bright line round the crown. Play it on the figure and stop it when the blessing ends.',
  find: {
    en: ['halo', 'halo breath', 'holy light', 'divine glow', 'blessed', 'saint', 'angel', 'ring of light', 'radiance', 'breathing glow', 'aura of light'],
    zh: ['光环', '圣光', '神圣光环', '天使光环', '呼吸光圈', '祝福', '圣徒'],
  },
  events: ['buff.luck', 'invincible'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.7,
  // Wide, round and at its largest, the ring and its glow reach 3 units sideways at radius 2.
  extentMax: 4,
  center: [0, 0.4],
  source: 'divine/halo-breath',
  elemental: true,
  params: {
    radius: { default: 1.2, min: 0.6, max: 2, about: 'Radius of the ring when it is swollen round the shoulders, in units; 1.2 fits round one character.' },
    crownHeight: { default: 0.9, min: 0.4, max: 1.5, about: 'How far above the shoulders the ring sits when it is drawn in round the crown, in units.' },
    breaths: { default: 1, min: 1, max: 3, about: 'Breaths every 3 s: 1 is slow and calm, 3 is quick. Rounded to a whole number.' },
    tighten: { default: 0.3, min: 0.15, max: 0.55, about: 'How small the ring draws in on the inhale, as a share of its full radius: 0.15 a tight band, 0.55 barely moves.' },
    tilt: { default: 0.28, min: 0.12, max: 0.6, about: 'How flat the drawn-in ring is, seen from the side: 0.12 a thin ellipse, 0.6 almost round.' },
    thickness: { default: 1, min: 0.5, max: 2, about: 'Thickness of the band of light, as a share of the usual: 0.5 a fine line, 2 a broad band.' },
    softness: { default: 1, min: 0, max: 2, about: 'How far the ring\'s light spreads into the dark in soft styles: 0 a crisp edge, 2 a wide bloom.' },
    glow: { default: 1, min: 0, max: 2, about: 'Strength of the pool of light round the ring in soft styles; 0 for none.' },
    motes: { default: 14, min: 0, max: 40, about: 'Specks of light dust lifted off the ring on each breath; 0 for none.' },
    sparkles: { default: 5, min: 0, max: 12, about: 'Stars that twinkle on the ring on each breath; 0 for none.' },
  },
  variants: {
    seraph: {
      about: 'A burning gold halo: bigger and bolder, breathing in a slow, deep rhythm with plenty of stars.',
      colors: ['#ffc93c', '#ff9d1f', '#fff3b0'], params: { radius: 1.6, thickness: 1.5, sparkles: 10, motes: 26, tighten: 0.2 },
    },
    saint: {
      about: 'A quiet silver-white halo: a fine ring that barely swells, with no dust, for a gentle blessing.',
      colors: ['#e8f4ff', '#a9d1ff', '#ffffff'], params: { thickness: 0.6, tighten: 0.5, motes: 0, sparkles: 2, softness: 1.4 },
      parts: { glow: { opacity: 0.6 } }, volume: 0.6,
    },
    meditate: {
      about: 'A deep, slow trance breath in cool blue-violet, the ring flat on the crown and wide at the shoulders.',
      colors: ['#8aa8ff', '#6a4cff', '#e0d8ff'], params: { breaths: 1, tighten: 0.15, tilt: 0.14, crownHeight: 1.2, glow: 1.6, motes: 22 }, speed: 0.8,
    },
    fervent: {
      about: 'A fast, restless halo with three quick breaths, a tight bright line and a rush of dust, for a frenzied devotion.',
      colors: ['#ff7a2a', '#ff3d6a', '#ffe08a'], params: { breaths: 3, tighten: 0.35, motes: 32, sparkles: 9 }, pitch: 1.3,
    },
    twinPulse: {
      about: 'Two concentric halos of light brighten and draw in together, then swell and soften on each pulse.',
      colors: ['#ffdd70', '#ffad39', '#fff6bb'], intensity: 2, volume: 0,
      params: { radius: 1.6, crownHeight: 0.4, breaths: 2, tighten: 0.55, tilt: 0.6, thickness: 1.25, softness: 0.65, glow: 0.4, motes: 0, sparkles: 0 },
      parts: { halo: { opacity: 0.75 }, line: { size: 1.48, brightness: 1.6 } },
    },
    blossomMist: {
      about: 'A blossom-pink halo pulses through a veil of lilac light as pale flecks float upward.',
      colors: ['#ff83ac', '#e3599e', '#efbaff'], speed: 0.85, volume: 0,
      params: { radius: 1.55, crownHeight: 0.5, breaths: 2, tighten: 0.5, tilt: 0.6, thickness: 1.6, softness: 2, glow: 1.9, motes: 32, sparkles: 0 },
      parts: { line: { off: true }, halo: { opacity: 0.8 }, glow: { size: 1.6 }, motes: { size: 3.4, opacity: 0.42, colors: ['#ffb8cb', '#ff7799', '#ffe5d6'] } },
    },
    dockBeacon: {
      about: 'A sea-green ring of light widens and draws tight once a second to mark a docking spot.',
      colors: ['#24ffbb', '#02cbcf', '#22d6bd'], intensity: 2, volume: 0,
      params: { radius: 1.75, crownHeight: 0.4, breaths: 3, tighten: 0.55, tilt: 0.5, thickness: 1.05, softness: 1.15, glow: 0.35, motes: 0, sparkles: 0 },
      parts: { halo: { opacity: 1.5 }, line: { opacity: 0.7 } },
    },
    roseGoldAura: {
      about: 'A soft rose-gold aura breathes around the shoulders, with a few flecks of champagne light drifting upward.',
      colors: ['#fa7993', '#ffbb60', '#ff9e9b'], speed: 0.8, intensity: 1.25, volume: 0,
      params: { radius: 1.4, crownHeight: 0.4, tighten: 0.55, tilt: 0.6, thickness: 1.45, softness: 2, glow: 2, motes: 10, sparkles: 0 },
      parts: { line: { off: true }, halo: { opacity: 0.68 }, glow: { size: 1.7, opacity: 1.5 }, motes: { size: 1.6, colors: ['#ffae8d', '#ffcc8d', '#ffe1a8'] } },
    },
    skyPulse: {
      about: 'A sky-blue circle of light expands and contracts in a slow, steady rhythm overhead.',
      colors: ['#71dcff', '#348cff', '#c6f5ff'], speed: 0.8, intensity: 1.6, volume: 0,
      params: { radius: 2, crownHeight: 0.4, tilt: 0.6, tighten: 0.45, thickness: 0.55, softness: 1.6, glow: 0.4, motes: 0, sparkles: 6 },
    },
    silverBeat: {
      about: 'A silver ring snaps tight on every beat, three quick pulses a loop with a bright edge and hardly any dust.',
      colors: ['#6f7b8a', '#434d5b', '#596573'], intensity: 1.2, volume: 0,
      params: { radius: 1.35, crownHeight: 0.75, breaths: 3, tighten: 0.28, tilt: 0.22, thickness: 1.25, softness: 1.1, glow: 1, motes: 4, sparkles: 3 },
      parts: { glow: { opacity: 0.9 }, halo: { opacity: 1.7 }, line: { opacity: 1.5, brightness: 1.4 } },
    },
    flashHalo: {
      about: 'A brief white-gold flash that swells a wide, soft round halo of light around a bright spot.',
      colors: ['#ffd75e', '#ffac2e', '#fffdf2'], speed: 1.5, intensity: 1.8, volume: 0,
      params: { radius: 1.9, crownHeight: 0.4, breaths: 2, tighten: 0.3, tilt: 0.6, thickness: 2, softness: 2, glow: 2, motes: 0, sparkles: 0 },
      parts: { line: { off: true }, halo: { opacity: 0.5, brightness: 1.1 }, glow: { size: 2.2, opacity: 1.7, brightness: 1.35 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
