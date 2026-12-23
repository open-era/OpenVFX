// Shapes for ui.timeline-scrub-playhead (Playhead hairline glide across lanes):
// 1. timelineTrackStack: rounded multi-lane editing deck with top ruler ticks, staggered clips & rich passing wake.
// 2. timelinePlayhead: crisp vertical hairline needle, bold chevron scrubber cap, lane crossing pips & luminous bloom.
// 3. timelineKeyframes: crisp keyframe diamonds embedded along the lanes that flare brightly as the playhead crosses.
//
// All periodic animation uses integer passes over U (0..1) so sustained loops close seamlessly with zero seam jump.
import { defineShape } from '../core/define.ts';

/**
 * Stacked horizontal timeline lanes with top timecode ruler, rounded clip blocks, and a passing playhead brightening wake.
 * c0 = clip blocks & active lane highlight (primary), c1 = resting track trays & ruler bar (secondary), c2 = passing wake glow & active edge rim (accent).
 */
export const timelineTrackStack = defineShape({
  name: 'timeline-track-stack',
  about:
    'A stack of 3 to 6 horizontal editing timeline lanes with a top ruler bar, staggered clip blocks, and a passing wake that brightens each lane behind the playhead.',
  params: {
    /** Number of stacked horizontal track lanes (3..6). Rounded to integer. */
    lanes: 4,
    /** Playhead left-to-right passes per period (1..4). Rounded to integer. */
    sweeps: 2,
    /** Length of the brightening wake behind the playhead, in uv.x units. */
    wake: 0.42,
    /** Strength of the wake brightening glow. */
    glow: 1,
    /** Opening/closing vertical drawer envelope 0..1. */
    open: 1,
    /** 1 for flat/opaque styles (fx.look.solid > 0), 0 for soft styles. */
    solid: 0,
    /** 1 for reduced-motion calm playhead rest, 0 for steady sweep. */
    calm: 0,
    /** Constant per-play clip layout seed 0..1. */
    seed: 0.3,
  },
  thin: '',
  glsl: `
float uiRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.02) return vec4(0.0);

  float S = clamp(p_solid, 0.0, 1.0);
  float motion = 1.0 - clamp(p_calm, 0.0, 1.0);
  float nLanes = clamp(floor(p_lanes + 0.5), 3.0, 6.0);
  float sweeps = max(1.0, floor(p_sweeps + 0.5));
  float wakeLen = clamp(p_wake, 0.14, 0.98);
  float glowAmt = clamp(p_glow, 0.2, 2.0);

  // Unfold/collapse cleanly like a horizontal timeline drawer (vertical open keeps playhead X always locked inside!).
  vec2 q = uv;
  q.y /= mix(0.10, 1.0, open);

  // Playhead progress in [-0.84, +0.84] matching TS headWorldX() exactly.
  float prog = motion > 0.5 ? fract(U * sweeps + 0.28) : 0.52;
  float headX = mix(-0.84, 0.84, prog);

  // Outer timeline deck container.
  vec2 deckHalf = vec2(0.88, 0.82);
  float dDeck = uiRoundBox(q, deckHalf, 0.055);
  float deckMask = fill(dDeck) * smoothstep(0.02, 0.14, open);
  if (dDeck > 0.14) return vec4(0.0);

  // Passing wake behind the playhead: bright just behind headX, settling back smoothly over wakeLen.
  float behind = headX - q.x;
  float wakeFalloff = behind >= 0.0 ? exp(-behind / max(wakeLen, 0.06)) : exp(behind * 16.0) * 0.35;
  float wakeActive = clamp(wakeFalloff * (0.72 + 0.38 * glowAmt), 0.0, 1.35);

  // Top timecode ruler strip (y in [0.56, 0.80]).
  float rulerBot = 0.56;
  float inRuler = step(rulerBot, q.y) * step(q.y, 0.80) * step(abs(q.x), 0.84);
  float tickGrid = abs(fract((q.x + 0.84) * 9.5) - 0.5);
  float majorGrid = abs(fract((q.x + 0.84) * 2.375) - 0.5);
  float isMinor = (1.0 - smoothstep(0.02, 0.10, tickGrid)) * step(0.66, q.y) * step(q.y, 0.77);
  float isMajor = (1.0 - smoothstep(0.012, 0.065, majorGrid)) * step(0.59, q.y) * step(q.y, 0.78);
  float tickMask = inRuler * max(isMinor * 0.60, isMajor);

  // Stacked track lanes below the ruler: y in [-0.76, 0.50].
  float lanesTop = 0.50;
  float lanesBot = -0.76;
  float stackH = lanesTop - lanesBot;
  float lanePitch = stackH / nLanes;

  float laneTrayMask = 0.0;
  float clipMask = 0.0;
  float clipEdgeMask = 0.0;
  float clipWaveMask = 0.0;
  float laneWakeBoost = 0.0;

  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < nLanes) {
      float yc = lanesTop - (fi + 0.5) * lanePitch;
      float halfLH = lanePitch * 0.40;
      float dLane = uiRoundBox(vec2(q.x, q.y - yc), vec2(0.84, halfLH), 0.025);
      float inLane = fillw(dLane, 0.14);
      laneTrayMask = max(laneTrayMask, inLane);

      // Subtle staggered lane afterglow so each lane settles at its own crisp cadence behind the playhead.
      float laneLag = behind - fi * 0.032;
      float laneGlow = laneLag >= 0.0
        ? exp(-laneLag / max(wakeLen * (0.86 + 0.12 * mod(fi, 2.0)), 0.06))
        : exp(laneLag * 18.0) * 0.35;
      laneWakeBoost = max(laneWakeBoost, inLane * laneGlow);

      // Two staggered rounded clip blocks per lane, deterministic from lane index & p_seed.
      float h1 = hash21(vec2(fi + 1.3, floor(p_seed * 23.0) + 2.1));
      float h2 = hash21(vec2(fi + 7.7, floor(p_seed * 23.0) + 5.9));
      float c1Left = -0.78 + h1 * 0.22;
      float c1Right = c1Left + 0.34 + h2 * 0.26;
      float c2Left = c1Right + 0.11 + h1 * 0.10;
      float c2Right = min(0.79, c2Left + 0.36 + (1.0 - h2) * 0.24);

      float c1Mid = (c1Left + c1Right) * 0.5;
      float c1HW = max(0.10, (c1Right - c1Left) * 0.5);
      float dC1 = uiRoundBox(vec2(q.x - c1Mid, q.y - yc), vec2(c1HW, halfLH * 0.78), 0.024);

      float c2Mid = (c2Left + c2Right) * 0.5;
      float c2HW = max(0.08, (c2Right - c2Left) * 0.5);
      float dC2 = uiRoundBox(vec2(q.x - c2Mid, q.y - yc), vec2(c2HW, halfLH * 0.78), 0.024);

      float dClip = min(dC1, dC2);
      float cFill = fillw(dClip, 0.12);
      float cRim = stroke(dClip, 0.018);
      clipMask = max(clipMask, cFill);
      clipEdgeMask = max(clipEdgeMask, cRim);

      // Inner waveform / automation trace inside each clip.
      float waveY = yc + sin(q.x * (18.0 + fi * 4.5) + fi * 2.1) * halfLH * 0.28;
      float wLine = (1.0 - smoothstep(0.004, 0.020, abs(q.y - waveY))) * cFill;
      clipWaveMask = max(clipWaveMask, wLine);
    }
  }

  // ---- Colour composition using c0 (primary), c1 (secondary), c2 (accent)
  // In flat themes step the wake cleanly so the brightened afterglow behind the playhead pops unmistakably!
  float wakeAmt = clamp(laneWakeBoost * (0.68 + 0.42 * glowAmt), 0.0, 1.0);
  float flatWakeStep = smoothstep(0.28, 0.46, wakeAmt);
  float wakeFactor = mix(wakeAmt, flatWakeStep, S * 0.65);

  // Resting lane trays in secondary (c1), clearly brightening toward primary/accent in the playhead's wake.
  vec3 trayCol = mix(c1, mix(c0, c2, 0.38), clamp(wakeFactor * 0.72, 0.0, 0.80));
  // Clip blocks in primary (c0), surging vividly to bright accent (c2) behind the passing playhead!
  vec3 clipCol = mix(c0, c2, clamp(0.14 + wakeFactor * 0.84, 0.0, 0.96));
  clipCol = mix(clipCol, c2, clamp(clipWaveMask * 0.55 + clipEdgeMask * 0.42, 0.0, 0.90));

  // Ruler bar: secondary strip with bright accent ticks and passing wake highlight.
  vec3 rulerCol = mix(c1, c2, clamp(tickMask * 0.88 + inRuler * clamp(wakeActive * 0.48, 0.0, 0.65), 0.0, 0.95));

  vec3 col = mix(c1 * 0.76, trayCol, laneTrayMask);
  col = mix(col, rulerCol, inRuler);
  col = mix(col, clipCol, clipMask);
  float frameRim = stroke(dDeck, 0.024);
  col = mix(col, mix(c0, c2, 0.55), frameRim * 0.72);

  vec3 inkedCol = inked(col, dDeck);
  float softHalo = (1.0 - S) * EDGE * 0.26 * glowAmt * halo(max(dDeck, 0.0), 0.08);
  float finalAlpha = mix(max(deckMask * 0.88, softHalo), deckMask, S);
  vec3 finalRgb = mix(col, inkedCol, S);

  return vec4(finalRgb, clamp(finalAlpha, 0.0, 1.0));
}
`,
});

