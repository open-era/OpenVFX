import { defineShape } from '../core/define.ts';

/** A woven twig bowl: oval rim over a rounded body, straw rows crossed by rising twigs. */
export const twigNest = defineShape({
  name: 'nest-submerge-twig-nest',
  about: 'A woven bowl of crossing straw with a hollow rim and a few loose twig ends.',
  params: { weave: 0.06, phase: 0 },
  glsl: `float nestCapsule(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  // Wide collar rim sitting over a tapered bowl.
  float rimD = (length((p - vec2(0.0, 0.26)) / vec2(0.88, 0.28)) - 1.0) * 0.28;
  float bodyD = (length((p - vec2(0.0, -0.10)) / vec2(0.74, 0.62)) - 1.0) * 0.62;
  float bowlD = min(rimD, bodyD);
  float ang = atan(p.y - 0.02, p.x);
  bowlD += 0.026 * sin(ang * 9.0 + p_phase) + 0.018 * sin(ang * 15.0 - p_phase * 1.7);
  float twigD = nestCapsule(p, vec2(-0.68, 0.24), vec2(-0.88, 0.38), 0.040);
  twigD = min(twigD, nestCapsule(p, vec2(0.66, 0.26), vec2(0.88, 0.42), 0.036));
  twigD = min(twigD, nestCapsule(p, vec2(-0.50, 0.44), vec2(-0.62, 0.66), 0.034));
  twigD = min(twigD, nestCapsule(p, vec2(0.42, 0.46), vec2(0.58, 0.68), 0.032));
  twigD = min(twigD, nestCapsule(p, vec2(-0.70, -0.10), vec2(-0.88, -0.24), 0.040));
  twigD = min(twigD, nestCapsule(p, vec2(0.72, -0.08), vec2(0.89, -0.20), 0.038));
  float d = min(bowlD, twigD);
  float wellD = (length((p - vec2(0.0, 0.22)) / vec2(0.70, 0.20)) - 1.0) * 0.20;
  // Rows of straw crossed by rising strands of the weave.
  float rows = 0.5 + 0.5 * sin((p.y + p_weave * sin(p.x * 7.0 + p_phase)) * 44.0);
  float cross = 0.5 + 0.5 * sin((p.x * 0.72 + p.y * 1.05) * 26.0 + 0.6 * sin(p.y * 5.5 + p_phase));
  vec3 body = mix(c1, c0, 0.25 + 0.58 * rows);
  body = mix(body, c2, 0.62 * smoothstep(0.58, 0.94, cross) * (0.35 + 0.65 * rows));
  body *= 0.72 + 0.32 * smoothstep(-0.65, 0.35, p.y);
  if (wellD < 0.0) {
    // Hollow cup: a dim woven floor lit toward the back lip.
    float nest = 0.5 + 0.5 * sin((p.y - 0.05 * cos(p.x * 6.0 + p_phase)) * 60.0);
    vec3 hollow = mix(c1, c0, 0.10 + 0.25 * nest);
    hollow *= 0.55 + 0.28 * smoothstep(-0.18, 0.12, p.y - 0.22);
    body = mix(hollow, c2, 0.30 * smoothstep(-0.055, 0.0, wellD));
  } else {
    // Bright rolled collar around the hollow, brightest along its upper edge.
    float collar = smoothstep(0.0, 0.055, -rimD) * smoothstep(0.0, 0.04, wellD);
    body = mix(body, c2, 0.55 * collar * (0.35 + 0.65 * smoothstep(-0.02, 0.34, p.y)));
  }
  float onTwig = step(twigD, bowlD);
  body = mix(body, mix(c0, c2, 0.62), onTwig * 0.95);
  vec3 col = mix(inked(body, d), body, onTwig);
  return vec4(col, fillw(d, 0.28));
}`,
});

