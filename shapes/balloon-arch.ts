// Bouncing balloon doorway arch shapes: doorway frame with weighted stands, plump bouncing party balloons
// arranged along the doorway arch, and glossy curved latex highlights locked to each balloon.
// Only the initial elastic pop-in reads elapsed time T; all steady bouncing uses integer cycles of U so the
// sustained loop closes seamlessly.
import { defineShape } from '../core/define.ts';

const SHARED_PARAMS = {
  /** Batch index (0..2): each draw evaluates up to 8 balloons to stay within the 8-step loop cap. */
  batch: 0,
  /** Total balloons along the doorway arch (10..24). */
  count: 16,
  /** Half-width of the doorway arch spine in quad UV units. */
  halfW: 0.48,
  /** Floor Y of the doorway threshold in quad UV units. */
  baseY: -0.7,
  /** Height of the straight left/right columns from baseY to the arch springline in quad UV units. */
  colH: 0.62,
  /** Vertical radius of the semicircular arch crown in quad UV units. */
  crownH: 0.48,
  /** Base balloon radius in quad UV units. */
  radius: 0.135,
  /** Bounce excursion amplitude in quad UV units. */
  bounce: 0.12,
  /** Integer bounce cycles per loop period (1..4). */
  cycles: 2,
  /** Horizontal wind push in quad UV units from Styling.wind. */
  wind: 0,
  /** Signed gravity multiplier from Styling.gravity. */
  grav: 1,
  /** Seconds for the opening elastic pop-in; 0 skips opening. */
  opening: 0.28,
  /** Close multiplier animated over release (1 open, >1 pop swell, 0 closed). */
  close: 1,
  /** 1 in flat themes (solid cel shading and ink outlines), 0 in soft themes. */
  solid: 0,
};

