// Shapes for tadpoles darting through sunlight caustics on a shallow pool floor:
// a filament web from interfering wave trains, the pool of refracted light beneath it,
// and a single tadpole silhouette with a wiggling tail.
import { defineShape } from '../core/define.ts';

/**
 * A web of bright caustic filaments on the pool floor. Two crossed interference fields each
 * make a network of zero-contour ridges; where both cross they knot into bright focal spots.
 * Wave phases advance by whole cycles over U, so a looping layer repeats with no seam.
 * Flat themes draw a crisp ribbon shaded c2 rim, c1 body, c0 heart; soft themes a glowing
 * filament c0 heart, c1 band, c2 halo.
 */
export const causticWeb = defineShape({
  name: 'tadpole-caustic-web',
  about: 'A shimmering web of light filaments with bright knots, laid flat on a pool floor.',
  params: {
    cells: 3, cycles: 1, width: 1, warp: 1, spin: 0, radius: 0.88, phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float softMix = smoothstep(0.15, 0.35, EDGE);
  float ang = atan(uv.y, uv.x);
  float wob = 0.035 * sin(ang * 5.0 + p_phase) + 0.02 * cos(ang * 3.0 - p_phase * 1.7);
  float rMask = length(uv) + wob;
  float softMask = 1.0 - smoothstep(p_radius * 0.42, p_radius * 0.97, rMask);
  softMask *= 1.0 - smoothstep(0.93, 0.995, max(abs(uv.x), abs(uv.y)));
  float hardMask = fillw(rMask - p_radius * 0.88, 0.4);
  float mask = mix(hardMask, softMask, softMix);

  float cycles = floor(p_cycles + 0.5);
  float ph = U * 6.2831853 * cycles;
  vec2 q = rot2(p_spin) * uv * p_cells;
  vec2 flow = vec2(sin(q.y * 1.6 + ph + p_phase), cos(q.x * 1.4 - ph + p_phase * 1.9)) * p_warp * 0.42;
  q += flow;

  float h1 = sin(dot(q, vec2(1.9, 0.7)) + ph + p_phase)
           + sin(dot(q, vec2(-0.8, 2.1)) - ph + 1.3)
           + sin(dot(q, vec2(0.6, -1.5)) + ph * 2.0 + 4.1);
  h1 /= 3.0;
  vec2 q2 = q * 0.62 + vec2(3.7, 1.9);
  float h2 = sin(dot(q2, vec2(1.5, -1.1)) - ph + 2.2)
           + sin(dot(q2, vec2(0.9, 1.8)) + ph + 0.7)
           + sin(dot(q2, vec2(-1.7, 0.4)) - ph * 2.0 + 5.0);
  h2 /= 3.0;

  float r1 = abs(h1);
  float r2 = abs(h2) * 1.15;
  float edge = min(r1, r2);
  float w = max(p_width * 0.17, 1e-3);
  float knot = max(0.0, 1.0 - max(r1, r2) / (w * 2.4));

  // Flat themes: crisp warm ribbons with a darker rim and bright knots.
  float outerF = fillw(edge - w * 0.66, 0.06);
  float bandF = fillw(edge - w * 0.34, 0.05);
  float coreF = fillw(edge - w * 0.14, 0.04);
  float knotF = fillw(0.24 - knot, 0.06);
  float coverF = clamp(max(outerF, knotF), 0.0, 1.0);
  vec3 rgbF = mix(c2, mix(c1, c0, clamp(coreF / max(bandF, 0.04), 0.0, 1.0)), clamp(bandF / max(outerF, 0.04), 0.0, 1.0));

  // Soft themes: glowing filaments with hot cores, a wide halo in c2, and bright knots.
  float bandS = pow(clamp(1.0 - edge / w, 0.0, 1.0), 1.9);
  float coreS = pow(clamp(1.0 - edge / (w * 0.45), 0.0, 1.0), 2.4);
  float haloA = 0.42 * pow(clamp(1.0 - edge / (w * 4.2), 0.0, 1.0), 2.1);
  float coverS = clamp(max(bandS, haloA) + knot * 0.8, 0.0, 1.0);
  vec3 lineS = mix(c1, c0, clamp(coreS / max(bandS, 0.04), 0.0, 1.0));
  vec3 rgbS = mix(c2, lineS, clamp(bandS / max(bandS + haloA * 0.6, 1e-4), 0.0, 1.0));

  vec3 rgb = mix(rgbF, rgbS, softMix);
  float cover = clamp(mix(coverF, coverS, softMix), 0.0, 1.0) * mask;
  return vec4(rgb, cover);
}`,
});

/**
 * The pool of refracted light beneath the web: a rounded patch shaking with shimmering bands.
 * Soft themes draw a gentle gradient from c1 at the rim to c0 in the middle; flat themes draw
 * an opaque patch shaded darker at the rim and lighter toward the centre.
 */
export const poolWash = defineShape({
  name: 'tadpole-pool-wash',
  about: 'A pool of refracted light lying on the floor under the caustic web, with rings of light rippling across it.',
  params: { radius: 0.84, cycles: 1, phase: 0, ripples: 2 },
  glsl: `vec4 shape(vec2 uv) {
  float softMix = smoothstep(0.15, 0.35, EDGE);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float cycles = floor(p_cycles + 0.5);
  float ph = U * 6.2831853 * cycles;
  float wob = 1.0 + 0.035 * sin(ang * 3.0 + p_phase) + 0.025 * sin(ang * 5.0 - p_phase * 1.7);
  float pr = max(p_radius * wob, 1e-3);
  float d = r - pr * 0.92;
  float bands = 0.5 + 0.5 * sin(r * 16.0 - ang * 2.0 + ph + p_phase * 2.0);
  float inner = clamp(1.0 - r / pr, 0.0, 1.0);
  float lift = clamp(inner * 0.85 + bands * 0.12, 0.0, 1.0);
  vec3 rgb = mix(c1, c0, lift);
  float shade = mix(0.72 + 0.26 * inner + 0.06 * bands, 1.0, softMix);
  rgb = clamp(rgb * shade, 0.0, 1.0);

  // Expanding rings of rippling light across the pool floor.
  float rn = floor(p_ripples + 0.5);
  float ring = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    if (fi < rn) {
      float t = fract(U * cycles + fi * 0.41 + p_phase * 0.37);
      vec2 c = vec2(cos(p_phase + fi * 2.1), sin(p_phase * 1.3 + fi * 1.7)) * pr * 0.34;
      float rr = pr * (0.12 + 0.84 * t);
      float dist = abs(length(uv - c) - rr);
      float w = pr * (0.052 * (1.0 - t) + 0.004);
      float line = mix(1.0 - smoothstep(0.0, w * 1.5, dist), fillw(dist - w, 0.08), 1.0 - softMix);
      float fade = smoothstep(0.0, 0.12, t) * (1.0 - t * t);
      ring = max(ring, line * fade);
    }
  }
  rgb = mix(rgb, clamp(rgb * 1.75 + 0.16, 0.0, 1.0), clamp(ring * 0.9, 0.0, 1.0));

  float hard = fillw(d, 0.35);
  float soft = pow(inner, 0.78) * (1.0 - smoothstep(0.93, 0.995, length(uv)));
  float cover = mix(hard, soft * 0.62, softMix);
  return vec4(rgb, cover);
}`,
});

/**
 * A tadpole seen from above: a round head and body at +x and a tapering tail that waves behind it.
 * p_phase advances the tail wave, p_wag its reach, p_flash brightens the back and puts a glint on the head.
 * c0 is the back highlight and flash, c1 the body, c2 the tail.
 */
export const tadpoleDart = defineShape({
  name: 'tadpole-dart',
  about: 'A swimming tadpole silhouette with a round head and a wiggling tapered tail, facing +x.',
  params: { phase: 0, wag: 0.55, flash: 0, wave: 7 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.16;
  vec2 bp = (q - vec2(0.26, 0.0)) / vec2(0.50, 0.36);
  float dBody = (length(bp) - 1.0) * 0.36;
  float t = clamp((0.30 - q.x) / 1.12, 0.0, 1.0);
  float spine = sin(q.x * p_wave + p_phase) * p_wag * 0.62 * t * t;
  float tw = 0.26 * pow(1.0 - t, 0.85) + 0.012;
  float dTail = abs(q.y - spine) - tw;
  dTail = max(dTail, q.x - 0.30);
  dTail = max(dTail, -0.86 - q.x);
  float d = min(dBody, dTail);

  vec2 hp = q - vec2(0.32, 0.08);
  float hl = exp(-dot(hp, hp) * 7.5);
  vec3 body = mix(c1, c0, clamp((0.08 + 0.22 * p_flash) * hl, 0.0, 1.0));
  vec3 col = mix(body, c2, smoothstep(0.16, 0.62, t));
  vec2 gp = q - vec2(0.44, 0.05);
  float gl = exp(-dot(gp, gp) * 34.0) * p_flash;
  col = mix(col, c0, clamp(gl * 1.6, 0.0, 1.0));
  float rim = EDGE * 0.62 * exp(-abs(d + 0.035) * 20.0);
  col = mix(col, c2, clamp(rim, 0.0, 1.0));

  float guard = 1.0 - smoothstep(0.78, 0.95, max(abs(uv.x), abs(uv.y)));
  float a = fill(d) * guard;
  float haloA = EDGE * 0.34 * p_flash * exp(-max(d, 0.0) * 11.0) * guard;
  return vec4(inked(col, d), max(a, haloA));
}`,
});
