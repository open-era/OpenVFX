// Screen-space splatter shapes for screen.splatter: ragged organic blots, oozing drips, flung droplets and glossy wet
// highlights stuck on the camera lens. Shared placement helpers keep all four parts locked together as each splat
// lands in succession, holds, slides down with gravity and fades out cleanly.
import { defineShape } from '../core/define.ts';

/**
 * Shared placement, timing and ragged blot SDF helpers used by all four splatter layers so blots, drips, droplets and
 * gloss stay aligned at every moment, aspect ratio and seed.
 */
const SPLAT_SHARED = `
float sminPoly(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 0.0001), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

/** Per-splat deterministic seed vector in 0..1. */
vec4 splatRand(float idx, float scatter) {
  float s = fract(PLAY * 0.73 + scatter * 0.41);
  float a = hash21(vec2(idx * 3.17 + 1.3, s * 37.0 + 0.7));
  float b = hash21(vec2(idx * 7.41 + 2.9, s * 53.0 + 4.1));
  float c = hash21(vec2(idx * 11.13 + 5.7, s * 71.0 + 9.3));
  float d = hash21(vec2(idx * 17.29 + 8.1, s * 89.0 + 2.5));
  return vec4(a, b, c, d);
}

/** Screen-unit scale multiplier: follows play scale and part size via UNIT while staying sensible across aspect ratios. */
float splatUnitScale(float units) {
  float uScale = UNIT > 0.0 ? UNIT * units : 1.0;
  return clamp(uScale, 0.35, 2.4);
}

/** Per-splat base radius: deliberate size hierarchy (hero splats + medium + compact) for natural composition. */
float splatBaseR(float idx, vec4 rnd, float sizeParam, float uScale) {
  float tier = mix(0.155, 0.275, fract(rnd.w * 0.72 + mod(idx, 3.0) * 0.33));
  return tier * sizeParam * uScale;
}

/**
 * Timing state for splat idx:
 * x = presence (0 before landing, fades out cleanly near end)
 * y = pop scale (snappy slap-on-glass overshoot, or gentle settle in reduced motion)
 * z = slide progress (0 during hold, smoothly creeps downward afterward)
 * w = age since landing in seconds
 */
vec4 splatClock(float idx, float stagger, float holdDur, float dur, float slideAmt, float calm) {
  float tLand = idx * stagger;
  float age = T - tLand;
  float hit = step(0.0, age);
  float aPos = max(age, 0.0);
  float popT = clamp(aPos / mix(0.065, 0.22, calm), 0.0, 1.0);
  float pop = mix(0.32 + 0.68 * (1.0 - pow(1.0 - popT, 3.0)) + 0.09 * sin(popT * 3.1415926) * (1.0 - calm), 0.86 + 0.14 * popT, calm);
  float appear = mix(smoothstep(0.0, 0.025, aPos), smoothstep(0.0, 0.24, aPos), calm) * hit;
  float slideT = max(0.0, aPos - holdDur);
  float slide = slideAmt * (slideT * slideT) / (slideT + 0.42) * mix(1.0, 0.18, calm);
  float fadeStart = min(dur * 0.58, tLand + holdDur + 0.26);
  float fadeEnd = max(fadeStart + 0.22, dur * 0.94);
  float outFade = 1.0 - smoothstep(fadeStart, fadeEnd, T);
  return vec4(appear * outFade, pop, slide, aPos);
}

/** Splat centre in screen uv (-1..1) near the edges, biased slightly upward so low splats have room to slide down. */
vec2 splatPos(float idx, float count, float edgeDist, float slide, float grav, float wind, vec4 rnd, float scatter) {
  float baseAng = fract(PLAY + scatter * 0.37) * 6.2831853 + 0.48;
  float sector = 6.2831853 / max(count, 1.0);
  float ang = baseAng + idx * sector + (rnd.x - 0.5) * sector * 0.44;
  vec2 dir = vec2(cos(ang), sin(ang));
  float boxPush = 1.0 / max(max(abs(dir.x), abs(dir.y)), 0.001);
  float ring = mix(edgeDist * 0.76, edgeDist, rnd.y);
  vec2 pos = dir * mix(1.0, boxPush, 0.52) * ring;
  pos.y = clamp(pos.y + 0.08, -0.68, 0.86);
  pos.x = clamp(pos.x, -0.86, 0.86);
  pos.y -= slide * grav;
  pos.x += slide * wind;
  return pos;
}

/** Signed distance to one ragged organic blot in local round coordinates q (radius ~ baseR). */
float blotSdf(vec2 q, float baseR, float ragged, float slide, vec4 rnd) {
  vec2 stretched = vec2(q.x, q.y / (1.0 + slide * 0.85));
  vec2 p = rot2(rnd.z * 6.2831853) * stretched;
  float r = length(p);
  float ang = atan(p.y, p.x);
  float ph1 = rnd.x * 6.2831853;
  float ph2 = rnd.y * 6.2831853;
  float ph3 = rnd.z * 6.2831853;
  float ph4 = rnd.w * 6.2831853;
  // Irregular liquid body harmonics plus longer tapered splash fingers radiating outward.
  float waves = sin(ang * 3.0 + ph1) * 0.16 + sin(ang * 5.0 - ph2) * 0.12 + sin(ang * 7.0 + ph3) * 0.08;
  float f1 = pow(max(0.0, sin(ang * 4.0 + ph4)), 3.0) * 0.36;
  float f2 = pow(max(0.0, sin(ang * 6.0 - ph1 * 1.3)), 4.0) * 0.30;
  float f3 = pow(max(0.0, sin(ang * 8.0 + ph2 * 1.7)), 5.0) * 0.22;
  float nPert = (vnoise(p * (4.2 / max(baseR, 0.06)) + vec2(rnd.x * 9.0, rnd.y * 9.0)) - 0.5) * 0.24;
  // Fade angular lobe modulation cleanly to zero near the blot centre so fwidth(d) never spikes across the origin.
  float angMask = smoothstep(0.0, baseR * 0.35, r);
  float rad = baseR * (0.78 + angMask * ragged * (waves + f1 + f2 + f3 + nPert));
  float dMain = r - rad;
  // Two fused asymmetric peripheral globs plus one elongated splash arm for authentic liquid splatter silhouette.
  float a1 = ph1 + 0.85;
  float a2 = ph2 + 3.25;
  float a3 = ph3 + 5.1;
  vec2 cA = vec2(cos(a1), sin(a1)) * baseR * (0.62 + 0.22 * ragged);
  vec2 cB = vec2(cos(a2), sin(a2)) * baseR * (0.56 + 0.20 * ragged);
  vec2 armDir = vec2(cos(a3), sin(a3));
  float along = clamp(dot(p, armDir), 0.0, baseR * (0.95 + 0.42 * ragged));
  float armW = baseR * mix(0.24, 0.09, along / max(baseR * (0.95 + 0.42 * ragged), 0.01));
  float dArm = length(p - armDir * along) - armW;
  float dA = length(p - cA) - baseR * (0.34 + 0.09 * rnd.w);
  float dB = length(p - cB) - baseR * (0.28 + 0.08 * rnd.x);
  return sminPoly(sminPoly(sminPoly(dMain, dA, baseR * 0.24), dB, baseR * 0.20), dArm, baseR * 0.16);
}
`;