/**
 * Vertical playhead hairline needle, bold chevron scrubber cap, lane crossing pips & vertical glow column.
 * c0 = hot hairline needle (core / primary), c1 = scrubber cap & inner core glow (primary), c2 = outer glow & crossing pips (accent).
 */
export const timelinePlayhead = defineShape({
  name: 'timeline-playhead',
  about:
    'A vertical playhead hairline needle with a bold top chevron scrubber cap, lane-crossing ticks, and a luminous glow column.',
  params: {
    /** Thickness multiplier for the vertical hairline needle. */
    width: 1,
    /** Luminous glow halo strength around the needle. */
    glow: 1,
    /** Number of lanes for drawing subtle intersection ticks along the needle. */
    lanes: 4,
    /** Opening/closing scale envelope 0..1. */
    open: 1,
    /** 1 for flat/opaque styles (fx.look.solid > 0), 0 for soft styles. */
    solid: 0,
  },
  thin: 'width',
  glsl: `
float phBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

// Iconic downward-pointing pentagon/chevron playhead scrubber handle perched on the top ruler.
float phCap(vec2 p, float w, float h) {
  vec2 q = vec2(abs(p.x), p.y);
  float dTop = q.y - h;
  float dSide = q.x - w;
  float dSlope = dot(q - vec2(w, -h * 0.12), normalize(vec2(h * 0.90, -w)));
  return max(max(dTop, dSide), dSlope);
}

vec4 shape(vec2 uv) {
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.02) return vec4(0.0);

  float S = clamp(p_solid, 0.0, 1.0);
  float wMul = clamp(p_width, 0.35, 2.4);
  float gMul = clamp(p_glow, 0.2, 2.0);
  float nLanes = clamp(floor(p_lanes + 0.5), 3.0, 6.0);

  // Needle spans cleanly from y = -0.62 up to y = +0.58 inside [-1, 1], leaving generous halo headroom on every border.
  float halfLen = 0.60 * open;
  float needleHalfW = (S > 0.5 ? 0.042 : 0.030) * wMul;
  float dNeedle = phBox(vec2(uv.x, uv.y + 0.02), vec2(needleHalfW, halfLen));

  // Bold chevron scrubber handle cap sitting proud on the top ruler bar (top stays inside uv.y <= 0.72).
  float capW = (0.165 + 0.044 * wMul) * open;
  float capH = 0.105 * open;
  float capY = 0.60 * open;
  float dCap = phCap(vec2(uv.x, uv.y - capY), capW, capH);

  // Crisp anchor pip at the foot of the needle.
  float dFoot = phBox(vec2(uv.x, uv.y + 0.61 * open), vec2(0.075 * wMul * open, 0.028 * open));

  float dMain = min(min(dNeedle, dCap), dFoot);
  float bodyFill = fillw(dMain, 0.16);

  // Glowing intersection pips where the hairline slices across each track lane centre.
  float pipGlow = 0.0;
  float lanesTop = 0.37 * open;
  float lanesBot = -0.57 * open;
  float pitch = (lanesTop - lanesBot) / nLanes;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < nLanes) {
      float yc = lanesTop - (fi + 0.5) * pitch;
      float dPip = length(vec2(uv.x * 1.45, uv.y - yc)) - (0.056 + 0.018 * wMul) * open;
      pipGlow = max(pipGlow, fillw(dPip, 0.14));
    }
  }

  // Soft outer quad-border feather so luminous halo never clips against any edge of the quad.
  float edgeGuard = (1.0 - smoothstep(0.68, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.72, 0.96, abs(uv.y)));

  // Luminous vertical glow column in soft themes; crisp solid accent flank sleeve in flat themes.
  float glowSpread = (0.13 + 0.16 * gMul) * (0.7 + 0.3 * wMul);
  float softHalo = (1.0 - S) * EDGE * clamp(0.58 + 0.44 * gMul, 0.2, 1.0) * halo(max(dNeedle, 0.0), glowSpread) * edgeGuard;
  float capHalo = (1.0 - S) * EDGE * 0.78 * gMul * halo(max(dCap, 0.0), 0.16) * edgeGuard;

  float dSleeve = phBox(vec2(uv.x, uv.y + 0.02), vec2(needleHalfW + (0.032 + 0.048 * gMul) * open, halfLen * 0.96));
  float flatSleeve = S * fillw(dSleeve, 0.16);

  float capFill = fillw(dCap, 0.14);
  vec3 coreCol = mix(c1, c0, 0.78);
  vec3 bodyCol = mix(coreCol, c1, capFill * 0.55);
  bodyCol = mix(bodyCol, c2, pipGlow * 0.55);

  vec3 softRgb = mix(c2, bodyCol, clamp(bodyFill * 1.15, 0.0, 1.0));
  float softAlpha = max(bodyFill, max(softHalo, capHalo));

  vec3 flatRgb = mix(c2, bodyCol, bodyFill);
  flatRgb = inked(flatRgb, min(dMain, dSleeve));
  float flatAlpha = max(bodyFill, flatSleeve);

  vec3 finalRgb = mix(softRgb, flatRgb, S);
  float finalAlpha = mix(softAlpha, flatAlpha, S) * smoothstep(0.02, 0.12, open);
  return vec4(finalRgb, clamp(finalAlpha, 0.0, 1.0));
}
`,
});