const ARCH_BALLOON_GLSL = `
struct ArchBalloon {
  vec2 pos;
  float rad;
  float tilt;
  float sx;
  float sy;
  float env;
  float used;
  float id;
};

// Map normalized distance s in [0, 1] along the doorway arch to spine position and outward normal.
void archSpine(float s, float halfW, float baseY, float colH, float crownH, float rad, out vec2 pt, out vec2 nrm) {
  float footY = baseY + rad * 0.72;
  float colSpan = max(colH - rad * 0.72, 0.05);
  float arcSpan = 1.5707963 * (halfW + crownH);
  float total = colSpan * 2.0 + arcSpan;
  float d = s * total;

  if (d < colSpan) {
    float t = d / colSpan;
    pt = vec2(-halfW, footY + t * colSpan);
    nrm = vec2(-1.0, 0.0);
  } else if (d <= colSpan + arcSpan) {
    float t = (d - colSpan) / max(arcSpan, 1e-4);
    float ang = 3.14159265 * (1.0 - t);
    pt = vec2(cos(ang) * halfW, baseY + colH + sin(ang) * crownH);
    nrm = normalize(vec2(cos(ang) * crownH, sin(ang) * halfW));
  } else {
    float t = (d - colSpan - arcSpan) / colSpan;
    pt = vec2(halfW, baseY + colH - t * colSpan);
    nrm = vec2(1.0, 0.0);
  }
}

ArchBalloon archBalloonPose(
  int idx, float batch, float count, float halfW, float baseY, float colH, float crownH,
  float radius, float bounce, float cycles, float wind, float grav, float opening, float closeMul, float solid
) {
  ArchBalloon b;
  float id = batch * 8.0 + float(idx);
  b.id = id;
  b.used = step(id, count - 0.5);

  float play = fract(PLAY);
  float h0 = hash21(vec2(mod(id, 32.0) * 0.73 + 0.19, play * 11.3 + 0.29));
  float h1 = fract(h0 * 19.73 + 0.41);
  float h2 = fract(h0 * 41.29 + 0.67);

  float s = (id + 0.5) / max(count, 1.0);
  // 0 near anchored base stands, 1 at the bouncy crown of the doorway arch.
  float archFactor = sin(s * 3.14159265);
  float crownLift = 0.2 + 0.8 * archFactor;

  vec2 spine;
  vec2 nrm;
  archSpine(s, halfW, baseY, colH, crownH, radius, spine, nrm);

  // Organic alternating garland stagger along the arch normal so balloons nestle like a real arch.
  float side = mod(id, 2.0) < 0.5 ? -1.0 : 1.0;
  float stagger = side * radius * (0.28 + 0.14 * h0);
  vec2 pos = spine + nrm * stagger;

  // Periodic elastic bounce: abs(sin(PI * N * U + phase)) completes N seamless bounces per loop.
  float cyc = max(1.0, floor(cycles + 0.5));
  float wavePhase = -archFactor * 0.65 + play * 6.2831853;
  float rawHop = abs(sin(3.14159265 * cyc * U + wavePhase));
  float hop = pow(rawHop, 0.68);
  float indiv = sin(6.2831853 * cyc * U + s * 6.2831853 + h1 * 6.2831853);

  // Gravity shifts vertical spring buoyancy; wind sways the upper arch smoothly sideways.
  float gravScale = 0.62 + 0.38 * clamp(grav, -1.0, 2.0);
  // Pronounced elastic dip at bounce trough and buoyant lift at bounce apex.
  float bounceY = (hop - 0.36) * bounce * (0.3 + 0.85 * archFactor) * gravScale + indiv * bounce * 0.16 * crownLift;
  // When the arch compresses downward at the bounce trough, the columns bow clearly outward.
  float squashPhase = 1.0 - hop;
  float bowX = sign(pos.x + 1e-4) * bounce * 0.52 * squashPhase * (0.28 + 0.72 * sin(archFactor * 3.14159265));
  float windX = wind * archFactor * archFactor;

  pos += vec2(bowX + windX, bounceY) + nrm * (indiv * bounce * 0.1 * crownLift);

  // Expressive rubbery squash at the bottom of the bounce and buoyant stretch on the rebound.
  float sq = clamp(bounce * 1.65, 0.0, 0.28) * (0.35 + 0.65 * archFactor) * (0.56 - hop);
  b.sx = 1.0 + sq;
  b.sy = 1.0 / max(b.sx, 0.62);

  // Opening pop-in sequentially from the floor stands up to the crown.
  float openScale = 1.0;
  if (opening > 0.001) {
    float delay = archFactor * opening * 0.34;
    float o = clamp((T - delay) / max(opening * 0.66, 0.02), 0.0, 1.0);
    float om = o - 1.0;
    float back = 1.0 + 2.70158 * om * om * om + 1.70158 * om * om;
    openScale = clamp(back * step(delay, T), 0.0, 1.24);
  }

  float closeScale = max(closeMul, 0.0);
  float totalScale = openScale * closeScale;
  b.rad = radius * (0.9 + 0.22 * h1) * totalScale;
  b.env = b.used * mix(clamp(totalScale, 0.0, 1.0), step(0.06, totalScale), solid);

  // Tilt gently outward from the arch spine plus playful bounce wobble.
  float spineTilt = -atan(nrm.x, max(nrm.y, 0.15)) * 0.32;
  float wobbleTilt = indiv * clamp(bounce * 1.5, 0.0, 0.3) + wind * 0.35 * archFactor;
  b.tilt = clamp(spineTilt + wobbleTilt, -0.62, 0.62);

  // Keep every balloon safely inside the quad margin even at high bounce or wind.
  float margin = max(0.25, 0.93 - radius * 1.25);
  vec2 clamped = clamp(pos, vec2(-margin), vec2(margin));
  b.pos = mix(pos, clamped, smoothstep(margin * 0.85, margin * 1.12, max(abs(pos.x), abs(pos.y))));
  return b;
}

// Plump balloon silhouette with rounded crown, gentle lower taper and tied knot at the base.
float sdArchBalloon(vec2 q, float r, float sx, float sy) {
  vec2 p = vec2(q.x / max(r * sx, 1e-4), q.y / max(r * sy, 1e-4));
  float taper = 1.0 - 0.14 * clamp(-p.y, 0.0, 1.15);
  float dBody = length(vec2(p.x / max(taper, 0.6), p.y / 1.1)) - 0.96;
  vec2 kp = vec2(abs(p.x), p.y + 1.1);
  float kW = 0.07 + 0.11 * clamp(-kp.y / 0.12 + 0.5, 0.0, 1.0);
  float dKnot = max(abs(kp.y) - 0.125, kp.x - kW);
  dKnot = min(dKnot, max(abs(kp.y - 0.11) - 0.14, kp.x - 0.085));
  return min(dBody, dKnot) * r * min(sx, sy);
}
`;

