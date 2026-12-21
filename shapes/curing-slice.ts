import { defineShape } from '../core/index.ts';

// The front edge is a second, lower copy of the top. Project both onto
// the same scan coordinate so each strip of gel sets through its depth.
export const curingSlice = defineShape({
  name: 'curing-slice',
  about: 'A rippling slice of gel that stiffens into polished facets behind a travelling line.',
  params: { front: 0, depth: 0.23, ripple: 0.05, facets: 6, phase: 0, scale: 1, end: 0 },
  glsl: `vec4 shape(vec2 uv) {
    if (abs(p_end) > 0.5) uv.x *= 0.28;
    else if (p_scale > 1.0) uv.y *= 0.55;
    float slice = uv.x / p_scale;
#ifdef SHADER_TYPE
    if (abs(p_end) > 0.5) uv.x = p_end * 0.7 + slice * 0.62;
#else
    if (abs(p_end) > 0.5) {
      slice = uv.x / 0.62;
      uv.x += p_end * 0.7;
    } else uv.y *= p_scale;
#endif
    uv.y += p_depth * 0.5;
    if (abs(uv.x) > 0.86 || abs(uv.y) > 0.23 + p_depth * 0.5 + 1.38 * p_ripple) return vec4(0.0);
    float fluid = smoothstep(p_front - 0.06, p_front + 0.06, uv.x);
    float wave = p_ripple * fluid * (sin(uv.x * 10.0 + p_phase) + 0.38 * sin(uv.x * 19.0 - p_phase));
    float y = uv.y - wave - p_depth * 0.5;
    float z = clamp(y + 0.19, -p_depth, 0.0);
    vec2 top = vec2(uv.x - 0.62 * y, y);
    // Intersect the three pairs of planes of the extruded parallelogram.
    // Round the ends more while the resin is liquid.
    float bevel = mix(0.025, 0.135, fluid);
    float cap = abs(uv.x) - 0.8178;
    float faceY = abs(y + 0.5 * p_depth) - 0.5 * p_depth;
    float slope = (abs(top.x - 0.31 * p_depth) - 0.70 - 0.31 * p_depth) * 0.85;
    vec2 q = vec2(max(cap,slope),faceY - 0.19) + bevel;
    float body = min(max(q.x,q.y),0.0) + length(max(q,0.0)) - bevel;
    vec2 r = abs(top) - vec2(0.70, 0.19) + bevel;
    float lid = min(max(r.x,r.y),0.0) + length(max(r,0.0)) - bevel;
    if (abs(p_end) > 0.5) {
      float endFace = max(abs(slice) - 0.2, max(slice - y - p_depth, y - slice - 0.075));
#ifdef SHADER_TYPE
      body = endFace;
#else
      body = max(body, endFace);
#endif
      z = clamp(y - slice, -p_depth, 0.0);
    } else if (p_scale > 1.0) body = max(body, lid);
#ifdef SHADER_TYPE
    else body = max(body, max(y + 0.085, uv.x - 0.59));
#endif
    float column = (uv.x + 0.82) * p_facets / 1.64;
    float band = fract(column);
    float level = clamp(1.0 + z / p_depth, 0.0, 1.0);
    float face = step(band, level);
    vec3 crystal = mix(c1,c0,0.17 + 0.38 * face + 0.21 * level);
    crystal = mix(crystal,c2,0.36 * step(0.88,band));
    vec3 jelly = mix(c1,c0,0.20 + 0.60 * level * level);
    vec2 cell = vec2((band - 0.5) * 1.64 / p_facets, z + p_depth * (0.55 + 0.17 * sin(floor(column) * 5.0)));
    float air = length(cell) - 0.026 - 0.012 * sin(floor(column) * 3.8);
    jelly = mix(jelly,c2,0.82 * stroke(air,0.014));
    vec3 side = mix(crystal,jelly,fluid);
    float glint = fract((top.x - 0.75 * top.y) * 2.5);
    vec3 finish = mix(c0,c2,0.24 + 0.42 * step(0.7,glint) + 0.15 * step(0.94,glint));
    vec3 wet = mix(c1,c0,0.58 + 0.30 * cos(11.0 * y));
    wet = mix(wet,c2,0.78 * fillw(abs(y - 0.10) - 0.022,0.06) * fillw(abs(top.x) - 0.53,0.1));
    vec3 col = mix(side,mix(finish,wet,fluid),fillw(lid,0.16));
    col = mix(col,c2,0.86 * stroke(lid + 0.018,0.021));
    return vec4(inked(col,body),fillw(body,0.28));
  }`,
});

export const curingGlints = defineShape({
  name: 'curing-glints',
  about: 'Tiny four-point reflections form in the set material just behind the scan.',
  params: { count: 14, depth: 0.25, radius: 0.06, scale: 1 },
  glsl: `vec4 shape(vec2 uv) {
    uv.y *= 0.55;
#ifndef SHADER_TYPE
    uv.y *= p_scale;
#endif
    uv.y += p_depth * 0.5;
    float tick = U * p_count;
    float column = (uv.x + 0.7) * p_count / 1.4;
    if (abs(uv.y - p_depth * 0.5) > 0.16 + 1.7 * p_radius || abs(column - tick + 2.0) > 2.0 + p_count * p_radius * 1.25) return vec4(0.0);
    float d = 2.0;
    for (int i = 0; i < 4; i++) {
      float n = floor(tick) - float(i);
      float age = (tick - n) * 0.25;
      float seed = hash21(vec2(n,PLAY));
      vec2 pos = vec2(1.4 * (n / p_count - 0.5), p_depth * 0.5 + (seed - 0.5) * 0.32);
      vec2 a = abs(uv - pos);
      float star = min(a.x + 4.0 * a.y, a.y + 3.6 * a.x);
      float radius = p_radius * sin(3.14159 * age) * (0.7 + seed);
      if (n >= 1.0) d = min(d,star - radius);
    }
    return vec4(mix(c0,c1,fillw(d + 0.038,0.04)),fillw(d,0.06));
  }`,
});
