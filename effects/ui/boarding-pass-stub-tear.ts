import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { boardingStub } from '../../shapes/ui-boarding-pass-stub-tear.ts';

type Param =
  | 'tearSpeed'
  | 'dotCount'
  | 'gapWidth'
  | 'cardSize'
  | 'fibrePuffs'
  | 'seamGlow'
  | 'crumbs';

/** Duration of the boarding pass stub perforation tear in seconds. */
const DURATION = 0.92;
/** Quad padding around the peeling boarding pass so rotated stub corners and soft glow never clip on quad edges. */
const CARD_ROOM = 1.48;
const RING_ROOM = 1.24;
const SEAM_UV = 0.16;
const CARD_H_UV = 0.39;
const PIECES = 5;

/** Shared builder for normal and reduced-motion versions. */
function make(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const speed = fx.p.tearSpeed;
  const dots = Math.round(fx.p.dotCount);
  const gap = fx.p.gapWidth;
  const cardW = fx.p.cardSize;
  const seamGlow = fx.p.seamGlow;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) || fx.look.backdrop === 'light' ? 'primary' : 'core');

  // Tear crawls from top perforation notch down to bottom notch over [tearStart .. tearEnd].
  const tearStart = 0.06;
  const tearSpan = Math.max(0.24, Math.min(0.58, 0.44 / Math.sqrt(speed)));
  const tearEnd = tearStart + tearSpan;
  const endAll = DURATION * 0.94;

  // World-space coordinates of the vertical perforation seam inside the padded quad.
  const cardQuad = cardW * CARD_ROOM * k;
  const seamX = (SEAM_UV / 0.66) * cardW * k;
  const halfH = (CARD_H_UV / 0.66) * cardW * k;

  const tearProgAt = (t: number): number => {
    if (t <= tearStart) return 0;
    if (t >= tearEnd) return 1;
    const x = (t - tearStart) / tearSpan;
    return calm ? ease.linear(x) : ease.inOut(x);
  };

  // ---- 1. Perforated boarding pass cardstock & peeling right-hand stub (0.00s - 0.86s)
  const cardScale = flat
    ? keys([0, 0.92], [0.06, 1], [0.81, 1], [0.85, 0])
    : keys([0, 0.94], [0.08, 1], [0.84, 1], [1, 0.97]);
  const stubCommon = {
    name: 'stub',
    dur: endAll,
    size: (u: number) => cardQuad * cardScale(u),
    color: 'primary' as const,
    color2: 'secondary' as const,
    color3: (own('stub') ? 'primary' : 'accent') as Role,
    alpha: flat ? 1 : keys([0, 0.2], [0.08, 1], [0.78, 0.98], [1, 0]),
    glow: 0.45,
  };
  const stubParams = {
    progress: (u: number) => tearProgAt(u * endAll),
    dots,
    gap: calm ? gap * 0.65 : gap,
    seamX: SEAM_UV / (CARD_ROOM / 1.35),
    cardW: 0.66 / (CARD_ROOM / 1.35),
    cardH: CARD_H_UV / (CARD_ROOM / 1.35),
  };
  fx.shape(boardingStub, {
    ...stubCommon,
    facing: 'upright',
    pos: [0, 0, -0.04],
    p: { ...stubParams, side: -1 },
  });
  fx.shape(boardingStub, {
    ...stubCommon,
    facing: [-0.46, 0.12, 0.88],
    pos: (u): Vec3 => [0, 0, -0.18 + 0.34 * tearProgAt(u * endAll)],
    p: { ...stubParams, side: 1 },
  });

  // Note: compute exact world seam position matching the scaled UV constants inside boardingStub.
  const uvScale = 1 / (CARD_ROOM / 1.35);
  const seamWorldX = SEAM_UV * uvScale * cardQuad;
  const seamHalfH = CARD_H_UV * uvScale * cardQuad;

  // ---- 2. Luminous perforation seam ribbon crawling down the splitting dots (tearStart - tearEnd+0.12s)
  const seamDur = Math.min(endAll - tearStart - 0.04, tearSpan + 0.14);
  const seamW = Math.max(0.08 * seamGlow * (flat ? 1.15 : 1), pix ? 0.105 : 0);
  const seamWidth = keys([0, seamW], [0.6, seamW * 0.85], [0.92, 0]);
  const ripSeed = fx.rand.angle();
  fx.ribbon({
    name: 'tearSeam',
    at: tearStart,
    dur: seamDur,
    path: (s, u): Vec3 => {
      const y = seamHalfH - s * (2 * seamHalfH);
      const jitter = calm ? 0 : Math.sin(s * dots * Math.PI + ripSeed) * 0.028 * gap * (1 - 0.4 * u);
      return [seamWorldX + jitter, y, 0.06 + 0.12 * Math.sin(s * Math.PI)];
    },
    head: (u) => Math.min(1, tearProgAt(tearStart + u * seamDur)),
    tail: keys([0, 0], [0.32, 0], [0.94, 0.94], [1, 1]),
    width: seamWidth,
    taper: (s) => 0.45 + 0.55 * Math.sin(s * Math.PI * 0.92),
    color: own('tearSeam')
      ? ['secondary', 'primary', 'primary']
      : soft
        ? ['secondary', 'accent', hot('tearSeam')]
        : 'accent',
    alpha: flat ? 1 : fall(0.72),
    glow: 0.9,
    segments: 24,
  });

  // ---- 3. Crisp tearing-point glint crawling down the active splitting hole (tearStart - tearEnd)
  const tipPos = (u: number): Vec3 => {
    const p = calm ? u : ease.inOut(u);
    return [seamWorldX, seamHalfH - p * (2 * seamHalfH), 0.12];
  };
  if (soft) {
    fx.shape(glow, {
      name: 'ripTip',
      at: tearStart,
      dur: tearSpan,
      pos: tipPos,
      size: (0.28 + 0.2 * seamGlow) * k,
      color: 'accent',
      color2: hot('ripTip'),
      alpha: keys([0, 0.4], [0.15, 0.95], [0.85, 0.85], [1, 0]),
      glow: 1,
      p: { power: 1.9 },
    });
  }
  fx.shape(burst, {
    name: 'ripTip',
    at: tearStart,
    dur: tearSpan,
    pos: tipPos,
    size: (u) => (0.18 + 0.14 * seamGlow) * k * keys([0, 0.4], [0.12, 1], [0.86, 0.95], [1, 0])(u),
    rot: calm ? 0 : ramp(0, 4.5),
    color: 'accent',
    color2: hot('ripTip'),
    alpha: flat ? 1 : keys([0, 0.5], [0.12, 1], [0.86, 0.9], [1, 0]),
    glow: 0.95,
    p: { spikes: 6, sharp: 2.4, inner: 0.24, jitter: calm ? 0.1 : 0.42 },
  });

  // ---- 4. Small pale puffs of paper fibre bursting from each splitting hole along the crawl (staggered pieces)
  const totalPuffs = Math.max(4, Math.round(fx.p.fibrePuffs));
  const share = (total: number, i: number): number =>
    Math.round((total * (i + 1)) / PIECES) - Math.round((total * i) / PIECES);
  const puffSize: [number, number] = soft ? [0.135, 0.235] : [0.09, 0.15];
  const puffSizeOver = pix
    ? keys([0, 0.45], [0.2, 1], [0.7, 0.8], [1, 0])
    : keys([0, 0.35], [0.22, 1.1], [0.75, 0.85], [1, 0.15]);
  const puffAlphaOver = pix ? undefined : fade(0.08, 0.38);

  for (let i = 0; i < PIECES; i += 1) {
    const count = share(totalPuffs, i);
    if (count > 0) {
      const s0 = i / PIECES;
      const s1 = (i + 1) / PIECES;
      const at = tearStart + s0 * tearSpan;
      const emit = Math.max(0.02, tearSpan / PIECES);
      const maxLife = Math.max(0.16, Math.min(pix ? 0.32 : 0.4, endAll - at - emit));
      const y0 = seamHalfH - s0 * (2 * seamHalfH);
      const y1 = seamHalfH - s1 * (2 * seamHalfH);

      fx.sprites({
        name: 'fibres',
        sprite: 'puff',
        at,
        emit,
        count: count * n,
        life: [maxLife * 0.58, maxLife],
        from: { shape: 'line', from: [seamWorldX, y0], to: [seamWorldX, y1] },
        dir: 0,
        spread: Math.PI * 1.6,
        speed: [0.8 * (0.65 + 0.35 * gap), 2.05 * (0.65 + 0.35 * gap)],
        drag: 3.1,
        gravity: -1.1,
        wobble: calm ? undefined : { amp: 0.08, freq: 2.6 },
        size: puffSize,
        sizeOver: puffSizeOver,
        alphaOver: puffAlphaOver,
        color: own('fibres')
          ? ['primary', 'secondary']
          : soft
            ? [hot('fibres'), 'primary', 'secondary']
            : ['primary', 'secondary'],
        glow: 0.65,
        depthOffset: (pt) => (pt.r[3] - 0.5) * 0.9 * (0.3 + pt.u) + 0.06,
      });
    }
  }

  // ---- 5. Tiny punched paper crumbs & cardstock dots flicking loose and falling under gravity
  if (fx.p.crumbs >= 1) {
    const totalCrumbs = Math.round(fx.p.crumbs);
    const crumbSize: [number, number] = soft ? [0.055, 0.09] : [0.055, 0.085];
    const crumbSizeOver = pix
      ? keys([0, 0.6], [0.16, 1], [0.7, 0.78], [1, 0])
      : keys([0, 0.4], [0.16, 1], [0.75, 0.78], [1, 0.12]);

    for (let i = 0; i < PIECES; i += 1) {
      const count = share(totalCrumbs, i);
      if (count > 0) {
        const s0 = i / PIECES;
        const s1 = (i + 1) / PIECES;
        const at = tearStart + s0 * tearSpan + 0.01;
        const emit = Math.max(0.02, tearSpan / PIECES);
        const maxLife = Math.max(0.18, Math.min(pix ? 0.34 : 0.44, endAll - at - emit));
        const y0 = seamHalfH - s0 * (2 * seamHalfH);
        const y1 = seamHalfH - s1 * (2 * seamHalfH);

        fx.sprites({
          name: 'crumbs',
          sprite: 'shard',
          at,
          emit,
          count: count * n,
          life: [maxLife * 0.55, maxLife],
          from: { shape: 'line', from: [seamWorldX, y0], to: [seamWorldX, y1] },
          dir: 0.25,
          spread: 2.8,
          speed: [1.0, 2.9 * (0.7 + 0.3 * gap)],
          drag: 2.4,
          gravity: 5.8,
          size: crumbSize,
          sizeOver: crumbSizeOver,
          alphaOver: pix ? undefined : fade(0.06, 0.35),
          color: own('crumbs') ? ['primary', 'secondary'] : ['accent', 'secondary'],
          glow: 0.7,
          depthOffset: (pt) => (pt.r[3] - 0.5) * 1.05 * (0.3 + pt.u) + 0.08,
        });
      }
    }
  }

  // ---- 6. Crisp detachment pulse right as the final perforation hole splits free (tearEnd - tearEnd+0.26s)
  const pulseDur = Math.max(0.18, Math.min(0.28, endAll - tearEnd));
  const pulseQuad = (0.48 + 0.22 * cardW) * RING_ROOM * k;
  const pulseW = Math.max((0.12 * (flat ? chunk * 0.9 : 1)) / RING_ROOM, pix ? 0.12 / Math.max(0.45, pulseQuad) : 0);
  if (flat) {
    fx.shape(solidRing, {
      name: 'tearPulse',
      at: tearEnd,
      dur: pulseDur,
      pos: [seamWorldX, -seamHalfH * 0.85, 0.14],
      size: pulseQuad,
      color: 'accent',
      color2: own('tearPulse') ? 'secondary' : 'primary',
      glow: 0,
      p: {
        radius: ramp(0.18 / RING_ROOM, 0.9 / RING_ROOM, ease.outCubic),
        width: keys([0, pulseW], [0.4, pulseW * 0.8], [0.64, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'tearPulse',
      at: tearEnd,
      dur: pulseDur,
      pos: [seamWorldX, -seamHalfH * 0.85, 0.14],
      size: pulseQuad,
      color: 'accent',
      color2: hot('tearPulse'),
      alpha: keys([0, 0.9], [0.35, 0.75], [1, 0]),
      glow: 0.85,
      p: {
        radius: ramp(0.18 / RING_ROOM, 0.9 / RING_ROOM, ease.outCubic),
        width: ramp(pulseW, pulseW * 0.2, ease.out),
        bloom: 0.85,
      },
    });
  }

  // ---- Subtle seam light, crisp detachment nudge, and paper-tear sounds
  fx.light({
    name: 'light',
    at: tearStart,
    dur: tearSpan + 0.16,
    pos: [seamX, 0],
    color: 'accent',
    intensity: keys([0, 0.6], [0.4, 1.3 * Math.min(1.3, seamGlow)], [1, 0]),
    radius: (1.6 + halfH) * k,
  });
  fx.feel({ at: tearEnd, shake: 0.04 });
  fx.sound('whoosh', { at: tearStart, volume: 0.5, pitch: 1.42 });
  fx.sound('pop', { at: tearEnd, volume: 0.54, pitch: 1.32 });
  fx.sound('sparkle', { at: tearEnd + 0.03, volume: 0.32, pitch: 1.25 });
}

export default defineEffect({
  id: 'ui.boarding-pass-stub-tear',
  title: 'Boarding Pass Stub Tear',
  category: 'ui',
  kind: 'peel',
  objects: ['stub'],
  use: 'A cardstock boarding pass stub tears cleanly along its row of punched perforation dots, peeling open with pale puffs of paper fibre and falling cardstock crumbs. Place it at the centre of the pass.',
  find: {
    en: [
      'boarding pass',
      'stub tear',
      'ticket tear',
      'perforation',
      'paper rip',
      'cardstock',
      'gate stub',
      'coupon tear',
    ],
    zh: ['登机牌撕裂', '票根撕开', '虚线撕票', '打孔撕纸', '纸卡撕裂', '检票口'],
  },
  events: ['ui.confirm', 'ui.select', 'pickup.item'],
  timing: 'once',
  duration: DURATION,
  extent: 1.9,
  center: [0.08, 0],
  extentMax: 3.3,
  elemental: true,
  source: 'boarding-pass-stub-tear/quillbrook-perforation-crawl',
  params: {
    tearSpeed: {
      default: 1,
      min: 0.55,
      max: 1.8,
      about: 'How swiftly the tear crawls down the row of punched holes and detaches the boarding stub.',
    },
    dotCount: {
      default: 9,
      min: 4,
      max: 16,
      about: 'Number of tiny punched perforation holes along the stub tear line; rounded to a whole number.',
    },
    gapWidth: {
      default: 1,
      min: 0.35,
      max: 1.85,
      about: 'How wide the torn gap peels open as the stub separates from the boarding pass.',
    },
    cardSize: {
      default: 1.35,
      min: 0.85,
      max: 1.9,
      about: 'Half-width of the boarding pass cardstock and stub, in units.',
    },
    fibrePuffs: {
      default: 16,
      min: 4,
      max: 36,
      about: 'How many small pale puffs of paper fibre burst from the splitting perforation holes.',
    },
    seamGlow: {
      default: 0.85,
      min: 0.2,
      max: 1.6,
      about: 'Width and brightness of the luminous tear highlight crawling down the dotted seam.',
    },
    crumbs: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Tiny punched paper crumbs and cardstock flecks flicked loose as the holes split; 0 for none.',
    },
  },
  variants: {
    kraftStub: {
      about: 'Warm cream-and-kraft airline cardstock with a crimson livery band, crisp perforations and plenty of paper fibre puffs.',
      colors: ['#f2e6cf', '#9c7d5b', '#e0483e'],
      params: { dotCount: 11, fibrePuffs: 24, gapWidth: 1.15, crumbs: 16 },
    },
    expressGate: {
      about: 'A fast boarding-gate scan tear in electric teal and gold: rapid perforation rip, wide peel gap and bright seam glow.',
      colors: ['#5eead4', '#1d4ed8', '#fde047'],
      speed: 1.35,
      params: { tearSpeed: 1.65, gapWidth: 1.6, seamGlow: 1.45, dotCount: 7, crumbs: 18 },
    },
    vintageTicket: {
      about: 'A slow, delicate vintage railway stub in muted rose and plum: fine dense perforations, gentle peel and no falling crumbs.',
      colors: ['#f5c2d1', '#6b4263', '#ffd166'],
      speed: 0.78,
      params: { dotCount: 15, tearSpeed: 0.65, gapWidth: 0.65, fibrePuffs: 10, crumbs: 0 },
      parts: { tearPulse: { off: true } },
    },
    cleanCut: {
      about: 'A sharp, minimal UI stub detachment with a crisp sky-blue seam and no glowing tear ribbon.',
      colors: ['#d8f3ff', '#4b6b8a', '#38bdf8'],
      params: { dotCount: 10, gapWidth: 1.25, fibrePuffs: 8, crumbs: 10 },
      parts: { tearSeam: { off: true } },
    },
    whiteFlashRip: {
      about: 'A quick white flash races down the perforations as the paper tears apart.',
      colors: ['#d9d3c8', '#373748', '#ffffff'],
      speed: 1.85,
      params: { tearSpeed: 1.8, gapWidth: 1.5, seamGlow: 1.55, fibrePuffs: 10, crumbs: 8 },
      parts: {
        ripTip: { colors: ['#ffffff', '#ffffff', '#ffffff'], size: 1.85 },
        tearSeam: { colors: ['#ffffff', '#eef5ff'] },
        tearPulse: { off: true },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
