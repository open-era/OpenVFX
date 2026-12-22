import { clamp01, defineEffect, ease, fade, fall, keys, lerp } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { bugTicketCard, ticketDropShadow, ticketPushPin } from '../../shapes/ui-bug-report-pin-board.ts';

type Param =
  | 'dropHeight'
  | 'bounceCount'
  | 'shadowSoften'
  | 'cardScale'
  | 'pinSize'
  | 'ticketTilt'
  | 'crumbCount'
  | 'impactRing';

function buildPinBoard(fx: Fx<Param>, calm: boolean): void {
  const { dropHeight, shadowSoften, cardScale, pinSize, crumbCount, impactRing } = fx.p;
  const bounceCount = Math.max(1, Math.round(fx.p.bounceCount));
  const tiltAmp = calm ? fx.p.ticketTilt * 0.25 : fx.p.ticketTilt;
  const soft = fx.look.edge > 0.2;
  const lightBg = fx.look.backdrop === 'light';
  const own = (part: string): boolean => fx.recoloured(part, true);
  const tiltSign = fx.rand.sign();

  const CARD_DUR = 1.38;
  const LAND_U = 0.24;
  const SETTLE_U = 0.66;
  const EXIT_START = 0.8;
  const EXIT_END = 0.94;

  // Vertical motion of the bug ticket: slides down from +dropHeight, dips under the pin, bounces cleanly, then settles at 0.
  const ticketY = (u: number): number => {
    if (u <= LAND_U) {
      const t = u / LAND_U;
      return lerp(dropHeight, 0, ease.inCubic(t));
    }
    if (calm) {
      const t = clamp01((u - LAND_U) / 0.24);
      return -0.07 * Math.sin(t * Math.PI) * (1 - t);
    }
    if (u < SETTLE_U) {
      const bt = (u - LAND_U) / (SETTLE_U - LAND_U);
      // Initial short dip downward under the pin, followed by damped upward bounces.
      if (bt < 0.16) {
        const dt = bt / 0.16;
        return -0.18 * Math.sin(dt * Math.PI) * Math.min(1.4, 0.6 + dropHeight * 0.45);
      }
      const rt = (bt - 0.16) / 0.84;
      const bounceH = (0.18 + dropHeight * 0.16) * Math.exp(-rt * 2.2);
      return Math.abs(Math.sin(rt * bounceCount * Math.PI)) * bounceH;
    }
    return 0;
  };

  // Normalized height above the corkboard (1 at start of drop, 0 when flat on the board).
  const liftAt = (u: number): number => clamp01(Math.max(0, ticketY(u)) / Math.max(0.5, dropHeight));

  // Subtle landing squash dip right as the ticket hits the pin.
  const dipAt = (u: number): number => {
    if (calm) return 0;
    const d = (u - LAND_U) / 0.09;
    if (d < 0 || d > 1) return 0;
    return Math.sin(d * Math.PI);
  };

  // Ticket pendulum sway around the pin during descent and damped bounces.
  const ticketRot = (u: number): number => {
    if (u <= LAND_U) {
      return tiltSign * tiltAmp * lerp(0.9, -0.35, ease.out(u / LAND_U));
    }
    if (u < SETTLE_U) {
      const bt = (u - LAND_U) / (SETTLE_U - LAND_U);
      return tiltSign * tiltAmp * Math.sin(bt * (bounceCount + 0.5) * Math.PI * 2) * Math.exp(-bt * 3.0);
    }
    return 0;
  };

  // Clean geometric entrance and tuck-away exit so toon/pixel leave zero ghost.
  const cardOpenScale = (u: number): number => {
    const enter = ease.out(clamp01(u / 0.05));
    const exit = 1 - ease.inCubic(clamp01((u - EXIT_START) / (EXIT_END - EXIT_START)));
    return enter * exit;
  };

  // Generous hero quad half-dimensions (card geometry sits within 0.63 of quad, leaving ample room for tilt and glow).
  const cardQuadW = 1.48 * cardScale;
  const cardQuadH = 1.72 * cardScale;
  const zCardAt = (u: number): number => 0.06 + liftAt(u) * 0.48 * cardScale;

  // 1. Cast shadow behind the ticket on the corkboard plane (z = -0.06): wide and offset while airborne, tightening closely as the ticket settles flat.
  fx.shape(ticketDropShadow, {
    name: 'cardShadow',
    facing: 'upright',
    at: 0,
    dur: CARD_DUR,
    pos: (u): Vec3 => {
      const lift = liftAt(u);
      const off = (0.075 + lift * (0.16 + shadowSoften * 0.16)) * cardScale;
      return [off, ticketY(u) - off * 1.15, -0.06];
    },
    size: [cardQuadW, cardQuadH],
    rot: ticketRot,
    color: own('cardShadow') ? 'primary' : 'secondary',
    alpha: keys([0, 0], [0.05, 1], [0.82, 1], [0.95, 0]),
    glow: 0,
    p: {
      soften: shadowSoften,
      lift: liftAt,
      scale: cardOpenScale,
    },
  });

  // 2. Pale paper bug ticket sliding down in 3D space from airborne onto its cast shadow, backed by two thin paper-edge slices for card thickness.
  // Paper body uses core (or primary when per-part recoloured), header strip uses primary, lines & bug emblem use secondary.
  const paperRole: Role = own('bugTicket') ? 'primary' : 'core';
  const headerRole: Role = own('bugTicket') ? 'accent' : 'primary';
  const cardAlpha = keys([0, 0.2], [0.04, 1], [0.85, 1], [0.96, 0]);
  for (const dz of [0.064, 0.032]) {
    fx.shape(bugTicketCard, {
      name: 'bugTicket',
      facing: 'upright',
      at: 0,
      dur: CARD_DUR,
      pos: (u): Vec3 => [0, ticketY(u), zCardAt(u) - dz * cardScale],
      size: [cardQuadW, cardQuadH],
      rot: ticketRot,
      color: 'secondary',
      color2: 'secondary',
      color3: 'secondary',
      alpha: cardAlpha,
      glow: 0,
      p: {
        scale: cardOpenScale,
        dip: dipAt,
      },
    });
  }
  fx.shape(bugTicketCard, {
    name: 'bugTicket',
    facing: 'upright',
    at: 0,
    dur: CARD_DUR,
    pos: (u): Vec3 => [0, ticketY(u), zCardAt(u)],
    size: [cardQuadW, cardQuadH],
    rot: ticketRot,
    color: paperRole,
    color2: headerRole,
    color3: 'secondary',
    alpha: cardAlpha,
    glow: soft && !lightBg ? 0.15 : 0,
    p: {
      scale: cardOpenScale,
      dip: dipAt,
    },
  });

  // 3. Bold glossy red-headed (accent) pushpin plunging in along z into the top edge of the ticket, backed by a collar slice so its dome reads raised in 3D.
  const pinAt = 0.14;
  const pinDur = CARD_DUR - pinAt;
  const pinAnchorY = 0.6 * cardQuadH;
  const pinQuad = 0.76 * pinSize * cardScale;
  const pinScaleCurve = (u: number): number => {
    const popIn = ease.outBack(clamp01(u / 0.13));
    const exitStart = (EXIT_START - pinAt / CARD_DUR) / (1 - pinAt / CARD_DUR);
    const exitEnd = (EXIT_END - pinAt / CARD_DUR) / (1 - pinAt / CARD_DUR);
    const popOut = 1 - ease.inCubic(clamp01((u - exitStart) / Math.max(0.05, exitEnd - exitStart)));
    return Math.max(0, popIn * popOut);
  };
  const pinPosAt = (zExtra: number) => (u: number): Vec3 => {
    const cardU = (pinAt + u * pinDur) / CARD_DUR;
    const sc = cardOpenScale(cardU);
    const pressFrac = 1 - ease.outExpo(clamp01(u / 0.18));
    const pressDrop = pressFrac * 0.56 * cardScale;
    const tilt = ticketRot(cardU);
    const anchorY = pinAnchorY * sc;
    const px = -Math.sin(tilt) * anchorY * 0.14;
    const py = ticketY(cardU) + anchorY * Math.cos(tilt) + pressDrop;
    const pz = zCardAt(cardU) + (zExtra + pressFrac * 0.52) * cardScale;
    return [px, py, pz];
  };
  const pinAlpha = keys([0, 0], [0.04, 1], [0.84, 1], [0.96, 0]);
  const pinParams = {
    scale: pinScaleCurve,
    press: (u: number) => ease.outCubic(clamp01(u / 0.18)),
    shine: keys([0, 0], [0.16, 1], [0.32, 0.25], [0.62, 0.85], [0.78, 0.15], [1, 0]),
  };
  fx.shape(ticketPushPin, {
    name: 'pushPin',
    facing: 'upright',
    at: pinAt,
    dur: pinDur,
    pos: pinPosAt(0.065),
    size: [pinQuad * 0.96, pinQuad * 0.96],
    color: 'secondary',
    color2: 'secondary',
    color3: 'secondary',
    alpha: pinAlpha,
    glow: 0,
    p: pinParams,
  });
  fx.shape(ticketPushPin, {
    name: 'pushPin',
    facing: 'upright',
    at: pinAt,
    dur: pinDur,
    pos: pinPosAt(0.15),
    size: [pinQuad, pinQuad],
    color: own('pushPin') ? 'primary' : 'accent',
    color2: own('pushPin') ? 'secondary' : 'core',
    color3: 'secondary',
    alpha: pinAlpha,
    glow: soft && !lightBg ? 0.34 : 0,
    p: pinParams,
  });

  // Subtle accent highlight light popping at the pin head when the tack seats into the cork.
  fx.light({
    name: 'pushPin',
    at: pinAt + 0.1,
    dur: 0.48,
    pos: [0, pinAnchorY],
    color: 'accent',
    radius: 2.0 * cardScale,
    intensity: keys([0, 0], [0.16, 1.15 * fx.intensity], [1, 0]),
  });

  // 4. Radial pin-tap impact rings radiating from the pushpin on landing and first rebound.
  const landTime = LAND_U * CARD_DUR;
  const ringR = impactRing * cardScale * (0.85 + pinSize * 0.25);
  fx.shape(ring, {
    name: 'pinImpact',
    facing: 'upright',
    at: landTime,
    dur: calm ? 0.42 : 0.38,
    pos: [0, pinAnchorY, 0.025],
    size: ringR,
    color: 'accent',
    color2: 'accent',
    alpha: fall(0.45),
    glow: soft && !lightBg ? 0.72 : 0,
    p: {
      radius: (u) => lerp(0.18, 0.88, ease.outCubic(u)),
      width: (u) => lerp(0.28, 0.04, ease.out(u)),
      bloom: soft ? 0.65 : 0,
    },
  });
  if (!calm) {
    const bounceTime = (LAND_U + (SETTLE_U - LAND_U) * (0.16 + 0.84 / Math.max(1, bounceCount))) * CARD_DUR;
    fx.shape(ring, {
      name: 'pinImpact',
      facing: 'upright',
      at: bounceTime,
      dur: 0.3,
      pos: [0, pinAnchorY, 0.025],
      size: ringR * 0.74,
      color: 'accent',
      color2: 'primary',
      alpha: fall(0.38),
      glow: soft && !lightBg ? 0.58 : 0,
      p: {
        radius: (u) => lerp(0.16, 0.84, ease.outCubic(u)),
        width: (u) => lerp(0.22, 0.03, ease.out(u)),
        bloom: soft ? 0.5 : 0,
      },
    });
  }

  // 5. Crisp vertical slip-motion ribbons flanking the ticket as it drops inward from airborne down to the corkboard.
  const streakHalfX = 0.96 * cardScale;
  const streakTop = dropHeight + 0.65 * cardScale;
  const streakBot = -0.35 * cardScale;
  const streakW = (calm ? 0.065 : 0.11) * cardScale;
  for (let side = -1; side <= 1; side += 2) {
    const xPos = side * streakHalfX;
    fx.ribbon({
      name: 'dropStreaks',
      at: 0.04,
      dur: landTime + 0.18,
      path: (s): Vec3 => [xPos, lerp(streakTop, streakBot, s), lerp(0.54 * cardScale, 0.08 * cardScale, s)],
      head: (u) => ease.out(clamp01(u / 0.56)),
      tail: (u) => ease.inOut(clamp01((u - 0.26) / 0.62)),
      width: keys([0, 0], [0.16, streakW], [0.55, streakW * 0.88], [0.88, 0]),
      taper: (s) => 0.25 + 0.75 * Math.sin(s * Math.PI),
      color: ['secondary', 'primary', 'accent', 'accent'],
      alpha: fall(0.76),
      glow: soft && !lightBg ? 0.56 : 0,
      segments: 16,
    });
  }

  // 6. Cork board crumbs shaken loose on landing and bounces, bursting out from the pin & card edges with real gravity.
  if (crumbCount >= 1) {
    const total = Math.max(4, Math.round(crumbCount * (calm ? 0.45 : 1) * fx.intensity));
    const hitCount = Math.max(2, Math.round(total * 0.6));
    const crumbSize = (0.062 + 0.032 * cardScale) * (soft ? 1.18 : 1.08);

    // Pin-impact cork crumbs kicking outward from around the pushpin head and card top corners.
    fx.sprites({
      name: 'corkCrumbs',
      sprite: 'shard',
      at: landTime,
      emit: calm ? 0.08 : 0.04,
      count: hitCount,
      life: [0.36, 0.6],
      from: { shape: 'ring', r: 0.45 * cardScale, at: [0, pinAnchorY * 0.85] },
      dir: Math.PI * 0.5,
      spread: Math.PI * 1.3,
      speed: calm ? [0.6, 1.2] : [1.35, 3.0],
      gravity: calm ? 3.4 : 6.8,
      drag: 1.25,
      size: [crumbSize * 0.8, crumbSize * 1.48],
      aspect: [1.0, 1.5],
      rot: [0, 6.28],
      spin: [-6, 6],
      sizeOver: keys([0, 0.75], [0.18, 1], [0.74, 0.82], [1, 0]),
      color: own('corkCrumbs') ? ['primary', 'secondary'] : ['accent', 'accent', 'primary'],
      alpha: 0.96,
      alphaOver: fade(0.06, 0.35),
      glow: soft && !lightBg ? 0.24 : 0,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.95 * cardScale * p.u + 0.14 * cardScale,
    });

    // Secondary scatter of cork flecks shaken loose off the bottom edge on each bounce.
    const bounceCrumbs = Math.max(2, total - hitCount);
    const bounceSpan = (SETTLE_U - LAND_U) * CARD_DUR * 0.56;
    fx.sprites({
      name: 'corkCrumbs',
      sprite: 'mote',
      at: landTime + 0.08,
      emit: Math.max(0.06, bounceSpan),
      count: bounceCrumbs,
      life: [0.24, 0.42],
      from: { shape: 'line', from: [-0.82 * cardScale, -0.82 * cardScale], to: [0.82 * cardScale, -0.82 * cardScale] },
      dir: -Math.PI * 0.5,
      spread: 1.5,
      speed: calm ? [0.35, 0.75] : [0.75, 1.75],
      gravity: calm ? 3.2 : 6.2,
      drag: 1.15,
      size: [crumbSize * 0.72, crumbSize * 1.22],
      sizeOver: fall(0.55),
      color: own('corkCrumbs') ? ['secondary', 'primary'] : ['secondary', 'accent', 'primary'],
      alpha: 0.94,
      alphaOver: fall(0.5),
      glow: soft && !lightBg ? 0.2 : 0,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.72 * cardScale * p.u + 0.1 * cardScale,
    });
  }

  fx.sound('whoosh', { at: 0.02, pitch: 1.25, volume: 0.32 });
  fx.sound('pop', { at: landTime, pitch: 1.05, volume: 0.55 });
  if (bounceCount >= 2) {
    fx.sound('hit', { at: landTime + 0.16, pitch: 1.55, volume: calm ? 0.14 : 0.22 });
  }
}

