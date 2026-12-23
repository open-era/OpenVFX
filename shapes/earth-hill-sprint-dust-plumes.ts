// Hill Sprint Dust Plumes shapes: a sloped pale marl embankment with a trainer stamp impression,
// a striped uphill training marker cone, an impact marl puff ring, and a loose rising 5-lobe dust
// column that bends uphill and thins out before reaching the first cone.
import { defineShape } from '../core/define.ts';

/**
 * A sloped dry marl embankment climbing from bottom-left (the runner's start foot) up to the right,
 * with a crisp pale chalk crust along the top ridge, subtle strata bands, and a fresh heel-stamp dip.
 */
export const marlSlopeRamp = defineShape({
  name: 'marl-slope-ramp',
  about:
    'A sloped pale marl training bank: c0 marl earth body, c1 pale sunlit chalk top crust, ' +
    'c2 bright stamp-lip rim highlight.',
  params: {
    /** Slope angle in radians (0.08..0.44), tilting the hill upward to the right. */
    tilt: 0.24,
    /** Stamp compression intensity 0..1 (deepens the trainer footprint hollow at impact). */
    stamp: 1,
    /** Open/close scale 0..1. */
    open: 1,
    /** 1 for flat/opaque themes, 0 for soft shaded themes. */
    solid: 0,
  },
  thin: 'open',
  glsl: `
vec4 msrOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.002) return vec4(0.0);

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float sc = mix(0.22, 1.0, open);
  float spanX = 0.84 * sc;
  float slopeY = (uv.x * tan(clamp(p_tilt, 0.05, 0.55))) * 1.08;

  // Trainer stamp depression near the left foot of the slope (x = -0.38 * sc).
  float stampX = -0.38 * sc;
  float dip = clamp(p_stamp, 0.0, 1.0) * 0.08 * sc * exp(-pow(abs((uv.x - stampX) / max(0.15 * sc, 0.04)), 2.0));
  float ridgeY = slopeY + 0.12 * sc - dip + 0.022 * sc * sin(uv.x * 11.0 + 0.5);
  float baseY = -0.56 * sc + 0.018 * sc * sin(uv.x * 6.0);

  float dTop = uv.y - ridgeY;
  float dBot = baseY - uv.y;
  float dSide = abs(uv.x) - spanX;
  // Softly rounded embankment silhouette well inside [-0.84, 0.84].
  float dBank = max(max(dTop, dBot), dSide) - 0.03 * sc;

  float body = fill(dBank) * step(0.10, open);
  float insideMask = mix(1.0 - smoothstep(-0.01, 0.005, dBank), body, S);
  float quadFade = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));

  // Subtle horizontal marl strata inside the embankment.
  float depthBelow = clamp((ridgeY - uv.y) / max(0.65 * sc, 0.05), 0.0, 1.0);
  float strata = 0.5 + 0.5 * sin((uv.y - slopeY * 0.45) * 20.0);

  vec3 softBank = mix(c0, c0 * 0.64, depthBelow * 0.65 + (1.0 - strata) * 0.16);
  vec3 flatBank = mix(c0, c0 * 0.74, step(0.45, depthBelow));
  vec4 col = vec4(mix(softBank, flatBank, S), body * quadFade);

  // Pale sunlit chalk-marl surface crust hugging the upper slope ridge in c1 (primary).
  float crustH = max(0.10 * sc, max(1.0 * px, 1.2 * PIXEL * S));
  float dCrust = max(abs(dTop + crustH * 0.5) - crustH * 0.52, dSide);
  float crustA = fillw(dCrust, 0.10) * insideMask;
  col = msrOver(vec4(c1, crustA * mix(0.88, 1.0, S) * quadFade), col);

  // Crisp bright highlight lip right around the runner's heel-stamp depression in c2 (core).
  float dStampLip = abs(length(vec2((uv.x - stampX) / max(0.17 * sc, 0.04), (uv.y - ridgeY) / max(0.055 * sc, 0.02))) - 1.0) * 0.04 * sc;
  float lipA = max(fillw(dStampLip, 0.08), (1.0 - S) * EDGE * 0.65 * halo(max(dStampLip, 0.0), 0.07)) * clamp(p_stamp, 0.0, 1.0) * open;
  col = msrOver(vec4(c2, clamp(lipA, 0.0, 1.0) * quadFade), col);

  float inkD = dBank * max(1.0, 0.06 / max(0.08 * sc, 1e-4));
  return vec4(inked(col.rgb, inkD), clamp(col.a, 0.0, 1.0));
}`,
});

/**
 * Iconic uphill athletic training cone with square rubber base, tapered body, and crisp reflective
 * white mid-band, giving unmistakable scale and visual landmark for the bending dust plume.
 */
