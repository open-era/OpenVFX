import { defineEffect, ease, fall, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { hitChevrons, hitPip, hitTicks } from '../../shapes/hit-marker.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'size' | 'kill' | 'gap' | 'thickness' | 'kick' | 'angle' | 'echo' | 'ring';

const DEG = Math.PI / 180;
// 0.30 s holds a crisp 0.25 s normal hit (with a clean empty tail for 12 fps pixel & 15 fps toon)
// and a full 0.30 s crimson hold when kill = 1.
const DURATION = 0.3;

/**
 * Shared builder for both normal and reduced-motion plays. `calm` removes micro-cant and softens the outward snap
 * into a steady, uncluttered crosshair confirmation that stays clearly visible and keeps the hit sound.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.size;
  const kill = fx.p.kill;
  const isKill = kill >= 0.5;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const flatFlag = flat ? 1 : 0;
  // Subtle per-play micro-cant and snap variance so rapid hits feel tactile rather than stamped.
  const cant = calm ? 0 : fx.rand.range(-0.04, 0.04);
  const impulse = calm ? 0.3 : 1 + fx.rand.range(-0.06, 0.06);
  const baseAngle = fx.p.angle * DEG + cant;

  // Kill mode enlarges the marker, switches its lead role to 'bad', holds it near the full 0.30 s, and flares the echo.
  const killScale = 1 + 0.32 * kill;
  const scale = S * killScale * k;
  const leadRole: Role = isKill ? 'bad' : 'primary';
  const tailRole: Role = isKill ? 'bad' : 'secondary';
  const accentRole: Role = isKill ? 'bad' : 'accent';

  // Normal hit: snaps out fast (~0.035 s), collapses inward over 0.15 s, clears cleanly by 0.235 s.
  // Kill hit: holds strong across 0.22..0.26 s and snaps shut cleanly by 0.295 s.
  const tickDur = lerp(0.235, 0.295, kill);
  const echoDur = lerp(0.215, 0.285, kill);
  const ringDur = lerp(0.125, 0.19, kill);
  const pipDur = lerp(0.085, 0.135, kill);

  // Quad sizes keep all geometry inside uv <= 0.84 so glows never clip against quad edges.
  const kickDist = fx.p.kick * impulse;
  const tickQuad = scale * (0.98 + 0.28 * fx.p.kick);
  const echoQuad = tickQuad * (0.98 + 0.12 * fx.p.echo);
  const ringQuad = scale * (0.56 + 0.2 * fx.p.ring);
  const pipQuad = scale * 0.25;

  // Dominant, crisp stroke geometry inside tickQuad (always stays <= 0.82 even with gap & kick at max).
  const baseInner = 0.12 + fx.p.gap * 0.4;
  const strokeLen = 0.36 + (0.42 - fx.p.gap) * 0.26 + 0.05 * kill;
  const peakKick = 0.24 * kickDist;
  const strokeW = fx.p.thickness * (flat ? 1.2 : 1.08);

  // Snap outward crisply (0..0.16), hold briefly (longer on kill), then actively zip inward toward the centre.
  const holdEnd = lerp(0.2, 0.58, kill);
  const tickInner = (u: number): number => {
    if (u < 0.16) return baseInner + peakKick * ease.outExpo(u / 0.16);
    if (u < holdEnd) return baseInner + peakKick * lerp(1, 0.9, (u - 0.16) / Math.max(holdEnd - 0.16, 0.01));
    const c = (u - holdEnd) / Math.max(1 - holdEnd, 0.01);
    return lerp(baseInner + peakKick * 0.9, Math.max(0.05, baseInner * 0.32), ease.inOut(c));
  };
  const tickOuter = (u: number): number => {
    const inner = tickInner(u);
    const lenFactor = u < holdEnd
      ? (u < 0.16 ? lerp(0.75, 1, ease.outExpo(u / 0.16)) : 1)
      : 1 - ease.inOut(Math.min(1, (u - holdEnd) / Math.max(1 - holdEnd, 0.01)));
    return Math.min(0.8, inner + strokeLen * lenFactor);
  };
  const tickWidth = (u: number): number => {
    if (u < 0.15) return strokeW * lerp(0.88, 1.12, ease.out(u / 0.15));
    if (u < holdEnd) return strokeW * lerp(1.12, 1, (u - 0.15) / Math.max(holdEnd - 0.15, 0.01));
    const c = (u - holdEnd) / Math.max(1 - holdEnd, 0.01);
    // Flat themes end by thinning to zero while keeping alpha 1, avoiding grey ghosts and pixel checkerboards.
    return strokeW * (1 - (flat ? ease.in(c) : 0.55 * ease.in(c)));
  };

  // ---- 1. Soft reticle bloom (soft-light themes only, behind the crisp HUD geometry).
  if (soft) {
    fx.shape(glow, {
      name: 'glow',
      dur: lerp(0.13, 0.2, kill),
      size: scale * 0.78,
      color: leadRole,
      color2: 'core',
      glow: 0.85,
      alpha: ramp(calm ? 0.28 : 0.42, 0, ease.out),
      p: { radius: 0.92, power: 2.2 },
    });
  }

  // ---- 2. Inner reticle pulse ring: subtle, tight ring expanding through the inner gap (secondary role).
  if (fx.p.ring > 0.01) {
    const ringThick = (0.095 + 0.03 * kill) * Math.min(1.25, 0.72 + 0.32 * fx.p.ring);
    if (flat) {
      fx.shape(solidRing, {
        name: 'ring',
        at: 0.008,
        dur: ringDur,
        size: ringQuad,
        color: tailRole,
        color2: 'core',
        glow: 0,
        p: {
          radius: ramp(0.24, 0.74, ease.outCubic),
          width: keys([0, ringThick], [0.35, ringThick * 0.82], [0.88, 0], [1, 0]),
        },
      });
    } else {
      fx.shape(ring, {
        name: 'ring',
        at: 0.008,
        dur: ringDur,
        size: ringQuad,
        color: tailRole,
        color2: 'core',
        glow: 0.7,
        alpha: keys([0, 0.76], [0.22, 0.7], [1, 0]),
        p: {
          radius: ramp(0.24, 0.74, ease.outCubic),
          width: ramp(ringThick, 0.022, ease.out),
          bloom: 0.6,
        },
      });
    }
  }

  // ---- 3. Four main diagonal X strokes: the unmistakable crosshair hit confirmation.
  fx.shape(hitTicks, {
    name: 'ticks',
    dur: tickDur,
    size: tickQuad,
    color: leadRole,
    color2: 'core',
    color3: tailRole,
    glow: soft ? 0.85 : 0,
    alpha: flat ? 1 : fall(holdEnd, ease.in),
    p: {
      inner: tickInner,
      outer: tickOuter,
      width: tickWidth,
      angle: baseAngle,
      taper: 0.6 + 0.2 * kill,
      bloom: 0.65,
      flat: flatFlag,
    },
  });

  // ---- 4. Four outer accent chevrons: crisp tactical outer echoes spaced cleanly past the main X tips.
  if (fx.p.echo > 0.01) {
    const echoAmt = fx.p.echo;
    const chevHold = lerp(0.18, 0.56, kill);
    const chevBase = Math.min(0.68, baseInner + strokeLen + 0.11);
    const chevKick = (0.09 + 0.05 * echoAmt + 0.04 * kill) * impulse;
    const chevDepth = 0.065 + 0.025 * echoAmt + 0.02 * kill;
    const chevFlare = (0.068 + 0.03 * echoAmt + 0.03 * kill) * (0.85 + 0.15 * fx.p.thickness / 0.11);
    const chevW = strokeW * (0.58 + 0.14 * echoAmt + 0.12 * kill);

    const chevApex = (u: number): number => {
      if (u < 0.18) return chevBase + chevKick * ease.outCubic(u / 0.18);
      if (u < chevHold) return chevBase + chevKick * lerp(1, 0.92, (u - 0.18) / Math.max(chevHold - 0.18, 0.01));
      const c = (u - chevHold) / Math.max(1 - chevHold, 0.01);
      return lerp(chevBase + chevKick * 0.92, baseInner + 0.18, ease.inOut(c));
    };
    const chevSpan = (u: number): number => {
      if (u < 0.16) return lerp(0.5, 1, ease.out(u / 0.16));
      if (u < chevHold) return 1;
      return 1 - ease.in(Math.min(1, (u - chevHold) / Math.max(1 - chevHold, 0.01)));
    };

    fx.shape(hitChevrons, {
      name: 'echo',
      at: 0.018,
      dur: echoDur,
      size: echoQuad,
      color: accentRole,
      color2: 'core',
      color3: tailRole,
      glow: soft ? 0.8 : 0,
      alpha: flat ? 1 : keys([0, 0.92], [chevHold, 0.86], [1, 0]),
      p: {
        outer: (u) => Math.min(0.82, chevApex(u)),
        inner: (u) => Math.max(0.14, Math.min(0.82, chevApex(u)) - chevDepth * chevSpan(u)),
        flare: (u) => chevFlare * chevSpan(u),
        width: (u) => chevW * (flat ? chevSpan(u) : (0.35 + 0.65 * chevSpan(u))),
        angle: baseAngle,
        bloom: 0.6,
        flat: flatFlag,
      },
    });
  }

  // ---- 5. Centre crosshair diamond pip: tiny crisp impact diamond aligned between the X arms, snapping shut early.
  const pipPeak = 0.52 + 0.14 * kill;
  fx.shape(hitPip, {
    name: 'center',
    dur: pipDur,
    size: pipQuad,
    color: accentRole,
    color2: 'core',
    glow: soft ? 0.9 : 0,
    alpha: flat ? 1 : fall(0.3, ease.out),
    p: {
      radius: keys([0, pipPeak * 0.65], [0.22, pipPeak], [0.55, pipPeak * 0.65], [1, 0]),
      hole: keys([0, 0.08], [0.22, pipPeak * 0.36], [0.65, pipPeak * 0.14], [1, 0]),
      angle: baseAngle - Math.PI / 4,
      bloom: 0.65,
      flat: flatFlag,
    },
  });

  // ---- 6. Light, camera feel and crisp confirmation sound.
  fx.light({
    name: 'light',
    dur: lerp(0.13, 0.22, kill),
    color: leadRole,
    intensity: ramp(lerp(0.85, 1.35, kill), 0, ease.out),
    radius: scale * 2.4,
  });
  fx.feel({
    shake: lerp(0.06, 0.15, kill),
    hitstop: Math.round(lerp(18, 38, kill)),
    zoom: lerp(0.015, 0.035, kill),
  });
  fx.sound('hit', { volume: lerp(0.65, 0.9, kill) });
  if (isKill) {
    fx.sound('pop', { at: 0.035, volume: 0.75 });
  }
}

export default defineEffect({
  id: 'ui.hit-marker',
  title: 'Hit marker',
  category: 'ui',
  kind: 'hud',
  objects: [],
  use: 'Confirms at the crosshair that a shot landed on a target, with a larger crimson hold for a kill. Play it centred on the reticle.',
  find: {
    en: ['hit marker', 'hitmarker', 'crosshair hit', 'shot confirm', 'kill confirm', 'reticle hit', 'hud hit', 'fps hit'],
    zh: ['命中标记', '准星反馈', '击中提示', '击杀确认', '准心命中', '界面打击'],
  },
  events: ['bullet.impact', 'hit.light', 'hit.crit'],
  timing: 'once',
  duration: DURATION,
  extent: 1.2,
  // At max size (1.8), kill (1), kick (0.45) and echo (1.6), the outer echo quad reaches ~3.12 units.
  extentMax: 3.2,
  params: {
    size: { default: 1, min: 0.5, max: 1.8, about: 'Overall size of the hit marker at the crosshair, in units; 1 suits a standard reticle.' },
    kill: { default: 0, min: 0, max: 1, about: 'Kill confirmation mode: 0 for a normal hit, 1 for a larger red kill marker held for 0.3 s.' },
    gap: { default: 0.22, min: 0.08, max: 0.42, about: 'Clear inner gap around the crosshair centre, as a share of marker size.' },
    thickness: { default: 0.11, min: 0.06, max: 0.2, about: 'Stroke thickness of the four diagonal ticks, as a share of marker size.' },
    kick: { default: 0.24, min: 0.05, max: 0.45, about: 'How far the strokes snap outward on impact before collapsing inward.' },
    angle: { default: 45, min: 0, max: 45, about: 'Angle of the four strokes in degrees: 45 is a diagonal X, 0 an upright plus.' },
    echo: { default: 1, min: 0, max: 1.6, about: 'Strength and reach of the four outer accent chevrons behind the strokes; 0 for none.' },
    ring: { default: 1, min: 0, max: 1.6, about: 'Strength and size of the inner reticle pulse ring; 0 for none.' },
  },
  variants: {
    kill: {
      about: 'A fatal kill confirmation: larger crimson strokes held for 0.3 s with bold outer chevrons.',
      params: { kill: 1, echo: 1.35, thickness: 0.13 },
      shake: 1.8,
    },
    headshot: {
      about: 'A critical headshot confirm in gold: crisp amber ticks with a tight gap, strong ring and flared outer chevrons.',
      colors: ['#ffd43b', '#ff8c1a', '#fff6b8'],
      params: { size: 1.25, gap: 0.15, kick: 0.36, echo: 1.5, ring: 1.4 },
    },
    armor: {
      about: 'An armoured or shielded hit: cool cyan upright cross strokes framed by a broad reticle pulse ring.',
      colors: ['#48d9ff', '#1b6eff', '#c8f4ff'],
      params: { angle: 0, thickness: 0.14, ring: 1.5, echo: 0.6 },
    },
    minimal: {
      about: 'A stripped-back competitive hit marker: thin tight diagonal ticks with no ring, chevrons or centre pip.',
      scale: 0.85,
      params: { thickness: 0.07, gap: 0.14, kick: 0.15, ring: 0, echo: 0 },
      parts: { center: { off: true } },
    },
    heavy: {
      about: 'A heavy calibre impact confirm: chunky wide strokes with a strong outward snap and lingering echo.',
      speed: 0.8,
      params: { size: 1.35, thickness: 0.18, kick: 0.42, echo: 1.35 },
      shake: 1.6,
    },
    snapFlash: {
      about: 'A crisp upright cue marker that snaps outward and flashes on lock: tight white ticks, a bright ring pulse and no outer chevrons.',
      colors: ['#ffffff', '#ff9f1c', '#fff2cc'],
      speed: 1.1,
      intensity: 1.15,
      glow: 1.35,
      params: { size: 1.05, angle: 0, gap: 0.1, thickness: 0.14, kick: 0.42, echo: 0, ring: 1.6 },
    },
  },
  source: 'hud/hit-marker-collapse',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
