import { defineShape } from '../core/index.ts';

// The fire is a small upright flame whose heat swells and settles with the pulse of the whole grove.
export const forestFire = defineShape({
  name: 'forest-fire',
  about: 'A pulsing campfire flame with a hot heart, ragged tongues and a soft halo.',
  params: { heat: 1, phase: 0, sway: 1, tall: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float h = clamp(p_heat, 0.0, 1.2);
  float t = p_phase;
  float y = (uv.y + 1.0) * 0.5;
  float lean = p_sway * (0.15 * y * y * sin(2.0 * t - y * 2.4 + PLAY * 6.2832)
    + 0.05 * y * sin(3.0 * t + 0.7));
  float xr = uv.x - lean;
  float rise = smoothstep(0.0, 0.2, y);
  float taper = 1.0 - smoothstep(0.24, 0.96, y / max(0.4, p_tall));
  float teeth = 0.09 * sin(y * 15.0 - 4.0 * t + uv.x * 5.0) * smoothstep(0.3, 0.9, y) * (1.0 - smoothstep(0.72, 0.94, y));
  float w = (0.6 * (0.72 + 0.36 * h) * rise * taper + teeth) * (0.76 + 0.3 * sin(y * 4.0 + 2.0 * t));
  float d = (abs(xr) - max(w, 0.0)) * 0.62;
  d = max(d, (0.04 - y) * 0.8);
  float inside = clamp(-d, 0.0, 1.0);
  float pulse = clamp(0.58 + 0.42 * h, 0.0, 1.15);
  if (EDGE < 0.2) {
    vec3 col = mix(c0, c1, smoothstep(0.03, 0.22, inside));
    col = mix(col, c2, smoothstep(0.2, 0.46, inside) * pulse);
    return vec4(inked(col, d), fill(d));
  }
  float body = fill(d);
  float border = smoothstep(0.0, 0.26, min(1.0 - abs(uv.x), 1.0 - abs(uv.y)));
  float glow = halo(max(d, 0.0), 0.46) * border;
  vec3 col = mix(c0, c1, smoothstep(0.02, 0.24, inside + 0.1));
  col = mix(col, c2, smoothstep(0.18, 0.48, inside) * pulse);
  float a = body * (0.94 + 0.06 * pulse) + glow * 0.5 * pulse;
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

// Shafts fan out from the fire; each direction is either a gap between trunks or a dark trunk, and leaf shadow
// breaks every beam along its length. Noise drifts in a small circle in noise space so the loop closes exactly.
export const forestShafts = defineShape({
  name: 'forest-shafts',
  about: 'Shafts of warm light fanning from a fire through gaps between trunks, broken by leaf shadows.',
  params: { heat: 1, phase: 0, rays: 8, leaf: 0.8, sway: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float t = p_phase;
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float k = max(1.0, floor(p_rays + 0.5));
  float wob = p_sway * (0.2 * sin(a * 2.0 + t + PLAY * 6.2832) + 0.07 * sin(a * 5.0 - 2.0 * t));
  float s = a / 6.2831853 * k + wob + 0.5;
  float id = floor(s);
  float fr = fract(s);
  float h1 = hash21(vec2(id + 7.0, 2.0));
  float h2 = hash21(vec2(id + 3.0, 9.0));
  float h3 = hash21(vec2(id + 1.0, 5.0));
  float width = 0.28 + 0.28 * h1;
  float e = 1.0 - abs(fr - 0.5) * 2.0;
  float beam = smoothstep(1.0 - width, 1.0, e) * smoothstep(0.08, 0.28, h2);
  float reach = 0.68 + 0.28 * h3;
  float near = smoothstep(0.07, 0.24, r);
  float far = 1.0 - smoothstep(reach * 0.55, reach, r);
  vec2 q = vec2(cos(a), sin(a));
  vec2 circ = 0.55 * vec2(cos(t), sin(t));
  float n1 = vnoise(q * 2.7 + vec2(r * 3.0, 0.0) + circ);
  float n2 = vnoise(q * 5.2 - vec2(r * 4.6, 0.0) + circ.yx * 1.7 + 3.7);
  float leafAmt = clamp(p_leaf * (EDGE < 0.2 ? 0.32 : 1.0), 0.0, 1.15);
  float leaf = clamp(mix(1.0, 0.45 + 0.7 * (0.62 * n1 + 0.38 * n2), leafAmt), 0.0, 1.15);
  float dir = 0.42 + 0.58 * smoothstep(-0.85, 0.15, sin(a));
  float lum = 0.55 + 0.45 * clamp(p_heat, 0.0, 1.15);
  float energy = beam * leaf * near * far * dir * lum * 2.1;
  vec3 col = mix(c0, c1, smoothstep(0.2, 0.62, energy));
  col = mix(col, c2, smoothstep(0.78, 1.12, energy));
  if (EDGE < 0.2) {
    float cut = 0.32;
    float d = -(energy - cut) * 0.4;
    vec3 flatc = mix(c0, c1, smoothstep(cut, cut + 0.18, energy));
    flatc = mix(flatc, c2, smoothstep(cut + 0.35, cut + 0.6, energy));
    return vec4(inked(flatc, d), fill(d));
  }
  return vec4(col, clamp(energy * 0.72, 0.0, 1.0));
}`,
});

// The forest floor: a warm pool of firelight broken into drifting leaf-shadow patches.
export const forestDapple = defineShape({
  name: 'forest-dapple',
  about: 'A pool of dappled firelight on the floor with slowly moving leaf shadows.',
  params: { heat: 1, phase: 0, leaf: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float t = p_phase;
  float r = length(uv);
  vec2 circ = 0.6 * vec2(cos(t), sin(t));
  float wob = 0.12 * vnoise(uv * 2.1 + circ);
  float pool = 1.0 - smoothstep(0.15, 0.96, r + wob);
  float n1 = vnoise(uv * vec2(3.1, 2.8) + circ);
  float n2 = vnoise(uv * vec2(5.4, 4.9) + circ.yx * 1.6 + 7.3);
  float thr = -0.45 + 0.95 * clamp(p_leaf, 0.0, 1.2);
  float dap = smoothstep(thr, thr + 0.24, 0.62 * n1 + 0.38 * n2);
  float lum = 0.55 + 0.45 * clamp(p_heat, 0.0, 1.15);
  float energy = pool * mix(0.45, 1.2, dap) * lum * 1.25;
  vec3 col = mix(c0, c1, smoothstep(0.3, 0.75, energy));
  col = mix(col, c2, smoothstep(0.9, 1.25, energy));
  if (EDGE < 0.2) {
    float cut = 0.4;
    float d = -(energy - cut) * 0.42;
    vec3 flatc = mix(c0, c1, smoothstep(cut, cut + 0.2, energy));
    flatc = mix(flatc, c2, smoothstep(cut + 0.42, cut + 0.72, energy));
    return vec4(inked(flatc, d), fill(d));
  }
  return vec4(col, clamp(energy * 0.78, 0.0, 1.0));
}`,
});

// Overhead foliage hanging in from the top of the frame, dark against the glow with edges lit from below.
export const forestCanopy = defineShape({
  name: 'forest-canopy',
  about: 'Hanging leaf clumps silhouetted against the fire, with gaps and lower edges lit by it.',
  params: { heat: 1, phase: 0, cover: 0.8, sway: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float t = p_phase;
  float x = uv.x;
  float drift = p_sway * (0.16 * sin(t + x * 1.8 + PLAY * 6.2832) + 0.06 * sin(2.0 * t - x * 3.4));
  float lobe = vnoise(vec2(x * 2.6 + drift, 0.35 + 0.2 * sin(t)));
  float hang = p_cover * 1.45 * (0.3 + 0.7 * smoothstep(0.28, 0.82, lobe));
  float edge = 0.86 - hang
    + 0.1 * sin(x * 7.3 - t)
    + 0.06 * sin(x * 15.0 + 2.0 * t)
    + 0.05 * sin(x * 24.0 + drift * 4.0);
  float top = 0.9 + 0.05 * sin(x * 2.4 + 1.4);
  float inside = min(uv.y - edge, top - uv.y);
  inside = min(inside, (lobe - 0.3) * 2.6);
  inside = min(inside, (0.92 - abs(x)) * 1.4);
  float n = vnoise(uv * vec2(4.6, 5.8) + vec2(0.12 * sin(t), 0.0));
  float n2 = vnoise(uv * vec2(9.5, 10.5) + vec2(0.16 * cos(t), 1.3));
  float clump = 0.6 * n + 0.4 * n2;
  inside = min(inside, (clump - 0.24) * 1.5);
  float d = -inside * 0.85;
  float rim = 1.0 - smoothstep(0.0, 0.22, inside);
  float lum = 0.55 + 0.45 * clamp(p_heat, 0.0, 1.15);
  if (EDGE < 0.2) {
    vec3 col = mix(c0, c1, smoothstep(0.56, 0.76, clump) * (0.25 + 0.4 * lum));
    col = mix(col, c2, smoothstep(0.32, 0.72, rim) * lum);
    return vec4(inked(col, d), fill(d));
  }
  vec3 col = mix(c0, c1, smoothstep(0.5, 0.84, clump + rim * 0.2) * (0.3 + 0.45 * lum));
  col = mix(col, c2, smoothstep(0.22, 0.82, rim * 0.9 + clump * 0.1) * lum);
  float border = smoothstep(0.0, 0.22, min(1.0 - abs(uv.x), 1.0 - abs(uv.y)));
  float a = border * (fill(d) * (0.92 + 0.08 * clump) + halo(max(d, 0.0), 0.16) * 0.18 * lum);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

// Plain shape fallback for the trunk mesh on hosts that draw no triangles: a stand of dark trunks with warm edges.
export const treeTrunks = defineShape({
  name: 'tree-trunks',
  about: 'A row of dark tree trunks with firelit edges, standing on the forest floor.',
  params: { heat: 1, phase: 0, count: 5, spread: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float ground = -0.9;
  float t = p_phase;
  float best = 1.0;
  float shade = 0.0;
  float n = clamp(floor(p_count + 0.5), 1.0, 5.0);
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float has = step(fi + 0.5, n);
    float cx = (fi - (n - 1.0) * 0.5) * 0.33 * p_spread;
    cx += (hash21(vec2(fi + 3.0, 7.0)) - 0.5) * 0.09;
    float lean = (hash21(vec2(fi + 9.0, 2.0)) - 0.5) * 0.12;
    lean += 0.02 * sin(t + fi * 1.7);
    float w = 0.085 + 0.035 * hash21(vec2(fi + 5.0, 1.0));
    float y = (uv.y - ground) / (1.0 - ground);
    float x = uv.x - cx - lean * y * y;
    float taper = w * max(0.03, 1.0 - clamp(y, 0.0, 1.0));
    float d = (abs(x) - taper) * 0.9;
    d = max(d, (0.015 - y) * 0.8);
    d = max(d, (y - 0.985) * 0.8);
    d = mix(1.0, d, has);
    best = min(best, d);
    float edge = smoothstep(taper, taper * 0.5, abs(x));
    float lit = edge * (0.3 + 0.7 * clamp(y, 0.0, 1.0));
    shade = max(shade, lit * has);
  }
  vec3 col = mix(c0, c1, smoothstep(0.3, 0.85, shade));
  col = mix(col, c2, smoothstep(0.7, 0.98, shade));
  if (EDGE < 0.2) return vec4(inked(col, best), fill(best));
  return vec4(col, fill(best));
}`,
});
