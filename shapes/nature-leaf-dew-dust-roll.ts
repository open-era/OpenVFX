import { defineShape } from '../core/define.ts';

/**
 * A broad botanical leaf seen from above: pointed blade, folded midrib, lateral veins and a stem-to-tip wear cut.
 * Drawn in the flat themes (and as the mesh's fallback) over the same footprint as the solid leaf mesh.
 */
export const leafBlade = defineShape({
  name: 'leaf-blade',
  about: 'A top-view leaf blade with a tapered midrib, sweeping lateral veins and a stem-to-tip dissolve.',
  params: { ratio: 0.48, vein: 1, wear: 0 },
  glsl: `float bladeW(float x) {
  float t = clamp((x + 1.0) * 0.5, 0.0, 1.0);
  return pow(max(sin(3.14159265 * t), 0.0001), 0.8) * (1.0 - 0.18 * t) * 1.1;
}
vec4 shape(vec2 uv) {
  float ph = 0.909;
  float lx = uv.x / ph;
  float t = clamp((lx + 1.0) * 0.5, 0.0, 1.0);
  float hw = bladeW(lx) * p_ratio * ph;
  float d = max(abs(uv.y) - hw, (abs(uv.x) - ph) * 0.85);
  // Wear eats the blade from the stem toward the tip, so the leaf clears cleanly without a flat fade.
  float cut = 1.05 - 2.25 * p_wear;
  float ragged = cut + 0.055 * sin(uv.y * 26.0 + 1.7) * (0.35 + p_wear) + 0.03 * sin(uv.y * 61.0 - 0.6);
  d = max(d, (lx - ragged) * 0.9);
  float qy = clamp(uv.y / max(hw, 1e-4), -1.0, 1.0);
  float side = smoothstep(-0.1, 0.12, uv.y);
  float shade = clamp(0.24 + 0.40 * side + 0.36 * smoothstep(0.3, 1.0, abs(qy)), 0.0, 1.0);
  vec3 col = mix(c0, c1, shade);
  // darker margin toward the rim
  col = mix(col, c2, 0.26 * smoothstep(-0.085, 0.0, d));
  // tapered midrib
  float ribW = mix(0.036, 0.012, t);
  float rib = stroke(uv.y, ribW) * smoothstep(ph, ph * 0.92, abs(uv.x));
  // lateral veins sweeping toward the tip
  float vp = (lx - 0.36 * abs(qy)) * 5.0;
  float vein = pow(max(cos(vp * 6.2831853), 0.0), 18.0);
  vein *= smoothstep(0.04, 0.22, abs(qy)) * (1.0 - smoothstep(0.68, 0.94, abs(qy)));
  vein *= (1.0 - smoothstep(0.86, 0.98, abs(lx)));
  float detail = clamp(rib + vein * 0.75 * p_vein, 0.0, 1.0);
  col = mix(col, c2, detail);
  return vec4(inked(col, d), fillw(d, 0.35));
}`,
});

/**
 * A glossy rolling dew bead: lit body, low-right caustic crescent, fixed upper-left gleam, and dust specks
 * that tumble inside it as it rolls and grow in number with `mud`.
 */
export const dewBead = defineShape({
  name: 'dew-bead',
  about: 'A clear bead with a rolling caustic, a fixed gleam and collected dust specks tumbling inside it.',
  params: { roll: 0, mud: 0, gleam: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float R = 0.62;
  float rr = length(uv);
  float d = rr - R;
  // glassy body lit from the upper left
  float light = clamp(0.5 + 0.98 * dot(uv, vec2(-0.52, 0.74)) / R, 0.0, 1.0);
  vec3 body = mix(c1, c0, smoothstep(0.0, 1.0, light));
  // darker lower-right rim
  float lowRim = smoothstep(0.32, R, rr) * (1.0 - smoothstep(-0.5, 0.3, dot(uv / R, vec2(0.62, -0.72))));
  body = mix(body, c1 * 0.86, 0.55 * lowRim);
  // caustic crescent low right inside the bead
  vec2 cq = uv - vec2(0.13, -0.16);
  float cres = max(length(cq * vec2(0.82, 1.12)) - 0.37, 0.40 - rr);
  body = mix(body, c2, 0.80 * fillw(cres, 0.16));
  // dust specks gathered inside, tumbling with the roll
  float cr = cos(p_roll), sr = sin(p_roll);
  vec2 rq = vec2(cr * uv.x - sr * uv.y, sr * uv.x + cr * uv.y);
  float specks = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float ang = fi * 2.39996 + 0.7;
    float rad = 0.14 + 0.30 * fract(sin(fi * 12.9898 + 4.1) * 43758.5453);
    vec2 sp = vec2(cos(ang), sin(ang)) * rad;
    float sz = 0.046 + 0.040 * fract(sin(fi * 78.233 + 1.7) * 24634.6345);
    float show = clamp(p_mud * 9.0 - fi * 0.82, 0.0, 1.0);
    float gd = length(rq - sp) - sz * (0.7 + 0.5 * show);
    specks = max(specks, fillw(gd, 0.16) * show);
  }
  specks *= 1.0 - smoothstep(R - 0.15, R - 0.04, rr);
  body = mix(body, mix(c2, c1 * 0.72, 0.5), 0.92 * specks);
  body = mix(body, c2, 0.2 * p_mud);
  // fixed world gleam at the upper left
  vec2 g = uv - vec2(-0.235, 0.295);
  float gleam = min(length(g * vec2(0.78, 1.18)) - 0.15, length(uv - vec2(-0.085, 0.43)) - 0.058);
  vec3 bright = vec3(max(c0.r, max(c0.g, c0.b)));
  body = mix(body, mix(c0, bright, 0.62), fillw(gleam, 0.12) * p_gleam);
  return vec4(inked(body, d), fillw(d, 0.35));
}`,
});

/**
 * The bead's contact mark on the leaf: a soft shaded patch, a wet ring where it passes and a small glint.
 */
export const dewContact = defineShape({
  name: 'dew-contact',
  about: 'A soft contact shadow with a wet ring and glint lying on the surface under the rolling bead.',
  params: { wet: 0.6, squash: 1.45 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y * p_squash);
  float sh = length(q - vec2(0.05, -0.02)) - 0.58;
  vec3 col = c0;
  float alpha = fillw(sh, 0.6) * 0.66;
  float ring = abs(length(q) - 0.62) - 0.085;
  float wet = fillw(ring, 0.22) * p_wet;
  col = mix(col, c1, wet);
  alpha = max(alpha, wet * 0.85);
  float gl = length(q - vec2(-0.26, 0.16)) - 0.10;
  float glint = fillw(gl, 0.18) * p_wet;
  col = mix(col, c2, glint);
  alpha = max(alpha, glint * 0.9);
  return vec4(col, alpha);
}`,
});