export const sprintMarkerCone = defineShape({
  name: 'sprint-marker-cone',
  about:
    'An uphill sprint training cone: c0 bright marker cone body, c1 crisp reflective stripe, ' +
    'c2 ground base shadow.',
  params: {
    /** Open/close scale 0..1. */
    open: 1,
    /** 1 for flat/opaque themes, 0 for soft shaded themes. */
    solid: 0,
  },
  thin: 'open',
  glsl: `
vec4 smcOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.002) return vec4(0.0);

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float sc = mix(0.22, 1.0, open);
  vec2 q = uv;

  // Flat rubber training-cone base pad sitting cleanly at y = -0.46 * sc.
  vec2 bBase = abs(q - vec2(0.0, -0.44 * sc)) - vec2(0.46 * sc, 0.095 * sc);
  float dBase = length(max(bBase, vec2(0.0))) + min(max(bBase.x, bBase.y), 0.0) - 0.03 * sc;

  // Tapered athletic cone frustum rising from y = -0.36 * sc up to y = +0.54 * sc.
  float hCone = 0.90 * sc;
  float ty = clamp((q.y + 0.36 * sc) / max(hCone, 0.05), 0.0, 1.0);
  float halfW = mix(0.32 * sc, 0.085 * sc, ty);
  float dBody = max(abs(q.x) - halfW, max(-0.36 * sc - q.y, q.y - 0.54 * sc)) - 0.02 * sc;

  float dCone = min(dBase, dBody);
  float body = fill(dCone) * step(0.10, open);
  float insideMask = mix(1.0 - smoothstep(-0.01, 0.005, dCone), body, S);
  float quadFade = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));

  // Subtle cylindrical 3D shading across the cone (lit from upper-left morning sun).
  float cylShade = smoothstep(-halfW, halfW, q.x);
  vec3 softCone = mix(c0, c0 * 0.70, cylShade * 0.58);
  vec3 flatCone = mix(c0, c0 * 0.76, step(0.55, cylShade));
  vec4 col = vec4(mix(softCone, flatCone, S), body * quadFade);

  // Deeper rubber base foot tint in c2 (secondary).
  float baseMask = fillw(dBase, 0.10) * insideMask;
  col = smcOver(vec4(mix(c0, c2, 0.52), baseMask * quadFade), col);

  // Crisp reflective mid-cone stripe in c1 (core) around ty = 0.48..0.68.
  float stripeH = max(0.11 * sc, max(1.0 * px, 1.2 * PIXEL * S));
  float dStripe = max(abs(q.y - 0.12 * sc) - stripeH, dBody);
  float stripeA = fillw(dStripe, 0.09) * insideMask;
  col = smcOver(vec4(c1, stripeA * quadFade), col);

  // Soft morning rim glow on the sunlit left side in soft themes.
  float rimHalo = (1.0 - S) * EDGE * 0.36 * halo(max(dCone, 0.0), 0.10) * open * quadFade;
  col = smcOver(col, vec4(c0, rimHalo));

  float inkD = dCone * max(1.0, 0.07 / max(0.09 * sc, 1e-4));
  return vec4(inked(col.rgb, inkD), clamp(col.a, 0.0, 1.0));
}`,
});

/**
 * Elliptical ground stamp impact puff ring radiating outward from the trainer's heel on the marl.
 */
export const marlStampRipple = defineShape({
  name: 'marl-stamp-ripple',
  about:
    'Elliptical chalk-marl stamp puff ring on the slope foot: c0 pale dust ring, c1 bright stamp core, ' +
    'c2 outer warm dust rim.',
  params: {
    /** Ring expansion 0..1. */
    radius: 0.65,
    /** Ring band thickness 0..0.35. */
    width: 0.14,
    /** 1 for flat/opaque themes, 0 for soft puffy rings. */
    solid: 0,
  },
  thin: 'width',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float w = p_width;
  if (w <= 0.003) return vec4(0.0);

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  // Perspective-squashed ellipse aligned along the slope foot.
  vec2 q = vec2(uv.x, uv.y * 2.1);
  float r = length(q);
  float bw = max(w, max(0.95 * px, 1.1 * PIXEL * S));
  float d = abs(r - p_radius) - bw * 0.5;

  float quadFade = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));
  float cut = step(mix(0.005, max(0.85 * px, 0.95 * PIXEL), S), w);
  float a = max(fillw(d, max(bw * 1.4, 0.08)), (1.0 - S) * EDGE * 0.65 * halo(max(d, 0.0), bw * 1.8)) * cut * quadFade;
  vec3 rgb = mix(c1, mix(c0, c2, 0.45), clamp(d / max(bw, 1e-4) + 0.5, 0.0, 1.0));
  return vec4(rgb, clamp(a, 0.0, 1.0));
}`,
});

/**
 * Loose rising 5-lobe marl dust column that lifts from the trainer stamp, bends gracefully uphill
 * toward the right, billows slightly as it climbs, and thins out cleanly before reaching the cone.
 */
export const marlDustPlume = defineShape({
  name: 'marl-dust-plume',
  about:
    'A loose rising column of marl dust bending uphill: c0 dust cloud body, c1 sunlit morning rim, ' +
    'c2 warm tinted dust shade.',
  params: {
    /** Rise progress 0..1: lifts the 5 lobes sequentially up and right along the uphill bend. */
    rise: 0.5,
    /** Uphill bend factor (0.35..1.75): curves the rising column toward the uphill training cone. */
    bend: 1,
    /** Dust tint warmth 0..1: shifts from pale chalk c0/c1 toward richer tinted marl c2. */
    tint: 0.55,
    /** Thin-out visibility 0..1: swells on lift, then thins and shrinks cleanly to 0. */
    thin: 1,
    /** 1 for flat/opaque cel cumulus clouds, 0 for soft billowing morning dust. */
    solid: 0,
  },
  thin: 'thin',
  glsl: `
float mdpSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float thin = clamp(p_thin, 0.0, 1.0);
  if (thin <= 0.004) return vec4(0.0);

  float rise = clamp(p_rise, 0.0, 1.0);
  float bend = clamp(p_bend, 0.25, 1.9);
  float tint = clamp(p_tint, 0.0, 1.0);

  // Five organically staggered billowing dust lobes rising from the stamp foot (-0.36, -0.50) and curling uphill (+x),
  // kept strictly inside [-0.74, +0.74] so the full rounded plume crown and halo never touch the quad border.
  float bShift = 0.22 * bend;
  vec2 p0 = vec2(-0.38 + 0.04 * rise,                  -0.48 + 0.08 * rise);
  vec2 p1 = vec2(-0.24 + 0.20 * bShift * rise,         -0.28 + 0.20 * rise);
  vec2 p2 = vec2(-0.30 + 0.44 * bShift * rise,         -0.06 + 0.30 * rise);
  vec2 p3 = vec2(-0.08 + 0.68 * bShift * rise,          0.12 + 0.36 * rise);
  vec2 p4 = vec2( 0.08 + 0.86 * bShift * rise,          0.22 + 0.34 * rise);

  // Bottom of the column clears first while the billowing uphill crown drifts and dissolves cleanly.
  float t0 = clamp(thin * 1.30 - 0.30 * rise, 0.0, 1.0);
  float t1 = clamp(thin * 1.22 - 0.18 * rise, 0.0, 1.0);
  float t2 = clamp(thin * 1.14 - 0.08 * rise, 0.0, 1.0);
  float t3 = thin;
  float t4 = clamp(thin * 1.06, 0.0, 1.0);

  float r0 = (0.18 + 0.05 * rise) * t0 * smoothstep(0.0, 0.14, rise);
  float r1 = (0.20 + 0.06 * rise) * t1 * smoothstep(0.04, 0.24, rise);
  float r2 = (0.19 + 0.07 * rise) * t2 * smoothstep(0.12, 0.40, rise);
  float r3 = (0.18 + 0.07 * rise) * t3 * smoothstep(0.22, 0.56, rise);
  float r4 = (0.15 + 0.06 * rise) * t4 * smoothstep(0.32, 0.70, rise);

  float d0 = length(uv - p0) - r0;
  float d1 = length(uv - p1) - r1;
  float d2 = length(uv - p2) - r2;
  float d3 = length(uv - p3) - r3;
  float d4 = length(uv - p4) - r4;

  // Balanced smooth-union creates scalloped billowing dust puffs instead of a smooth tube.
  float k = 0.13 * max(thin, 0.15);
  float d = mdpSmin(d0, d1, k);
  d = mdpSmin(d, d2, k);
  d = mdpSmin(d, d3, k);
  d = mdpSmin(d, d4, k);

  float quadFade = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));
  float body = fill(d) * step(0.08, thin);

  // Luminous pale morning sunlit top edge and warm tinted marl underside (bright and crisp in neon too!).
  float sunLit = smoothstep(-0.35, 0.42, uv.y - uv.x * 0.42);
  float edgeRim = smoothstep(-0.20, 0.02, d);

  vec3 baseDust = mix(c0, mix(c0, c2, 0.58), tint);
  vec3 litDust = mix(baseDust, c1, 0.55 + 0.35 * (1.0 - tint * 0.45));
  vec3 shadeDust = mix(baseDust, mix(c0, c2, 0.65) * 0.86, 0.40 + 0.30 * tint);

  vec3 softRgb = mix(shadeDust, litDust, clamp(sunLit * 0.72 + edgeRim * 0.34, 0.0, 1.0));
  vec3 flatRgb = mix(shadeDust, litDust, step(0.40, sunLit));

  float softA = max(body * (0.68 + 0.28 * thin), EDGE * 0.55 * halo(max(d, 0.0), 0.15) * thin);
  float flatA = body;

  float inkD = d * max(1.0, 0.08 / max(0.12 * thin, 1e-4));
  return vec4(inked(mix(softRgb, flatRgb, S), inkD), clamp(mix(softA, flatA, S) * quadFade, 0.0, 1.0));
}`,
});
