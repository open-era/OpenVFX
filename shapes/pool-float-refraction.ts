// Shapes for gold light refracting through pool floats onto a shallow pool floor:
// the golden caustic web on the floor, the soft pool of refracted light beneath it,
// the focused lens of light gathered under each float, and the inflatable ring float
// drawn for flat hosts in place of the solid torus mesh.
import { defineShape } from '../core/define.ts';

/**
 * A web of bright gold caustic filaments with hot knots, rippling across a pool floor.
 * Two crossed wave fields give the cell network; wave phases advance by whole cycles over U,
 * so a looping layer repeats with no seam. c0 is the filament body, c1 the accent fringe and
 * soft halo, c2 the hot core and knots. Flat themes draw crisp ribbons; soft themes glow.
 */
export const goldCaustic = defineShape({
  name: 'pool-float-gold-caustic',
  about: 'A shimmering web of gold caustic light filaments with bright knots on a pool floor.',
  params: { cells: 3.2, cycles: 1, width: 1, warp: 1, spin: 0, radius: 0.88, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float softMix = smoothstep(0.15, 0.35, EDGE);
  float ang = atan(uv.y, uv.x);
  float r = length(uv);
  float wob = 1.0 + 0.042 * sin(ang * 4.0 + p_phase) + 0.026 * sin(ang * 7.0 - p_phase * 1.6);
  float lim = max(p_radius * wob, 1e-3);
  float boxMask = 1.0 - smoothstep(0.93, 0.995, max(abs(uv.x), abs(uv.y)));
  float maskS = (1.0 - smoothstep(lim * 0.55, lim * 0.98, r)) * boxMask;
  float maskF = fillw(r - lim * 0.92, 0.4) * boxMask;
  float mask = mix(maskF, maskS, softMix);

  float cyc = floor(p_cycles + 0.5);
  float ph = U * 6.2831853 * cyc;
  vec2 q = rot2(p_spin) * uv * p_cells;
  q += vec2(sin(q.y * 1.7 + ph + p_phase), cos(q.x * 1.3 - ph + p_phase * 1.7)) * p_warp * 0.36;

  float w1 = sin(dot(q, vec2(2.05, 0.65)) + ph + p_phase)
           + sin(dot(q, vec2(-0.75, 2.25)) - ph + 1.4)
           + sin(dot(q, vec2(0.55, -1.55)) + ph * 2.0 + 3.2);
  vec2 q2 = q * 0.64 + vec2(3.1, 1.6);
  float w2 = sin(dot(q2, vec2(1.75, -1.15)) - ph + 2.1)
           + sin(dot(q2, vec2(0.85, 1.85)) + ph + 0.8)
           + sin(dot(q2, vec2(-1.45, 0.45)) - ph * 2.0 + 4.7);
  float a1 = abs(w1 / 3.0);
  float a2 = abs(w2 / 3.0) * 1.18;
  float ridge = min(a1, a2);
  float w = max(p_width * 0.18, 1e-3);
  float knot = max(0.0, 1.0 - max(a1, a2) / (w * 0.8));
  float shine = 0.84 + 0.16 * sin(q.x * 1.8 + q.y * 1.3 + ph * 2.0 + p_phase);

  // Flat themes: crisp golden ribbons with an accent fringe, a gold body and hot cream cores.
  float outerF = fillw(ridge - w * 0.52, 0.07);
  float bandF = fillw(ridge - w * 0.32, 0.05);
  float coreF = fillw(ridge - w * 0.11, 0.035);
  float knotF = fillw(0.4 - knot, 0.09);
  float coverF = clamp(max(outerF, knotF), 0.0, 1.0);
  vec3 rgbF = mix(c1, c0, clamp(bandF, 0.0, 1.0));
  rgbF = mix(rgbF, c2, clamp(coreF * 0.85 + knotF, 0.0, 1.0));

  // Soft themes: glowing gold filaments with a hot heart, a wide accent halo and bright knots.
  float bandS = pow(clamp(1.0 - ridge / w, 0.0, 1.0), 1.7);
  float coreS = pow(clamp(1.0 - ridge / (w * 0.42), 0.0, 1.0), 2.2);
  float haloA = 0.34 * pow(clamp(1.0 - ridge / (w * 4.2), 0.0, 1.0), 2.0);
  float coverS = clamp(max(bandS, haloA) + knot * 0.7, 0.0, 1.0);
  vec3 bodyS = mix(c0, c2, clamp(coreS + knot * 0.7, 0.0, 1.0));
  vec3 rgbS = mix(c1, bodyS, clamp(bandS / max(bandS + haloA, 1e-4), 0.0, 1.0));

  vec3 rgb = clamp(mix(rgbF, rgbS, softMix) * shine, 0.0, 1.0);
  float cover = clamp(mix(coverF, coverS, softMix) * mask, 0.0, 1.0);
  return vec4(rgb, cover);
}`,
});

/**
 * The pool of refracted golden light lying on the floor under the caustic web, with soft
 * shimmering bands and a few rings of light spreading across the pool bottom.
 * c0 is the deeper plate colour, c1 the bright middle of the pool, c2 the ripple rings.
 * Flat themes draw a crisp plate of c0 with gold arcs and accent rings; soft themes a glow.
 */
export const poolWash = defineShape({
  name: 'pool-float-wash',
  about: 'A soft pool of golden refracted light on the pool floor with spreading rings of light.',
  params: { radius: 0.95, cycles: 1, phase: 0, ripples: 2 },
  glsl: `vec4 shape(vec2 uv) {
  float softMix = smoothstep(0.15, 0.35, EDGE);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float cyc = floor(p_cycles + 0.5);
  float ph = U * 6.2831853 * cyc;
  float wob = 1.0 + 0.03 * sin(ang * 3.0 + p_phase) + 0.022 * sin(ang * 5.0 - p_phase * 1.5);
  float pr = max(p_radius * wob, 1e-3);
  float inner = clamp(1.0 - r / pr, 0.0, 1.0);
  float boxMask = 1.0 - smoothstep(0.93, 0.995, max(abs(uv.x), abs(uv.y)));
  float bands = 0.5 + 0.5 * sin(r * 13.0 - ang * 2.0 + ph + p_phase * 2.0);
  float lift = clamp(inner * 1.02 + bands * 0.12, 0.0, 1.0);
  vec3 rgbS = mix(c0, c1, lift);
  rgbS = clamp(rgbS * (0.86 + 0.14 * inner), 0.0, 1.0);

  // Flat themes: a crisp darker plate of pool bottom in c0, gold light arcs in c1.
  float plateF = fillw(r - pr * 0.88, 0.35) * boxMask;
  float bandF = fillw(abs(bands - 0.5) - 0.13, 0.22) * plateF;
  vec3 rgbF = mix(c0 * 0.74, c1, clamp(bandF * 0.9, 0.0, 1.0));

  // Expanding rings of rippling light spreading across the pool floor.
  float rn = floor(p_ripples + 0.5);
  float ringS = 0.0;
  float ringF = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    if (fi < rn) {
      float t = fract(U * cyc + fi * 0.37 + p_phase * 0.29);
      vec2 c = vec2(cos(p_phase + fi * 2.3), sin(p_phase * 1.4 + fi * 1.9)) * pr * 0.36;
      float rr = pr * (0.14 + 0.80 * t);
      float dist = abs(length(uv - c) - rr);
      float rw = pr * (0.055 * (1.0 - t) + 0.005);
      float fadeRing = smoothstep(0.0, 0.14, t) * (1.0 - t * t);
      ringS = max(ringS, (1.0 - smoothstep(0.0, rw * 1.5, dist)) * fadeRing);
      ringF = max(ringF, fillw(dist - rw * 0.8, 0.09) * fadeRing);
    }
  }
  rgbS = mix(rgbS, c2, clamp(ringS * 0.95, 0.0, 1.0));
  rgbF = mix(rgbF, c2, clamp(ringF * 0.95, 0.0, 1.0));

  float coverF = clamp(max(plateF, ringF), 0.0, 1.0);
  float coverS = pow(inner, 0.72) * boxMask * 0.56;
  return vec4(clamp(mix(rgbF, rgbS, softMix), 0.0, 1.0), clamp(mix(coverF, coverS, softMix), 0.0, 1.0));
}`,
});

/**
 * The focused lens of golden light gathered on the pool floor beneath a float:
 * a bright cream heart, a gold ring where the float's tube bends the light in, and soft
 * refracted spokes. c0 is the hot heart, c1 the ring and spokes, c2 the outer halo and rim.
 * Flat themes draw a crisp bright lens disc; soft themes a glowing lens with spokes.
 */
export const floatFocus = defineShape({
  name: 'pool-float-focus',
  about: 'A focused golden lens of light on the floor with a bright ring and refracted spokes.',
  params: { radius: 0.82, ring: 0.66, spokes: 6, spin: 0, phase: 0, cycles: 1, pulse: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float softMix = smoothstep(0.15, 0.35, EDGE);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float cyc = floor(p_cycles + 0.5);
  float ph = U * 6.2831853 * cyc + p_phase;
  float breathe = 1.0 + 0.07 * p_pulse * sin(ph);
  float rad = max(p_radius * breathe, 1e-3);
  float lens = smoothstep(rad, rad * 0.35, r);
  float rr = p_ring * rad;
  float rw = rad * 0.16;
  float ringSoft = pow(clamp(1.0 - abs(r - rr) / (rw * 2.4), 0.0, 1.0), 2.0);
  float spokeW = pow(max(cos(ang * p_spokes + p_spin + ph), 0.0), 3.0);
  float spokeMask = smoothstep(rad * 0.92, rad * 0.25, r) * smoothstep(rad * 0.05, rad * 0.25, r);
  float spokes = spokeW * spokeMask;
  float halo = pow(clamp(1.0 - r / (rad * 1.22), 0.0, 1.0), 2.2);
  float boxMask = 1.0 - smoothstep(0.92, 0.995, max(abs(uv.x), abs(uv.y)));

  // Flat themes: a solid bright lens disc in gold, a hot core and ring in c0 and an accent rim.
  float discF = fillw(r - rad * 0.78, 0.34) * boxMask;
  float ringFd = fillw(abs(r - rr) - rw * 0.44, 0.09);
  float coreF = fillw(r - rad * 0.36, 0.2);
  float rimF = clamp(discF - fillw(r - rad * 0.66, 0.28), 0.0, 1.0);
  vec3 rgbF = mix(c1, c0, clamp(coreF + ringFd, 0.0, 1.0));
  rgbF = mix(rgbF, c2, rimF * 0.85);

  // Soft themes: a glowing lens with a hot heart and ring, soft spokes and a halo in c2.
  float hotS = clamp(lens * 0.85 + ringSoft * 0.35, 0.0, 1.0);
  float midS = clamp(ringSoft * 0.8 + spokes * 0.7 + lens * 0.3, 0.0, 1.0);
  vec3 rgbS = mix(c2, mix(c1, c0, hotS), midS);
  float coverS = clamp(max(lens * 0.72, max(ringSoft * 0.78, max(spokes * 0.55, halo * 0.38))), 0.0, 1.0) * boxMask;

  return vec4(clamp(mix(rgbF, rgbS, softMix), 0.0, 1.0), clamp(mix(discF, coverS, softMix), 0.0, 1.0));
}`,
});

