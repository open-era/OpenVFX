import { defineShape } from '../core/define.ts';

// A single water bead: a shaded lens with a pooled caustic low in the body, a brighter rim and two
// specular glints. The same shader draws every droplet on the hoop, the merged drops and the falling one.
export const hoopBead = defineShape({
  name: 'hoop-bead',
  about: 'A glossy round water bead with a bright glint and a caustic pool.',
  params: { shine: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.93;
  float deep = smoothstep(-0.4, 0.3, 0.22 * uv.x - uv.y);
  vec3 body = mix(c0, c1, 0.06 + 0.86 * deep);
  float pool = smoothstep(0.25, 0.8, -uv.y + 0.22 * uv.x);
  body = mix(body, c2, pool * 0.62);
  body = mix(body, c1, smoothstep(-0.18, -0.055, d));
  body = mix(body, c0, smoothstep(-0.075, -0.02, d) * smoothstep(-0.35, 0.55, uv.y + 0.45 * uv.x));
  vec2 lens = vec2(uv.x + 0.3, uv.y - 0.35);
  float glint = length(lens * vec2(1.55, 0.85)) - 0.2 * p_shine;
  float fleck = length(uv - vec2(0.35, 0.1)) - 0.06 * p_shine;
  body = mix(body, c2, fillw(min(glint, fleck), 0.2));
  return vec4(inked(body, d), fillw(d, 0.44));
}`,
});

// The hoop as flat hosts draw it: a thick band with a bright accent inner band, a primary main face
// and a secondary shaded outer edge, so every role paints a real share of the rim in every theme.
export const hoopBand = defineShape({
  name: 'hoop-band',
  about: 'A thick hoop band with an accent inner stripe, a main face and a shaded outer edge.',
  params: { radius: 0.89, thickness: 0.22 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float band = p_thickness * 0.5;
  float d = abs(r - p_radius) - band;
  float t = (r - (p_radius - band)) / max(p_thickness, 1e-4);
  vec3 body = c0;
  float inner = smoothstep(0.195, 0.225, t) * (1.0 - smoothstep(0.425, 0.455, t));
  body = mix(body, c2, inner);
  body = mix(body, c1, smoothstep(0.62, 0.65, t));
  float sheen = 0.9 + 0.16 * (1.0 - abs(t * 2.0 - 0.9));
  return vec4(inked(body * sheen, d), fillw(d, 0.5));
}`,
});