/**
 * Main ragged splat blots landing around the screen edges.
 * c0 = primary (main liquid body), c1 = secondary (pooled thick inner/lower shading), c2 = accent (wet edge rim catch).
 */
export const splatterBlots = defineShape({
  name: 'splatter-blots',
  about: 'Three to six ragged liquid splat blots that land near the screen edges in succession, hold, slowly slide down and fade out.',
  params: {
    count: 5, size: 1, edge: 0.78, ragged: 0.75, slide: 0.28, stagger: 0.055, hold: 0.5, dur: 2,
    grav: 1, wind: 0, calm: 0, units: 4.32, scatter: 0.5,
  },
  glsl: `${SPLAT_SHARED}
vec4 shape(vec2 uv) {
  float uScale = splatUnitScale(p_units);
  float covBest = 0.0;
  vec3 colOut = c0;
  for (int i = 0; i < 6; i++) {
    float idx = float(i);
    float on = step(idx, p_count - 0.5);
    vec4 rnd = splatRand(idx, p_scatter);
    vec4 clk = splatClock(idx, p_stagger, p_hold, p_dur, p_slide, p_calm);
    float vis = on * clk.x;
    vec2 pos = splatPos(idx, p_count, p_edge, clk.z, p_grav, p_wind, rnd, p_scatter);
    vec2 q = (uv - pos) * vec2(ASPECT, 1.0);
    float baseR = splatBaseR(idx, rnd, p_size, uScale) * clk.y;
    float d = blotSdf(q, baseR, p_ragged, clk.z, rnd);
    float cov = fillw(d, 0.12) * vis;
    // Pooled liquid depth: smooth dome blend avoids any radial crease at the blot centre while pooling secondary in the lower belly.
    float edgeDepth = clamp(-d / max(baseR * 0.48, 0.02), 0.0, 1.0);
    float centerDome = clamp(1.0 - length(q) / max(baseR * 1.15, 0.02), 0.0, 1.0);
    float depth = mix(edgeDepth, centerDome, 0.62);
    float belly = (1.0 - smoothstep(-0.50, 0.34, q.y / max(baseR, 0.02)));
    float mottle = vnoise(q * (4.8 / max(baseR, 0.06)) + vec2(rnd.z * 11.0, rnd.w * 7.0));
    float poolMix = clamp(0.18 + 0.48 * belly + 0.24 * smoothstep(0.30, 0.85, depth) + 0.14 * (mottle - 0.5), 0.0, 1.0);
    vec3 bodyCol = mix(c0, c1, poolMix);
    // Wet inner-rim catchlight in c2 (accent) along the upper-left curve, placed inside toon's ink outline so it reads cleanly in every theme.
    float rim = (1.0 - smoothstep(0.14, 0.56, edgeDepth)) * smoothstep(-0.18, 0.72, (q.y - q.x * 0.45) / max(baseR, 0.02));
    bodyCol = mix(bodyCol, c2, rim * 0.62);
    bodyCol = inked(bodyCol, d);
    float pick = step(covBest, cov) * step(0.004, cov);
    colOut = mix(colOut, bodyCol, pick);
    covBest = max(covBest, cov);
  }
  return vec4(colOut, covBest);
}`,
});

