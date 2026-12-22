import { defineShape } from '../core/define.ts';

export const bronzeFace = defineShape({
  name: 'bronze-star-face',
  about: 'Bevelled metal annulus with rotating cut indices and a recessed sunburst centre.',
  params: { angle: 0, ticks: 24, rim: 0.14, patina: 1, cutA: -1, cutB: 1 },
  glsl: `vec4 shape(vec2 uv) {
  if (uv.x < p_cutA || uv.x >= p_cutB) return vec4(0.0);
  float r = length(uv);
    float a = atan(uv.y, uv.x + 0.00001);
    float theta = a - p_angle;
    float edge = 0.665 - p_rim;
    float shine = cos(a - 2.2) * 0.5 + 0.5;
    float reflection = pow(abs(cos(a + 0.66 + 0.13 * sin(p_angle))), 7.0);
    vec3 alloy = mix(c0, c0 * c0, p_patina * 0.88);
    vec3 metal = alloy * (0.34 + 0.41 * shine + 0.29 * reflection);
    vec3 well = mix(c1 * (0.64 + 0.25 * shine), mix(c0, c1, 0.4) * (0.16 + 0.12 * shine), p_patina);
    float rays = pow(abs(cos(6.0 * theta)), 4.0);
    vec3 paint = well * (0.8 + 0.48 * rays);
    paint = mix(paint, c2 * (0.58 + 0.31 * shine), (1.0 - p_patina) * smoothstep(0.49, 0.55, rays));
    paint = mix(paint, metal, stroke(r - edge * 0.8, 0.013));
    paint = mix(paint, metal, fillw(edge - r, 0.12));
    float cut = abs(fract(theta * p_ticks / 6.2831853 + 0.5) - 0.5);
    float deep = step(0.0, cos(theta * p_ticks * 0.5));
    float mark = max((cut - 0.09) * 3.5 / p_ticks, abs(r - edge - p_rim * 0.48) - p_rim * (0.13 + 0.15 * deep));
    paint = mix(paint, well * 0.52, fillw(mark, 0.034));
    float back = abs(abs(theta - 6.2831853 * floor(theta / 6.2831853)) - 3.14159265);
    float badge = back * 0.55 + abs(r - edge - p_rim * 0.43) - p_rim * 0.39;
    paint = mix(paint, well, fillw(badge, 0.05));
    paint = mix(paint, c0, fillw(badge + 0.02, 0.04));
    paint = mix(paint, well, stroke(r - edge, 0.019));
    paint = mix(paint, c0 * (0.66 + 0.47 * shine), stroke(r - edge + 0.027, 0.017));
    paint = mix(paint, well, stroke(r - 0.629, 0.018));
    paint = mix(paint, mix(c0, c2, reflection * 0.74) * (0.55 + 0.54 * shine), stroke(r - 0.647, 0.019));
    float d = r - 0.67;
    return vec4(inked(paint, d * 3.0), fillw(d, 0.11));
  }`,
});

export const bronzeIndex = defineShape({
  name: 'bronze-star-index',
  about: 'Faceted long hand with a short counterweight and jewelled pivot.',
  params: { width: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
    uv *= 0.8;
    float y = uv.y / p_width;
    float edge = abs(y) + max(uv.x / 0.72, -uv.x / 0.31) - 1.0;
    float d = min(edge * p_width, length(uv) - p_width * 1.22);
    vec3 paint = mix(c0, c2, 0.62 * step(0.0, uv.y));
    paint = mix(paint, c1 * 0.63, step(uv.x, 0.0));
    paint = mix(paint, c0, fillw(length(uv) - p_width * 1.19, 0.08));
    paint = mix(paint, c1 * 0.47, fillw(length(uv) - p_width * 0.88, 0.06));
    paint = mix(paint, c2, fillw(length(uv) - p_width * 0.51, 0.04));
    return vec4(inked(paint, d * 3.4), fillw(d, 0.08));
  }`,
});

export const starCircuit = defineShape({
  name: 'bronze-star-circuit',
  about: 'A thin line of light linking the star sockets the hand has passed.',
  params: { angle: 0, sweep: 0, width: 0.02, cutA: -1, cutB: 1 },
  glsl: `vec4 shape(vec2 uv) {
  if (uv.x < p_cutA || uv.x >= p_cutB) return vec4(0.0);
  float a = mod(p_angle - atan(uv.y, uv.x + 0.00001), 6.2831853);
    float d = abs(length(uv) - 0.816) - p_width * 0.5;
    float current = smoothstep(-0.03, 0.03, p_sweep - a);
    vec3 paint = mix(c1 * 0.35, mix(c0, c2, exp(-abs(a - p_sweep) * 2.0)), current);
    return vec4(paint, max(fillw(d, 0.03), EDGE * current * 0.45 * halo(max(d, 0.0), 0.045)));
  }`,
});

export const starSocket = defineShape({
  name: 'bronze-star-socket',
  about: 'Five-pointed, folded star inset that comes alight from its centre.',
  params: { lit: 0, flare: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float r = length(uv);
    float a = atan(uv.x, uv.y + 0.00001);
    float fold = abs(mod(a + 0.62831853, 1.25663706) - 0.62831853);
    vec2 q = vec2(cos(fold), sin(fold)) * r;
    float d = dot(q - vec2(0.78, 0.0), vec2(0.371, 0.929));
    vec3 shadow = c1 * 0.23;
    float facet = step(0.0, sin(5.0 * a));
    vec3 lit = mix(c0, c2, (0.13 + 0.37 * facet + 0.44 * p_flare) * fillw(d + 0.055, 0.14));
    vec3 paint = mix(mix(c0 * 0.51, shadow, fillw(d + 0.07, 0.22)), lit, p_lit);
    float shine = EDGE * (0.37 * p_lit + 0.55 * p_flare) * halo(r, 0.88);
    return vec4(inked(paint, d * 1.6), max(fillw(d, 0.32), shine));
  }`,
});
