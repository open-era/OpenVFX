import { clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { charmGem, charmPlate } from '../../shapes/charm-counter.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'plateWidth'
  | 'digitHeight'
  | 'pips'
  | 'pipSize'
  | 'pipGap'
  | 'flicker'
  | 'flickerRate'
  | 'bracketReach'
  | 'sparkles';

const PERIOD = 2;
const ATTACK = 0.12;
const RELEASE = 0.55;
const CLOSE_RING = 0.55;
// Proportions mirrored from shapes/charm-counter.ts so layout follows the plaque geometry.
const PLATE_H = 0.72;
const PLATE_HALF_W = 0.83;
const PLATE_HALF_H = 0.67;
const PLATE_INNER_W = 0.715;
const GEM_HALF_W = 0.55;
const RING_ROOM = 1.04;

function labelUnits(label: string): number {
  return Array.from(label).reduce((sum, ch) => {
    const code = ch.codePointAt(0) ?? 0;
    if (code > 0x2e80) return sum + 1.65;
    if (ch === ' ') return sum + 0.45;
    return sum + 1;
  }, 0);
}

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = !flat;
  const pix = fx.look.theme.pixel > 0;
  const pulseCount = Math.max(1, Math.round(fx.p.flickerRate));
  const flickerPhase = fx.rand.next();
  const pipPhase = fx.rand.next();
  const flicker = (calm ? 0.35 : 1) * fx.p.flicker;

  // Periodic lamp flicker: two or more broad dips with a faint electric hum, under 3 dips a second at every setting.
  const flickerAt = (u: number): number => {
    if (flicker <= 0) return 0;
    const raw = (u + flickerPhase) * pulseCount;
    const phase = raw - Math.floor(raw);
    const notch = Math.pow(Math.max(0, Math.sin(phase * Math.PI)), 6);
    const hum = 0.5 + 0.5 * Math.cos(TAU * phase);
    return flicker * (0.68 * notch + 0.14 * hum);
  };

  const plateW = fx.p.plateWidth * k;
  const plateH = plateW * PLATE_H;
  const hw = plateW * PLATE_HALF_W;
  const hh = plateH * PLATE_HALF_H;
  const innerW = plateW * PLATE_INNER_W * 2;
  const ringQuad = plateW * RING_ROOM;

  const count = fx.label.trim() || '3';
  const units = labelUnits(count);
  const capBase = Math.max(0.08, Math.min(fx.p.digitHeight * k, (innerW * 0.92) / Math.max(1, units * 0.86)));
  const digitY = plateH * 0.14;

  // ---- Standing chamfered plaque: beveled rim, recessed face and small crest, breathing with the lamp flicker.
  fx.shape(charmPlate, {
    name: 'plate',
    size: [
      (u) => plateW * (1 - 0.028 * flickerAt(u)),
      (u) => plateH * (1 - 0.028 * flickerAt(u)),
    ],
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: flat ? 0 : 0.35,
    alpha: soft ? (u) => 1 - 0.15 * flickerAt(u) : 1,
    p: { pulse: flickerAt },
    close: { size: keys([0, 1], [0.14, 1.03], [0.36, 0], [1, 0]) },
  });

  // ---- The live count: a soft backlight breathes with the lamp while the fitted digit pair stays steady and legible.
  const countClose = { size: keys([0, 1], [0.12, 1.04], [0.34, 0], [1, 0]) };
  const glowW = Math.min(innerW * 0.66, Math.max(units, 1) * capBase * 0.72);
  const glowH = capBase * 0.84;
  fx.shape(glow, {
    name: 'count',
    pos: [0, digitY],
    size: [
      (u) => glowW * (1 + 0.09 * flickerAt(u)),
      (u) => glowH * (1 + 0.10 * flickerAt(u)),
    ],
    color: 'primary', color2: 'core', glow: 0,
    alpha: (u) => 0.32 - 0.10 * flickerAt(u),
    close: countClose,
  });
  fx.text({
    name: 'count', text: count,
    pos: [0, digitY],
    size: capBase, color: 'core', close: countClose,
  });

  // ---- Active charm gems along the bottom rail, pulsing in sequence and tightening when many are active.
  const gemN = Math.max(1, Math.round(fx.p.pips));
  const gemGap = Math.min(fx.p.pipGap * k, (innerW * 0.90) / Math.max(1, gemN - 1));
  const gemHalf = Math.min(fx.p.pipSize * k, gemGap * 0.46);
  const gemQuad = gemHalf / GEM_HALF_W;
  const gemY = -plateH * 0.40;
  const gemJitter = Array.from({ length: gemN }, () => fx.rand.range(-0.012, 0.012) * k);
  const gemBob = calm ? 0 : 0.022 * k;
  for (let i = 0; i < gemN; i += 1) {
    const x = (i - (gemN - 1) / 2) * gemGap;
    const jitter = gemJitter[i] ?? 0;
    const angle = pipPhase * TAU - (i / gemN) * TAU;
    const wave = (u: number) => 0.5 + 0.5 * Math.cos(TAU * u + angle);
    fx.shape(charmGem, {
      name: 'pips',
      pos: (u) => [x, gemY + jitter + gemBob * Math.sin(TAU * u + angle)],
      size: (u) => gemQuad * (1 + 0.08 * wave(u) * (calm ? 0.35 : 1)) * (1 - 0.16 * flickerAt(u)),
      rot: (u) => (calm ? 0 : 0.055 * Math.sin(TAU * u + angle)),
      color: i % 2 === 0 ? 'accent' : 'primary', color2: 'core', color3: 'secondary',
      glow: flat ? 0 : 0.65,
      alpha: soft ? (u) => 1 - 0.22 * flickerAt(u) - 0.07 * (1 - wave(u)) : 1,
      p: { pulse: (u) => clamp01(0.55 * wave(u) + 0.55 * flickerAt(u)) },
      close: { size: keys([0, 1], [0.14, 1.02], [0.34, 0], [1, 0]) },
    });
  }

  // ---- Four corner brackets frame the display and thin with each flicker dip.
  const bracketW = 0.085 * k * (0.82 + 0.18 * fx.look.chunk);
  const bracketOutX = hw + 0.12 * k;
  const bracketOutY = hh + 0.09 * k;
  const arm = fx.p.bracketReach * k;
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      fx.ribbon({
        name: 'brackets', segments: 12, taper: () => 1,
        path: (s, u) => {
          const t = s * 2;
          const breath = 1 + (calm ? 0 : 0.018) * Math.sin(TAU * u);
          const ox = sx * bracketOutX * breath;
          const oy = sy * bracketOutY * breath;
          if (t <= 1) return [ox - sx * arm * (1 - t), oy];
          return [ox, oy - sy * arm * (t - 1)];
        },
        width: (u) => bracketW * (1 - 0.68 * flickerAt(u)),
        color: sx * sy > 0 ? ['accent', 'core', 'accent'] : ['core', 'accent', 'core'],
        glow: flat ? 0 : 0.45,
        close: {
          size: keys([0, 1], [0.10, 1.04], [0.30, 0], [1, 0]),
          alpha: keys([0, 1], [0.10, 1], [0.30, 0], [1, 0]),
        },
      });
    }
  }

  // ---- Drifting charm sparkles around the frame (lives divide the 2 s period so the stream loops cleanly).
  const sparkRate = fx.p.sparkles * fx.intensity;
  const sparkRing = Math.max(hw, hh) + 0.12 * k;
  const sparkClose = { size: keys([0, 1], [0.34, 0]) };
  if (sparkRate > 0) {
    fx.sprites({
      name: 'sparks', sprite: 'flare', rate: sparkRate * 0.55, life: [0.5, 1],
      from: { shape: 'ring', r: sparkRing },
      speed: calm ? [0.05, 0.16] : [0.10, 0.34], drag: 1.5,
      size: [0.065, 0.105],
      sizeOver: pix
        ? keys([0, 0.45], [0.2, 1], [0.75, 0.85], [1, 0])
        : keys([0, 0.22], [0.2, 1], [0.72, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fade(0.1, 0.32),
      color: ['core', 'accent', 'primary'], glow: flat ? 0 : 0.9,
      close: sparkClose,
    });
    fx.sprites({
      name: 'sparks', sprite: 'mote', rate: sparkRate * 0.45, life: [0.5, 1],
      from: { shape: 'ring', r: sparkRing },
      speed: calm ? [0.03, 0.10] : [0.06, 0.22], drag: 1.3,
      size: [0.052, 0.084],
      sizeOver: pix
        ? keys([0, 0.45], [0.18, 1], [0.75, 0.8], [1, 0])
        : keys([0, 0.25], [0.18, 1], [0.75, 0.78], [1, 0]),
      alphaOver: pix ? undefined : fade(0.1, 0.32),
      color: ['accent', 'core', 'secondary'], glow: flat ? 0 : 0.8,
      close: sparkClose,
    });
  }

  // ---- Ending: the standing parts collapse, a closing ring pulses once and the gems scatter a few sparkles.
  if (flat) {
    fx.shape(solidRing, {
      name: 'flash', when: 'stop', dur: CLOSE_RING, size: ringQuad * 1.06,
      color: 'core', color2: 'accent', glow: 0,
      alpha: keys([0, 1], [0.72, 1], [0.92, 0], [1, 0]),
      p: { radius: ramp(0.68, 0.86, ease.outCubic), width: ramp(0.18, 0, ease.out) },
    });
  } else {
    fx.shape(ring, {
      name: 'flash', when: 'stop', dur: CLOSE_RING, size: ringQuad * 1.08,
      color: 'core', color2: 'accent', glow: 0.95, alpha: fall(0.2, ease.out),
      p: { radius: ramp(0.68, 0.88, ease.outCubic), width: ramp(0.15, 0, ease.out) },
    });
  }
  fx.sprites({
    name: 'sparks', when: 'stop', at: 0, sprite: 'flare',
    count: Math.max(4, Math.round(fx.p.pips * 3 * fx.intensity)), emit: 0,
    life: [0.18, 0.30],
    from: { shape: 'box', w: innerW * 0.8, h: plateH * 0.5, at: [0, gemY] },
    speed: calm ? [0.4, 0.9] : [0.8, 1.8], drag: 2.4,
    size: [0.06, 0.11],
    sizeOver: pix
      ? keys([0, 0.55], [0.18, 1], [0.75, 0.8], [1, 0])
      : keys([0, 0.30], [0.18, 1], [0.73, 0.75], [1, 0]),
    alphaOver: pix ? undefined : fade(0.08, 0.35),
    color: ['core', 'accent', 'primary'], glow: flat ? 0 : 0.85,
  });

  fx.sound('hum', { loop: true, pitch: 1.18, volume: 0.22 });
  fx.sound('tick', { at: 0.03, pitch: 1.22, volume: 0.22 });
  fx.sound('sparkle', { when: 'stop', at: 0.04, pitch: 1.12, volume: 0.30 });
}

export default defineEffect({
  id: 'ui.active-charm-counter',
  title: 'Flickering active charm counter',
  category: 'ui',
  use: 'Place at a fixed HUD slot while one or more charms are active and pass the active count as text; the plaque flickers like a live readout and collapses when the last charm expires.',
  find: {
    en: ['flickering active charm counter', 'active charm count HUD', 'charm stack counter', 'flickering charm number', 'buff charm tally', 'stacked charm indicator'],
    zh: ['闪烁的护符计数', '激活护符数量', '护符层数显示', '闪烁HUD数字', '护符堆叠计数'],
  },
  events: ['buff.luck', 'debuff.charm'],
  timing: 'sustained',
  duration: PERIOD,
  attack: ATTACK,
  release: RELEASE,
  extent: 1.72,
  extentMax: 2.15,
  kind: 'hud',
  objects: [],
  needs: ['text'],
  params: {
    plateWidth: { default: 1.4, min: 0.98, max: 1.45, about: 'Half-width of the HUD plaque, scaling its height, rim and brackets together.' },
    digitHeight: { default: 0.48, min: 0.42, max: 0.7, about: 'Cap height of the count before a longer label is fitted inside the plaque.' },
    pips: { default: 4, min: 2, max: 7, about: 'Charm gems shown along the bottom of the plaque, rounded to a whole number.' },
    pipSize: { default: 0.13, min: 0.095, max: 0.16, about: 'Half-width of each charm gem in units before tight rows shrink to fit.' },
    pipGap: { default: 0.36, min: 0.24, max: 0.46, about: 'Centre spacing between the charm gems in units before a long row tightens.' },
    flicker: { default: 0.7, min: 0, max: 1, about: 'Strength of the lamp flicker across the plaque, gems and brackets, with the count held steady; 0 for a steady glow.' },
    flickerRate: { default: 2, min: 1, max: 4, about: 'Lamp dips per 2 s loop, rounded to the nearest whole number.' },
    bracketReach: { default: 0.5, min: 0.34, max: 0.72, about: 'Length of the corner bracket arms in units.' },
    sparkles: { default: 6, min: 2, max: 12, about: 'Sparkle motes released per second around the plaque.' },
  },
  variants: {
    moonlit: {
      about: 'A slim icy-blue counter with two gems, long brackets and a slow, soft flicker.',
      colors: ['#70a9ff', '#22345f', '#a7f3ff', '#f4fcff'],
      speed: 0.82,
      params: { plateWidth: 1.08, digitHeight: 0.52, pips: 2, pipSize: 0.13, pipGap: 0.32, flicker: 0.36, flickerRate: 1, bracketReach: 0.68, sparkles: 4 },
    },
    gilded: {
      about: 'A broad golden festival plaque with six gems, big digits and brisk bright sparkle.',
      colors: ['#ffc247', '#8c3b1d', '#ffe58a', '#fffbe0'],
      scale: 1.04,
      params: { plateWidth: 1.4, digitHeight: 0.68, pips: 6, pipSize: 0.15, pipGap: 0.28, flicker: 0.88, flickerRate: 4, bracketReach: 0.44, sparkles: 12 },
    },
    hush: {
      about: 'A compact violet counter with a calm glow and the brackets and sparkles hidden for a quiet HUD.',
      colors: ['#b88cff', '#3d2a68', '#ffb9ea', '#fff4ff'],
      speed: 0.56,
      params: { plateWidth: 1.04, digitHeight: 0.5, pips: 3, pipSize: 0.12, pipGap: 0.24, flicker: 0.16, flickerRate: 1, bracketReach: 0.34, sparkles: 3 },
      parts: { brackets: { off: true }, sparks: { off: true } },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
