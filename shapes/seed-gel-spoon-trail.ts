// Custom shapes for liquid.seed-gel-spoon-trail:
//  - seedSpoon: a lifted spoon coated in glossy gel that pools in its bowl and oozes over the lip.
//  - gelPool: the translucent puddle of seed gel spread on the ground, with slow ripples and wet glints.
//  - gelHeap: the rounded glossy heap of gel sitting in the pool (the 2D fallback of the 3D dome mesh).
// All colours come from c0, c1 and c2; all GLSL stays WGSL-portable (no discard, no loops).
import { defineShape } from '../core/define.ts';

/** A lifted spoon with translucent gel pooled in its bowl. */
export const seedSpoon = defineShape({
  name: 'seed-gel-spoon',
  about:
    'A lifted spoon coated in translucent gel: c0 spoon body, c1 gel pooled in the bowl, c2 wet specular highlight.',
  params: {
    /** Strength of the wet specular highlights on the spoon and gel (0.2..2). */
    gloss: 1,
  },
  glsl: `float sdSpoonSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}

vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  vec2 bowlC = vec2(-0.34, -0.26);
  vec2 neck = vec2(0.02, 0.02);
  vec2 tail = vec2(0.74, 0.56);
  vec2 bp = rot2(-0.65) * (uv - bowlC);
  vec2 bn = bp / vec2(0.46, 0.30);
  float bowlR = length(bn);
  float dBowl = (bowlR - 1.0) * 0.30;
  float dHandle = sdSpoonSeg(uv, neck, tail, 0.078, 0.132);
  float k = 0.075;
  float h = clamp(0.5 + 0.5 * (dHandle - dBowl) / k, 0.0, 1.0);
  float d = mix(dHandle, dBowl, h) - k * h * (1.0 - h);
  // a lobe of gel oozing over the lower lip of the bowl
  vec2 lq = bn - vec2(-0.60, -0.80);
  float lipR = length(lq * vec2(1.0, 1.12));
  float dLip = (lipR - 0.26) * 0.30;
  float dAll = min(d, dLip);
  float cover = fillw(dAll, 0.26);
  if (cover < 0.002) return vec4(0.0);

  vec2 dir = normalize(tail - bowlC);
  vec2 perp = vec2(-dir.y, dir.x);
  float along = clamp(dot(uv - bowlC, dir) / 1.22, 0.0, 1.0);
  float across = dot(uv - bowlC, perp);
  float grain = vnoise(vec2(along * 4.2 + PLAY * 5.0, across * 24.0));
  float volume = 0.58 + 0.48 * smoothstep(-0.15, 0.11, across);
  float wood = volume * mix(0.80 + 0.28 * grain, 0.88 + 0.14 * step(0.44, grain), flatMode);
  vec3 body = c0 * wood;
  float hi = smoothstep(0.04, 0.09, across) * (1.0 - smoothstep(0.09, 0.15, across));
  body = mix(body, c2, clamp(hi * 0.30 * p_gloss, 0.0, 0.45));

  // Translucent gel pooled inside the bowl, with the spoon's rim left showing around it.
  float gelMask = 1.0 - smoothstep(0.56, 0.76, bowlR);
  float lipMask = 1.0 - smoothstep(0.72, 1.0, lipR);
  gelMask = clamp(max(gelMask, lipMask), 0.0, 1.0);
  gelMask = mix(gelMask, step(0.40, gelMask), flatMode);
  vec3 gelCol = mix(c1 * 0.70, c1, smoothstep(0.05, 0.86, bowlR));
  vec2 sp1 = bn - vec2(-0.34, 0.36);
  float gSpec = 1.0 - smoothstep(0.10, 0.34, length(sp1 * vec2(1.6, 1.0)));
  float gSpec2 = 1.0 - smoothstep(0.04, 0.16, length(bn - vec2(0.38, -0.22)));
  float spec = clamp((gSpec + gSpec2 * 0.70) * p_gloss, 0.0, 0.92);
  spec = mix(spec, step(0.30, spec) * 0.85, flatMode);
  gelCol = mix(gelCol, c2, spec);
  float rimEdge = smoothstep(0.78, 0.92, bowlR) * (1.0 - smoothstep(1.0, 1.07, bowlR));
  body = mix(body, c0 * 0.58, rimEdge * 0.55);

  vec3 col = mix(body, gelCol, gelMask);
  return vec4(inked(col, dAll), cover);
}`,
});

