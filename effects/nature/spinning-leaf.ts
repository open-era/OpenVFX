import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { spinningLeaf } from '../../shapes/spinning-leaf.ts';
import { spinningLeafShadow } from '../../shapes/nature-spinning-leaf-depth.ts';

const duration = 2.4;
// The leaf drops from a branch above a floor that lies through the effect origin: the default fall of `drop` (2.45)
// carries it from RELEASE down to the floor at y = 0. The effect's centre rises with the release height, so the 2D
// projection keeps its place; a hovering leaf (drop 0) stays at the release height above its floor shadow.
const RELEASE = 2.45;
// The cast shadow on the floor leans away from the light with height: mostly across, and a touch toward the viewer.
const LEAN_X = 0.1;
const LEAN_Z = 0.02;

function drift(fx: Fx, calm: boolean) {
  const { size, breadth, turns, sway, drop, curl, ribs, offset } = fx.p as Record<'size' | 'breadth' | 'turns' | 'sway' | 'drop' | 'curl' | 'ribs' | 'offset', number>;
  const air = fx.look;
  const phase = fx.rand.range(-0.42, 0.42);
  const start = fx.rand.range(-0.85, -0.28);
  const k = Math.sqrt(fx.intensity);
  const unfold = keys([0, 0], [0.045, 0.82], [0.11, 1], [0.78, 1], [0.86, 0.84], [0.94, 0], [1, 0]);
  const swing = (u: number) => 3.4 * Math.PI * u + phase;
  const wheel = (u: number) => turns * Math.PI * 2 * u + 0.26 * Math.sin(swing(u));
  const angle = (u: number) => start - (calm ? 0.22 * u : wheel(u));
  const roll = (u: number) => calm ? 0.88 : Math.cos(wheel(u) * 0.79 + phase);
  const span = (u: number) => size * k * unfold(u);
  // The floor the leaf lands on: the effect's own floor through its origin, or the game's floor when it gave one.
  const ground = air.floor ? air.floor.y : 0;
  const centre = (u: number): Vec2 => {
    // A short acceleration into terminal velocity; broadside drags more than edge-on.
    const fall = (u - 0.09 * (1 - Math.exp(-u / 0.09))) / 0.91;
    const slip = calm ? 0.12 * u : Math.sin(swing(u)) - Math.sin(phase) * (1 - u);
    const x = sway * slip + air.wind * fall * 0.085;
    const descent = drop * fall * air.gravity * (calm ? 0.68 : 1 - 0.055 * Math.sin(swing(u) * 2));
    let y = RELEASE - descent + air.lift * fall * 0.075;
    // Coming down on the floor it settles with a small cushion instead of sinking through it.
    if (y < ground) {
      const over = ground - y;
      y = ground + (air.floor ? air.floor.bounce : 0.34) * over * Math.exp(-5 * over);
    }
    return [x, y];
  };
  // How high the leaf still hangs above the floor, 1 at the release height and 0 settled on the floor.
  const high = (u: number) => Math.max(0, Math.min(1, (centre(u)[1] - ground) / Math.max(1e-4, RELEASE - ground)));
  // The cast shadow lies on the floor beneath the leaf, shifted across the ground as the leaf comes down: the
  // blade's offset keeps its separation, and the higher the leaf the further the sun pushes the shadow from it.
  const shadowAt = (u: number): Vec2 => {
    const [x, y] = centre(u);
    const shift = offset * span(u);
    const above = Math.max(0, y - ground);
    return [x + shift * 0.65 + LEAN_X * above, ground - shift * 0.55 - LEAN_Z * above];
  };
  const pose = {
    dur: duration, rot: angle, size: span, glow: 0,
    p: {
      breadth: (u: number) => breadth * (0.38 + 0.62 * Math.abs(roll(u))),
      bow: (u: number) => curl * roll(u), face: roll, ribs: Math.round(ribs),
    },
  };
  fx.shape(spinningLeafShadow, {
    ...pose, name: 'shadow', space: 'ground', pos: shadowAt, color: 'dark',
    p: {
      ...pose.p,
      soft: (u: number) => 0.3 + 0.5 * high(u),
      dense: (u: number) => 0.16 + 0.82 * (1 - high(u)),
    },
  });
  fx.shape(spinningLeaf, {
    ...pose, name: 'blade', pos: u => centre(u), color: 'primary', color2: 'secondary', color3: 'accent',
    p: { ...pose.p, pass: 1 },
  });
  fx.shape(spinningLeaf, {
    ...pose, name: 'veins', pos: u => centre(u), color: 'accent', color2: 'core',
    p: { ...pose.p, pass: 2 },
  });
  fx.sound('whoosh', { at: duration * 0.12, volume: 0.13, pitch: 1.45 });
  fx.sound('sweep', { at: duration * 0.61, volume: 0.08, pitch: 1.18 });
}

export default defineEffect({
  id: 'nature.spinning-leaf', title: 'Single leaf spinning down', category: 'nature',
  use: 'Play at the tip of a branch to send one veined leaf turning and swaying down through the air.',
  find: {
    en: ['single leaf spinning down', 'falling leaf', 'one leaf fluttering', 'tumbling autumn leaf', 'leaf drifting down'],
    zh: ['单片树叶旋转飘落', '落叶', '一片叶子飘落', '秋叶翻飞'],
  },
  kind: 'motes', objects: [], events: ['item.drop'], elemental: true,
  timing: 'once', duration, center: [0, 1.15], extent: 2.25, extentMax: 3.25,
  params: {
    size: { default: 1.05, min: 0.72, max: 1.35, about: 'Half length of the leaf including its stem.' },
    breadth: { default: 0.47, min: 0.29, max: 0.61, about: 'Width of the blade when it turns face on.' },
    turns: { default: 1.7, min: 0.62, max: 2.6, about: 'Number of turns during the descent.' },
    sway: { default: 0.62, min: 0, max: 0.96, about: 'Sideways drift at each swing, 0 for none.' },
    drop: { default: 2.45, min: 0, max: 3.35, about: 'Distance to drift down in still air, 0 for a hovering leaf.' },
    curl: { default: 0.105, min: 0.025, max: 0.18, about: 'Bend of the spine from the stalk to the tip.' },
    ribs: { default: 4, min: 2, max: 6, about: 'Pairs of side veins branching off the spine.' },
    offset: { default: 0.105, min: 0.055, max: 0.26, about: 'Separation between the blade and its cast shadow.' },
  },
  variants: {
    pointerShadow: {
      about: 'A pointed green leaf spins above a dark offset shadow to mark a pointer position.',
      colors: ['#91e56f', '#23846b', '#ecffad'], params: { drop: 0, sway: 0, breadth: 0.35, turns: 2, offset: 0.15, curl: 0.04 },
    },
    copper: {
      about: 'A broad copper leaf takes its time drifting across an autumn clearing.',
      colors: ['#ef7829', '#aa3328', '#ffd770'], speed: 0.77, params: { breadth: 0.58, sway: 0.87, turns: 0.91, ribs: 5 },
    },
    willow: {
      about: 'A slender silver willow leaf spins quickly down in a tight column.',
      colors: ['#b1edca', '#34898d', '#f5ffd5'], speed: 1.28, params: { breadth: 0.29, curl: 0.16, sway: 0.21, turns: 2.45, ribs: 3 },
    },
  },
  build(fx) { drift(fx, false); },
  reduced(fx) { drift(fx, true); },
});
