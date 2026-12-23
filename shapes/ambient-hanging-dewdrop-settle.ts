import { defineShape } from '../core/define.ts';

/**
 * A plump teardrop bead of dew: a round bottom bulb curving into a tapered pointy neck, with a lit glass body,
 * a bright rim crescent and soft surface highlights. `point` changes how long and pointed the neck is.
 */
export const dewdrop = defineShape({
  name: 'dewdrop',
  about: 'A glassy hanging dewdrop with a round belly, a tapered pointed neck, a bright rim and curved highlights.',
  params: { point: 0.7, rim: 0.11, shine: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float tip = clamp(p_point, 0.12, 0.96);
  float radius = 0.6;
  float centre = -0.24;
  float top = centre + radius * (1.0 + tip);
  float bottom = centre - radius;
  float halfw;
  if (uv.y < centre) {
    float q = (uv.y - centre) / radius;
    halfw = radius * sqrt(max(1.0 - q * q, 0.0));
  } else {
    float t = clamp((uv.y - centre) / max(top - centre, 0.001), 0.0, 1.0);
    halfw = radius * pow(max(1.0 - t, 0.0001), 1.0 + 0.9 * tip);
  }
  float dy = max(uv.y - top, bottom - uv.y);
  float d = max(abs(uv.x) - halfw, dy);
  if (d > 0.22) return vec4(0.0);
  float edge = -d;
  float h = clamp((uv.y - bottom) / max(top - bottom, 0.001), 0.0, 1.0);
  float deep = clamp(edge / 0.5, 0.0, 1.0);
  float lit = clamp(0.6 - 0.55 * uv.x - 0.45 * uv.y, 0.0, 1.0);
  vec3 body = mix(c1, c0, smoothstep(0.1, 0.85, h * 0.65 + lit * 0.4));
  float belly = (1.0 - smoothstep(0.1, 0.48, h)) * smoothstep(0.06, 0.72, deep);
  body = mix(body, c2, 0.74 * belly);
  float shade = fillw(edge - 0.16, 0.32) * smoothstep(0.0, 0.72, 0.55 * uv.x + 0.75 * uv.y);
  body = mix(body, c1 * 0.7, 0.72 * shade);
  float rimMask = fillw(p_rim - edge, 0.18) * fillw(edge - 0.012, 0.12);
  float rimSide = 0.2 + 0.8 * smoothstep(-0.25, 0.5, 0.6 * uv.x - 0.6 * uv.y);
  body = mix(body, c2, 0.92 * rimMask * rimSide);
  vec2 p = uv - vec2(-0.19, 0.02);
  float cs = cos(0.42), sn = sin(0.42);
  vec2 q = vec2(cs * p.x + sn * p.y, -sn * p.x + cs * p.y);
  float shine = fillw((length(vec2(q.x / 0.075, q.y / 0.21)) - 1.0) * 0.075, 0.14);
  float spot = fillw(length(uv - vec2(-0.28, -0.33)) - 0.048, 0.09);
  float crescent = fillw(edge - 0.03, 0.15) * fillw(0.09 - edge, 0.1) * smoothstep(-0.1, 0.6, -0.5 * uv.x + 0.5 * uv.y);
  vec3 glint = mix(c0, c2, 0.55);
  float gain = clamp(p_shine, 0.0, 1.4);
  body = mix(body, glint, gain * (0.92 * shine + 0.75 * spot + 0.8 * crescent));
  float bounce = fillw(edge - 0.045, 0.16) * fillw(0.125 - edge, 0.12) * smoothstep(-0.35, 0.45, -0.55 * uv.x - 0.7 * uv.y);
  body = mix(body, c0, 0.68 * bounce);
  return vec4(inked(body, d), fill(d));
}`,
});

/**
 * A small four-point sparkle with concave curved rays and a bright heart; `pinch` sets how thin the rays are.
 */
export const dewgleam = defineShape({
  name: 'dew-gleam',
  about: 'A small four-point star glint with concave tapered rays around a bright heart.',
  params: { rays: 4, pinch: 0.48, heart: 0.16 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rays = max(p_rays, 2.0);
  float sector = 6.2831853 / rays;
  float a = mod(atan(uv.y, uv.x + 0.00001) + sector * 0.5, sector) - sector * 0.5;
  vec2 q = vec2(cos(a), sin(a)) * r;
  float ex = max(p_pinch, 0.25);
  float star = pow(pow(abs(q.x) + 0.0001, ex) + pow(abs(q.y), ex), 1.0 / ex) - 0.86;
  float heart = r - p_heart;
  float cov = max(fillw(star, 0.22), fillw(heart, 0.12));
  vec3 col = mix(c0, c1, smoothstep(0.1, 0.92, r));
  col = mix(col, c2, 0.5 * fillw(heart, 0.12));
  return vec4(col, cov);
}`,
});

/**
 * A small round bead of dew with a bright heart and a soft shaded rim. It stays well inside its quad so tiny
 * specks never touch the quad border.
 */
export const dewbead = defineShape({
  name: 'dew-bead',
  about: 'A small round bead of dew with a bright heart, a shaded rim and a tiny reflection.',
  params: { radius: 0.52, heart: 0.42 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  if (d > 0.12) return vec4(0.0);
  float t = clamp(r / max(p_radius, 0.001), 0.0, 1.0);
  vec3 body = mix(c0, c1, smoothstep(0.2, 1.0, t));
  body = mix(body, c2, 0.8 * fillw(r - p_radius * p_heart, 0.12));
  float glint = fillw(length(uv - vec2(-0.18, 0.18) * p_radius) - 0.16 * p_radius, 0.08);
  body = mix(body, c2, 0.65 * glint);
  return vec4(inked(body, d), fillw(d, 0.55));
}`,
});