/**
 * Viscous drips oozing down from beneath the lower belly of each splat blot during the hold and slide.
 * Drawn beneath splatterBlots so each rivulet emerges cleanly from the blot edge with no interior outline seam.
 * c0 = secondary (thick pooled trail), c1 = primary (swollen drop tip), c2 = accent (rim tint).
 */
export const splatterDrips = defineShape({
  name: 'splatter-drips',
  about: 'Viscous liquid drips that ooze downward from the landed screen splats with a rounded bulb at each tip.',
  params: {
    count: 5, size: 1, edge: 0.78, ragged: 0.75, drip: 0.34, slide: 0.28, stagger: 0.055, hold: 0.5, dur: 2,
    grav: 1, wind: 0, calm: 0, units: 4.32, scatter: 0.5,
  },
  glsl: `${SPLAT_SHARED}
float dripSdf(vec2 q, vec2 start, float len, float rad, float dirY) {
  vec2 rel = q - start;
  float along = clamp(-rel.y * dirY, 0.0, len);
  float t = along / max(len, 0.001);
  // Broad root neck tapering cleanly down to a swollen gravity-pulled bulb at the bottom tip.
  float w = rad * mix(1.25, 0.48, smoothstep(0.0, 0.65, t));
  float dStem = length(vec2(rel.x, rel.y + along * dirY)) - w;
  float dBulb = length(rel - vec2(0.0, -len * dirY)) - rad * 1.24;
  return sminPoly(dStem, dBulb, rad * 0.72);
}

vec4 shape(vec2 uv) {
  float uScale = splatUnitScale(p_units);
  float gravSign = p_grav < 0.0 ? -1.0 : 1.0;
  float gravMag = clamp(abs(p_grav), 0.15, 2.0);
  float covBest = 0.0;
  vec3 colOut = c0;
  for (int i = 0; i < 6; i++) {
    float idx = float(i);
    float on = step(idx, p_count - 0.5) * step(0.005, p_drip);
    vec4 rnd = splatRand(idx, p_scatter);
    vec4 clk = splatClock(idx, p_stagger, p_hold, p_dur, p_slide, p_calm);
    float oozeT = clamp((clk.w - 0.1) / 1.15, 0.0, 1.0);
    float ooze = 1.0 - pow(1.0 - oozeT, 2.0);
    float vis = on * clk.x * smoothstep(0.0, 0.12, oozeT);
    vec2 pos = splatPos(idx, p_count, p_edge, clk.z, p_grav, p_wind, rnd, p_scatter);
    vec2 q = (uv - pos) * vec2(ASPECT, 1.0);
    float baseR = splatBaseR(idx, rnd, p_size, uScale) * clk.y;
    float x1 = (rnd.x - 0.5) * baseR * 0.72;
    float x2 = (rnd.y - 0.5) * baseR * 0.96;
    float len1 = p_drip * (0.62 + 0.48 * rnd.z) * uScale * ooze * gravMag;
    float len2 = p_drip * (0.34 + 0.36 * rnd.w) * uScale * ooze * gravMag;
    float rad1 = max(PIXEL * 1.1, (0.025 + 0.011 * rnd.x) * p_size * uScale);
    float rad2 = max(PIXEL * 0.9, (0.018 + 0.008 * rnd.y) * p_size * uScale);
    vec2 s1 = vec2(x1, -baseR * 0.45 * gravSign);
    vec2 s2 = vec2(x2, -baseR * 0.38 * gravSign);
    float d1 = dripSdf(q, s1, len1, rad1, gravSign);
    float d2 = dripSdf(q, s2, len2, rad2, gravSign);
    float d = min(d1, d2);
    // Trim the buried stem inside the blot silhouette so semi-transparent fades never show a double-alpha stripe.
    float dBlot = blotSdf(q, baseR, p_ragged, clk.z, rnd);
    float outsideBlot = smoothstep(-0.018, 0.008, dBlot);
    float cov = fillw(d, 0.08) * outsideBlot * vis;
    float tip1 = smoothstep(0.45, 1.0, -(q.y - s1.y) * gravSign / max(len1, 0.01));
    vec3 dripCol = mix(c0, c1, clamp(tip1 * 0.55, 0.0, 1.0));
    dripCol = inked(dripCol, d * 1.8);
    float pick = step(covBest, cov) * step(0.004, cov);
    colOut = mix(colOut, dripCol, pick);
    covBest = max(covBest, cov);
  }
  return vec4(colOut, covBest);
}`,
});

