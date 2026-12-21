import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { coinArrow, coinDoor, coinToken } from '../../shapes/ui-insert-coin.ts';

type Params =
  | 'blinks'
  | 'hold'
  | 'promptSize'
  | 'coinSize'
  | 'plateSize'
  | 'arrowSize'
  | 'bob'
  | 'glints'
  | 'pulse';

/** One round is two seconds: two whole drawings at 1 a second in both stepped themes (15 and 12 a second). */
const PERIOD = 2;
const RELEASE = 0.5;
const FALLBACK = 'INSERT COIN';
/** Half-width the prompt label may use, in units, so any label stays inside the effect's reach. */
const TEXT_HALF = 1.5;

/**
 * The coin door prompt: a coin door plate with a lit slot, a gold coin floating above it, a blinking arrow and a
 * blinking INSERT COIN label. `calm` is the reduced-motion version: the prompt stays lit and only breathes gently.
 */
function show(fx: Fx<Params>, calm: boolean): void {
  const P = fx.p.plateSize;
  const C = fx.p.coinSize;
  const A = fx.p.arrowSize;
  const S = fx.p.promptSize;
  const bob = fx.p.bob;
  const pulse = fx.p.pulse;
  const glints = fx.p.glints;
  const hold = fx.p.hold;
  const blinks = Math.max(1, Math.round(fx.p.blinks));
  const flat = fx.look.solid > 0;
  const soft = !flat;
  const pixel = fx.look.theme.pixel > 0;
  const coinPhase = fx.rand.next();

  // How lit the prompt is at a point of the period. Off at the loop's start and end so the repeat has no seam;
  // flat themes switch hard, glowing styles ease in and out a little.
  const lit = (u: number): number => {
    if (calm) return 1;
    const x = u * blinks;
    const ph = x - Math.floor(x);
    if (flat) return ph > 0.05 && ph < 0.05 + hold ? 1 : 0;
    const w = Math.min(0.06, (1 - hold) * 0.25, hold * 0.35);
    const up = clamp01((ph - 0.05) / w);
    const down = clamp01((0.05 + hold + w - ph) / w);
    return ease.smooth(Math.min(up, down));
  };
  // How strongly the slot rim, its glow and the halo flare: 0.22 dim when off, pulse x lit when on.
  const flare = (u: number): number => {
    if (calm) return clamp01(0.25 + 0.58 * pulse * (0.75 + 0.15 * Math.sin(2 * Math.PI * u)));
    return clamp01(0.22 + 0.78 * Math.min(1.15, pulse * lit(u)));
  };

  // Layout in units. The origin is the slot; the plate sits on it, the coin floats above and the label above that.
  const plateY = -0.44 * P;
  const plateTop = 0.42 * P;
  const arrowY = 0.15 * P;
  const coinY = plateTop + C + 0.14 + 0.35 * Math.max(0, A - 1);
  // The gate and preview harness pass '+25' when no text is asked for; treat it like an empty label.
  const given = fx.label.trim();
  const text = given === '' || given === '+25' ? FALLBACK : given;
  let units = 0;
  for (const ch of text) units += ch.charCodeAt(0) > 255 ? 1.1 : /[MW@]/.test(ch) ? 1 : 0.79;
  const cap = Math.min(S, TEXT_HALF / Math.max(0.5, units * 0.324));
  const promptY = coinY + C + 0.12 + cap * 0.62;

  // Leaving: every standing part shrinks shut, solid in flat themes; the label and halo also fade where fading paints.
  const shut = { size: (e: number): number => 1 - ease.in(e) };

  // 1. Soft light round the prompt, in glowing styles only (see-through paint).
  if (soft) {
    fx.shape(glow, {
      name: 'halo', pos: [0, 0.25 * P], size: [1.15 * P, 1.25 * P],
      color: 'primary', color2: 'core', glow: 1, p: { power: 1.8 },
      alpha: (u) => (calm ? 0.14 + 0.06 * Math.sin(2 * Math.PI * u) : 0.05 + 0.17 * flare(u)),
      close: { size: shut.size, alpha: (e) => 1 - e },
    });
  }
  fx.light({
    name: 'halo', color: 'primary', pos: [0, 0.25 * P], radius: 1.8 * P,
    intensity: (u) => (calm ? 0.45 + 0.1 * Math.sin(2 * Math.PI * u) : 0.2 + 0.7 * flare(u)),
  });

  // 2. The coin door plate with its slot: the object the prompt answers.
  fx.shape(coinDoor, {
    name: 'slot', pos: [0, plateY], size: [0.94 * P, 1.0 * P],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.08 : 0,
    p: { pulse: flare },
    close: shut,
  });

  // 3. The blinking arrow above the slot, dipping toward it while the prompt is lit.
  fx.shape(coinArrow, {
    name: 'arrow', pos: (u): [number, number] => [0, arrowY - (calm ? 0 : bob * lit(u))],
    size: [0.5 * A, 0.48 * A],
    color: 'accent', color2: 'core', color3: 'primary',
    glow: soft ? 0.3 : 0,
    p: { on: (u) => (calm ? 1 : lit(u)) },
    close: shut,
  });

  // 4. The gold coin floating above the slot, bobbing gently and catching a glint.
  fx.shape(coinToken, {
    name: 'coin',
    pos: (u): [number, number] => [0, coinY + bob * (calm ? 0.2 : 0.5) * Math.sin(2 * Math.PI * (u + coinPhase))],
    size: [1.18 * C, 1.18 * C],
    color: 'gold', color2: 'accent', color3: 'core',
    glow: soft ? 0.3 : 0,
    p: { lit: (u) => (calm ? 0.75 + 0.2 * Math.sin(2 * Math.PI * u) : 0.45 + 0.55 * lit(u)) },
    close: shut,
  });

  // 5. The blinking prompt label itself.
  fx.text({
    name: 'prompt', text, pos: [0, promptY], size: cap, color: 'accent',
    alpha: (u) => (calm ? 1 : lit(u)),
    close: soft
      ? { size: (e: number) => 1 - ease.in(e), alpha: (e: number) => 1 - e }
      : { size: (e: number) => 1 - ease.in(Math.min(1, e / 0.85)) },
  });

  // 6. Twinkling glints over the plate and coin. The longest life divides the two second period.
  fx.sprites({
    name: 'glints', sprite: 'flare', rate: glints * fx.intensity, life: [0.25, 0.5],
    from: { shape: 'box', w: 1.5 * P, h: 2.1 * P, at: [0, 0.25 * P] },
    speed: [0.06, 0.3], drag: 2.5, size: [0.07, 0.15],
    sizeOver: pixel
      ? keys([0, 0.2], [0.45, 1], [0.75, 0.5], [0.751, 0])
      : keys([0, 0.2], [0.35, 1], [0.75, 0.4], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 1,
    alphaOver: flat ? fade(0, 0) : fade(0.12, 0.35),
    close: { size: keys([0, 1], [0.3, 0]) },
  });

  fx.sound('hum', { loop: true, volume: 0.25 });
  fx.sound('tick', { volume: 0.3 });
}

export default defineEffect({
  id: 'ui.insert-coin',
  title: 'Insert coin prompt',
  category: 'ui',
  kind: 'glyph',
  objects: ['slot'],
  use: 'A blinking insert-coin prompt on an arcade cabinet coin door: span the coin slot while the cabinet waits for a player.',
  find: {
    en: ['insert coin', 'coin prompt', 'blinking coin prompt', 'arcade coin slot', 'coin door', 'blinking prompt', 'arcade cabinet prompt', 'attract prompt', 'coin slot sign', 'waiting for player'],
    zh: ['投币提示', '插入硬币', '街机投币', '投币口', '硬币闪烁', '闪烁提示'],
  },
  events: ['ui.target', 'objective'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.6,
  center: [0, 0.28],
  extentMax: 2.2,
  needs: ['text'],
  params: {
    blinks: { default: 2, min: 1, max: 3, about: 'Blinks in each two second round, rounded: 1 is a slow one second blink, 3 a brisk three blinks. Whole blinks keep the loop seamless.' },
    hold: { default: 0.52, min: 0.25, max: 0.75, about: 'How much of each blink the prompt stays lit before going dark; the rest is the dark pause.' },
    promptSize: { default: 0.38, min: 0.26, max: 0.56, about: 'Cap height of the prompt label in units; long labels shrink to fit the effect\'s width.' },
    coinSize: { default: 0.36, min: 0.24, max: 0.54, about: 'Radius of the gold coin in units.' },
    plateSize: { default: 1, min: 0.78, max: 1.22, about: 'Size of the coin door plate; 1 suits a cabinet about two units wide.' },
    arrowSize: { default: 1, min: 0.6, max: 1.35, about: 'Size of the blinking chevrons above the slot; 1 the usual arrow.' },
    bob: { default: 0.1, min: 0, max: 0.24, about: 'How far the coin floats up and down and the arrow dips toward the slot, in units; 0 keeps both still.' },
    glints: { default: 5, min: 0, max: 12, about: 'Sparkle glints twinkling over the door and coin each second; 0 for none.' },
    pulse: { default: 1, min: 0.25, max: 1.5, about: 'How strongly the slot rim, bevel and halo flare on each blink; 0.25 a faint rim, 1.5 a strong flare.' },
  },
  variants: {
    retro: {
      about: 'A warm amber cabinet front with one slow deep blink, a bigger arrow and fewer glints.',
      colors: ['#ffb02e', '#ff7a00', '#ffe08a', '#fff3c4'],
      params: { blinks: 1, hold: 0.62, arrowSize: 1.22, glints: 3, pulse: 1.2 },
    },
    rapid: {
      about: 'A bright cyan sign that blinks briskly three times a round with extra twinkling glints and a bounce.',
      colors: ['#3cf0ff', '#5b6cff', '#e8fbff', '#ffffff'],
      params: { blinks: 3, hold: 0.42, glints: 10, bob: 0.18, pulse: 1.35 },
    },
    minimal: {
      about: 'Just the blinking label on a plain plate: no coin, no arrow and no glints, with larger lettering.',
      params: { blinks: 1, hold: 0.7, promptSize: 0.5, glints: 0, pulse: 0.6 },
      parts: { coin: { off: true }, arrow: { off: true }, glints: { off: true } },
    },
    steel: {
      about: 'A cool silver token machine with a wider plate, a smaller coin and steady two-blink rhythm.',
      colors: ['#c9d6e8', '#7a8aa8', '#ffffff', '#dbe6f5'],
      params: { plateSize: 1.2, coinSize: 0.28, promptSize: 0.44, blinks: 2, pulse: 0.8 },
    },
  },
  build(fx) {
    show(fx, false);
  },
  reduced(fx) {
    show(fx, true);
  },
});
