import { bump, clamp01, defineEffect, ease, fade, fall, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { accessBadge, badgeShadow, windowGlint } from '../../shapes/ui-access-badge-flip.ts';

type Param =
  | 'turnAngle'
  | 'flipSpeed'
  | 'cardThickness'
  | 'badgeSize'
  | 'swingArc'
  | 'glintStrength'
  | 'clackSparks'
  | 'lanyardWidth';

const clamp = (x: number, lo: number, hi: number): number => (x < lo ? lo : x > hi ? hi : x);

function flip(fx: Fx<Param>, calm: boolean): void {
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const turnTotal = fx.p.turnAngle;
  const speed = fx.p.flipSpeed;
  const thick = fx.p.cardThickness;
  const cardScale = fx.p.badgeSize;
  const swing = fx.p.swingArc;
  const glint = fx.p.glintStrength;
  const strapW = fx.p.lanyardWidth;
  const seed = fx.rand.next();

  // Timing milestones scaled cleanly by flipSpeed: swing & flip -> mid-turn edge glint -> desk clack -> shadow fade.
  const totalDur = 1.45;
  const clackAt = clamp(0.56 / Math.pow(speed, 0.38), 0.38, 0.76);
  const midFlip = clackAt * 0.52;
  const deskY = -0.34;
  const startY = 0.44;
  const anchorY = 1.52;
  const swingSign = seed < 0.5 ? 1 : -1;
  const swingAmp = (calm ? 0.22 : 0.72) * swing * k;

  // Deterministic badge centre trajectory: graceful pendulum swing in air -> crisp drop & settle clack on desk.
  const badgePos = (tSec: number): Vec2 => {
    const uAir = clamp01(tSec / clackAt);
    const swingX = swingSign * swingAmp * Math.sin(uAir * Math.PI) * (1 - 0.14 * uAir);
    const dropY = startY + (deskY - startY) * ease.inOut(uAir) + 0.16 * Math.sin(uAir * Math.PI);
    const post = clamp01((tSec - clackAt) / 0.18);
    const bounce = calm || tSec < clackAt ? 0 : 0.08 * Math.sin(post * Math.PI) * (1 - post);
    return [swingX, dropY + bounce];
  };

  // Badge tilt angle in the 2D plane as it swings on the lanyard, settling flat onto the desk at clackAt.
  const badgeTilt = (tSec: number): number => {
    if (calm) return 0;
    const uAir = clamp01(tSec / clackAt);
    const airTilt = -swingSign * 0.34 * swing * Math.sin(uAir * Math.PI * 1.15) * (1 - uAir);
    const post = clamp01((tSec - clackAt) / 0.2);
    const clackRock = tSec < clackAt ? 0 : swingSign * 0.08 * Math.sin(post * Math.PI * 2) * (1 - post);
    return airTilt + clackRock;
  };

  // Badge 3D rotation angle around its vertical axis (0 -> turnAngle by clackAt, then rests face-down).
  const cardTurn = (tSec: number): number => {
    const uAir = clamp01(tSec / clackAt);
    return turnTotal * ease.inOut(uAir);
  };

  const badgeHalf = 1.06 * cardScale * k;

  // 1. Flat foreshortened desk contact shadow + expanding rounded clack ripple centred on the landed badge.
  const shadowDur = 1.38;
  fx.shape(badgeShadow, {
    name: 'deskShadow',
    space: 'ground',
    at: 0.02,
    dur: shadowDur,
    pos: (u) => {
      const t = 0.02 + u * shadowDur;
      const [bx] = badgePos(t);
      return [bx * 0.88, deskY - 0.18 * cardScale];
    },
    size: 1.48 * cardScale * k,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: keys([0, 0], [0.06, 1], [0.84, 1], [0.98, 0]),
    glow: 0.25,
    p: {
      widthX: (u) => {
        const t = 0.02 + u * shadowDur;
        const c = Math.abs(Math.cos(cardTurn(t)));
        return 0.22 + 0.42 * c;
      },
      scale: (u) => {
        const t = 0.02 + u * shadowDur;
        const approach = 0.5 + 0.5 * ease.outCubic(clamp01(t / clackAt));
        const fadeTail = 1 - ease.in(clamp01((t - clackAt - 0.16) / (totalDur - clackAt - 0.24)));
        return clamp01(approach * fadeTail);
      },
      ringR: (u) => {
        const t = 0.02 + u * shadowDur;
        const ur = clamp01((t - clackAt) / 0.44);
        return 0.36 + 0.4 * ease.outCubic(ur);
      },
      ringW: (u) => {
        const t = 0.02 + u * shadowDur;
        if (t < clackAt) return 0;
        const ur = clamp01((t - clackAt) / 0.44);
        return keys([0, 0.024], [0.16, 0.082], [0.68, 0.038], [0.96, 0], [1, 0])(ur);
      },
      bloom: 0.45,
    },
  });

  // 2. Twin-strand V-loop woven lanyard strap swinging from above straight to the badge's swivel clip ring.
  const lanyardDur = clamp(clackAt + 0.56, 0.96, 1.32);
  for (let side = -1; side <= 1; side += 2) {
    fx.ribbon({
      name: 'lanyard',
      at: 0,
      dur: lanyardDur,
      segments: 18,
      path: (s, u) => {
        const t = u * lanyardDur;
        const [bx, by] = badgePos(t);
        const tilt = badgeTilt(t);
        const clipOff = 0.7 * badgeHalf;
        const cx = bx - Math.sin(tilt) * clipOff;
        const cy = by + Math.cos(tilt) * clipOff;
        const slack = ease.out(clamp01((t - clackAt) / 0.36));
        const ax = side * 0.34 * cardScale + swingSign * 0.14 * (1 - slack);
        const ay = anchorY - 0.42 * slack;
        const whip = calm ? 0 : swingSign * 0.2 * swing * Math.sin(s * Math.PI) * (1 - clamp01(t / clackAt) * 0.65);
        const bow = side * 0.09 * Math.sin(s * Math.PI) * (1 - 0.4 * slack);
        const sag = 0.24 * slack * Math.sin(s * Math.PI);
        const x = ax + (cx - ax) * s + whip + bow + swingSign * sag;
        const y = ay + (cy - ay) * s - 0.16 * slack * Math.sin(s * Math.PI);
        return [x, y];
      },
      head: (u) => ease.out(clamp01((u + 0.25) / 0.22)),
      tail: (u) => ease.in(clamp01((u - 0.62) / 0.3)),
      width: (u) => 0.095 * strapW * k * keys([0, 0.78], [0.1, 1], [0.72, 0.85], [0.92, 0], [1, 0])(u),
      taper: (s) => 0.8 + 0.25 * Math.sin(s * Math.PI),
      color: side < 0 ? ['secondary', 'primary', 'accent'] : ['primary', 'secondary', 'accent'],
      alpha: 1,
      glow: 0.22,
    });
  }

  // 3. The pale plastic access badge card swinging, turning in 3D, landing face-down and tucking cleanly away.
  const cardDur = 1.34;
  fx.shape(accessBadge, {
    name: 'badgeCard',
    at: 0,
    dur: cardDur,
    pos: (u) => badgePos(u * cardDur),
    size: badgeHalf,
    rot: (u) => badgeTilt(u * cardDur),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: keys([0, 0.3], [0.06, 1], [0.88, 1], [0.98, 0]),
    glow: 0.24,
    p: {
      turn: (u) => cardTurn(u * cardDur),
      thickness: thick,
      glint,
      scale: keys([0, 0.84], [0.08, 1], [0.82, 1], [0.97, 0], [1, 0]),
      bloom: 0.55,
    },
  });

  // 4. Crisp window-light specular edge glint flashing right as the turning plastic edge catches the light.
  const glintDur = clamp(0.38 / Math.pow(speed, 0.25), 0.26, 0.48);
  fx.shape(windowGlint, {
    name: 'edgeGlint',
    at: Math.max(0.06, midFlip - glintDur * 0.42),
    dur: glintDur,
    pos: (u) => {
      const t = Math.max(0.06, midFlip - glintDur * 0.42) + u * glintDur;
      const [bx, by] = badgePos(t);
      return [bx + swingSign * 0.06 * cardScale, by + 0.08 * cardScale];
    },
    size: 0.82 * cardScale * Math.pow(glint, 0.45) * k,
    rot: (u) => (calm ? 0.18 : 0.15 + 0.25 * u) * swingSign,
    color: 'accent',
    color2: 'primary',
    color3: 'secondary',
    alpha: keys([0, 0], [0.2, 1], [0.72, 1], [0.97, 0]),
    glow: 0.85,
    p: {
      radius: keys([0, 0.12], [0.38, 0.8], [0.78, 0.52], [0.98, 0], [1, 0]),
      sharp: 0.15,
      bloom: 0.88,
    },
  });

  // 5. Fine window-light edge sparkles & subtle desk clack specks (falling with real gravity).
  if (fx.p.clackSparks >= 1) {
    const [midX, midY] = badgePos(midFlip);
    const [landX, landY] = badgePos(clackAt);
    fx.sprites({
      name: 'clackSparks',
      sprite: 'spark',
      at: Math.max(0.05, midFlip - 0.04),
      emit: 0.16,
      count: fx.p.clackSparks * 0.55 * n,
      life: [0.24, 0.46],
      from: { shape: 'line', from: [midX, midY - 0.52 * cardScale], to: [midX, midY + 0.52 * cardScale] },
      dir: swingSign > 0 ? 0.35 : Math.PI - 0.35,
      spread: 1.4,
      speed: [1.1 * Math.sqrt(speed), 2.4 * Math.sqrt(speed)],
      drag: 2.2,
      gravity: 4.5,
      size: [0.058, 0.105],
      aspect: [1.8, 3.2],
      rot: 'velocity',
      sizeOver: bump(0.25),
      color: ['accent', 'primary', 'secondary'],
      alphaOver: fall(0.45),
      glow: 0.8,
    });
    fx.sprites({
      name: 'clackSparks',
      sprite: 'mote',
      at: clackAt,
      emit: 0.1,
      count: fx.p.clackSparks * 0.45 * n,
      life: [0.3, 0.55],
      from: { shape: 'line', from: [landX - 0.5 * cardScale, landY - 0.35 * cardScale], to: [landX + 0.5 * cardScale, landY - 0.35 * cardScale] },
      dir: Math.PI * 0.5,
      spread: 2.1,
      speed: [0.85, 2.0],
      drag: 2.6,
      gravity: 3.8,
      size: [0.058, 0.11],
      sizeOver: bump(0.28),
      color: ['primary', 'accent', 'secondary'],
      alphaOver: fade(0.1, 0.42),
      glow: 0.55,
    });
  }

  // 6. Soft window light gleam, subtle desk clack feel, and tactile swing/glint/clack sounds.
  fx.light({
    name: 'light',
    pos: badgePos(midFlip),
    at: Math.max(0.02, midFlip - 0.14),
    dur: 0.62,
    color: 'accent',
    radius: 2.6 * cardScale * k,
    intensity: keys([0, 0], [0.3, 1.15 * Math.pow(glint, 0.4)], [0.68, 0.55], [1, 0]),
  });
  if (!calm) {
    fx.feel({ at: clackAt, shake: 0.06 });
  }
  fx.sound('whoosh', { at: 0.04, volume: 0.46, pitch: 1.2 + 0.15 * speed });
  fx.sound('sparkle', { at: midFlip, volume: 0.42, pitch: 1.32 });
  fx.sound('hit', { at: clackAt, volume: 0.54, pitch: 1.45 });
}

export default defineEffect({
  id: 'ui.access-badge-flip',
  title: 'Access badge flip',
  category: 'ui',
  kind: 'jolt',
  objects: ['lanyard', 'badgeCard'],
  source: 'access-badge-flip/lanyard-badge-half-turn',
  use: 'A pale plastic access badge swings on its lanyard, flips half a turn in the air while catching window light along its edge, and lands face-down on a desk with a soft clack and fading shadow. Place it at the UI card or desk spot.',
  find: {
    en: ['access badge', 'badge flip', 'lanyard', 'id card', 'card turn', 'visitor pass', 'security badge', 'desk clack', 'ui card'],
    zh: ['门禁卡翻转', '工牌翻转', '挂绳卡片', '访客证', '卡片翻面', '身份卡', '界面翻转'],
  },
  events: ['ui.confirm', 'ui.select', 'pickup.key'],
  timing: 'once',
  duration: 1.45,
  extent: 2.15,
  extentMax: 3.4,
  elemental: true,
  params: {
    turnAngle: {
      default: 3.14,
      min: 1.57,
      max: 6.28,
      about: 'How far the badge rotates in radians during its swing: 3.14 is a crisp half-turn to face-down, 6.28 is a full spin.',
    },
    flipSpeed: {
      default: 1.0,
      min: 0.55,
      max: 1.85,
      about: 'How swiftly the lanyard swings and flips the badge before it lands on the desk.',
    },
    cardThickness: {
      default: 1.0,
      min: 0.4,
      max: 2.0,
      about: 'Thickness of the extruded plastic card edge that catches bright window light mid-turn.',
    },
    badgeSize: {
      default: 1.0,
      min: 0.65,
      max: 1.5,
      about: 'Overall scale of the plastic access badge card, clip ring and desk shadow.',
    },
    swingArc: {
      default: 1.0,
      min: 0.35,
      max: 1.75,
      about: 'Horizontal pendulum swing amplitude of the lanyard and badge through the air.',
    },
    glintStrength: {
      default: 1.0,
      min: 0.3,
      max: 1.9,
      about: 'Size and brightness of the window-light specular glare sweeping across the turning card edge.',
    },
    clackSparks: {
      default: 14,
      min: 0,
      max: 34,
      about: 'How many fine window-light edge glints and desk clack specks scatter during the flip; 0 for none.',
    },
    lanyardWidth: {
      default: 1.0,
      min: 0.45,
      max: 1.8,
      about: 'Width of the woven lanyard strap holding the badge from above.',
    },
  },
  variants: {
    visitorPass: {
      about: 'Everyday pale ivory visitor pass on a slate-navy lanyard catching warm window sunlight along its edge.',
      colors: ['#f0eee6', '#2b547e', '#ffe48f', '#ffffff'],
      params: { turnAngle: 3.14, cardThickness: 1.15, glintStrength: 1.25 },
    },
    vipGold: {
      about: 'A heavy gilded security credential: thick golden card edge, full double-turn spin, blazing glint and bright sparks.',
      colors: ['#ffd966', '#5c4123', '#fff7cc', '#ffffff'],
      params: { turnAngle: 6.28, flipSpeed: 1.4, cardThickness: 1.85, badgeSize: 1.25, glintStrength: 1.7, clackSparks: 28 },
    },
    clearanceDenied: {
      about: 'A crisp coral-slate badge tossed down onto the reception desk with a wide swing and brisk clack.',
      colors: ['#ff7a6b', '#475066', '#ffd1c4', '#fff0ec'],
      params: { flipSpeed: 1.55, swingArc: 1.55, badgeSize: 1.1, clackSparks: 22 },
    },
    quietSettle: {
      about: 'A gentle, unhurried badge lay-down: slow half-turn, slim card profile, minimal swing and no loose sparks.',
      speed: 0.82,
      params: { flipSpeed: 0.65, swingArc: 0.45, cardThickness: 0.55, glintStrength: 0.5, clackSparks: 0 },
      parts: { clackSparks: { off: true } },
    },
  },
  build(fx) {
    flip(fx, false);
  },
  reduced(fx) {
    flip(fx, true);
  },
});
