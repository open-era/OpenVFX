import { bump, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { bloomRing, questionSprout } from '../../shapes/ui-emote-icon-reaction-burst.ts';

type Param =
  | 'sproutCount'
  | 'stemBend'
  | 'bloomSize'
  | 'riseHeight'
  | 'dotCount'
  | 'petalCount'
  | 'sparkleCount'
  | 'popDelay';

const DURATION = 1.15;

/** Shared builder for full motion and reduced motion (`calm`). */
function make(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const count = Math.max(1, Math.round(fx.p.sproutCount));
  const bend = fx.p.stemBend;
  const bloomSize = fx.p.bloomSize * (0.88 + 0.12 * k);
  const rise = fx.p.riseHeight;
  const dotCount = fx.p.dotCount;
  const petalCount = fx.p.petalCount;
  const sparkleCount = fx.p.sparkleCount;
  const popShare = fx.p.popDelay;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // Single-part recolour protection: use primary for a part's hot core when that part alone was recoloured.
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const popBase = popShare * DURATION;
  const sproutSpread = count === 1 ? 0 : Math.min(1.05, 0.36 + 0.16 * count);

  let minTipX = 1e6;
  let maxTipX = -1e6;
  const centerTipX = bend * 0.52 * rise;
  let tipZ = 0;

  for (let i = 0; i < count; i += 1) {
    // Arrange multiple sprouts symmetrically around the hero centre shoot.
    const slot = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
    const isHero = count === 1 || Math.abs(slot) < 0.26;
    const scale = isHero ? 1 : 0.78 - 0.07 * Math.abs(slot);
    const delay = Math.abs(slot) * 0.07;
    const myPop = Math.min(DURATION - 0.36, popBase + delay);
    const myRise = rise * (1 - 0.14 * Math.abs(slot));
    const myBend = bend + slot * (count === 1 ? 0 : 0.42);
    const crownX = slot * sproutSpread * 0.52;
    const tipX = crownX + myBend * 0.52 * myRise + slot * sproutSpread * 0.48;
    minTipX = Math.min(minTipX, tipX);
    maxTipX = Math.max(maxTipX, tipX);

    const iconSize = 0.74 * bloomSize * scale;
    // End sprout and stem cleanly right at the pop moment so bloom layers never stack draw-item budget on top.
    const sproutDur = Math.max(0.22, myPop - delay);
    // Depth: fan the shoots in a shallow arc around the vertical axis so each upright shoot owns its own z,
    // and let it lean slightly toward the viewer as it climbs toward the light.
    const fanZ = slot * 0.44;
    const yaw = slot * 0.5;
    // Upright plates tipped up toward the floor view's camera elevation, so the 0 degree view reads like
    // the flat drawing and the 45 degree view shows the shoot turned in space.
    const pitch = 0.38;
    const facing: [number, number, number] = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
    const depthGain = myBend * 0.55 * myRise;
    const zSwayAt = (time: number): number => (calm ? 0 : Math.sin(time * 9 + i * 2.3) * 0.07);
    tipZ += fanZ + depthGain + (calm ? 0 : Math.sin(9 + i * 2.3) * 0.07);

    // ---- 1. Stems: curving tulip shoot ribbon pushing up from the crown right into the twin base leaves.
    const stemTop = Math.max(0.25, myRise - iconSize * 0.64);
    const stemW = Math.max(0.08, 0.14 * bloomSize * scale);
    const stemColor: readonly Role[] = own('stems') ? ['primary', 'secondary'] : ['secondary', 'secondary', 'primary'];
    fx.ribbon({
      name: 'stems',
      at: delay,
      dur: sproutDur,
      path: (s, u) => {
        const climb = ease.outCubic(Math.min(1, u / 0.52));
        const leanProgress = ease.inOut(Math.min(1, Math.max(0, (u - 0.15) / 0.65)));
        const sway = calm ? 0 : Math.sin(u * 10 + i * 1.7) * 0.04 * s;
        const y = s * stemTop * climb;
        const lean = (tipX - crownX) * s * s * (0.28 + 0.72 * leanProgress) * climb;
        const z = fanZ + depthGain * s * s * (0.28 + 0.72 * leanProgress) * climb + zSwayAt(u) * s;
        return [crownX + lean + sway, y, z];
      },
      head: (u) => ease.outCubic(Math.min(1, u / 0.40)),
      tail: keys([0, 0], [0.68, 0], [0.95, 1]),
      width: keys([0, stemW * 0.7], [0.22, stemW], [0.76, stemW * 0.84], [0.94, 0]),
      taper: (s) => 1.15 - 0.42 * s,
      color: stemColor,
      alpha: flat ? 1 : fall(0.76),
      glow: 0.45,
      segments: 16,
    });

    // ---- 2. Sprouts: the unrolling question-mark tulip shoot rising off the crown, then leaning toward the light.
    fx.shape(questionSprout, {
      name: 'sprouts',
      at: delay,
      dur: sproutDur,
      facing,
      pos: (u) => {
        const climb = ease.outBack(Math.min(1, u / 0.55));
        const leanProgress = ease.inOut(Math.min(1, Math.max(0, (u - 0.15) / 0.65)));
        const bob = calm ? 0 : Math.sin(u * 11 + i * 2.1) * 0.035;
        const x = crownX + (tipX - crownX) * (0.25 + 0.75 * leanProgress) * Math.min(1.05, climb);
        const y = 0.22 + (myRise - 0.22) * Math.min(1.05, climb) + bob;
        const zClimb = ease.outCubic(Math.min(1, u / 0.52));
        const z = fanZ + depthGain * (0.28 + 0.72 * leanProgress) * zClimb + zSwayAt(u);
        return [x, y, z];
      },
      size: (u) => {
        const swell = u > 0.78 ? 1 + 0.22 * ease.out((u - 0.78) / 0.13) : 1;
        const collapse = u > 0.89 ? Math.max(0, 1 - (u - 0.89) / 0.09) : 1;
        return iconSize * (0.46 + 0.54 * ease.outBack(Math.min(1, u / 0.46))) * swell * collapse;
      },
      rot: (u) => -myBend * 0.26 * ease.inOut(Math.min(1, Math.max(0, (u - 0.18) / 0.62))),
      color: 'primary',
      color2: hot('sprouts'),
      color3: own('sprouts') ? 'secondary' : 'accent',
      alpha: flat ? 1 : keys([0, 0.55], [0.08, 1], [0.89, 1], [1, 0]),
      glow: 0.72,
      p: {
        unroll: (u) => 0.16 + 0.84 * ease.outCubic(Math.min(1, u / 0.64)),
        bend: (u) => myBend * ease.inOut(Math.min(1, Math.max(0, (u - 0.18) / 0.64))),
        thick: keys([0, 0.145], [0.22, 0.165], [0.85, 0.17], [0.96, 0]),
        leaves: keys([0, 0.55], [0.34, 1.12], [0.82, 1.0], [0.95, 0]),
        dotPop: keys([0, 0.2], [0.24, 0.35], [0.50, 1.2], [0.66, 1], [0.89, 1], [0.96, 0]),
      },
    });
  }

  // ---- 3. Bloom: scalloped petal-pop ring erupting cleanly when the question mark pops!
  // Quad has generous room (radius <= 0.64 with 0.15 scallop stays well inside uv <= 0.82) so halo never clips quad borders.
  const popCenter: readonly [number, number] = [centerTipX, rise + 0.06];
  const popZ = count > 0 ? tipZ / count : 0;
  const bloomDur = Math.min(0.36, DURATION - popBase - 0.06);
  const bouquetGain = 1 + (count - 1) * 0.06;
  const ringSize = 1.36 * bloomSize * bouquetGain;

  fx.shape(bloomRing, {
    name: 'bloom',
    at: popBase,
    dur: bloomDur,
    pos: [popCenter[0], popCenter[1], popZ],
    facing: 'floor',
    size: [ringSize * (1 + (count - 1) * 0.05), ringSize],
    color: own('bloom') ? 'primary' : 'secondary',
    color2: hot('bloom'),
    color3: own('bloom') ? 'secondary' : 'accent',
    alpha: flat ? 1 : keys([0, 0.85], [0.16, 1], [0.72, 0.85], [1, 0]),
    glow: 0.85,
    p: {
      radius: ramp(0.18, 0.64, ease.outCubic),
      width: keys([0, 0.17], [0.2, 0.145], [0.78, 0.065], [0.85, 0]),
      petals: calm ? 6 : Math.min(9, 6 + count),
      scallop: 0.14,
    },
  });

  if (soft) {
    fx.shape(glow, {
      name: 'bloom',
      at: popBase,
      dur: bloomDur * 0.88,
      pos: [popCenter[0], popCenter[1], popZ],
      size: [ringSize * 0.92 * (1 + (count - 1) * 0.05), ringSize * 0.92],
      color: own('bloom') ? 'primary' : 'secondary',
      color2: hot('bloom'),
      alpha: keys([0, 0.35], [0.16, 0.82], [1, 0]),
      glow: 1,
      p: { power: 1.85 },
    });
  }

  // Span of the sprout tips so batched pop particles burst naturally across every sprout in the bouquet.
  const spanFrom: readonly [number, number] = [minTipX, rise + 0.04];
  const spanTo: readonly [number, number] = [maxTipX, rise + 0.04];
  const popOrigin =
    count === 1
      ? ({ shape: 'ring', r: 0.20 * bloomSize, at: popCenter } as const)
      : ({ shape: 'line', from: spanFrom, to: spanTo } as const);

  // ---- 4. Dots: the bloom of dots that pops out of the question mark and drifts gently apart.
  if (dotCount > 0) {
    const dotLifeMax = Math.max(0.30, DURATION - popBase - 0.08);
    const dotLifeMin = Math.max(0.22, dotLifeMax * 0.64);
    const dotSpeed = (2.05 + 0.68 * bloomSize) * (calm ? 0.55 : 1);

    fx.sprites({
      name: 'dots',
      sprite: 'mote',
      at: popBase,
      emit: count === 1 ? 0.04 : 0.09,
      count: Math.max(2, Math.round(dotCount * fx.intensity)),
      life: [dotLifeMin, dotLifeMax],
      from: popOrigin,
      depthOffset: (p) => popZ + ((p.x - centerTipX) * 0.6 + (p.r[3] - 0.5) * 0.55) * p.u,
      spread: TAU,
      speed: [dotSpeed * 0.58, dotSpeed * 1.25],
      drag: 2.1,
      gravity: calm ? -0.7 : -1.55,
      wobble: { amp: calm ? 0.04 : 0.14, freq: 2.4 },
      size: [0.082 * bloomSize, 0.145 * bloomSize],
      sizeOver: pix ? keys([0, 0.55], [0.16, 1], [0.76, 0.85], [1, 0]) : keys([0, 0.38], [0.16, 1], [0.76, 0.8], [1, 0.12]),
      alphaOver: pix ? undefined : fade(0.06, 0.32),
      color: own('dots') ? ['primary', 'secondary'] : ['core', 'primary', 'secondary'],
      glow: 0.92,
    });
  }

  // ---- 5. Petals: tulip shoot petals bursting outward from the pop and fluttering downward under real gravity.
  if (petalCount > 0) {
    const petalLifeMax = Math.max(0.30, DURATION - popBase - 0.08);
    const petalLifeMin = Math.max(0.22, petalLifeMax * 0.65);
    const petalSpeed = (2.15 + 0.65 * bloomSize) * (calm ? 0.55 : 1);

    fx.sprites({
      name: 'petals',
      sprite: 'petal',
      at: popBase + 0.01,
      emit: count === 1 ? 0.05 : 0.10,
      count: Math.max(2, Math.round(petalCount * fx.intensity)),
      life: [petalLifeMin, petalLifeMax],
      from: count === 1 ? { shape: 'disc', r: 0.22 * bloomSize, at: popCenter } : { shape: 'line', from: spanFrom, to: spanTo },
      depthOffset: (p) => popZ + (p.x - centerTipX) * 0.45 + (p.r[3] - 0.5) * 0.6 * p.u,
      dir: Math.PI / 2 - bend * 0.35,
      spread: 2.7,
      speed: [petalSpeed * 0.56, petalSpeed * 1.22],
      drag: 2.2,
      gravity: calm ? 1.2 : 2.6,
      wobble: { amp: calm ? 0.04 : 0.15, freq: 2.8 },
      size: [0.088 * bloomSize, 0.15 * bloomSize],
      aspect: [1.1, 1.65],
      sizeOver: pix ? keys([0, 0.55], [0.16, 1], [0.76, 0.85], [1, 0]) : bump(0.22),
      alphaOver: pix ? undefined : fade(0.08, 0.3),
      rot: [0, TAU],
      spin: [-3.2, 3.2],
      color: own('petals') ? ['primary', 'secondary'] : ['accent', 'accent', 'core'],
      glow: 0.55,
    });
  }

  // ---- 6. Sparkles: crisp reaction glints twinkling as the shoot unrolls and pops.
  if (sparkleCount > 0) {
    const spLifeMax = Math.min(0.42, DURATION - popBase - 0.06);
    fx.sprites({
      name: 'sparkles',
      sprite: 'flare',
      at: Math.max(0.06, popBase - 0.22),
      emit: 0.28,
      count: Math.max(2, Math.round(sparkleCount * fx.intensity)),
      life: [Math.min(0.22, spLifeMax * 0.65), Math.max(0.24, spLifeMax)],
      from:
        count === 1
          ? { shape: 'ring', r: 0.52 * bloomSize, at: [centerTipX, rise * 0.95] }
          : { shape: 'box', w: Math.max(0.8, maxTipX - minTipX + 0.6), h: 0.65 * bloomSize, at: [centerTipX, rise * 0.95] },
      depthOffset: (p) => popZ * 0.85 + (p.x - centerTipX) * 0.3 + (p.r[3] - 0.5) * 0.6,
      spread: TAU,
      speed: calm ? [0.25, 0.65] : [0.55, 1.35],
      drag: 2.6,
      gravity: -0.65,
      size: [0.08 * bloomSize, 0.145 * bloomSize],
      sizeOver: keys([0, 0.25], [0.25, 1], [0.68, 0.82], [1, 0]),
      alphaOver: pix ? undefined : fade(0.1, 0.3),
      color: own('sparkles') ? ['primary', 'secondary'] : ['core', 'accent', 'primary'],
      glow: 1,
    });
  }

  // Warm reaction light above the character's head.
  fx.light({
    name: 'bloom',
    dur: Math.min(DURATION - 0.08, popBase + 0.36),
    pos: [bend * 0.35 * rise, rise],
    color: 'primary',
    intensity: keys([0, 0.5], [popShare * 0.85, 1.15 * k], [popShare, 1.7 * k], [1, 0]),
    radius: Math.max(2.4, 2.3 * bloomSize),
  });

  // Playful sounds and subtle pop feel.
  fx.feel(calm ? { hitstop: 20 } : { at: popBase, shake: 0.1, zoom: 0.02 });
  fx.sound('rise', { at: 0, volume: 0.6, pitch: 1.15 });
  fx.sound('pop', { at: popBase, volume: 0.85, pitch: 1.05 });
  fx.sound('sparkle', { at: popBase + 0.04, volume: 0.5, pitch: 1.25 });
}

export default defineEffect({
  id: 'ui.emote-icon-reaction-burst',
  title: 'Emote Icon Reaction Burst',
  category: 'ui',
  kind: 'glyph',
  objects: [],
  use: 'A character reacts with curiosity or confusion: a question-mark tulip shoot sprouts from their crown, bends toward the light and pops into a drifting bloom of dots. Place it at the top of the character\'s head.',
  find: {
    en: [
      'emote', 'question mark', 'reaction', 'confused', 'curious', 'alert', 'tulip sprout',
      'comic icon', 'npc reaction', 'pop bloom', 'huh', 'head icon',
    ],
    zh: ['表情', '问号', '反应特效', '疑惑', '好奇', '气泡图标', '头顶表情', '惊叹'],
  },
  events: ['enemy.alert', 'enemy.lost', 'ui.select'],
  timing: 'once',
  duration: DURATION,
  extent: 1.85,
  center: [0, 0.98],
  // At sproutCount 5, riseHeight 1.9, bloomSize 1.65 and stemBend +-1, the bouquet bloom and drifting dots stay inside 3.9 units.
  extentMax: 3.9,
  elemental: true,
  source: 'emote-icon-reaction-burst/question-mark-tulip-sprout',
  params: {
    sproutCount: { default: 1, min: 1, max: 5, about: 'Number of question-mark tulip shoots sprouting from the crown; rounded to a whole number.' },
    stemBend: { default: 0.45, min: -1, max: 1, about: 'How far the sprouting shoot leans sideways toward the light: negative bends left, 0 grows straight up, positive bends right.' },
    bloomSize: { default: 1, min: 0.5, max: 1.65, about: 'Size of the question-mark head and the scalloped dot-bloom burst when it pops.' },
    riseHeight: { default: 1.15, min: 0.6, max: 1.9, about: 'How high above the character crown the tulip shoot climbs before popping, in units.' },
    dotCount: { default: 16, min: 0, max: 42, about: 'Number of glowing dots bursting out and drifting apart when the question mark pops; 0 for none.' },
    petalCount: { default: 10, min: 0, max: 28, about: 'Number of tulip petals fluttering away from the pop bloom; 0 for none.' },
    sparkleCount: { default: 8, min: 0, max: 22, about: 'Number of four-point star glints twinkling around the sprout and pop; 0 for none.' },
    popDelay: { default: 0.52, min: 0.32, max: 0.68, about: 'When the unrolled question mark pops into dots, as a share of the duration: lower snaps fast, higher lingers.' },
  },
  variants: {
    huh: {
      about: 'A classic puzzled double-take: two sunny amber question marks leaning right and popping into a lively shower of dots.',
      colors: ['#ffc933', '#ff7a1a', '#52e078', '#fffbe6'],
      params: { sproutCount: 2, stemBend: 0.75, bloomSize: 1.15, dotCount: 22 },
    },
    bouquet: {
      about: 'Utter confusion: a full fan of five tall pastel-pink and mint question marks sprouting together in a big confetti bloom.',
      colors: ['#ff6eb4', '#7c5cff', '#52f0c8', '#ffffff'],
      params: { sproutCount: 5, riseHeight: 1.5, bloomSize: 1.25, dotCount: 34, petalCount: 22, sparkleCount: 16 },
    },
    curious: {
      about: 'A gentle quiet wonder: a single tall turquoise shoot leaning left slowly, drifting into soft dots with no petals.',
      colors: ['#3ce0ff', '#2b7fff', '#a6ff96', '#ebfbff'],
      speed: 0.8,
      params: { sproutCount: 1, stemBend: -0.7, riseHeight: 1.5, popDelay: 0.64, dotCount: 18, petalCount: 0 },
    },
    quickPop: {
      about: 'A snappy comic reaction: a chunky question mark that shoots straight up and bursts quickly with bright star glints.',
      speed: 1.35,
      params: { sproutCount: 1, stemBend: 0, bloomSize: 1.45, popDelay: 0.35, sparkleCount: 18 },
    },
    sunnyTulip: {
      about: 'A cheerful spring bloom: three warm coral-gold shoots with lush green petals and a big floating pollen burst.',
      colors: ['#ff5c5c', '#ffaa2b', '#44d662', '#fff7d6'],
      params: { sproutCount: 3, stemBend: 0.35, bloomSize: 1.35, dotCount: 28, petalCount: 24 },
    },
    iconStrip: {
      about: 'A strip of five bright reaction icons unrolling side by side in an upright row above the player, then popping together in a small burst.',
      colors: ['#ffd83d', '#ff6b6b', '#4fd6ff', '#ffffff'],
      speed: 0.75,
      params: { sproutCount: 5, stemBend: 0, bloomSize: 0.85, riseHeight: 1.1, dotCount: 18, petalCount: 0, sparkleCount: 14, popDelay: 0.66 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