export const balloonArchFrame = defineShape({
  name: 'balloon-arch-frame',
  about: 'Doorway jamb frame, arched lintel, floor threshold and weighted arch stands anchoring the balloon columns.',
  params: {
    halfW: 0.48,
    baseY: -0.7,
    colH: 0.62,
    crownH: 0.48,
    radius: 0.135,
    opening: 0.28,
    close: 1,
    solid: 0,
  },
  glsl: `
float sdBox2(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float border = 1.0 - smoothstep(0.92, 0.99, max(abs(uv.x), abs(uv.y)));

  float openScale = 1.0;
  if (p_opening > 0.001) {
    float o = clamp(T / max(p_opening * 0.65, 0.02), 0.0, 1.0);
    openScale = 1.0 - (1.0 - o) * (1.0 - o) * (1.0 - o);
  }
  float scale = openScale * clamp(p_close, 0.0, 1.2);
  if (scale <= 0.06) {
    return vec4(c0, 0.0);
  }

  // Thin the doorway frame and sink the stands smoothly in place (no miniature arch shrinking inside balloons).
  vec2 p = uv;
  float innerW = max(p_halfW - p_radius * 0.78, 0.14);
  float jambThick = max(p_radius * 0.28, px * 1.6) * scale;
  float springY = p_baseY + p_colH;
  float innerCrownH = max(p_crownH - p_radius * 0.78, 0.12);

  // Left and right doorway jamb posts.
  float colMidY = p_baseY + p_colH * 0.5;
  float dLeft = sdBox2(p - vec2(-innerW - jambThick * 0.5, colMidY), vec2(jambThick * 0.5, p_colH * 0.5));
  float dRight = sdBox2(p - vec2(innerW + jambThick * 0.5, colMidY), vec2(jambThick * 0.5, p_colH * 0.5));

  // Arched doorway lintel connecting the two jambs overhead.
  vec2 ap = p - vec2(0.0, springY);
  float ellR = length(vec2(ap.x / max(innerW + jambThick * 0.5, 0.05), ap.y / max(innerCrownH + jambThick * 0.5, 0.05)));
  float avgR = 0.5 * (innerW + innerCrownH) + jambThick * 0.5;
  float dArcRing = abs(ellR - 1.0) * avgR - jambThick * 0.5;
  float dArch = max(dArcRing, -ap.y);

  // Floor threshold bar across the doorway opening.
  float threshH = max(p_radius * 0.16, px * 1.2) * scale;
  float dThresh = sdBox2(p - vec2(0.0, p_baseY + threshH * 0.5), vec2((p_halfW + p_radius * 0.78) * scale, threshH * 0.5));

  // Weighted cylindrical arch stands at the left and right feet of the balloon columns.
  float standW = p_radius * 0.86 * scale;
  float standH = p_radius * 0.38 * scale;
  float dStandL = sdBox2(p - vec2(-p_halfW, p_baseY + standH * 0.5), vec2(standW * 0.5, standH * 0.5)) - standH * 0.2;
  float dStandR = sdBox2(p - vec2(p_halfW, p_baseY + standH * 0.5), vec2(standW * 0.5, standH * 0.5)) - standH * 0.2;
  float dStands = min(dStandL, dStandR);

  float dFrame = min(min(dLeft, dRight), min(dArch, dThresh));
  float dAll = min(dFrame, dStands);

  // Decorative accent stripe on the weighted stands and crisp primary/secondary bevel on the doorway trim.
  float isStand = step(dStands, dFrame + 0.002);
  float stripe = step(abs(p.y - (p_baseY + standH * 0.55)), standH * 0.2);
  vec3 frameCol = mix(c0, c1, smoothstep(-jambThick * 0.45, jambThick * 0.3, -dFrame));
  vec3 standCol = mix(c1, c2, stripe);
  vec3 col = mix(frameCol, standCol, isStand);

  if (p_solid >= 0.5) {
    float a = fillw(dAll, 0.22) * step(px * 0.6, jambThick) * step(0.05, border);
    vec3 inkedCol = inked(col, dAll * max(1.0, 0.12 / max(jambThick, 0.015)));
    return vec4(inkedCol, a);
  }

  float body = fillw(dAll, 0.22) * clamp(scale, 0.0, 1.0);
  float glowA = EDGE * 0.26 * halo(max(dAll, 0.0), jambThick * 1.4 + 0.012) * clamp(scale, 0.0, 1.0);
  return vec4(col, max(body, glowA) * border);
}`,
});