/**
 * Flung satellite droplets and radial splash flecks scattered around each blot.
 * c0 = accent (outer bright flung flecks), c1 = primary (larger inner droplets), c2 = secondary (shading).
 */
export const splatterDroplets = defineShape({
  name: 'splatter-droplets',
  about: 'Flung satellite droplets and tiny spatter dots radiating outward around each screen splat.',
  params: {
    count: 5, droplets: 5, size: 1, edge: 0.78, ragged: 0.75, slide: 0.28, stagger: 0.055, hold: 0.5,
    dur: 2, grav: 1, wind: 0, calm: 0, units: 4.32, scatter: 0.5,
  },
  glsl: `${SPLAT_SHARED}
vec4 shape(vec2 uv) {
  float uScale = splatUnitScale(p_units);
  float covBest = 0.0;
  vec3 colOut = c0;
  for (int i = 0; i < 6; i++) {
    float idx = float(i);
    float splatOn = step(idx, p_count - 0.5) * step(0.5, p_droplets);
    vec4 rnd = splatRand(idx, p_scatter);
    vec4 clk = splatClock(idx, p_stagger, p_hold, p_dur, p_slide, p_calm);
    vec2 pos = splatPos(idx, p_count, p_edge, clk.z * 0.62, p_grav, p_wind, rnd, p_scatter);
    vec2 q = (uv - pos) * vec2(ASPECT, 1.0);
    float baseR = splatBaseR(idx, rnd, p_size, uScale);
    float fling = mix(0.42 + 0.58 * (1.0 - pow(1.0 - clamp(clk.w / 0.085, 0.0, 1.0), 3.0)), 1.0, p_calm);
    for (int j = 0; j < 6; j++) {
      float jdx = float(j);
      float dropOn = splatOn * step(jdx, p_droplets - 0.5);
      float h1 = hash21(vec2(idx * 13.7 + jdx * 5.3, fract(PLAY + p_scatter) * 41.0 + 1.1));
      float h2 = hash21(vec2(idx * 9.1 + jdx * 11.9, fract(PLAY + p_scatter) * 67.0 + 3.7));
      float ang = (jdx + h1 * 0.78) * (6.2831853 / max(p_droplets, 1.0)) + rnd.x * 6.2831853;
      vec2 radial = vec2(cos(ang), sin(ang));
      vec2 tang = vec2(-radial.y, radial.x);
      float dist = baseR * (1.02 + (0.42 + 0.55 * p_ragged) * (0.32 + 0.82 * h2)) * fling;
      vec2 dp = q - radial * dist;
      float elong = 1.0 + 0.52 * h2;
      vec2 local = vec2(dot(dp, radial) / elong, dot(dp, tang));
      float dr = max(PIXEL * 0.85, (0.021 + 0.030 * (1.0 - h2 * 0.60)) * p_size * uScale * clk.y);
      float d = length(local) - dr;
      float cov = fillw(d, 0.06) * dropOn * clk.x;
      float isAccent = step(0.32, fract(jdx * 0.62 + 0.12));
      vec3 dCol = mix(c1, c0, isAccent);
      dCol = mix(dCol, c2, smoothstep(0.0, -dr, d) * 0.18);
      dCol = inked(dCol, d * 3.0);
      float pick = step(covBest, cov) * step(0.004, cov);
      colOut = mix(colOut, dCol, pick);
      covBest = max(covBest, cov);
    }
  }
  return vec4(colOut, covBest);
}`,
});

