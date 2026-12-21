import { defineShape } from '../core/define.ts';

export const beachSun = defineShape({
  name: 'beach-evening-sun', about: 'Low sun cut into strips just above the horizon.',
  params: { radius: 0.21, dusk: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv - vec2(0.39, 0.385 - 0.155 * p_dusk);
    float d = max(length(q) - p_radius, 0.225 - uv.y);
    float bands = abs(fract((uv.y - 0.22) * 20.0) - 0.5) * 0.05;
    d = max(d, min(0.005 - bands, 0.36 - uv.y));
    float dome = max(length(vec2(uv.x, (uv.y + 0.14) * 0.93)) - 0.865, 0.211 - uv.y);
    vec3 sky = mix(c0, c2, smoothstep(0.15, 0.7, uv.y) * 0.83 + 0.15 * p_dusk);
    sky = mix(sky, c1, 0.28 * halo(max(0.0, length(q) - p_radius), 0.24));
    vec3 col = mix(sky, mix(c1, c0, 0.23 * p_dusk), fillw(d, 0.1));
    return vec4(inked(col, 4.0 * dome), fillw(dome, 0.14));
  }`,
});

export const beachShore = defineShape({
  name: 'beach-evening-shore', about: 'Foam curls onto a scalloped bank beneath broken reflections.',
  params: { phase: 0, tide: 0.03, time: 0, dusk: 0, sea: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x;
    float y = uv.y;
    float swash = 0.022 + 0.043 * sin(x * 4.6 + p_phase) + p_tide * sin(p_time + x * 3.0)
      + 0.012 * sin(15.0 * x + p_time) + 0.006 * sin(31.0 * x - p_time);
    float edge = length(vec2(x, (y + 0.24) * 1.39)) - 0.953;
    float d = max(edge, y - 0.225);
    vec3 col;
    if (p_sea > 0.5) {
      d = max(d, swash - y);
      float row = floor(y * 39.0);
      float streak = sin(x * 23.0 + row * 8.71 + p_time * 1.3);
      float reflection = abs(x - 0.43 + streak * 0.046) - 0.095 - 0.07 * sin(row * 8.0 + p_time);
      float glint = fillw(max(reflection, -streak - 0.24), 0.09);
      float foam = fillw(y - swash - 0.021 - 0.007 * sin(24.0 * x), 0.04);
      col = mix(c0, c1, smoothstep(-0.04, 0.21, y) * 0.71 + 0.12 * streak);
      col = mix(col, c2, max(foam, glint * 0.86));
    } else {
      d = max(d, y - swash - 0.012);
      float curl = sin(x * 6.0 + p_phase) * 0.046;
      d += 0.012 * sin(21.0 * x + y * 8.0) * smoothstep(0.1, 0.6, -y);
      float sand = vnoise(vec2(x * 24.0, y * 83.0) + p_phase);
      float wet = smoothstep(-0.12, -0.06, y - swash + 0.018 * sin(12.0 * x));
      float ridge = smoothstep(0.86, 1.0, sin((y + curl) * 39.0)) * smoothstep(0.48, 0.8, sand);
      col = mix(c0, c2, 0.15 + 0.27 * smoothstep(-0.86, 0.0, y) + 0.18 * ridge);
      col = mix(col, c1, 0.2 * wet + 0.14 * p_dusk + 0.11 * sand);
    }
    return vec4(inked(col, 4.0 * d), fillw(d, 0.14));
  }`,
});

export const beachPalm = defineShape({
  name: 'beach-evening-palm', about: 'A bent palm and its ground projection share the same pointed fronds.',
  params: { x: 0, y: 0, height: 1, lean: 0.1, fan: 1, cast: 0, length: 0.55, dusk: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv - vec2(p_x, p_y);
    float v = q.y * (1.0 - 2.0 * p_cast);
    float t = clamp(v / p_length, 0.0, 1.0);
    float side = p_cast * p_length * (-0.25 - 0.16 * p_x);
    float arc = p_lean * (1.64 * t - 0.64 * t * t) + side * t;
    float thick = p_height * (0.043 - t * 0.016) * (1.0 + 0.28 * p_cast);
    float stem = max(abs(q.x - arc) - thick, max(-v - 0.014, v - p_length));
    float r = p_fan * p_height;
    vec2 top = vec2(q.x - p_lean - side, v - p_length);
    float squash = mix(1.0, 0.18 + 0.98 * p_length, p_cast);
    top.y /= squash;
    float leaves = length(top) - 0.052 * r;
    for (int i = 0; i < 6; i++) {
      float j = floor(float(i) * 0.5);
      float sideLeaf = mod(float(i), 2.0) * 2.0 - 1.0;
      float w = (0.175 + 0.097 * sin(j * 1.7)) * r * (1.0 + sideLeaf * p_lean);
      float s = clamp(top.x * sideLeaf / w, 0.0, 1.0);
      float h = (0.135 - j * 0.154 + 0.038 * sideLeaf) * s + (0.30 + 0.1 * j) * s * (1.0 - s);
      float blade = (0.024 * (1.0 - s) + 0.065 * sin(3.14159 * s)) * r;
      blade *= 1.0 - 0.28 * smoothstep(0.64, 1.0, sin(s * 31.0 + j));
      float d = length(top - vec2(sideLeaf * s * w, r * h)) - blade;
      leaves = min(leaves, d);
    }
    float dist = min(stem, leaves * squash);
    float rim = smoothstep(0.38, 1.0, (q.x - arc) / thick);
    vec3 trunk = mix(c0 * 0.29, c2, 0.32 * rim + 0.1 * step(0.81, fract(t * 11.0)));
    vec3 frond = mix(c0 * 0.26, c1, 0.19 * smoothstep(-0.075, 0.16, top.y));
    vec3 shade = mix(c0, c1, 0.12 + 0.14 * t) * (0.41 + 0.24 * p_dusk);
    vec3 col = mix(leaves < stem ? frond : trunk, shade, p_cast);
    return vec4(inked(col, dist * 5.0), fillw(dist, 0.066 + 0.04 * p_cast));
  }`,
});
