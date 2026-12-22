// Shapes for ui.thread-pool-spinners: a neat horizontal row of brass worker spinners turning in step
// across a chamfered tray rail, with glowing central hubs and a sweeping scheduler pulse bar.
import { defineShape } from '../core/define.ts';

const SHARED_ROW = {
  /** Number of worker spinners in the row (rounded to an integer). */
  count: 8,
  /** Center-to-center spacing between spinners in isotropic y-normalised units. */
  step: 1.24,
  /** Left-to-right reveal progress (0..1) used during intro and closing retraction. */
  reveal: 1,
  /** 1 while looping so U advances smoothly; 0 during intro so the hand-off at U = 0 is seamless. */
  active: 1,
};

// Shared isotropic row coordinates: p.y is -1..1, p.x is -ASPECT..+ASPECT, so every spinner circle is round.
const ROW_GLSL = `
struct RowSlot {
  vec2 p;
  float count;
  float idx;
  float cx;
  float halfSpan;
  float visible;
  vec2 q;
};

RowSlot rowSlot(vec2 uv) {
  RowSlot s;
  s.p = vec2(uv.x * ASPECT, uv.y);
  s.count = max(1.0, floor(p_count + 0.5));
  float span = (s.count - 1.0) * p_step;
  s.halfSpan = span * 0.5;
  float raw = (s.p.x + s.halfSpan) / max(p_step, 0.01);
  s.idx = clamp(floor(raw + 0.5), 0.0, s.count - 1.0);
  s.cx = -s.halfSpan + s.idx * p_step;
  float revCount = clamp(p_reveal, 0.0, 1.0) * s.count;
  // A spinner appears only once the rail has lengthened past its slot and disappears before the rail retracts over it.
  s.visible = smoothstep(s.idx + 0.30, s.idx + 0.78, revCount);
  s.q = s.p - vec2(s.cx, 0.09);
  return s;
}

float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}`;

