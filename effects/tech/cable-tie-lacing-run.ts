import { clamp01, defineEffect, ease, fade, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { tieHead, tieHeadGeometry, tieSlot, tipSpark } from '../../shapes/tech-cable-tie-lacing-run.ts';

type Params =
  | 'strapSpeed'
  | 'threadGlow'
  | 'tailLength'
  | 'strapWidth'
  | 'headSize'
  | 'loopCurve'
  | 'ratchetClicks'
  | 'sparks';

const DURATION = 1.1;
const ROOM = 1.32;

/**
 * Parametric path of the cable-tie strap for s in 0..1:
 *   0.00..0.50 : curved nylon bundle collar curving smoothly from under the head around to the left and up into the slot
 *   0.50..0.66 : straight horizontal glide directly through the head slot
 *   0.66..1.00 : emerging tail popping out past the far right wall of the head with a gentle spring flick
 */
function strapPoint(s: number, tailLen: number, headX: number, headHalfW: number, curve: number, cinch: number, zSign: number): Vec3 {
  const entryX = headX - headHalfW * 0.92;
  const exitX = headX + headHalfW * 0.92;
  const tailReach = tailLen * 0.48;
  const endX = exitX + tailReach;

  if (s <= 0.5) {
    const t = s / 0.5;
    // When loopCurve is near 0, feed nearly straight in from the left; at higher loopCurve, sweep a closed C-loop
    // rooted directly into the underside of the locking head, looping around to the left and up into the slot.
    const loopDrop = curve * (1 - 0.18 * cinch);
    const loopLeft = entryX - tailLen * (0.46 - 0.07 * cinch);
    const rootX = headX + headHalfW * 0.05;
    const rootY = -headHalfW * 0.62;
    // Cubic Bezier from underside root of head -> wide curved bundle loop -> horizontal entry into slot mouth
    const p0x = lerp(loopLeft, rootX, clamp01(curve * 2.2));
    const p0y = lerp(0, rootY, clamp01(curve * 2.2));
    const p1x = loopLeft - curve * 0.42;
    const p1y = -loopDrop * 1.32 - headHalfW * 0.28;
    const p2x = loopLeft - curve * 0.28;
    const p2y = 0.06 * curve;
    const p3x = entryX;
    const p3y = 0;
    const mt = 1 - t;
    const x = mt * mt * mt * p0x + 3 * mt * mt * t * p1x + 3 * mt * t * t * p2x + t * t * t * p3x;
    const y = mt * mt * mt * p0y + 3 * mt * mt * t * p1y + 3 * mt * t * t * p2y + t * t * t * p3y;
    const z = zSign * curve * 0.78 * Math.sin(Math.PI * t);
    return [x, y, z];
  }
  if (s <= 0.66) {
    const t = (s - 0.5) / 0.16;
    return [lerp(entryX, exitX, t), 0, 0];
  }
  const t = (s - 0.66) / 0.34;
  const x = lerp(exitX, endX, t);
  const y = curve * 0.16 * t * t;
  const z = -zSign * curve * 0.42 * t * t;
  return [x, y, z];
}

/** Forward tangent angle along the strap path at s so the tip glint points cleanly along travel. */
function strapAngle(s: number, tailLen: number, headX: number, headHalfW: number, curve: number, cinch: number, zSign: number): number {
  const a = strapPoint(Math.max(0, s - 0.015), tailLen, headX, headHalfW, curve, cinch, zSign);
  const b = strapPoint(Math.min(1, s + 0.015), tailLen, headX, headHalfW, curve, cinch, zSign);
  return Math.atan2(b[1] - a[1], b[0] - a[0]);
}

/** Shared builder for full and reduced-motion versions (`calm` seats the strap cleanly without rapid zipping). */
function make(fx: Fx<Params>, calm: boolean): void {
  const speed = fx.p.strapSpeed;
  const glowAmt = fx.p.threadGlow;
  const tailLen = fx.p.tailLength;
  const strapW = fx.p.strapWidth;
  const headSz = fx.p.headSize;
  const curve = fx.p.loopCurve;
  const clicks = Math.max(1, Math.min(7, Math.round(fx.p.ratchetClicks)));
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onDark = fx.look.backdrop !== 'light';
  const chunk = fx.look.chunk;

  // Seeded vertical offset plus ground clearance so the curved collar loop never dips below the floor in 3D.
  const headX = tailLen * 0.06;
  const headHalfW = headSz * 0.62;
  const baseLift = Math.max(headSz * 0.56, curve * 0.68 + headHalfW * 0.2 + strapW * 0.55);
  const seedShiftY = (fx.rand.next() - 0.5) * 0.08 + curve * 0.24 + baseLift;
  const zSign = fx.rand.sign();
  const exitX = headX + headHalfW * 0.92;

  // Timing milestones (normalised u in 0..1 across DURATION, shifted earlier by strapSpeed):
  const pace = clamp01((speed - 0.55) / (1.7 - 0.55));
  const uIn = lerp(0.26, 0.14, pace);
  const uPop = lerp(0.56, 0.36, pace);
  const uDone = lerp(0.74, 0.54, pace);
  const popSec = uPop * DURATION;

  // Strap tip progress s(u) along 0..1: feeds up the loop into the slot, ratchets through, pops out past far wall!
  const tipS = (u: number): number => {
    if (calm) return 0.94;
    if (u <= uIn) return lerp(0.18, 0.5, ease.out(clamp01(u / Math.max(0.01, uIn))));
    if (u <= uPop) {
      const f = (u - uIn) / Math.max(0.01, uPop - uIn);
      const stepped = f + (0.02 / clicks) * Math.sin(f * clicks * Math.PI * 2);
      return lerp(0.5, 0.66, clamp01(stepped));
    }
    const f = clamp01((u - uPop) / Math.max(0.01, uDone - uPop));
    return lerp(0.66, 1.0, ease.outBack(Math.min(1, f)) * 0.95 + 0.05 * f);
  };

  // Gentle loop cinch as the strap pulls through the locking head
  const cinchOf = (u: number): number => (calm ? 0.8 : ease.inOut(clamp01((u - uIn) / Math.max(0.05, uDone - uIn))));

  // Trailing end stays rooted at the loop collar base until the clean exit retract
  const strapTail = (u: number): number => {
    if (calm) return 0.04;
    if (u < 0.76) return 0;
    return lerp(0, 0.28, ease.in(clamp01((u - 0.76) / 0.14)));
  };

  // Luminous light trail tracks tightly behind the advancing strap tip
  const trailSpan = clamp01(0.28 + 0.22 * glowAmt);
  const trailTail = (u: number): number => Math.max(strapTail(u), tipS(u) - (calm ? 0.62 : trailSpan));

  // Crisp envelopes that vanish cleanly before DURATION with zero lingering thin strings or tiny boxes on flat themes.
  const bandLife = flat
    ? keys([0, 0.4], [0.08, 1], [0.76, 1], [0.85, 0])
    : keys([0, 0.25], [0.09, 1], [0.75, 1], [0.91, 0]);
  const bandAlpha = flat
    ? (u: number): number => (u < 0.85 ? 1 : 0)
    : keys([0, 0], [0.06, 1], [0.78, 1], [0.91, 0]);
  const headLife = flat
    ? keys([0, 0.35], [0.09, 1], [0.77, 1], [0.86, 0])
    : keys([0, 0.25], [0.09, 1], [0.78, 1], [0.92, 0]);
  const headAlpha = flat
    ? (u: number): number => (u < 0.86 ? 1 : 0)
    : keys([0, 0], [0.07, 1], [0.8, 1], [0.92, 0]);

  // Tactile ratchet pulse inside the head while the strap teeth click through the slot
  const pawlPulse = (u: number): number => {
    if (calm || u < uIn || u > uPop + 0.14) return 0;
    if (u >= uPop) return 1 - clamp01((u - uPop) / 0.14);
    const f = (u - uIn) / Math.max(0.01, uPop - uIn);
    return Math.abs(Math.sin(f * clicks * Math.PI)) ** 3;
  };

  // Colours: balanced primary, secondary, accent and core across all themes on both dark and light backdrops.
  const own = (part: string): boolean => fx.recoloured(part, true);
  const strapColors: readonly Role[] = own('strap')
    ? ['secondary', 'primary', 'primary']
    : ['secondary', 'primary', 'primary', 'core'];
  const trailColors: readonly Role[] = own('threadTrail')
    ? ['primary', 'secondary', 'primary']
    : ['accent', 'accent', 'core'];
  const sparkColors: readonly Role[] = own('ratchetSparks')
    ? ['primary', 'secondary']
    : onDark
      ? ['core', 'accent', 'secondary']
      : ['accent', 'secondary', 'primary'];

  const path = (s: number, u: number): Vec3 => {
    const p = strapPoint(s, tailLen, headX, headHalfW, curve, cinchOf(u), zSign);
    return [p[0], p[1] + seedShiftY, p[2]];
  };

  // ---- 1. Main nylon cable-tie strap band curving around the bundle loop, through the head slot and out the far wall.
  const mainW = strapW * (pix ? 1.28 : flat ? 1.12 : 1.06);
  fx.ribbon({
    name: 'strap',
    dur: DURATION,
    path,
    head: tipS,
    tail: strapTail,
    width: (u) => mainW * bandLife(u),
    // Tapered leading insertion tongue at q=1, full flat strap body across the loop and slot.
    taper: (q) => (q > 0.84 ? lerp(1, 0.34, (q - 0.84) / 0.16) : q < 0.08 ? lerp(0.65, 1, q / 0.08) : 1),
    color: strapColors,
    alpha: bandAlpha,
    glow: soft ? 0.5 : 0,
    segments: 44,
  });

  // ---- 2. Luminous thin trail of light following the advancing strap tip (controlled by threadGlow).
  const trailW = Math.max(0.07, strapW * (0.38 + 0.36 * glowAmt)) * (pix ? 1.25 : flat ? 1.08 : 1.06);
  fx.ribbon({
    name: 'threadTrail',
    dur: DURATION,
    path: (s, u): Vec3 => {
      const p = path(s, u);
      return [p[0], p[1] + strapW * 0.34, p[2] + strapW * 0.14];
    },
    head: tipS,
    tail: trailTail,
    width: (u) => trailW * bandLife(u) * (0.9 + 0.25 * pawlPulse(u)),
    taper: (q) => Math.sin(Math.PI * q) ** 0.52 * (0.28 + 0.72 * q),
    color: trailColors,
    alpha: flat ? bandAlpha : (u) => bandAlpha(u) * Math.min(0.95, 0.65 + 0.22 * glowAmt),
    glow: soft ? 0.92 : 0.15,
    segments: 38,
  });

  // ---- 3. Slotted nylon cable-tie locking head anchored at [headX, seedShiftY], pulsing cleanly on ratchet clicks.
  if (soft) {
    fx.shape(glow, {
      name: 'tieHead',
      dur: DURATION,
      pos: [headX, seedShiftY, -0.06],
      size: (u) => headSz * (1.15 + 0.32 * glowAmt) * headLife(u) * (1 + 0.1 * pawlPulse(u)),
      color: 'secondary',
      color2: 'accent',
      glow: 1,
      alpha: (u) => headAlpha(u) * Math.min(0.32, (0.12 + 0.1 * glowAmt) * (0.85 + 0.35 * pawlPulse(u))),
      p: { power: 2.0 },
    });
  }
  fx.mesh({
    name: 'tieHead',
    dur: DURATION,
    geometry: tieHeadGeometry,
    pos: [headX, 0, seedShiftY],
    size: (u) => 1.24 * headSz * headLife(u) * (1 + 0.06 * pawlPulse(u)),
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: 0.65,
    emissive: soft ? 0.32 : 0.08,
    alpha: headAlpha,
    fallback: {
      shape: tieHead,
      spec: {
        dur: DURATION,
        pos: [headX, seedShiftY],
        size: (u) => headSz * (pix ? 1.18 : 1.08) * headLife(u) * (1 + 0.06 * pawlPulse(u)),
        color: 'secondary',
        color2: 'primary',
        color3: 'accent',
        // Keep low additive glow on the mechanical housing so its beveled slot & pawl stay razor-sharp in neon!
        glow: soft ? 0.22 : 0,
        alpha: headAlpha,
        p: {
          w: 0.62,
          h: 0.48,
          corner: 0.11,
          slotH: Math.min(0.24, Math.max(0.12, (strapW / Math.max(0.35, headSz)) * 0.36)),
          glowSlot: (u) => Math.min(1.4, glowAmt * (0.45 + 0.75 * pawlPulse(u) + (u >= uPop ? 0.35 : 0))),
          pawlPulse,
        },
      },
    },
  });
  fx.shape(tieSlot, {
    name: 'tieHead',
    dur: DURATION,
    pos: [headX, seedShiftY, -0.04],
    facing: 'upright',
    size: (u) => headSz * (pix ? 1.18 : 1.08) * headLife(u) * (1 + 0.06 * pawlPulse(u)),
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.35 : 0,
    alpha: headAlpha,
    p: {
      w: 0.62,
      h: 0.48,
      slotH: Math.min(0.24, Math.max(0.12, (strapW / Math.max(0.35, headSz)) * 0.36)),
      glowSlot: (u) => Math.min(1.4, glowAmt * (0.45 + 0.75 * pawlPulse(u) + (u >= uPop ? 0.35 : 0))),
      pawlPulse,
    },
  });

  // ---- 4. Pointed directional tip glint locked strictly onto the advancing strap tip (stays on path under wind/lift).
  const tipSize = (0.24 + 0.11 * glowAmt + 0.42 * strapW) * (pix ? 1.2 : flat ? 1.06 : 1.1);
  const tipBurst = (u: number): number => {
    if (calm) return 1;
    const dist = Math.abs(u - uPop);
    return 1 + 0.42 * Math.max(0, 1 - dist / 0.1);
  };
  const tipPos = (u: number): Vec3 => {
    const p = path(tipS(u), u);
    return [p[0], p[1], p[2] + strapW * 0.06];
  };
  // Subtle glow that dims slightly while inside the head slot so the housing stays crisp, then flares at exit pop!
  const insideHead = (u: number): number => (!calm && u > uIn && u < uPop ? 0.55 : 1);
  if (soft) {
    fx.shape(glow, {
      name: 'tipGlint',
      dur: DURATION,
      pos: tipPos,
      size: (u) => tipSize * (1.2 + 0.28 * glowAmt) * bandLife(u) * tipBurst(u),
      color: 'accent',
      color2: 'core',
      glow: 1,
      alpha: (u) => bandAlpha(u) * insideHead(u) * Math.min(0.62, 0.28 + 0.18 * glowAmt),
      p: { power: 1.85 },
    });
  }
  fx.shape(tipSpark, {
    name: 'tipGlint',
    dur: DURATION,
    pos: tipPos,
    size: (u) => tipSize * bandLife(u) * tipBurst(u),
    rot: (u) => strapAngle(tipS(u), tailLen, headX, headHalfW, curve, cinchOf(u), zSign),
    color: 'accent',
    color2: own('tipGlint') ? 'primary' : 'core',
    color3: 'primary',
    glow: soft ? 0.85 : 0.16,
    alpha: bandAlpha,
    p: { rx: 0.56, ry: 0.34 },
  });

  // ---- 5. Crisp exit pop ring firing right as the strap tip pops out past the far wall of the head.
  const ringAt = calm ? 0.18 : popSec;
  const ringDur = Math.min(0.34, DURATION - ringAt - 0.12);
  const ringSize = (0.56 + 0.36 * headSz + 0.16 * glowAmt);
  if (flat) {
    const peakW = Math.max(0.15 * chunk, pix ? 0.24 / ringSize : 0.16);
    fx.shape(solidRing, {
      name: 'exitRing',
      at: ringAt,
      dur: ringDur,
      pos: [exitX, seedShiftY, 0.04],
      facing: 'upright',
      size: ringSize,
      color: 'accent',
      color2: 'secondary',
      glow: 0,
      alpha: (u) => (u < 0.78 ? 1 : 0),
      p: {
        radius: (u) => 0.18 + 0.68 * ease.outCubic(u),
        width: (u) => {
          if (u > 0.76) return 0;
          const raw = u < 0.1 ? peakW * (u / 0.1) : peakW * (1 - (u - 0.1) / 0.66);
          return raw < (pix ? 0.16 / ringSize : 0.085) ? 0 : raw;
        },
      },
    });
  } else {
    fx.shape(ring, {
      name: 'exitRing',
      at: ringAt,
      dur: ringDur,
      pos: [exitX, seedShiftY, 0.04],
      facing: 'upright',
      size: ringSize * ROOM,
      color: 'accent',
      color2: 'core',
      glow: 0.9,
      alpha: keys([0, 0], [0.12, 0.92], [0.88, 0]),
      p: {
        radius: (u) => (0.18 + 0.68 * ease.outCubic(u)) / ROOM,
        width: ramp(0.12 / ROOM, 0.025 / ROOM, ease.out),
        bloom: 0.7,
      },
    });
  }

  // ---- 6. Tactile plastic-whisper sparks & static flecks snapping out on ratchet clicks and at far-wall exit pop.
  // Real downward gravity (3.6 u/s^2) so Styling.gravity = 0 floats them and Styling.floor bounces them cleanly.
  const sparkCount = fx.p.sparks * k;
  if (sparkCount > 0) {
    const clickCount = Math.max(2, Math.round(sparkCount * 0.4));
    const exitCount = Math.max(4, Math.round(sparkCount * 0.6));
    const clickStart = calm ? 0.16 : uIn * DURATION;
    const clickSpan = Math.max(0.08, (uPop - uIn) * DURATION);
    const maxClickLife = Math.max(0.14, Math.min(0.26, DURATION - clickStart - clickSpan - 0.14));
    const maxExitLife = Math.max(0.18, Math.min(0.32, DURATION - ringAt - 0.16));

    // Tiny sparks flicking off the ratchet pawl while sliding through the head
    fx.sprites({
      name: 'ratchetSparks',
      at: clickStart,
      emit: calm ? 0.12 : clickSpan,
      sprite: 'mote',
      count: clickCount,
      life: [maxClickLife * 0.6, maxClickLife],
      from: { shape: 'box', w: headHalfW * 0.8, h: strapW * 0.7, at: [headX, seedShiftY] },
      dir: Math.PI * 0.4,
      spread: 1.7,
      speed: [0.9, 2.2],
      gravity: 3.6,
      drag: 1.7,
      size: pix ? [0.06, 0.09] : [0.055, 0.092],
      sizeOver: keys([0, 0.5], [0.18, 1], [0.75, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0.32),
      depthOffset: p => (p.r[2] - 0.5) * 2 * (0.28 + 0.52 * p.r[3]) * p.u,
      color: sparkColors,
      glow: soft ? 0.9 : 0.1,
    });

    // Crisp burst of sparks spraying out past the far wall at pop-out
    fx.sprites({
      name: 'ratchetSparks',
      at: ringAt,
      emit: 0.04,
      sprite: 'spark',
      count: exitCount,
      life: [maxExitLife * 0.62, maxExitLife],
      from: { shape: 'point', at: [exitX, seedShiftY] },
      dir: 0.15,
      spread: 1.45,
      speed: [1.8, 4.2],
      gravity: 4.0,
      drag: 2.0,
      size: pix ? [0.06, 0.095] : [0.06, 0.1],
      // Shorter chips on inked flat themes so sparks stay vividly coloured instead of dark-inked needles.
      aspect: pix ? 1 : flat ? [1.25, 1.8] : [2.2, 3.6],
      sizeOver: keys([0, 0.6], [0.15, 1], [0.72, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fade(0.04, 0.32),
      depthOffset: p => (p.r[2] - 0.5) * 2 * (0.55 + 0.95 * p.r[3]) * p.u,
      color: sparkColors,
      glow: soft ? 1 : 0.15,
    });
  }

  // ---- 7. Brief workbench highlight centred on the locking head exit, peaking at pop-out.
  fx.light({
    name: 'light',
    dur: DURATION,
    pos: [exitX, seedShiftY],
    color: 'accent',
    intensity: (u) => (0.45 + 0.45 * glowAmt) * keys([0, 0], [uIn, 0.35], [uPop, 1], [0.85, 0])(u),
    radius: headSz * 2.6 + 1.2,
  });

  // ---- Tactile mechanical feel & timed plastic-whisper + ratchet-click + lock-pop sounds.
  fx.feel({ at: ringAt, shake: 0.045, zoom: 0.018 });
  fx.sound('whoosh', { at: 0.05, volume: 0.3, pitch: 1.7 });
  const audibleClicks = Math.min(3, clicks);
  for (let c = 0; c < audibleClicks; c += 1) {
    const t = lerp(uIn * DURATION + 0.02, Math.max(uIn * DURATION + 0.04, popSec - 0.04), (c + 0.5) / audibleClicks);
    fx.sound('pop', { at: t, volume: 0.2, pitch: 1.55 + c * 0.12 });
  }
  fx.sound('pop', { at: ringAt, volume: 0.52, pitch: 1.25 });
  fx.sound('sparkle', { at: ringAt + 0.02, volume: 0.32, pitch: 1.4 });
}

export default defineEffect({
  id: 'tech.cable-tie-lacing-run',
  title: 'Cable Tie Lacing Run',
  category: 'tech',
  use: 'A nylon cable tie loops cleanly into its slotted locking head with ratchet clicks and a luminous tip trail, popping out past the far wall when secured.',
  find: {
    en: ['cable tie', 'zip tie', 'lacing run', 'strap threading', 'ratchet click', 'wire harness', 'tech latch', 'bundle cinch'],
    zh: ['扎带', '束线带', '穿线锁紧', '棘轮卡扣', '理线', '科技锁定'],
  },
  events: ['ui.confirm', 'ui.select'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  // At tailLength 3.4, headSize 0.92, loopCurve 0.95, threadGlow 2.0 and sparks 32, loop, exit ring & sparks reach ~3.6 units.
  extentMax: 3.9,
  elemental: true,
  source: 'cable-tie-lacing-run/cable-tie-head-threading',
  params: {
    strapSpeed: {
      default: 1.0, min: 0.55, max: 1.7,
      about: 'How fast the nylon strap slides through the locking head and pops out the far wall.',
    },
    threadGlow: {
      default: 1.0, min: 0.35, max: 2.0,
      about: 'Strength, width and halo reach of the light trail following the strap tip and the lit head slot.',
    },
    tailLength: {
      default: 2.5, min: 1.4, max: 3.5,
      about: 'Total span of the curved feeding strap loop and emerging tail in units.',
    },
    strapWidth: {
      default: 0.23, min: 0.11, max: 0.38,
      about: 'Width of the flat nylon strap band in units.',
    },
    headSize: {
      default: 0.64, min: 0.38, max: 0.96,
      about: 'Half-size of the beveled slotted cable-tie head in units.',
    },
    loopCurve: {
      default: 0.68, min: 0, max: 1.05,
      about: 'Depth of the curved bundle collar loop before entering the head slot; 0 feeds straight in.',
    },
    ratchetClicks: {
      default: 4, min: 1, max: 7,
      about: 'Number of ratchet tooth clicks pulsing inside the head as the strap threads through; rounded to a whole number.',
    },
    sparks: {
      default: 16, min: 0, max: 34,
      about: 'Tiny static sparks and flecks popping off the head exit as the tip clears the far wall; 0 for none.',
    },
  },
  variants: {
    benchNylon: {
      about: 'A cool silver-and-cyan workshop zip tie feeding smoothly with crisp ratchet clicks and fine flecks.',
      colors: ['#c8e2ff', '#4e77a8', '#52f2ff'],
      params: { strapSpeed: 1.0, threadGlow: 1.15, ratchetClicks: 5, sparks: 14 },
    },
    heavyDuty: {
      about: 'A thick industrial amber cable strap with an oversized locking head, deep loop collar and bright exit pop.',
      colors: ['#ffae34', '#9e4718', '#fff078'],
      params: { strapWidth: 0.36, headSize: 0.9, tailLength: 3.2, loopCurve: 0.95, sparks: 28, threadGlow: 1.6 },
    },
    quickZip: {
      about: 'A brisk emerald harness tie shooting straight through a compact head in one rapid snap.',
      colors: ['#45f29a', '#168562', '#d4ff5e'],
      speed: 1.4,
      params: { strapSpeed: 1.65, loopCurve: 0, headSize: 0.46, strapWidth: 0.15, ratchetClicks: 3 },
    },
    opticTrace: {
      about: 'A luminous violet-and-cyan fibre-optic guide trail threading a sleek collar with no sparks.',
      colors: ['#d46bff', '#5929c7', '#66f7ff'],
      params: { threadGlow: 2.0, strapWidth: 0.14, sparks: 0, tailLength: 2.9, loopCurve: 0.8 },
    },
    microClip: {
      about: 'A compact circuit-board harness tie with a short tail, tiny head and no exit confirmation ring.',
      params: { tailLength: 1.5, headSize: 0.42, strapWidth: 0.12, loopCurve: 0.3, sparks: 6 },
      parts: { exitRing: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
