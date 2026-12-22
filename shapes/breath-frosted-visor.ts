// Shapes for ice.breath-frosted-visor: feathery ice rime creeping inward from a helmet visor's rim, and the
// billowing exhaled breath plume that rises from the mouth to fog and freeze the glass (volume fallback).
import { defineShape } from '../core/define.ts';

/**
 * Feathery crystalline rime film creeping inward from the visor outline: jagged advancing frost front,
 * bright crystal spines and twinkling glints on the frozen band.
 * Contour matches the extrude solid in the effect: local x in -1..1, local y in -0.5..0.5.
 * c0 frost body, c1 hot crystal spines and advancing front, c2 deep shaded rime.
 */
export const visorRime = defineShape({
  name: 'visor-rime',
  about: 'Feathery ice rime creeping inward from a helmet visor rim with bright crystal spines and glints; c0 frost body, c1 spines, c2 deep rime.',
  params: {
    /** Growth of the rime band from the visor edge, 0 bare glass .. 1 fully crept in. */
    grow: 1,
    /** How far inward the rime creeps at full growth. */
    reach: 1,
    /** Jaggedness and feathering of the advancing frost front. */
    noise: 1,
    /** Brightness of the glassy front line, crystal spines and sparkling glints; 0 holds the rime matte. */
    glint: 1,
    /** Per-play fixed noise offset. */
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Local visor coordinates: x in -1..1, y in -0.5..0.5 (the quad is padded to x +-1.14, y +-0.64).
  float lx = uv.x * 1.14;
  float ly = uv.y * 0.64;
  float ax = abs(lx);
  float w = smoothstep(0.58, 1.0, ax);
  float topY = 0.50 - 0.10 * lx * lx - 0.14 * w;
  float botY = -0.50 + 0.14 * lx * lx + 0.26 * exp(-18.0 * lx * lx) + 0.14 * w;
  float dIn = min(min(topY - ly, ly - botY), (1.0 - ax) * 0.82);
  if (dIn < -0.05) return vec4(0.0);

  float grow = clamp(p_grow, 0.0, 1.0);
  float reach = clamp(p_reach, 0.05, 1.8);
  float en = clamp(p_noise, 0.2, 2.2);
  float gl = clamp(p_glint, 0.0, 2.0);
  float flatStep = step(EDGE, 0.2);

  vec2 seed = vec2(fract(p_phase * 17.3) * 6.0, fract(p_phase * 9.1) * 6.0);
  vec2 q = vec2(lx, ly);
  float wob = sin(6.2831853 * U);
  // Large branching lobes and fine crystalline feathers; both hold still over the loop apart from a gentle wobble.
  float n1 = fbm(q * 3.2 + seed + vec2(0.0, 0.22 * wob));
  float n2 = fbm(q * 8.1 - seed * 0.6 + vec2(1.9, -2.3));
  float ridge = 1.0 - abs(2.0 * n1 - 1.0);
  float fine = vnoise(q * 24.0 + seed * 2.0);

  // Width of the frozen band inward from the rim, carved into feathery fingers by ridged noise.
  float band = 0.016 + 0.175 * grow * reach;
  float jag = (ridge - 0.5) * 0.085 * en * (0.35 + 0.65 * grow) + (n2 - 0.5) * 0.08 * en * grow;
  float fingers = smoothstep(0.5, 0.92, ridge) * (0.05 + 0.14 * grow) * reach * grow;
  float front = band + jag + fingers;

  float bodySoft = smoothstep(front + 0.022, front - 0.022, dIn);
  float inGlass = mix(smoothstep(-0.025, 0.004, dIn), step(0.0, dIn), flatStep);
  float body = mix(bodySoft * inGlass, fillw(dIn - front, 0.3) * step(0.0, dIn), flatStep);

  // Bright advancing front line, luminous spine network and twinkling frost glints.
  float fl = (1.0 - smoothstep(0.0, 0.048, abs(dIn - front))) * step(0.0, dIn) * (0.3 + 0.7 * grow);
  float spines = smoothstep(0.58, 0.92, ridge) * body * (0.45 + 0.55 * n2);
  float spark = smoothstep(0.8, 0.96, vnoise(q * 46.0 + vec2(0.0, 0.3 * wob) + seed * 3.0)) * body * gl;
  float edgeGleam = (1.0 - smoothstep(0.0, 0.045, dIn)) * body * 0.5;

  float shade = clamp(smoothstep(0.01, 0.13, dIn) * 0.7 + (1.0 - n1) * 0.5, 0.0, 1.0);
  vec3 col = mix(c0, c2, shade * 0.8);
  col = mix(col, c1, clamp((fl * 0.9 + spines * 0.7 + spark * 0.95 + edgeGleam) * (0.35 + 0.65 * gl), 0.0, 1.0));

  float alphaSoft = body * (0.6 + 0.4 * smoothstep(0.0, 0.06, front - dIn)) * inGlass;
  float border = 1.0 - smoothstep(0.9, 0.985, max(abs(uv.x), abs(uv.y)));
  float alpha = mix(alphaSoft * border, body, flatStep);
  return vec4(inked(col, dIn - front), clamp(alpha, 0.0, 1.0));
}`,
});

/**
 * Billowing exhaled breath cloud rising from the mouth at the bottom centre across the lower visor rim,
 * fading into thin vapour at its crest. Used as the ordinary shape fallback of the breath volume layer.
 * c0 dense breath body, c1 lit rising wisps, c2 bright crest.
 */
export const breathPlume = defineShape({
  name: 'breath-plume',
  about: 'A billowing exhaled breath cloud rising from the mouth to the visor rim in rolling vapour lobes; c0 body, c1 lit wisps, c2 bright crest.',
  params: {
    /** Exhale strength 0..1 shaping the cloud size and density. */
    breath: 0.6,
    /** Fan width of the rising lobes. */
    spread: 1,
    /** Vertical reach of the rising steam. */
    rise: 1,
    /** Breathing cycles per layer period (rounded to a whole number so the loop closes). */
    cycles: 2,
    /** Per-play fixed noise offset. */
    phase: 0,
  },
  glsl: `float plumeBlob(vec2 q, vec2 c, vec2 r) {
  return (length((q - c) / r) - 1.0) * min(r.x, r.y);
}
float plumeJoin(float a, float b) {
  float h = max(0.1 - abs(a - b), 0.0);
  return min(a, b) - h * h / 0.4;
}
vec4 shape(vec2 uv) {
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float wide = clamp(p_spread, 0.55, 1.35);
  float raise = clamp(p_rise, 0.5, 1.5);
  float breath = clamp(p_breath, 0.0, 1.0);
  float t = 6.2831853 * (U + p_phase);

  // Rising column of rolling vapour lobes fanning outward above the mouth.
  vec2 q = uv;
  float d = 2.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float age = fract(U * cyc + fi / 5.0 + p_phase * 3.0);
    float env = smoothstep(0.0, 0.15, age) * (1.0 - smoothstep(0.66, 1.0, age));
    float px = ((fi - 2.0) / 2.0) * 0.25 * wide * (0.35 + 0.65 * age)
      + 0.07 * wide * sin(age * 6.2831853 + fi * 2.3 + p_phase * 6.28);
    float py = -0.72 + 1.34 * age * min(raise, 1.25);
    float rad = (0.14 + 0.2 * age) * (0.72 + 0.28 * sin(fi * 2.7 + 0.8)) * (0.62 + 0.38 * breath + 0.14 * env);
    vec2 rr = vec2(rad * 1.2 * wide, rad * (0.95 + 0.2 * raise));
    d = plumeJoin(d, plumeBlob(q, vec2(px, py), rr) + (1.0 - env) * 0.34);
  }
  // Mouth puff anchored where the breath leaves the lips.
  float dMouth = (length((q - vec2(0.0, -0.74)) / vec2(0.22 * wide, 0.15)) - 1.0) * 0.15;
  d = plumeJoin(d, dMouth + (1.0 - breath) * 0.12);

  // Drifting vapour turbulence and rolling folds.
  vec2 np = q * vec2(2.8, 2.3) + vec2(p_phase * 5.0, 2.1) + vec2(0.08 * wide * sin(t), 0.05 * cos(t));
  float n1 = fbm(np);
  float n2 = fbm(np * 2.1 + 3.7);
  d += 0.15 * (n1 - 0.5) + 0.06 * (n2 - 0.5);

  float crest = smoothstep(-0.7, 0.72, q.y);
  float frame = 1.0 - smoothstep(0.7, 0.95, max(abs(q.x), abs(q.y)));
  if (EDGE < 0.2) {
    vec3 col = mix(c0, c1, clamp(0.22 + 0.55 * crest + 0.25 * n1, 0.0, 1.0));
    col = mix(col, c2, clamp(0.45 * smoothstep(0.55, 0.88, n2) + 0.22 * crest, 0.0, 0.9));
    return vec4(inked(col, d), fillw(d, 0.3) * step(max(abs(q.x), abs(q.y)), 0.92));
  }
  float body = 1.0 - smoothstep(-0.1, 0.16, d);
  float dens = clamp(body * (0.5 + 0.45 * n1) * (0.42 + 0.58 * breath), 0.0, 0.86) * frame;
  vec3 col = mix(c0, c1, clamp(0.2 + 0.6 * crest + 0.25 * n1, 0.0, 1.0));
  col = mix(col, c2, clamp(0.45 * smoothstep(0.52, 0.88, n2) + 0.22 * crest, 0.0, 0.9));
  return vec4(col, dens);
}`,
});
