// Shapes for `earth.tiny-dirt-mounds`: scuffed soil marks on the ground plane where little heaps push up, and
// the 2D fallback silhouette of the scattered heaps used by hosts that cannot draw the 3D meshes.
import { defineShape } from '../core/define.ts';

/** Little scoured soil marks spreading on the ground plane under the emerging heaps. */
export const dirtScuff = defineShape({
  name: 'dirt-mounds-scuff',
  about: 'A scatter of small ragged soil scuff marks on the ground, each with a lit lip, a shaded hollow and crumb flecks of the third colour.',
  params: {
    /** Radius of the patch in effect units. */
    radius: 1.55,
    /** Number of scuff marks, rounded to a whole number (1..8). */
    marks: 7,
    /** Emerge progress: each mark grows in after its own seed delay. */
    open: 0,
    /** Retreat progress: each mark shrinks away after its own seed delay. */
    close: 0,
    /** Seed phase for the mark scatter. */
    phase: 0,
    /** Contrast of the lit and shaded sides. */
    lit: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float R = max(p_radius, 0.05);
  vec2 g = q / R;
  float ph = p_phase;
  float n = clamp(floor(p_marks + 0.5), 1.0, 8.0);
  float bestD = 10.0;
  float bestRad = 0.0;
  vec3 bestCol = c1;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < n) {
      float h1 = hash21(vec2(fi * 1.7 + ph, 2.3));
      float h2 = hash21(vec2(fi * 2.9 + ph, 7.1));
      float h3 = hash21(vec2(fi * 4.3 + ph, 11.7));
      float ang = h1 * 6.2831853;
      vec2 c = vec2(cos(ang), sin(ang) * 0.92) * sqrt(h2) * 0.82;
      float mr = mix(0.14, 0.27, h3);
      float open = clamp((p_open - h1 * 0.30) / 0.34, 0.0, 1.0);
      float close = clamp((p_close - h3 * 0.25) / 0.42, 0.0, 1.0);
      float grow = smoothstep(0.0, 0.55, open) * (1.0 - close);
      if (grow > 0.01) {
        float rad = mr * grow;
        vec2 d = (g - c) / rad;
        float dist = length(d);
        float nz = vnoise(d * 2.1 + vec2(fi * 3.7, ph));
        float radW = rad * R;
        float sd = (dist + (nz - 0.5) * 0.45 - 1.0) * radW;
        if (sd < bestD) {
          bestD = sd;
          bestRad = radW;
          float side = clamp((-d.x * 0.62 + d.y * 0.55) / max(dist, 0.001), -1.0, 1.0);
          float sh = side * (0.4 + 0.6 * p_lit);
          vec3 col = mix(c1, c0, smoothstep(-0.45, 0.25, sh));
          col = mix(col, c2, smoothstep(0.1, 0.72, sh) * 0.85);
          col = mix(col, c1, (1.0 - smoothstep(0.18, 0.62, dist)) * 0.72);
          float crumb = vnoise(d * 4.6 + vec2(ph * 2.0, fi * 5.1));
          col = mix(col, c2, smoothstep(0.5, 0.84, crumb) * (0.4 + 0.35 * (1.0 - smoothstep(0.5, 0.95, dist))));
          bestCol = col;
        }
      }
    }
  }
  float qd = max(max(SIZE.x, SIZE.y), 0.01);
  float dUv = bestD / qd;
  float detail = clamp(bestRad / qd, 0.04, 0.5);
  float a = fillw(dUv, detail);
  if (a < 0.003) return vec4(0.0);
  return vec4(inked(bestCol, dUv), a);
}`,
});

/** The scattered heaps in ground perspective as a flat fallback for hosts without the 3D meshes. */
export const dirtMoundsFlat = defineShape({
  name: 'dirt-mounds-flat',
  about: 'A scatter of small rounded dirt heaps standing on a ground plane in perspective, lit from the upper left with shaded flanks and accent crumb flecks.',
  params: {
    /** Radius of the patch in effect units. */
    radius: 1.55,
    /** Half-depth of the patch on screen in effect units. */
    depth: 0.65,
    /** Number of heaps drawn, rounded to a whole number (1..8). */
    marks: 4,
    /** Half-width of the largest heap in effect units. */
    size: 0.26,
    /** Emerge progress: each heap rises after its own seed delay. */
    open: 0,
    /** Retreat progress: each heap sinks away after its own seed delay. */
    close: 0,
    /** Seed phase for the heap scatter. */
    phase: 0,
    /** Offset of the ground line from the quad centre, in effect units. */
    base: 0,
    /** Contrast of the lit and shaded sides. */
    lit: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float sx = uv.x * SIZE.x;
  float sy = uv.y * SIZE.y + p_base;
  float R = max(p_radius, 0.05);
  float ph = p_phase;
  float n = clamp(floor(p_marks + 0.5), 1.0, 8.0);
  float bestD = 10.0;
  float bestRad = 0.0;
  vec3 bestCol = c1;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < n) {
      float h1 = hash21(vec2(fi * 1.7 + ph, 4.1));
      float h2 = hash21(vec2(fi * 2.9 + ph, 8.3));
      float h3 = hash21(vec2(fi * 4.3 + ph, 12.9));
      float ang = h1 * 6.2831853;
      float rr = sqrt(h2) * 0.84;
      float gx = cos(ang) * rr;
      float gd = sin(ang) * rr;
      float open = clamp((p_open - h1 * 0.30) / 0.34, 0.0, 1.0);
      float close = clamp((p_close - h3 * 0.25) / 0.42, 0.0, 1.0);
      float grow = smoothstep(0.0, 0.55, open) * (1.0 - close);
      if (grow > 0.004) {
        float persp = 1.0 - 0.20 * gd;
        float r = max(p_size * mix(0.55, 1.0, h3) * persp * grow, 0.001);
        float hgt = r * 0.95;
        float footY = gd * p_depth;
        float dx = sx - gx * R;
        float dy = sy - footY;
        float ax = dx / r;
        float ay = dy / hgt;
        float lump = (vnoise(vec2(ax * 2.3 + fi * 3.1, ay * 2.3 + ph * 1.7)) - 0.5) * 0.22;
        float sd = (length(vec2(ax, ay)) + lump - 1.0) * min(r, hgt);
        sd = max(sd, -dy - 0.03 * r);
        if (sd < bestD) {
          bestD = sd;
          bestRad = r;
          float light = clamp(0.55 - 0.55 * ax + 0.30 * ay, 0.0, 1.0);
          float grain = vnoise(vec2(ax * 5.0 + fi * 2.7 + ph, ay * 5.0 + ph));
          vec3 col = mix(c1, c0, smoothstep(0.22, 0.82, light + 0.12 * (p_lit - 1.0)));
          col = mix(col, c2, smoothstep(0.55, 0.92, grain) * 0.30 * (1.0 - smoothstep(0.6, 1.0, ay)));
          col = mix(col, c2, smoothstep(0.58, 0.95, light) * (0.65 * p_lit));
          col = mix(col, c1, (1.0 - smoothstep(0.0, 0.30, ay)) * 0.45);
          bestCol = col;
        }
      }
    }
  }
  float qd = max(max(SIZE.x, SIZE.y), 0.01);
  float dUv = bestD / qd;
  float detail = clamp(bestRad / qd, 0.04, 0.5);
  float a = fillw(dUv, detail);
  if (a < 0.003) return vec4(0.0);
  return vec4(inked(bestCol, dUv), a);
}`,
});
