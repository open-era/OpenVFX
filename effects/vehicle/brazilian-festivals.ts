import { bump, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { parade, shadeBand } from '../../shapes/vehicle-brazilian-festivals.ts';

type Params =
  | 'skirtLength' | 'rollSpeed' | 'shadeWidth' | 'tiers' | 'panels' | 'scallop' | 'sway' | 'plumes' | 'confetti' | 'sequins';

/** One pass of the avenue: the wheels, the skirt's ripple and the shade all repeat whole turns in it. */
const PERIOD = 2;
// Seconds the float takes to build up from the ground. The standing float starts where this copy ends.
const OPEN = 0.25;
// The float's quad, half-width and half-height in units. The float stands on the ground, so the quad's centre is one
// half-height up.
const H = 1.5;
const W = 1.3;
// y of the deck in the shape's own coordinates, and how far down the skirt reaches per unit of skirtLength.
const DECK = -0.2;
const DROP = 0.64;

/** Both versions share one builder; `calm` is the reduced-motion one: the float rolls slowly, nothing sheds or shakes. */
function make(fx: Fx<Params>, calm: boolean): void {
  const n = fx.intensity;
  const roll = Math.max(1, Math.round(fx.p.rollSpeed));
  const turns = calm ? 1 : roll;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  // The painted skirt hangs from the deck; the hem never goes below the ground.
  const hem = Math.max(DECK - DROP * fx.p.skirtLength, -0.91);
  const body = {
    hem, scallop: fx.p.scallop, sway: calm ? fx.p.sway * 0.4 : fx.p.sway, turn: calm ? 0 : roll,
    panels: Math.round(fx.p.panels), tiers: Math.round(fx.p.tiers),
  };
  const float = { size: [W, H] as const, pos: [0, 0.852 * H] as const, color: 'primary' as Role, color2: 'secondary' as Role, color3: 'accent' as Role, glow: 0 };
  // Unrecoloured, dust is the asphalt's grey; given colours of its own it takes the second colour.
  const dustPaint: Role = fx.recoloured('dust') ? 'secondary' : 'dark';

  // ---- It builds from the ground up, solid, then the standing float takes over from the same picture (the wheels
  // unturned, the hem unrippled). Over the release it is taken down the same way.
  fx.shape(parade, {
    ...float, name: 'float', loop: false, dur: OPEN, p: { ...body, turn: 0, sway: 0, open: ramp(0, 1, ease.outCubic) },
  });
  fx.shape(parade, {
    ...float, name: 'float', at: OPEN, p: { ...body, open: 1 },
    // The float is gone by e = 0.85; the quad shuts after that, unseen, so nothing is left to be counted at the end.
    close: { size: keys([0, 1], [0.85, 1], [1, 0]), p: { open: (e: number): number => 1 - ease.inOut(Math.min(1, e / 0.85)) } },
  });

  // ---- The shade on the asphalt: a footprint with a curved band sliding across it, as wide as shadeWidth says. In
  // flat themes only the hatched band and its edge line are drawn, and the footprint is left to the road.
  fx.shape(shadeBand, {
    name: 'shade', space: 'ground', size: [W * 1.25, H * 0.5], color: 'dark', color2: 'secondary', color3: 'accent',
    glow: 0, p: { width: 0.5 * fx.p.shadeWidth * (flat ? 1.1 : 1), turns, curve: 0.3, hatch: 5 * Math.sqrt(chunk) },
    close: { size: fall(0.1, ease.in) },
  });

  // ---- Dust kicked up behind the wheels, drifting back along the avenue and rising a little.
  const kick = 0.6 + 0.4 * roll;
  fx.sprites({
    name: 'dust', sprite: 'puff', rate: (4 + 2.4 * roll) * n * (calm ? 0.5 : 1), life: [0.6, 1],
    from: { shape: 'box', w: 1.6, h: 0.12, at: [-0.5, 0.14] }, dir: Math.PI, spread: 0.5, speed: [0.6 * kick, 1.5 * kick],
    drag: 1.4, gravity: -0.5, size: [0.12, 0.22], sizeOver: pix ? keys([0, 0.5], [0.3, 1], [1, 0]) : keys([0, 0.5], [0.4, 1], [1, 0.4]),
    alphaOver: pix || flat ? undefined : fade(0.15, 0.7), alpha: 0.7, color: dustPaint, close: { size: keys([0, 1], [0.35, 0]) },
  });

  // ---- Feathers shed from the fan on top, turning as they drift back and down.
  const plumeRate = fx.p.plumes * n * (calm ? 0.6 : 1);
  for (const c of ['accent', 'primary', 'secondary'] as const) {
    fx.sprites({
      name: 'plumes', sprite: 'petal', rate: plumeRate / 3, life: [0.8, 1], from: { shape: 'arc', r: 0.8, a0: 0.3, a1: Math.PI - 0.3, at: [0, 2.3] },
      dir: Math.PI * 0.62, spread: 0.9, speed: [0.6, 1.5], drag: 1.2, gravity: 0.6, size: [0.12, 0.2], aspect: [1.4, 2.2], rot: [0, TAU],
      spin: calm ? 0 : [-3, 3], wobble: { amp: 0.15, freq: 1.4 }, sizeOver: keys([0, 0.4], [0.2, 1], [0.8, 0.9], [1, 0]),
      alphaOver: pix ? undefined : fade(0.1, 0.4), color: c, close: { size: keys([0, 1], [0.35, 0]) },
    });
  }

  // ---- Confetti thrown off the tiers: scraps in all four colours falling behind the float.
  for (const c of ['primary', 'secondary', 'accent', 'core'] as const) {
    fx.sprites({
      name: 'confetti', sprite: 'shard', rate: (fx.p.confetti * n * (calm ? 0.6 : 1)) / 4, life: [0.7, 1],
      from: { shape: 'box', w: 1.8, h: 1.1, at: [0, 1.9] }, dir: Math.PI * 0.85, spread: 1.3, speed: [0.4, 1.4], drag: 0.8,
      gravity: 1.8, size: [0.05, 0.09], aspect: [1, 2.2], rot: [0, TAU], spin: calm ? 0 : [-9, 9], wobble: { amp: 0.08, freq: 2.2 },
      sizeOver: keys([0, 0.4], [0.15, 1], [0.8, 1], [1, 0.1]), alphaOver: pix ? undefined : fade(0.05, 0.3),
      color: c, glow: 0.4, close: { size: keys([0, 1], [0.35, 0]) },
    });
  }

  // ---- Sequins catching the light on the skirt and tiers.
  fx.sprites({
    name: 'sequins', sprite: 'flare', rate: fx.p.sequins * n, life: [0.3, 0.5],
    from: { shape: 'box', w: 2.1, h: 1.9, at: [0, 1.3] }, speed: 0, size: [0.09, 0.16], sizeOver: bump(0.4),
    alphaOver: pix ? undefined : bump(0.4), spin: calm ? 0 : [-2, 2], color: ['core', 'accent'], glow: 1,
    close: { size: keys([0, 1], [0.35, 0]) },
  });

  // ---- It starts with a pop of confetti off the top, and the standing float's own light.
  for (const c of ['primary', 'secondary', 'accent', 'core'] as const) {
    fx.sprites({
      name: 'confetti', loop: false, sprite: 'shard', at: 0.1, count: 7 * n, emit: 0.08, life: [0.45, 0.8],
      from: { shape: 'box', w: 0.9, h: 0.2, at: [0, 2.6] }, dir: Math.PI / 2, spread: 1.1, speed: [2, 4.5], drag: 2.2, gravity: 2.2,
      size: [0.05, 0.1], aspect: [1, 2], rot: [0, TAU], spin: calm ? 0 : [-9, 9], sizeOver: fall(0.5), color: c, glow: 0.4,
    });
  }
  fx.light({ name: 'light', color: 'primary', intensity: (u: number): number => 0.6 + 0.2 * (0.5 - 0.5 * Math.cos(u * TAU * turns)), radius: 3.2, pos: [0, 1.6] });

  // ---- When stopped: a last cannon of confetti off the top as the float comes down.
  for (const c of ['primary', 'secondary', 'accent', 'core'] as const) {
    fx.sprites({
      name: 'confetti', when: 'stop', sprite: 'shard', count: 6 * n, emit: 0.1, life: [0.22, 0.34],
      from: { shape: 'box', w: 1.2, h: 0.6, at: [0, 2.2] }, dir: Math.PI / 2, spread: 1.4, speed: [1.5, 3.5], drag: 2, gravity: 2,
      size: [0.05, 0.09], aspect: [1, 2], rot: [0, TAU], spin: calm ? 0 : [-9, 9], sizeOver: fall(0.4), color: c, glow: 0.4,
    });
  }

  fx.sound('whoosh', { volume: 0.5 });
  fx.sound('sweep', { loop: true, volume: 0.35 });
  fx.sound('sparkle', { when: 'stop', volume: 0.5 });
  if (!calm) fx.feel({ shake: 0.03 });
}

export default defineEffect({
  id: 'vehicle.brazilian-festivals',
  title: 'Carnaval float',
  category: 'vehicle',
  kind: 'shadow',
  objects: ['float'],
  use: 'A samba parade float rolls along an avenue in side view, its painted skirt hiding the wheels and a band of shade sliding over the asphalt beneath. Play it at the float\'s ground point and stop it when the float leaves.',
  find: {
    en: ['carnaval float', 'parade float', 'samba float', 'carnival float', 'festival float', 'skirted float', 'festa parade', 'rolling float', 'brazilian carnival'],
    zh: ['狂欢节花车', '巡游花车', '桑巴花车', '嘉年华花车', '游行彩车', '花车'],
  },
  events: ['objective'],
  timing: 'sustained',
  duration: PERIOD,
  release: 0.6,
  attack: OPEN,
  extent: 2.3,
  center: [-0.2, 1.4],
  params: {
    skirtLength: { default: 1, min: 0.4, max: 1.1, about: 'How far the painted skirt hangs: 1 hides the wheels, 0.4 is a short skirt that shows them turning.' },
    rollSpeed: { default: 2, min: 1, max: 5, about: 'Whole turns the wheels, the skirt\'s ripple and the sliding shade make every 2 s; more is a faster float. Rounded to a whole number.' },
    shadeWidth: { default: 1, min: 0.4, max: 2.2, about: 'Width of the band of shade sliding over the asphalt: 0.4 a narrow strip, 2.2 a broad stretch.' },
    tiers: { default: 3, min: 1, max: 4, about: 'Stacked tiers on the deck, each narrower than the one below. Rounded to a whole number.' },
    panels: { default: 8, min: 4, max: 14, about: 'Painted panels round the skirt, in turn of the main, second and accent colours. Rounded to a whole number.' },
    scallop: { default: 1, min: 0, max: 2, about: 'How deeply each panel\'s hem curves down into a scallop; 0 for a straight hem.' },
    sway: { default: 1, min: 0, max: 2, about: 'How far the hem ripples as the float rolls; 0 for a stiff skirt.' },
    plumes: { default: 9, min: 0, max: 24, about: 'Feathers shed per second from the fan on top; 0 for none.' },
    confetti: { default: 20, min: 0, max: 50, about: 'Scraps of confetti thrown per second; 0 for none.' },
    sequins: { default: 7, min: 0, max: 16, about: 'Glints per second catching the light on the float; 0 for none.' },
  },
  variants: {
    grand: {
      about: 'A towering four-tier float in carnival green, yellow and blue, with a deep scalloped hem and a storm of feathers.',
      colors: ['#00a859', '#ffd400', '#1e56d6', '#fff6c8'],
      params: { tiers: 4, panels: 12, scallop: 1.6, plumes: 20, confetti: 36, sequins: 12 },
    },
    mini: {
      about: 'A small single-tier float for a toy parade or a distant street, with little confetti and no feathers.',
      scale: 0.6, params: { tiers: 1, panels: 6, plumes: 0, confetti: 8, sequins: 3 }, volume: 0.6, shake: 0.4,
    },
    wheelsOut: {
      about: 'A short-skirted float with a plain hem that shows its wheels turning fast, and extra dust.',
      params: { skirtLength: 0.45, scallop: 0, rollSpeed: 4, shadeWidth: 0.6, sway: 0.4 },
      parts: { dust: { size: 1.4 } },
    },
    slowRoll: {
      about: 'A float easing along the avenue at walking pace, its hem barely stirring and a broad slow shade sliding by.',
      params: { rollSpeed: 1, shadeWidth: 1.9, sway: 0.6, confetti: 10 }, speed: 0.8, pitch: 0.85,
    },
    night: {
      about: 'A float after dark in magenta, violet and cyan with extra sequins and a blazing light, for a night parade.',
      colors: ['#ff2d95', '#7a3cff', '#3cf0ff', '#ffe9ff'], params: { sequins: 16, plumes: 14 }, glow: 1.4,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