/** Round translucent puddle of seed gel on the ground with slow ripples and wet glints. */
export const gelPool = defineShape({
  name: 'seed-gel-pool',
  about:
    'Round translucent puddle of seed gel on the floor: c0 gel body, c1 deep meniscus rim, c2 wet crests and glints.',
  params: {
    /** Outer pool radius as a share of the quad half-size (leaves room for the wobbling rim). */
    radius: 0.86,
    /** Richness of the deeper meniscus shading (0.3..2). */
    depth: 1,
    /** Strength of the wet reflections and crests (0.2..2). */
    gloss: 1,
    /** Amplitude of the slow surface ripples (0..2). */
    ripple: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float seed = PLAY * 6.2831853;
  float ph = 6.2831853 * U;
  float amp = clamp(p_ripple, 0.0, 2.0);
  float wob = 0.015 * sin(ang * 3.0 + 2.0 * ph + seed)
            + 0.011 * cos(ang * 2.0 - ph + seed * 1.7)
            + 0.007 * sin(ang * 5.0 + 3.0 * ph);
  float rim = p_radius + wob * (0.30 + 0.70 * amp);
  float d = r - rim;
  float inside = fillw(d, 0.35);
  float glowA = EDGE * 0.12 * halo(max(d, 0.0), 0.10);
  if (inside < 0.002 && glowA < 0.002) return vec4(0.0);
  float rn = r / max(rim, 0.1);
  float wave = sin(rn * 12.0 - 3.0 * ph + seed);
  float crest = smoothstep(0.58, 0.96, wave) * (1.0 - smoothstep(0.70, 0.98, rn)) * smoothstep(0.12, 0.34, rn) * amp;
  float crestS = mix(crest, step(0.50, crest) * 0.80, flatMode);
  float deep = clamp((p_depth - 0.3) / 1.7, 0.0, 1.0);
  float rimDepth = smoothstep(0.56, 0.98, rn) * (0.45 + 0.35 * deep);
  float hollow = exp(-rn * rn * 2.2) * (0.40 + 0.35 * deep);
  // Deep translucent gel: middle and outer wall fall into the deeper shade, leaving a luminous ring.
  float mixAmt = clamp(0.42 + rimDepth * 0.75 + hollow * 0.55, 0.0, 0.94) * mix(1.0, 0.70, flatMode);
  vec3 col = mix(c0, c1, mixAmt);
  float ring = exp(-pow(abs((rn - 0.52) / 0.22), 2.0));
  col = mix(col, c0, clamp(ring * 0.35 * (1.0 - 0.35 * deep), 0.0, 0.5));
  float sheen = exp(-pow(abs((rn - 0.36) / 0.20), 2.0))
    * smoothstep(-0.2, 0.9, dot(normalize(uv + vec2(1e-4)), normalize(vec2(-0.55, 0.83))));
  col = mix(col, c2, clamp((crestS * 0.40 + sheen * 0.30) * clamp(p_gloss * 0.82, 0.2, 1.4), 0.0, 0.75));
  float sp1 = 1.0 - smoothstep(0.0, 0.105, length((uv - vec2(-0.36 * rim, 0.40 * rim)) * vec2(1.0, 1.8)));
  float sp2 = 1.0 - smoothstep(0.0, 0.055, length(uv - vec2(0.40 * rim, -0.32 * rim)));
  float spec = clamp((sp1 + sp2 * 0.72) * p_gloss, 0.0, 0.9);
  spec = mix(spec, step(0.30, spec) * 0.86, flatMode);
  col = mix(col, c2, spec);
  float alpha = mix(max(inside, glowA), inside, flatMode);
  vec3 finalCol = mix(c0, inked(col, d), clamp(inside / max(alpha, 1e-4), 0.0, 1.0));
  return vec4(finalCol, clamp(alpha, 0.0, 1.0));
}`,
});

/** Rounded glossy heap of gel sitting in the pool; the 2D fallback drawing of the 3D dome mesh. */
export const gelHeap = defineShape({
  name: 'seed-gel-heap',
  about:
    'Rounded translucent heap of seed gel: c0 gel body, c1 shaded base and rim, c2 glossy wet highlights.',
  params: {
    /** Strength of the wet highlights (0.2..2). */
    gloss: 1,
    /** Amplitude of the gentle jelly wobble (0..2; 0 for calm reduced motion). */
    wobble: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float seed = PLAY * 6.2831853;
  float ph = 6.2831853 * U;
  vec2 q = uv - vec2(0.0, 0.10);
  float wob = 0.025 * p_wobble * sin(ph * 2.0 + seed) * clamp(q.y + 0.35, 0.0, 1.0);
  float dCirc = length(q * vec2(1.0, 0.94)) - (0.72 + wob);
  float d = max(dCirc, -0.56 - uv.y);
  float cover = fillw(d, 0.30);
  float glowA = EDGE * 0.18 * halo(max(d, 0.0), 0.12);
  if (cover < 0.002 && glowA < 0.002) return vec4(0.0);
  float rn = clamp(length(q) / 0.74, 0.0, 1.0);
  float up = clamp((q.y + 0.66) / 1.4, 0.0, 1.0);
  vec3 col = mix(c1, c0, clamp(0.24 + 0.76 * up, 0.0, 1.0));
  col = mix(col, c1, smoothstep(0.62, 1.0, rn) * 0.45);
  float top = exp(-pow(abs((q.y - 0.34) / 0.30), 2.0));
  col = mix(col, c0 * 1.08, clamp(top * 0.42, 0.0, 0.5));
  float sheen = 1.0 - smoothstep(0.0, 0.145, length((uv - vec2(-0.27, 0.03)) * vec2(1.0, 0.72)));
  float sp2 = 1.0 - smoothstep(0.0, 0.060, length(uv - vec2(0.31, 0.24)));
  float spec = clamp((sheen + sp2 * 0.70) * p_gloss, 0.0, 0.9);
  spec = mix(spec, step(0.32, spec) * 0.85, flatMode);
  col = mix(col, c2, spec);
  float alpha = mix(max(cover, glowA), cover, flatMode);
  vec3 finalCol = mix(c0, inked(col, d), clamp(cover / max(alpha, 1e-4), 0.0, 1.0));
  return vec4(finalCol, clamp(alpha, 0.0, 1.0));
}`,
});