/** Chamfered horizontal mounting tray with deep recessed socket wells behind each worker spinner. */
export const spinnerTrayRail = defineShape({
  name: 'spinner-tray-rail',
  about: 'A chamfered horizontal mounting rail with recessed circular socket wells for a row of worker spinners.',
  params: {
    ...SHARED_ROW,
    back: 0,
  },
  glsl: `${ROW_GLSL}

vec4 shape(vec2 uv) {
  RowSlot s = rowSlot(uv);
  float rev = clamp(p_reveal, 0.0, 1.0);
  if (rev <= 0.001) return vec4(0.0);

  // Rail lengthens left-to-right ahead of every visible spinner and retracts cleanly behind them on stop.
  float fullHalfW = s.halfSpan + 0.78;
  float leftX = -fullHalfW;
  float revSpan = max(0.0, rev * s.count - 0.25) * p_step;
  float rightX = clamp(-s.halfSpan + revSpan + 0.78, leftX + 1.15, fullHalfW);
  float railMid = 0.5 * (leftX + rightX);
  float railHalfW = max(0.50, 0.5 * (rightX - leftX));

  vec2 rp = s.p - vec2(railMid, -0.02);
  float dRail = sdRoundBox(rp, vec2(railHalfW, 0.82), 0.22);
  float body = fillw(dRail, 0.55);
  if (p_back > 0.01) {
    float shade = 1.0 - 0.30 * p_back;
    vec3 slab = c0 * (0.40 + 0.26 * (0.5 + 0.5 * clamp(rp.y / 0.82, -1.0, 1.0))) * shade;
    return vec4(inked(slab, dRail), (EDGE < 0.2 ? 1.0 : 0.95) * body);
  }

  // Deep recessed circular socket well behind each spinner slot, framed by a crisp c2 (accent) bezel ring.
  float rWell = length(s.q);
  float dWell = rWell - 0.58;
  float inWell = fillw(dWell, 0.40) * s.visible;
  float dWellRing = abs(rWell - 0.58) - (EDGE < 0.2 ? 0.052 : 0.042);
  float wellBevel = fillw(dWellRing, 0.30) * s.visible;

  // Inner metallic bezel trim along top and bottom of the mounting rail.
  float dTrim = abs(dRail + 0.068) - 0.028;
  float trim = fillw(dTrim, 0.30) * body;

  // End-cap brackets in c2 (accent) framing the left and right ends of the pool bar.
  float endDist = abs(abs(rp.x) - (railHalfW - 0.12));
  float endCap = fillw(max(endDist - 0.05, abs(rp.y) - 0.48), 0.25) * body;

  float yShade = 0.5 + 0.5 * clamp(rp.y / 0.82, -1.0, 1.0);
  vec3 railCol = c0 * (0.40 + 0.26 * yShade);
  vec3 wellCol = c0 * (0.18 + 0.12 * smoothstep(0.0, 0.58, rWell));
  vec3 col = mix(railCol, wellCol, inWell * 0.90);
  col = mix(col, mix(c0, c1, 0.62), trim * 0.72);
  col = mix(col, c2, wellBevel * 0.78);
  col = mix(col, c2, endCap * 0.88);

  float railAlpha = (EDGE < 0.2 ? 1.0 : 0.95) * body;
  float outerHalo = EDGE * 0.22 * halo(max(dRail, 0.0), 0.11)
    * (1.0 - smoothstep(0.88, 0.98, abs(uv.x)))
    * (1.0 - smoothstep(0.86, 0.98, abs(uv.y)));
  float a = max(railAlpha, outerHalo);
  vec3 finalCol = mix(c1, inked(col, dRail), clamp(railAlpha / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});

/** Neat row of circular rings of bold radial brass ticks turning together at a steady pace. */
export const workerTickSpinners = defineShape({
  name: 'worker-tick-spinners',
  about: 'A row of worker spinners, each a ring of radial brass ticks turning steadily with a bright leading head.',
  params: {
    ...SHARED_ROW,
    /** Full revolutions per loop period (rounded to an integer; 0 holds still). */
    spin: 1,
    /** Radial ticks around each spinner ring (rounded to an integer). */
    ticks: 8,
    /** Phase lag across the row from first to last worker (0..1 turns). */
    lag: 0.25,
  },
  glsl: `${ROW_GLSL}

vec4 shape(vec2 uv) {
  RowSlot s = rowSlot(uv);
  if (s.visible <= 0.01) return vec4(0.0);

  float spinTurns = floor(p_spin + 0.5);
  float slotLag = (s.idx / max(s.count, 1.0)) * p_lag;
  float rot = 6.2831853 * (U * p_active * spinTurns + slotLag);

  float ang = atan(s.q.y, s.q.x);
  float rel = ang + rot;
  float nTicks = max(4.0, floor(p_ticks + 0.5));
  float cellA = 6.2831853 / nTicks;
  float tickIdx = floor(rel / cellA + 0.5);
  float tickCenter = tickIdx * cellA;

  // Exact world angle of this nearest tick so we evaluate an exact rounded-capsule tick SDF.
  float worldA = tickCenter - rot;
  vec2 dir = vec2(cos(worldA), sin(worldA));
  vec2 perp = vec2(-dir.y, dir.x);
  float radial = dot(s.q, dir);
  float tang = abs(dot(s.q, perp));

  // Bold, crisp radial brass ticks filling r = 0.28..0.54 inside the recessed well.
  float halfThick = mix(0.056, 0.036, clamp((nTicks - 6.0) / 6.0, 0.0, 1.0)) + 0.42 * PIXEL;
  float tickMidR = 0.41;
  float tickHalfLen = 0.115;
  vec2 e = vec2(abs(radial - tickMidR) - tickHalfLen, tang - halfThick);
  float dTick = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - 0.012;

  // Brightness trail behind the leading tick (lead = 1 at leading tick, stepping smoothly down around the ring).
  float trailFrac = fract(tickCenter / 6.2831853);
  float lead = 1.0 - trailFrac;
  float headBoost = smoothstep(0.70, 0.99, lead);

  float tickCover = fillw(dTick, 0.28) * s.visible;
  float glowA = EDGE * (0.24 + 0.56 * lead * lead)
    * halo(max(dTick, 0.0), 0.065 + 0.045 * headBoost)
    * s.visible
    * (1.0 - smoothstep(0.86, 0.98, abs(uv.y)));
  float a = max(tickCover, glowA);

  // Brass c0 (primary) tick bodies, warming toward c2 (accent) behind the leader and blazing c1 (core) at the head.
  vec3 tickCol = mix(c0 * 0.58, c0, 0.42 + 0.58 * lead);
  tickCol = mix(tickCol, c2, smoothstep(0.45, 0.86, lead) * 0.38);
  tickCol = mix(tickCol, c1, headBoost * (EDGE < 0.2 ? 0.62 : 0.88));

  vec3 bloomCol = mix(c0, c2, 0.42);
  vec3 col = mix(bloomCol, tickCol, clamp(tickCover / max(a, 1e-4), 0.0, 1.0));
  return vec4(col, a);
}`,
});

/** Center axle hubs and glowing scheduler-beat status jewels inside each spinner ring. */
export const workerSpinnerHubs = defineShape({
  name: 'worker-spinner-hubs',
  about: 'The central axle hubs and pulsing active-worker status pips inside each spinner.',
  params: {
    ...SHARED_ROW,
    /** Width of the travelling beat wave across the row (0.12..0.7). */
    pulseW: 0.32,
  },
  glsl: `${ROW_GLSL}

vec4 shape(vec2 uv) {
  RowSlot s = rowSlot(uv);
  if (s.visible <= 0.01) return vec4(0.0);

  float r = length(s.q);
  // Travelling scheduler beat sweeping smoothly across all worker hubs once per loop.
  float slotPos = s.idx / max(s.count, 1.0);
  float diff = fract(U * p_active - slotPos + 0.5) - 0.5;
  float beat = exp(-((diff * diff) / max(p_pulseW * p_pulseW * 0.22, 0.004)));

  float hubR = 0.215 + 0.03 * beat;
  float dHub = r - hubR;
  float hubCover = fillw(dHub, 0.30) * s.visible;
  float dPip = r - (0.095 + 0.025 * beat);
  float pipCover = fillw(dPip, 0.22) * s.visible;

  // Vivid c0 (accent) hub jewel framed by a light c2 (secondary) rim and hot c1 (core) centre pip.
  float collarMask = smoothstep(hubR - 0.045, hubR, r);
  vec3 col = mix(c0 * (0.88 + 0.20 * beat), c2 * 0.82, collarMask * 0.24);
  col = mix(col, c1, pipCover * (0.35 + 0.48 * beat));

  float glowA = EDGE * (0.30 + 0.55 * beat) * halo(max(dHub, 0.0), 0.12) * s.visible;
  float a = max(hubCover, glowA);
  vec3 finalCol = mix(c0, col, clamp(hubCover / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});

/** Sleek horizontal scheduler pulse track along the bottom edge of the spinner row. */
export const poolSweepBar = defineShape({
  name: 'pool-sweep-bar',
  about: 'A bottom scheduler status trace carrying a bright pulse wave across the worker spinner row.',
  params: {
    ...SHARED_ROW,
    /** Width of the travelling scheduler highlight (0.12..0.7). */
    pulseW: 0.32,
  },
  glsl: `${ROW_GLSL}

vec4 shape(vec2 uv) {
  RowSlot s = rowSlot(uv);
  float rev = clamp(p_reveal, 0.0, 1.0);
  if (rev <= 0.001) return vec4(0.0);

  float fullHalfW = s.halfSpan + 0.58;
  float leftX = -fullHalfW;
  float revSpan = max(0.0, rev * s.count - 0.25) * p_step;
  float rightX = clamp(-s.halfSpan + revSpan + 0.58, leftX + 0.75, fullHalfW);
  float midX = 0.5 * (leftX + rightX);
  float halfW = max(0.32, 0.5 * (rightX - leftX));

  vec2 bp = s.p - vec2(midX, -0.63);
  float barH = (EDGE < 0.2 ? 0.11 : 0.084) + 0.45 * PIXEL;
  float dBar = sdRoundBox(bp, vec2(halfW, barH), barH * 0.85);
  float barCover = fillw(dBar, 0.28);

  // Periodic travelling scheduler wave sweeping from left to right every loop period.
  float normX = clamp((s.p.x - leftX) / max(fullHalfW * 2.0, 0.01), 0.0, 1.0);
  float diff = fract(U * p_active - normX + 0.5) - 0.5;
  float wave = exp(-((diff * diff) / max(p_pulseW * p_pulseW * 0.18, 0.003)));

  // Vivid c0 (accent) scheduler trace warmed by c2 (primary) at rest and blazing c1 (core) at the passing pulse crest.
  vec3 col = mix(mix(c0, c2, 0.30) * 0.72, c0, 0.50 + 0.50 * wave);
  col = mix(col, c1, smoothstep(0.62, 0.98, wave) * (EDGE < 0.2 ? 0.42 : 0.78));

  float glowA = EDGE * (0.24 + 0.66 * wave)
    * halo(max(dBar, 0.0), 0.09 + 0.05 * wave)
    * (1.0 - smoothstep(0.86, 0.98, abs(uv.x)))
    * (1.0 - smoothstep(0.86, 0.98, abs(uv.y)));
  float a = max(barCover, glowA);
  vec3 finalCol = mix(c0, col, clamp(barCover / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});
