// Shapes for the sea-level globe: an ocean world, a luminous sea under a wavy waterline, the glowing waterline band
// wrapping the globe, and the soft halo around it. All share the same orthographic, slightly elevated projection and
// the same tilt, so the sea, its line and the globe below it line up exactly.
import { defineShape } from '../core/define.ts';

/** The globe itself: an ocean world seen from outside, with drifting continents, pale poles and a lit side. */
export const seaGlobe = defineShape({
  name: 'sea-globe',
  about: 'A tilted ocean world lit from one side, with drifting continents, pale poles and a lit limb.',
  params: { turn: 0, tilt: 0, elev: 0.42 },
  glsl: `vec4 shape(vec2 uv) {
  float rad = length(uv);
  float r = rad / 0.72;
  vec2 q = mat2(cos(p_tilt), -sin(p_tilt), sin(p_tilt), cos(p_tilt)) * uv / 0.72;
  float d = sqrt(max(0.0, 1.0 - dot(q, q)));
  float ce = cos(p_elev), se = sin(p_elev);
  vec3 pt = vec3(q.x, q.y * ce + d * se, -q.y * se + d * ce);

  // Turn the planet about its axis; a whole number of turns per loop repeats without a seam.
  float a = 6.2831853 * (p_turn * U + PLAY);
  vec3 n = vec3(cos(a) * pt.x + sin(a) * pt.z, pt.y, -sin(a) * pt.x + cos(a) * pt.z);
  vec2 m = vec2(n.x + 0.42 * n.z, n.y + 0.3 * n.z);
  float h = fbm(m * 2.4 + vec2(4.1, 1.3));
  float detail = fbm(m * 5.8 - vec2(2.7, 5.4));
  float land = smoothstep(0.57, 0.66, h + 0.1 * cos(n.y * 3.3) + 0.07 * detail);
  float pole = smoothstep(0.66, 0.82, abs(n.y) + 0.1 * (detail - 0.5));

  vec3 L = normalize(vec3(-0.62, 0.42, 0.66));
  float day = smoothstep(-0.32, 0.42, dot(pt, L));
  vec3 sea = mix(c0, c1, 0.25 + 0.35 * (0.5 + 0.5 * n.y));
  vec3 ground = mix(c2, c0, 0.12 + 0.22 * detail);
  vec3 body = mix(sea, ground, land);
  body = mix(body, c2, pole * 0.85);
  body = mix(c1 * 0.55, body, 0.22 + 0.78 * day);
  body = mix(body, c0, 0.25 * pow(max(dot(pt, L), 0.0), 3.0) * day);
  float limb = smoothstep(0.72, 0.98, r) * 0.35 * day;
  body = mix(body, c2, limb);
  float edge = rad - 0.72;
  return vec4(inked(body, edge), fillw(edge, 0.8));
}`,
});

/** The luminous sea filling the globe below the wavy waterline, with drifting wave bands and bright crests. */
export const seaSurface = defineShape({
  name: 'sea-surface',
  about: 'A glowing sea under a wavy waterline with drifting lanes, bright crests and a hot edge along the line.',
  params: { level: 0.1, tilt: 0, elev: 0.42, swell: 0.11, waves: 5, turns: 1, surge: 0.05 },
  glsl: `vec4 shape(vec2 uv) {
  float rad = length(uv);
  vec2 q = mat2(cos(p_tilt), -sin(p_tilt), sin(p_tilt), cos(p_tilt)) * uv / 0.72;
  float d = sqrt(max(0.0, 1.0 - dot(q, q)));
  float ce = cos(p_elev), se = sin(p_elev);
  vec3 pt = vec3(q.x, q.y * ce + d * se, -q.y * se + d * ce);

  float psi = atan(pt.x, pt.z + 0.00001);
  float w = floor(p_waves + 0.5);
  float flow = 6.2831853 * (p_turns * U + PLAY);
  float tide = p_surge * sin(6.2831853 * U + 1.3 * PLAY);
  float eta = clamp(p_level + tide + p_swell * sin(w * psi + flow), -0.96, 0.96);
  float dy = pt.y - eta;
  float dyUv = dy * 0.72 / max(ce, 0.35);
  float dSea = max(rad - 0.72, dyUv);
  float depth = clamp(-dy, 0.0, 1.0);

  float bands = 0.5 + 0.5 * sin(dy * 13.0 + 0.55 * sin(psi * 3.0 + flow));
  float crest = smoothstep(0.55, 0.95, bands);
  float sharp = pow(bands, 14.0);
  float top = exp(-abs(dy) * 11.0);
  vec3 col = mix(c0, c1, clamp(0.2 + 0.55 * (1.0 - depth) + 0.26 * (bands - 0.5), 0.0, 1.0));
  col = mix(col, c1, crest * 0.22);
  col = mix(col, c2, clamp(0.16 * top + 0.42 * sharp * (0.35 + 0.65 * (1.0 - depth)), 0.0, 1.0));
  float glint = pow(max(0.0, sin(psi * w * 3.0 - 2.0 * flow) * sin(dy * 21.0 + flow)), 7.0);
  col = mix(col, c2, glint * 0.45);
  float a = fillw(dSea, 0.45);
  return vec4(inked(col, dSea), a);
}`,
});