/**
 * Keyframe diamond markers arranged along the timeline lanes that flare brightly as the playhead passes over them.
 * c0 = illuminated keyframe diamond fill (primary), c1 = resting keyframe diamond tint (secondary), c2 = passing flare & hot diamond core (accent).
 */
export const timelineKeyframes = defineShape({
  name: 'timeline-keyframes',
  about:
    'A crisp set of keyframe diamond markers sitting along the timeline lanes that brighten and flare as the gliding playhead passes them.',
  params: {
    /** Number of lanes (3..6). */
    lanes: 4,
    /** Playhead sweeps per period (1..4). */
    sweeps: 2,
    /** Wake persistence length in uv.x units. */
    wake: 0.42,
    /** Flare glow strength. */
    glow: 1,
    /** Opening/closing envelope 0..1. */
    open: 1,
    /** 1 for flat/opaque styles (fx.look.solid > 0), 0 for soft styles. */
    solid: 0,
    /** 1 for reduced-motion calm diamonds, 0 for sweeping flares. */
    calm: 0,
  },
  thin: '',
  glsl: `
float kfDiamond(vec2 p, float r) {
  vec2 q = abs(p);
  return (q.x + q.y) * 0.7071068 - r;
}

vec4 shape(vec2 uv) {
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.02) return vec4(0.0);

  float S = clamp(p_solid, 0.0, 1.0);
  float motion = 1.0 - clamp(p_calm, 0.0, 1.0);
  float nLanes = clamp(floor(p_lanes + 0.5), 3.0, 6.0);
  float sweeps = max(1.0, floor(p_sweeps + 0.5));
  float wakeLen = clamp(p_wake, 0.14, 0.98);
  float glowAmt = clamp(p_glow, 0.2, 2.0);

  float prog = motion > 0.5 ? fract(U * sweeps + 0.28) : 0.52;
  float headX = mix(-0.84, 0.84, prog);

  float lanesTop = 0.50;
  float lanesBot = -0.76;
  float pitch = (lanesTop - lanesBot) / nLanes;

  float minD = 10.0;
  float litMax = 0.0;
  float haloMax = 0.0;

  // 6 bold keyframe diamonds distributed across the lanes (loop <= 6 steps).
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float laneIdx = mod(fi, nLanes);
    float kx = mix(-0.66, 0.68, fi / 5.0);
    float ky = lanesTop - (laneIdx + 0.5) * pitch;

    float behind = headX - kx;
    float lit = behind >= 0.0
      ? exp(-behind / max(wakeLen * 0.88, 0.08))
      : exp(behind * 14.0) * 0.55;
    lit = clamp(lit * (0.68 + 0.38 * glowAmt), 0.0, 1.0);

    float rad = (S > 0.5 ? 0.072 : 0.062) * (1.0 + 0.45 * lit) * open;
    // Aspect-correct x so diamonds stay crisp & symmetrical across wide timeline decks.
    vec2 dp = vec2((uv.x - kx) * 1.85, uv.y - ky);
    float d = kfDiamond(dp, rad);
    minD = min(minD, d);

    float nearNode = (1.0 - smoothstep(0.0, 0.20, d));
    litMax = max(litMax, lit * nearNode);
    haloMax = max(haloMax, (1.0 - S) * EDGE * (0.40 + 0.65 * lit) * glowAmt * halo(max(d, 0.0), 0.11));
  }

  float body = fillw(minD, 0.14);
  vec3 col = mix(c1, c0, 0.42 + 0.58 * litMax);
  col = mix(col, c2, clamp(litMax * 0.88, 0.0, 0.96));

  vec3 flatCol = inked(col, minD);
  vec3 finalRgb = mix(mix(c2, col, clamp(body * 1.1, 0.0, 1.0)), flatCol, S);
  float finalAlpha = mix(max(body, haloMax), body, S) * smoothstep(0.02, 0.12, open);

  return vec4(finalRgb, clamp(finalAlpha, 0.0, 1.0));
}
`,
});