export const balloonArchBodies = defineShape({
  name: 'balloon-arch-bodies',
  about: 'A batch of up to 8 bouncing, squashing-and-stretching party balloons arranged along a doorway arch.',
  params: {
    ...SHARED_PARAMS,
    /** Outer glow strength in soft themes. */
    bloom: 0.32,
  },
  glsl: `${ARCH_BALLOON_GLSL}
vec4 archOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 col = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(col, a);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float border = 1.0 - smoothstep(0.92, 0.99, max(abs(uv.x), abs(uv.y)));
  vec4 acc = vec4(c0 * 0.0, 0.0);

  for (int i = 0; i < 8; i++) {
    ArchBalloon b = archBalloonPose(
      i, p_batch, p_count, p_halfW, p_baseY, p_colH, p_crownH,
      p_radius, p_bounce, p_cycles, p_wind, p_grav, p_opening, p_close, p_solid
    );
    float show = b.used * step(max(px * 1.05, PIXEL * 0.8), b.rad) * step(0.005, b.env);

    // Cycle evenly across primary (c0), secondary (c1) and accent (c2) around the doorway arch.
    float slot = mod(b.id, 3.0);
    vec3 baseCol = slot < 0.5 ? c0 : (slot < 1.5 ? c1 : c2);

    vec2 q = rot2(-b.tilt) * (uv - b.pos);
    float radSafe = max(b.rad, 0.005);
    float d = sdArchBalloon(q, radSafe, b.sx, b.sy);
    vec2 p = vec2(q.x / (radSafe * b.sx), q.y / (radSafe * b.sy));

    if (p_solid >= 0.5) {
      float body = fillw(d, 0.24) * show;
      float lit = step(-0.2, dot(p, normalize(vec2(-0.56, 0.7))));
      vec3 shaded = mix(baseCol * 0.76, baseCol, lit);
      vec3 col = inked(shaded, d * max(1.0, 0.13 / max(radSafe, 0.01)));
      acc = archOver(vec4(col, body), acc);
    } else {
      float body = fillw(d, 0.26) * b.env * show;
      float glowA = EDGE * p_bloom * 0.38 * halo(max(d, 0.0), radSafe * 0.4 + 0.014) * b.env * show;
      float a = max(body, glowA);
      float lightD = length(p - vec2(-0.32, 0.38));
      float shade = clamp(1.08 - 0.36 * lightD, 0.65, 1.13);
      float rimBounce = smoothstep(0.6, 0.98, length(p)) * (1.0 - smoothstep(-0.7, 0.2, p.y)) * 0.15;
      vec3 col = baseCol * (shade + rimBounce);
      acc = archOver(vec4(col, a), acc);
    }
  }

  float finalA = p_solid >= 0.5 ? acc.a * step(0.05, border) : acc.a * border;
  return vec4(acc.rgb, finalA);
}`,
});

export const balloonArchHighlights = defineShape({
  name: 'balloon-arch-highlights',
  about: 'Glossy curved latex highlights riding on the upper-left cheek of each bouncing arch balloon.',
  params: {
    ...SHARED_PARAMS,
    /** Highlight size and brilliance (0 for none). */
    strength: 1,
  },
  glsl: `${ARCH_BALLOON_GLSL}
vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float border = 1.0 - smoothstep(0.92, 0.99, max(abs(uv.x), abs(uv.y)));
  float hiOn = step(0.01, p_strength);
  float accA = 0.0;
  float accHot = 0.0;

  for (int i = 0; i < 8; i++) {
    ArchBalloon b = archBalloonPose(
      i, p_batch, p_count, p_halfW, p_baseY, p_colH, p_crownH,
      p_radius, p_bounce, p_cycles, p_wind, p_grav, p_opening, p_close, p_solid
    );
    float show = b.used * hiOn * step(max(px * 1.05, PIXEL * 0.8), b.rad) * step(0.005, b.env);

    vec2 q = rot2(-b.tilt) * (uv - b.pos);
    float radSafe = max(b.rad, 0.005);
    float dBody = sdArchBalloon(q, radSafe, b.sx, b.sy);
    vec2 p = vec2(q.x / (radSafe * b.sx), q.y / (radSafe * b.sy));

    float sc = clamp(0.72 + 0.36 * p_strength, 0.38, 1.42);
    vec2 lp = vec2(p.x, p.y / 1.1);
    float rP = length(lp);
    float ang = atan(lp.y, lp.x + 1e-6);
    float dAng = abs(atan(sin(ang - 2.22), cos(ang - 2.22)));
    float arcHalf = 0.38 * sc;
    float radialD = abs(rP - 0.62) - 0.115 * sc;
    float arcD = max(radialD, (dAng - arcHalf) * 0.62);
    float dotD = length(lp - vec2(-0.5, -0.05)) - 0.095 * sc;
    float dHi = min(arcD, dotD) * radSafe * min(b.sx, b.sy);

    if (p_solid >= 0.5) {
      float bodyMask = fillw(dBody, 0.24) * show;
      float hiMask = (PIXEL > 0.0 ? step(dHi, 0.0) : fillw(dHi, 0.12)) * show * bodyMask;
      accA = mix(accA, hiMask, bodyMask);
    } else {
      float bodyMask = fillw(dBody, 0.26) * b.env * show;
      float hiCore = fillw(dHi, 0.14);
      float hiSoft = EDGE * 0.46 * halo(max(dHi, 0.0), radSafe * 0.2 + 0.01);
      float hiA = max(hiCore, hiSoft) * bodyMask * clamp(0.76 + 0.2 * p_strength, 0.0, 0.98);
      accA = mix(accA, hiA, bodyMask);
      accHot = mix(accHot, hiCore * bodyMask, bodyMask);
    }
  }

  if (p_solid >= 0.5) {
    return vec4(mix(c0, c1, 0.18), accA * step(0.05, border));
  }
  vec3 col = mix(c1, c0, clamp(0.68 + 0.32 * accHot, 0.0, 1.0));
  return vec4(col, clamp(accA, 0.0, 1.0) * border);
}`,
});