/** The luminous waterline wrapping the globe: a hot core, a coloured band, drifting crests and a soft glow. */
export const seaLine = defineShape({
  name: 'sea-line',
  about: 'A bright wavy waterline wrapping around a globe with a hot core, a coloured band, drifting crests and a glow.',
  params: { level: 0.1, tilt: 0, elev: 0.42, swell: 0.11, waves: 5, turns: 1, surge: 0.05, width: 0.045, soft: 1, bloom: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float rad = length(uv);
  float r = rad / 0.72;
  vec2 q = mat2(cos(p_tilt), -sin(p_tilt), sin(p_tilt), cos(p_tilt)) * uv / 0.72;
  float d = sqrt(max(0.0, 1.0 - dot(q, q)));
  float ce = cos(p_elev), se = sin(p_elev);
  vec3 pt = vec3(q.x, q.y * ce + d * se, -q.y * se + d * ce);

  float psi = atan(pt.x, pt.z + 0.00001);
  float w = floor(p_waves + 0.5);
  float flow = 6.2831853 * (p_turns * U + PLAY);
  float tide = p_surge * sin(6.2831853 * U + 1.3 * PLAY);
  float wave = sin(w * psi + flow);
  float eta = clamp(p_level + tide + p_swell * wave, -0.96, 0.96);
  float dy = (pt.y - eta) * 0.72 / max(ce, 0.35);
  float ad = abs(dy);

  float lineW = max(0.75 * PIXEL, p_width * (0.7 + 0.45 * (0.5 + 0.5 * wave)));
  float body = fillw(ad - lineW, 0.3);
  float core = fillw(ad - lineW * 0.32, 0.14);
  float bead = pow(max(0.0, sin(psi * w * 2.0 - 3.0 * flow + 1.1)), 5.0);
  float clip = fillw(r - 1.0, 0.6);
  float aura = p_soft * EDGE * p_bloom * halo(max(ad - lineW * 0.5, 0.0), lineW * 3.6 + 0.02) * 0.95;
  vec3 col = mix(c1, c0, core);
  col = mix(col, c2, clamp(bead * 0.85 + 0.12, 0.0, 1.0) * (0.35 + 0.65 * body));
  float a = max(body, aura) * clip;
  return vec4(col, a);
}`,
});

/** The halo around the globe: a soft outer glow in soft styles, a flat aura ring in flat styles. */
export const seaHalo = defineShape({
  name: 'sea-halo',
  about: 'A soft halo around a globe: a radial glow in soft styles, a bright aura ring in flat styles.',
  params: { soft: 1, strength: 0.75, pulse: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float rad = length(uv);
  float rr = rad / 0.72;
  float softA = EDGE * p_strength * halo(max(rr - 0.9, 0.0), 0.44) * (0.6 + 0.4 * p_pulse);
  float rw = 0.016 + 0.055 * p_strength;
  float ringD = abs(rad - 0.72 * 1.07) - rw;
  float ringA = fillw(ringD, 0.25);
  float a = p_soft > 0.5 ? softA : ringA;
  vec3 col = mix(c0, c1, smoothstep(0.9, 1.32, rr));
  col = mix(col, c2, smoothstep(1.0, 1.1, rr) * (p_soft > 0.5 ? 0.35 : 0.0));
  if (p_soft <= 0.5) {
    float side = dot(normalize(uv + vec2(0.0001)), normalize(vec2(-0.6, 0.78)));
    col = mix(c0, c1, clamp(0.5 + 0.5 * side, 0.0, 1.0));
  }
  return vec4(col, a);
}`,
});
