// Shapes for shadow.dark-bird-trails: a bold flapping bird silhouette seen from a 3/4 flight angle.
import { defineShape } from '../core/define.ts';

/**
 * A bold flying bird (raven/crow silhouette) moving toward +x with broad cambered flapping wings,
 * streamlined torso, distinct head and tapered beak, fanned forked tail, splayed primary wingtip feathers,
 * and a perspective-offset far wing so the two-wing flight silhouette reads unmistakably at every frame and size.
 * c0 is the deep body and wing shadow, c1 is the outer wing plumage sheen, c2 is the leading-edge rim and eye glint.
 */
export const flyingBird = defineShape({
  name: 'flying-bird',
  about: 'A bold flapping flying bird silhouette moving toward +x with broad arched wings, tapered beak and fanned tail.',
  params: { open: 1, flap: 0, spread: 1, tilt: 0 },
  thin: '',
  glsl: `float dbSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

float dbSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float dbWing(vec2 p, vec2 sh, vec2 wr, vec2 tp, float w0, float w1, float w2, float px) {
  vec2 pa1 = p - sh;
  vec2 ba1 = wr - sh;
  float h1 = clamp(dot(pa1, ba1) / max(dot(ba1, ba1), 1e-5), 0.0, 1.0);
  float dIn = length(pa1 - ba1 * h1) - max(mix(w0, w1, h1), px);

  vec2 pa2 = p - wr;
  vec2 ba2 = tp - wr;
  float h2 = clamp(dot(pa2, ba2) / max(dot(ba2, ba2), 1e-5), 0.0, 1.0);
  float dOut = length(pa2 - ba2 * h2) - max(mix(w1, w2, h2), px);

  return dbSmin(dIn, dOut, 0.08);
}

vec4 shape(vec2 uv) {
  if (p_open <= 0.02) return vec4(0.0);
  // Keep generous margin inside the quad so splayed wingtips and soft halo never clip the quad border.
  float sc = max(p_open, 0.02) * 0.72;
  vec2 p = uv / sc;
  float px = max(PIXEL / max(sc, 0.25), 0.006);
  float sp = clamp(p_spread, 0.65, 1.35);
  float fl = clamp(p_flap, -1.0, 1.0);
  float tl = clamp(p_tilt, -1.0, 1.0);

  // Bold aerodynamic fuselage, neck, rounded head and unmistakable forward beak along +x.
  vec2 chest = vec2(0.18, 0.01);
  vec2 rump = vec2(-0.26, -0.04);
  vec2 paB = p - rump;
  vec2 baB = chest - rump;
  float hB = clamp(dot(paB, baB) / max(dot(baB, baB), 1e-5), 0.0, 1.0);
  float dTorso = length(paB - baB * hB) - max(mix(0.078, 0.145, sin(hB * 2.45)), px);
  float dHead = length(p - vec2(0.35, 0.055)) - max(0.088, px);

  vec2 bkA = vec2(0.41, 0.055);
  vec2 bkB = vec2(0.66, 0.012);
  vec2 paK = p - bkA;
  vec2 baK = bkB - bkA;
  float hK = clamp(dot(paK, baK) / max(dot(baK, baK), 1e-5), 0.0, 1.0);
  float dBeak = length(paK - baK * hK) - max(mix(0.048, 0.009, hK), px * 0.9);

  // Broad wedge-shaped raven tail fanning back along -x.
  vec2 tRoot = vec2(-0.22, -0.04);
  vec2 tUp = vec2(-0.68, 0.09);
  vec2 tDn = vec2(-0.66, -0.17);
  float tU = clamp((-p.x - 0.22) / 0.45, 0.0, 1.0);
  float dT1 = dbSeg(p, tRoot, tUp) - max(mix(0.072, 0.026, tU), px);
  float dT2 = dbSeg(p, tRoot, tDn) - max(mix(0.072, 0.026, tU), px);
  float dTail = dbSmin(dT1, dT2, 0.055);

  float dBody = dbSmin(dTorso, dHead, 0.045);
  dBody = dbSmin(dBody, dBeak, 0.018);
  dBody = dbSmin(dBody, dTail, 0.05);

  // Near wing: wide arched gull-wing sweep from high upstroke (+y) to bold downstroke (-y).
  vec2 nSh = vec2(0.06, 0.02);
  float wrY = (0.34 * fl + 0.16 * (1.0 - abs(fl))) * sp;
  float tpY = (0.76 * fl + 0.12) * sp;
  vec2 nWr = vec2(0.16 + 0.05 * fl, wrY);
  vec2 nTp = vec2(-0.34 + 0.08 * abs(fl), tpY);
  float dNear = dbWing(p, nSh, nWr, nTp, 0.155, 0.125, 0.042, px);

  // Three crisp splayed primary pinion feathers fanning from the outer near wing.
  float dPin = 10.0;
  vec2 wingDir = normalize(nTp - nWr);
  vec2 wingNrm = vec2(-wingDir.y, wingDir.x);
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    vec2 fRoot = mix(nWr, nTp, 0.50 + 0.20 * fi);
    vec2 fTip = fRoot + wingDir * (0.24 - 0.03 * fi) * sp + wingNrm * ((fi - 1.0) * 0.095 - 0.07 * sign(fl + 0.01)) * sp;
    vec2 paF = p - fRoot;
    vec2 baF = fTip - fRoot;
    float hF = clamp(dot(paF, baF) / max(dot(baF, baF), 1e-5), 0.0, 1.0);
    float dF = length(paF - baF * hF) - max(mix(0.036, 0.012, hF), px * 0.95);
    dPin = min(dPin, dF);
  }
  dNear = dbSmin(dNear, dPin, 0.028);

  // Far wing: lifted above/ahead in 3/4 perspective so both wings form an unmistakable flying-bird V/M shape.
  float flFar = clamp(fl * 0.65 + 0.42 + 0.10 * tl, -0.55, 1.0);
  vec2 fSh = vec2(0.10, 0.06);
  vec2 fWr = vec2(0.24 + 0.04 * flFar, (0.28 + 0.22 * flFar) * sp);
  vec2 fTp = vec2(-0.16 + 0.06 * flFar, (0.38 + 0.44 * flFar) * sp);
  float dFar = dbWing(p, fSh, fWr, fTp, 0.125, 0.098, 0.032, px);

  float dFront = dbSmin(dBody, dNear, 0.045);
  float d = dbSmin(dFront, dFar, 0.032);

  float softMix = smoothstep(0.18, 0.45, EDGE);
  float edgeFade = 1.0 - smoothstep(0.84, 0.96, max(abs(uv.x), abs(uv.y)));

  float bodyCov = fill(d);
  float softHalo = softMix * halo(max(d, 0.0), 0.16) * 0.48;
  float alpha = max(bodyCov, softHalo * edgeFade) * edgeFade;
  if (alpha <= 0.001) return vec4(0.0);

  // Rich dark bird silhouette (c0) with sleek wing-feather sheen (c1) and crisp leading-edge rim + eye (c2).
  float isFront = (1.0 - smoothstep(-0.025, 0.025, dFront - dFar));
  float vane = 0.5 + 0.5 * sin(p.x * 20.0 - p.y * 14.0);
  float lead = smoothstep(-0.22, 0.28, p.x) * (0.4 + 0.6 * isFront);
  float rim = smoothstep(-0.085, -0.010, dFront) * smoothstep(-0.14, 0.30, p.x);

  vec3 farCol = mix(c0, c1, 0.14);
  vec3 frontCol = mix(c0, c1, clamp(0.12 + 0.28 * lead + 0.14 * vane, 0.0, 0.54));
  vec3 birdRgb = mix(farCol, frontCol, isFront);
  birdRgb = mix(birdRgb, c2, clamp(rim * 0.58, 0.0, 0.64));

  // Bright eye glint so head direction reads clearly against any backdrop.
  float eye = fillw(length(p - vec2(0.365, 0.072)) - max(0.026, px * 1.1), 0.09);
  birdRgb = mix(birdRgb, c2, eye * 0.92);

  vec3 inkedRgb = inked(birdRgb, d);
  vec3 haloRgb = mix(c1, c2, 0.48);
  float solidShare = clamp(bodyCov / max(alpha, 0.0001), 0.0, 1.0);
  vec3 outRgb = mix(haloRgb, inkedRgb, solidShare);
  return vec4(outRgb, alpha);
}`,
});