export default defineEffect({
  id: 'ui.bug-report-pin-board',
  title: 'Bug ticket pin drop',
  category: 'ui',
  kind: 'debris',
  objects: ['bugTicket', 'pushPin'],
  use: 'A paper bug report ticket slides down onto a cork board, lands with a dip under a pushpin, bounces loose cork crumbs and settles flat.',
  find: {
    en: ['bug report', 'pin board', 'ticket drop', 'pushpin', 'corkboard', 'ui card', 'triage note'],
    zh: ['缺陷卡片钉入', '软木板图钉', '工单卡片落位', '任务便签'],
  },
  events: ['ui.confirm', 'ui.ready'],
  timing: 'once',
  duration: 1.45,
  extent: 2.75,
  extentMax: 4.9,
  center: [0, 0.35],
  elemental: false,
  params: {
    dropHeight: {
      default: 1.5,
      min: 0.55,
      max: 2.8,
      about: 'How high above the board spot the bug ticket starts before sliding down, in effect units.',
    },
    bounceCount: {
      default: 2,
      min: 1,
      max: 4,
      about: 'How many small damped bounces the ticket makes under the pin before settling flat; rounded to a whole number.',
    },
    shadowSoften: {
      default: 0.7,
      min: 0.15,
      max: 1.5,
      about: 'How wide and soft the cast shadow starts while the ticket is airborne before tightening beneath the card.',
    },
    cardScale: {
      default: 1.0,
      min: 0.65,
      max: 1.45,
      about: 'Overall size of the bug report ticket, pushpin and cast shadow.',
    },
    pinSize: {
      default: 1.0,
      min: 0.6,
      max: 1.6,
      about: 'Size of the domed pushpin cap and the radial tack impact ring.',
    },
    ticketTilt: {
      default: 0.18,
      min: 0.03,
      max: 0.42,
      about: 'How far the paper ticket swings about the pin during its slide and bounces, in radians.',
    },
    crumbCount: {
      default: 18,
      min: 0,
      max: 36,
      about: 'How many cork board crumbs shake loose on impact and bounces; 0 for none.',
    },
    impactRing: {
      default: 1.15,
      min: 0.45,
      max: 1.85,
      about: 'Radius of the radial pin-tap ring expanding around the pushpin when the ticket lands.',
    },
  },
  variants: {
    corkboardFlash: {
      about: 'A red pushpin snaps into cork with a white flash and a spray of tan flecks.',
      colors: ['#ffffff', '#502514', '#ffffff'],
      speed: 1.35,
      intensity: 1.75,
      glow: 1.8,
      params: { dropHeight: 0.6, bounceCount: 1, ticketTilt: 0.05, pinSize: 1.45, impactRing: 1.55, crumbCount: 12 },
      parts: {
        bugTicket: { off: true },
        cardShadow: { off: true },
        dropStreaks: { off: true },
        pushPin: { colors: ['#e52c21', '#fff7e2', '#ffffff'] },
        corkCrumbs: { colors: ['#edb36f', '#ad6536'], size: 1.55 },
      },
    },
    urgentRed: {
      about: 'A high-severity crimson bug ticket dropped from high up with extra bounces, bold rings and heavy cork crumbs.',
      colors: ['#ff8070', '#631a26', '#ff2d42'],
      params: { dropHeight: 2.35, bounceCount: 3, pinSize: 1.35, impactRing: 1.55, crumbCount: 30 },
    },
    gentlePin: {
      about: 'A low, quiet card placement with one soft settle, wide soft shadow and no loose cork crumbs.',
      speed: 0.78,
      params: { dropHeight: 0.7, bounceCount: 1, shadowSoften: 1.25, ticketTilt: 0.05 },
      parts: { corkCrumbs: { off: true } },
    },
    stickyNote: {
      about: 'A compact sunny-yellow triage note tacked with a teal pushpin and jaunty bounce sway.',
      colors: ['#ffe85a', '#9c6b16', '#18c2b8'],
      params: { cardScale: 0.82, ticketTilt: 0.34, bounceCount: 3, dropHeight: 1.15 },
    },
    nightTriage: {
      about: 'A cool after-hours indigo-and-violet ticket snapping swiftly into place without motion streaks.',
      colors: ['#7aa7ff', '#2a2254', '#c46bff'],
      speed: 1.25,
      params: { shadowSoften: 1.3, pinSize: 1.2, impactRing: 1.35 },
      parts: { dropStreaks: { off: true } },
    },
  },
  source: 'bug-report-pin-board/bug-ticket-pin-drop',
  build(fx) {
    buildPinBoard(fx, false);
  },
  reduced(fx) {
    buildPinBoard(fx, true);
  },
});
