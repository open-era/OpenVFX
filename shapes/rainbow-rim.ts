import { defineShape } from '../core/define.ts';

/** A lit hoop band whose three-colour spectrum turns around the ring, with specular glints and soft bloom. */
export const rainbowRim = defineShape({
  name: 'rainbow-rim',
  about: 'A glowing hoop band with a three-colour spectrum cycling around it, turning glints and a soft bloom.',
  params: { radius: 0.72, width: 0.12, turn: 0, bands: 1, sheen: 1, bloom: 1, tone: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float radial = r - p_radius;
  float band = abs(radial) - p_width * 0.5;
  float ang = atan(uv.y, uv.x) / 6.2831853;
  float along = fract(ang * p_bands - p_turn);
  // Three-colour spectrum cycling around the ring: three overlapping lobes on c0, c1 and c2.
  float a0 = along * 6.2831853;
  float w0 = max(0.0, cos(a0));
  float w1 = max(0.0, cos(a0 - 2.0943951));
  float w2 = max(0.0, cos(a0 - 4.1887902));
  vec3 hue = (c0 * w0 + c1 * w1 + c2 * w2) / max(w0 + w1 + w2, 1e-3);
  float k = clamp(1.0 - abs(radial) / max(p_width * 0.5, 1e-4), 0.0, 1.0);
  // Bright round core, slightly dimmer rims, and small specular glints turning with the spectrum.
  float glide = pow(max(0.0, cos(along * 6.2831853 * 9.0)), 12.0);
  vec3 col = hue * (0.7 + 0.48 * k);
  col += c2 * (glide * 0.5 * p_sheen * k);
  col = mix(col, c0, 0.2 * k * k);
  col *= p_tone;
  float cov = fillw(band, 0.14);
  float bloom = EDGE * p_bloom * halo(max(band, 0.0), min(p_width * 1.9 + 0.05, 0.26));
  float a = max(cov, bloom * 0.6);
  float inkD = band * max(1.0, 0.32 / max(p_width, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});

/** The brief rainbow highlight that chases around the rim: a tapering rainbow arc with a hot star at its head. */
export const rainbowChase = defineShape({
  name: 'rainbow-chase',
  about: 'A tapering rainbow arc chasing round a ring, hot at its leading head where a star flare burns.',
  params: { radius: 0.72, width: 0.13, head: 0, arc: 0.28, power: 1, flare: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float radial = r - p_radius;
  float ang = atan(uv.y, uv.x) / 6.2831853;
  // Signed distance behind the chase head, in turns: 0 at the head, growing back along the rim.
  float diff = p_head - ang;
  diff -= floor(diff + 0.5);
  float inArc = step(0.0, diff) * step(diff, p_arc);
  float tail = clamp(diff / max(p_arc, 1e-3), 0.0, 1.0);
  // Flat styles draw a solid narrowing comet; soft styles fade the tail with light.
  float hard = step(EDGE, 0.2);
  float lead = mix(smoothstep(0.0, 0.016, diff), 1.0, hard);
  float env = inArc * lead * mix(pow(1.0 - tail, 1.4), 1.0, hard);
  float w = p_width * 0.5 * mix(1.0, max(0.12, pow(1.0 - tail, 0.65)), hard);
  float band = abs(radial) - w;
  // Rainbow along the arc: c0 hot at the head, blending through c1 and c2 toward the tail.
  float hot = clamp(1.0 - diff / max(p_arc * 0.28, 1e-3), 0.0, 1.0);
  hot *= hot;
  float a0 = tail * 6.2831853;
  float w0 = max(0.0, cos(a0));
  float w1 = max(0.0, cos(a0 - 2.0943951));
  float w2 = max(0.0, cos(a0 - 4.1887902));
  vec3 hue = (c0 * w0 + c1 * w1 + c2 * w2) / max(w0 + w1 + w2, 1e-3);
  float k = clamp(1.0 - abs(radial) / max(w, 1e-4), 0.0, 1.0);
  hue = mix(hue, c0, hot * 0.7);
  hue *= 0.82 + 0.36 * k;
  float cov = fillw(band, 0.14) * env;
  float bloom = EDGE * halo(max(band, 0.0), min(p_width * 2.4 + 0.05, 0.25)) * env;
  // The flash at the head: a hot dot, a cross of short rays and a soft bloom around it.
  float ha = p_head * 6.2831853;
  vec2 hp = p_radius * vec2(cos(ha), sin(ha));
  vec2 hq = uv - hp;
  float hd = length(hq);
  float dotR = min(p_width * 0.55, 0.17);
  float rayLen = min(p_width * 1.9, 0.23);
  float rayW = min(p_width * 0.11, 0.035);
  float flare = fillw(hd - dotR, 0.35) * p_flare;
  float rays = max(
    fillw(max(abs(hq.x) - rayW, abs(hq.y) - rayLen), 0.25),
    fillw(max(abs(hq.y) - rayW, abs(hq.x) - rayLen), 0.25)) * p_flare;
  float haloHead = EDGE * halo(hd, min(p_width * 2.8 + 0.04, 0.24)) * p_flare;
  float headA = max(max(flare, rays), haloHead) * p_power;
  vec3 headCol = mix(c1, c0, clamp(1.0 - hd / max(dotR * 1.7, 1e-3), 0.0, 1.0));
  vec3 col = mix(hue, headCol, clamp(headA, 0.0, 1.0));
  float inkD = band * max(1.0, 0.32 / max(p_width, 1e-4));
  vec3 rgb = mix(col, inked(col, inkD), clamp(cov, 0.0, 1.0));
  float a = max(cov, bloom * 0.85);
  a = max(a, headA * 0.95);
  return vec4(rgb, clamp(a * p_power, 0.0, 1.0));
}`,
});

/** A four-point sparkle that trails the chasing highlight as a glint. */
export const rimGlint = defineShape({
  name: 'rim-glint',
  about: 'A four-point sparkle with a hot centre, a soft edge and a little bloom in soft styles.',
  params: { waist: 0.16, sharp: 2.5, bloom: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float arm = pow(abs(cos(2.0 * a)), p_sharp);
  float edge = mix(p_waist, 0.56, arm);
  float d = r - edge;
  float cov = fillw(d, 0.45);
  float glow = EDGE * p_bloom * halo(max(d, 0.0), 0.24);
  vec3 col = mix(c2, c0, clamp(1.0 - r / max(edge, 1e-3), 0.0, 1.0));
  col = mix(col, c1, smoothstep(0.55, 1.0, r / max(edge, 1e-3)));
  float inkD = d * 1.7;
  return vec4(inked(col, inkD), max(cov, glow * 0.75));
}`,
});