/**
 * An inflatable pool float ring seen lying flat at a low angle: a fat glossy ring with an
 * open centre, used as the flat-host drawing of the solid torus floats. c0 is the body
 * colour, c1 the glossy highlight and c2 the shaded outer rim. Flat themes draw it solid
 * with an ink outline; soft themes draw it glowing and a little see-through.
 */
export const poolFloatRing = defineShape({
  name: 'pool-float-ring',
  about: 'An inflatable pool float ring seen lying flat, with a glossy sheen and an open centre.',
  params: { radius: 0.88, hole: 0.55, squash: 0.52, spin: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float softMix = smoothstep(0.15, 0.35, EDGE);
  float sq = max(p_squash, 0.25);
  vec2 q = vec2(uv.x, uv.y / sq);
  float r = length(q);
  float ang = atan(q.y, q.x);
  float outer = p_radius;
  float inner = p_radius * p_hole;
  float mid = (outer + inner) * 0.5;
  float tr = max((outer - inner) * 0.5, 1e-3);
  float d = abs(r - mid) - tr;
  float s = clamp((r - mid) / tr, -1.0, 1.0);
  float top = clamp(1.0 - abs(s + 0.25) / 0.7, 0.0, 1.0);
  float shade = clamp(0.5 + 0.5 * s, 0.0, 1.0);
  float sweep = cos(ang - 2.2 + p_spin);
  float arc = pow(max(sweep, 0.0), 2.4);
  float arcHot = pow(max(sweep, 0.0), 7.0);
  float boxMask = 1.0 - smoothstep(0.92, 0.995, max(abs(uv.x), abs(uv.y)));

  // Flat themes: a solid inflatable ring with a bright gloss arc and a shaded outer rim.
  float coverF = fillw(d, 0.16) * boxMask;
  float gloss = fillw(0.42 - (top * 0.75 + arc * 0.45 + arcHot * 0.35), 0.12);
  vec3 bodyF = mix(c0, c2, clamp(gloss, 0.0, 1.0));

  // Soft themes: a glowing, slightly see-through ring so the caustics beneath show through.
  float coverS = fillw(d, 0.22) * boxMask;
  vec3 bodyS = mix(c0, c2, clamp(top * 0.7 + arc * 0.55 + arcHot * 0.5, 0.0, 1.0));
  bodyS = mix(bodyS, c1, clamp(shade * 0.35, 0.0, 1.0));
  float alphaS = coverS * (0.62 + 0.30 * top + 0.22 * arcHot);

  vec3 rgb = mix(bodyF, bodyS, softMix);
  if (softMix < 0.5) rgb = inked(rgb, d);
  float cover = clamp(mix(coverF, alphaS, softMix), 0.0, 1.0);
  return vec4(clamp(rgb, 0.0, 1.0), cover);
}`,
});