/**
 * Glossy wet specular crescents and catchlight beads contouring the upper domes of each splat blot.
 * c0 = accent (vivid glossy rim sheen), c1 = core (bright wet catchlight), c2 = primary.
 */
export const splatterGloss = defineShape({
  name: 'splatter-gloss',
  about: 'Glossy wet specular highlights and catchlight crescents sitting on the domes of each screen splat.',
  params: {
    count: 5, size: 1, edge: 0.78, ragged: 0.75, slide: 0.28, stagger: 0.055, hold: 0.5, dur: 2,
    grav: 1, wind: 0, calm: 0, units: 4.32, scatter: 0.5,
  },
  glsl: `${SPLAT_SHARED}
vec4 shape(vec2 uv) {
  float uScale = splatUnitScale(p_units);
  float covBest = 0.0;
  vec3 colOut = c0;
  for (int i = 0; i < 6; i++) {
    float idx = float(i);
    float on = step(idx, p_count - 0.5);
    vec4 rnd = splatRand(idx, p_scatter);
    vec4 clk = splatClock(idx, p_stagger, p_hold, p_dur, p_slide, p_calm);
    float vis = on * clk.x;
    vec2 pos = splatPos(idx, p_count, p_edge, clk.z, p_grav, p_wind, rnd, p_scatter);
    vec2 q = (uv - pos) * vec2(ASPECT, 1.0);
    float baseR = splatBaseR(idx, rnd, p_size, uScale) * clk.y;
    float dBlot = blotSdf(q, baseR, p_ragged, clk.z, rnd);
    float inside = fillw(dBlot + baseR * 0.1, 0.09);
    // Sleek upper-left specular crescent hugging the liquid dome + crisp catchlight bead.
    vec2 gCenter = vec2(-baseR * 0.14, baseR * 0.19);
    float dOuter = length((q - gCenter) * vec2(0.80, 1.06)) - baseR * 0.47;
    float dCut = length((q - gCenter - vec2(baseR * 0.15, -baseR * 0.15)) * vec2(0.84, 1.02)) - baseR * 0.43;
    float dCrescent = max(dOuter, -dCut);
    vec2 beadPos = vec2(baseR * 0.23, baseR * 0.29);
    float beadR = max(PIXEL * 0.9, baseR * 0.125);
    float dBead = length(q - beadPos) - beadR;
    float dGloss = min(dCrescent, dBead);
    float cov = fillw(dGloss, 0.07) * inside * vis * 0.90;
    float isBead = step(dBead, dCrescent);
    vec3 gCol = mix(c0, mix(c0, c1, 0.32), isBead);
    float pick = step(covBest, cov) * step(0.004, cov);
    colOut = mix(colOut, gCol, pick);
    covBest = max(covBest, cov);
  }
  return vec4(colOut, covBest);
}`,
});