/** A squashed water surface: wavy oval pool with moving crests; front 0 is the far half, front 1 the near half. */
export const waterSurface = defineShape({
  name: 'nest-submerge-water',
  about: 'A flat oval pool of water with a wavy rim, moving crests and a bright meniscus. front 0 draws the far half and front 1 the near half, so a sinking object can sit between them.',
  params: { wave: 0.12, phase: 0, front: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float t = p_phase + T * 1.35;
  float wob = p_wave * (0.42 * sin(ang * 5.0 + t) + 0.28 * sin(ang * 3.0 - t * 1.4) + 0.20 * sin(ang * 8.0 + t * 2.0));
  float edge = 0.92 + 0.42 * wob;
  float dEdge = r - edge;
  float cut = p_wave * (0.40 * sin(uv.x * 5.2 + t * 1.7) + 0.20 * sin(uv.x * 10.5 - t * 2.4));
  float front = clamp(p_front, 0.0, 1.0);
  float side = mix(cut - uv.y, uv.y - cut, front);
  float d = max(dEdge, side);
  float deep = 1.0 - smoothstep(-0.85, 0.60, uv.y);
  vec3 body = mix(c0, c1, 0.16 + 0.68 * deep);
  float crest = smoothstep(0.80, 0.97, 0.5 + 0.5 * sin(r * 16.0 - t * 2.3 + 1.6 * sin(ang * 2.0 + t)));
  float streak = smoothstep(0.84, 0.99, 0.5 + 0.5 * sin(uv.x * 9.5 - t * 1.9 + uv.y * 5.5 + 2.1 * sin(uv.y * 4.0 + t * 0.8)));
  float inner = 1.0 - smoothstep(edge * 0.70, edge * 0.97, r);
  body = mix(body, c2, 0.62 * crest * inner * (0.55 + 0.45 * smoothstep(-0.40, 0.50, uv.y)));
  body = mix(body, c2, 0.42 * streak * inner);
  float rim = smoothstep(edge - 0.085, edge - 0.005, r);
  body = mix(body, mix(c0, c2, 0.50), 0.72 * rim);
  float line = 1.0 - smoothstep(0.0, 0.07, abs(uv.y - cut));
  body = mix(body, c2, 0.35 * line * front * (1.0 - smoothstep(edge * 0.55, edge, r)));
  return vec4(inked(body, d), fillw(d, 0.40));
}`,
});

/** A ring of trapped air: an irregular band beaded with glossy bubbles; front 0 is the far arc, front 1 the near arc. */
export const bubbleRing = defineShape({
  name: 'nest-submerge-ring',
  about: 'A squashed ring of trapped air beaded with glossy bubbles. front 0 draws its far arc and front 1 its near arc, so a sinking nest can pass between them.',
  params: { squash: 0.44, radius: 0.6, width: 0.11, beads: 14, phase: 0, spin: 0, front: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float sq = clamp(p_squash, 0.05, 1.0);
  float p = max(p_radius, 1e-3);
  float w = max(p_width, 1e-3);
  float ang = atan(uv.y / sq, uv.x);
  float wob = 1.0 + 0.024 * sin(ang * 5.0 + p_phase + U * 2.4);
  vec2 ab = vec2(p, p * sq) * wob;
  float k0 = length(uv / ab);
  float k1 = length(uv / (ab * ab));
  float dEll = k0 * (k0 - 1.0) / max(k1, 1e-4);
  float n = max(floor(p_beads + 0.5), 3.0);
  float cell = floor((ang / 6.2831853) * n);
  float bestD = 1.0;
  vec2 beadPos = vec2(0.0);
  float beadR = 0.02;
  float bh1 = 0.0;
  float bh2 = 0.0;
  for (int k = -1; k <= 1; ++k) {
    float id = mod(cell + float(k), n);
    float h1 = hash21(vec2(id * 1.37 + p_phase, 4.1 + PLAY * 17.0));
    float h2 = hash21(vec2(id * 2.11 + p_phase, 9.7 + PLAY * 9.0));
    float fa = (id + 0.5 + 0.38 * (h1 - 0.5) + p_spin) / n * 6.2831853;
    float rr = p * wob * (0.94 + 0.14 * (h2 - 0.5));
    vec2 centre = vec2(cos(fa) * rr, sin(fa) * rr * sq);
    float br = w * (0.60 + 0.26 * h1) * (0.85 + 0.15 * h2);
    float bd = length(uv - centre) - br;
    if (bd < bestD) {
      bestD = bd;
      beadPos = centre;
      beadR = br;
      bh1 = h1;
      bh2 = h2;
    }
  }
  float dRing = abs(dEll) - w * 0.5;
  float front = clamp(p_front, 0.0, 1.0);
  float cut = 0.014 * sin(uv.x * 5.0 + p_phase);
  float side = mix(cut - uv.y, uv.y - cut, front);
  float dRingS = max(dRing, side);
  float dBeadS = max(bestD, side);
  float dAll = min(dRingS, dBeadS);
  float covRing = fillw(dRingS, max(w, 0.08));
  float covBead = fillw(dBeadS, max(w, 0.08));
  float tBand = clamp(1.0 - abs(dEll) / max(w * 0.5, 1e-4), 0.0, 1.0);
  vec3 ringCol = mix(c1, c0, tBand);
  float crest = 1.0 - smoothstep(0.0, 0.34, abs(dEll) / max(w, 1e-4));
  ringCol = mix(ringCol, c2, 0.86 * crest);
  vec3 beadCol = mix(c1, c0, 0.30 + 0.66 * bh1);
  beadCol = mix(beadCol, c2, 0.44 * smoothstep(0.45, 0.95, bh2));
  vec3 col = mix(beadCol, ringCol, covRing / max(covRing + covBead, 0.0001));
  float specD = length(uv - (beadPos + vec2(-0.30, 0.34) * beadR)) - beadR * 0.36;
  float spec = fillw(specD, max(w, 0.08)) * covBead;
  col = mix(col, c2, spec);
  float alpha = max(covRing, covBead);
  alpha = max(alpha, EDGE * 0.50 * halo(max(dAll, 0.0), max(w, 0.08) * 1.1));
  alpha *= 1.0 - smoothstep(0.90, 0.995, max(abs(uv.x), abs(uv.y)));
  return vec4(inked(col, dAll), alpha);
}`,
});
