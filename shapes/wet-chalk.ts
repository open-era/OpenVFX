import { defineShape } from '../core/define.ts';

// Wet chalk shapes. A letter is built from its 5 by 7 cell mask as a thick, grainy chalk stroke that can be written
// on, soaked from the bottom, sag downward under its own wet weight and finally wash away. The runs are the rivulets
// that slide down the face below a letter, and the pool is the wet chalk slurry gathered on the floor.

const CELL = `
float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float cbit(float mask, float col) {
  return mod(floor(mask / exp2(col)), 2.0);
}
float cell(float g, vec2 q, vec2 c, float on) {
  if (on < 0.5) return g;
  return min(g, sdBox(q - c, vec2(0.45)) - 0.15);
}
float cellRow(float g, vec2 q, float cy, float m) {
  g = cell(g, q, vec2(-2.0, cy), cbit(m, 0.0));
  g = cell(g, q, vec2(-1.0, cy), cbit(m, 1.0));
  g = cell(g, q, vec2(0.0, cy), cbit(m, 2.0));
  g = cell(g, q, vec2(1.0, cy), cbit(m, 3.0));
  g = cell(g, q, vec2(2.0, cy), cbit(m, 4.0));
  return g;
}
float glyphD(vec2 q) {
  float g = 100.0;
  g = cellRow(g, q, 3.0, p_r0);
  g = cellRow(g, q, 2.0, p_r1);
  g = cellRow(g, q, 1.0, p_r2);
  g = cellRow(g, q, 0.0, p_r3);
  g = cellRow(g, q, -1.0, p_r4);
  g = cellRow(g, q, -2.0, p_r5);
  g = cellRow(g, q, -3.0, p_r6);
  return g;
}`;

export const chalkLetter = defineShape({
  name: 'wet-chalk-letter',
  about: 'One thick chalk letter from a 5 by 7 cell mask: dry grainy strokes that can be written on, soaked from the bottom, sag downward and wash away. c0 dry chalk, c1 wet shade, c2 wet gloss and dust highlight.',
  params: {
    r0: 0, r1: 0, r2: 0, r3: 0, r4: 0, r5: 0, r6: 0,
    write: 1, soak: 0, sag: 0.5, erode: 0, tooth: 0.7,
  },
  glsl: `${CELL}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(3.2, 5.2);
  float wob = vnoise(vec2(q.y * 0.9 + SEED * 4.0, SEED * 7.0)) - 0.5;
  float level = p_soak * 7.6 - (q.y + 3.5) + wob * 1.3;
  float wet = clamp(level / 1.6, 0.0, 1.0);
  float sagK = p_sag * smoothstep(0.04, 0.85, p_soak);
  vec2 qs = vec2(q.x, q.y < 0.0 ? q.y / (1.0 + sagK * 0.42) : q.y);
  float d = glyphD(qs);
  // Ragged chalk edge and coarse powder grain; soaking smooths the edge out.
  float rough = (vnoise(q * 1.25 + vec2(SEED * 11.0, SEED * 3.0)) - 0.5) * 0.17
              + (vnoise(q * 3.1 - vec2(SEED * 5.0, SEED * 7.0)) - 0.5) * 0.06;
  float grain = clamp(0.5 * vnoise(q * 2.1 + vec2(SEED * 3.0, SEED * 5.0))
                    + 0.5 * vnoise(q * 4.7 - vec2(SEED * 8.0, SEED * 2.0)), 0.0, 1.0);
  float dE = d + rough * p_tooth * (1.0 - 0.62 * wet);
  // A ragged front writes the letter from left to right.
  float front = mix(-3.4, 3.4, clamp(p_write, 0.0, 1.0));
  float xw = q.x + (vnoise(vec2(q.y * 1.6 + SEED * 4.0, SEED * 2.0)) - 0.5) * 0.85;
  float reveal = 1.0 - smoothstep(-0.22, 0.12, xw - front);
  // Dry chalk skips at the broken edge; wet chalk fills them in.
  float pin = smoothstep(0.70, 0.92, vnoise(q * 2.5 + vec2(SEED * 17.0, SEED * 19.0)));
  pin *= 1.0 - smoothstep(-0.42, -0.10, d);
  // The wet letter washes off the face from the bottom up.
  float wash = vnoise(q * 1.5 + vec2(SEED * 13.0, SEED * 5.0)) + (q.y + 3.5) * 0.085;
  float gone = smoothstep(0.0, 0.22, p_erode * 2.1 - wash);
  float dN = dE / 5.2;
  float cover = fillw(dN, 0.16) * reveal * (1.0 - gone);
  cover *= 1.0 - pin * (1.0 - wet) * p_tooth * 0.72;
  // Lit from the upper left, dry pale grain over deeper wet pigment with a moving gloss.
  float gx = glyphD(qs + vec2(0.11, 0.0)) - glyphD(qs - vec2(0.11, 0.0));
  float gy = glyphD(qs + vec2(0.0, 0.11)) - glyphD(qs - vec2(0.0, 0.11));
  vec2 n = normalize(vec2(gx, gy) + vec2(1e-4, 1e-4));
  float light = clamp(0.5 + 0.5 * dot(n, normalize(vec2(-0.5, 0.86))), 0.0, 1.0);
  float depth = clamp(-d / 2.6, 0.0, 1.0);
  vec3 dryCol = mix(c1, c0, clamp(0.38 + 0.62 * light + 0.22 * (grain - 0.5), 0.0, 1.0));
  dryCol = mix(dryCol, c2, 0.20 * smoothstep(0.55, 0.92, grain) * p_tooth);
  vec3 wetCol = mix(c1, c0, clamp(0.18 + 0.36 * light, 0.0, 1.0));
  float sheen = smoothstep(0.52, 0.88, vnoise(vec2(q.x * 1.1 - q.y * 0.35 + T * 0.85, q.y * 0.7 + SEED * 6.0)));
  float spec = (1.0 - smoothstep(0.0, 0.34, depth)) * smoothstep(0.2, 0.9, light);
  wetCol = mix(wetCol, c2, clamp(sheen * 0.55 + spec * 0.65, 0.0, 1.0));
  vec3 col = mix(dryCol, wetCol, wet);
  return vec4(inked(col, dE * 0.50), cover);
}`,
});

export const chalkRun = defineShape({
  name: 'wet-chalk-run',
  about: 'Rivulets of wet chalk sliding down from a letter toward the floor: thick at the source, thinning along the thread with a hanging bead at each tip. c0 chalk body, c1 wet shade, c2 gloss highlight.',
  params: { wide: 1.0, count: 3, grow: 0, width: 1, shine: 0.85, tooth: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float qx = uv.x * p_wide;
  float down = 1.0 - uv.y;
  float best = 100.0, bDx = 0.0, bDown = 0.0, bHw = 0.1, bA = 0.0;
  for (int i = 0; i < 5; i++) {
    float n = float(i);
    float off = step(p_count - 0.5, n);
    float a = hash21(vec2(n + 0.37, SEED * 7.0 + 1.3));
    float b = hash21(vec2(SEED * 3.0 + 2.1, n + 0.81));
    float x0 = ((n + 0.5) / max(p_count, 1.0) - 0.5) * 1.24 + 0.14 * (a - 0.5);
    float start = 0.04 + 0.36 * b;
    float local = clamp((p_grow - start) / (0.52 + 0.20 * a), 0.0, 1.0);
    float adv = local * local * (3.0 - 2.0 * local);
    float reach = (0.78 + 0.14 * a) * 1.62;
    float len = 0.13 + reach * adv;
    float hw = (0.125 + 0.070 * a) * p_width;
    float bend = 0.055 * sin(down * 6.0 + a * 9.0) * smoothstep(0.0, 0.30, down)
               + 0.020 * sin(down * 13.0 + b * 7.0) * smoothstep(0.0, 0.15, down);
    float dx = qx - x0 - bend;
    float v = down - len;
    float w = hw * (0.62 + 0.42 * (1.0 - smoothstep(0.0, 0.20, down)) + 0.10 * sin(down * 17.0 + a * 9.0));
    w *= smoothstep(0.0, 0.09, down);
    float strip = abs(dx) - w + 8.0 * (step(0.0, v) + (1.0 - step(0.09, down)));
    float bead = length(vec2(dx, v * 0.82)) - hw * (0.30 + 0.98 * adv);
    float d = min(strip, bead) + 8.0 * (off + (1.0 - step(0.0, local)));
    if (d < best) { best = d; bDx = dx; bDown = down; bHw = max(w, 0.02); bA = a; }
  }
  float rough = (vnoise(vec2(bDx * 5.0 + bA * 9.0, bDown * 5.0 - SEED * 4.0)) - 0.5) * 0.035;
  float dE = best + rough * p_tooth;
  float grain = hash21(floor(vec2(bDx, bDown) * 9.0) + SEED * 7.0);
  float side = clamp(0.5 - 0.5 * bDx / bHw, 0.0, 1.0);
  vec3 col = mix(c1, c0, clamp(0.24 + 0.62 * side + 0.18 * (grain - 0.5), 0.0, 1.0));
  float gloss = 1.0 - smoothstep(0.0, 0.48, abs(bDx + 0.40 * bHw));
  float sheen = smoothstep(0.50, 0.90, vnoise(vec2(bDx * 2.0 + bA * 5.0, bDown * 1.3 - T * 0.5 + SEED * 3.0)));
  col = mix(col, c2, clamp(p_shine * (gloss * 0.80 + sheen * 0.40), 0.0, 1.0));
  float cover = fillw(dE, 0.14);
  return vec4(inked(col, dE * 1.35), cover);
}`,
});

export const chalkPool = defineShape({
  name: 'wet-chalk-pool',
  about: 'A scalloped puddle of wet chalk slurry spreading on the floor, with milky swirls, expanding ripple rings and a glossy highlight. c0 shallow body, c1 deep shade, c2 gloss and ripples.',
  params: { spread: 1, ripple: 0, gloss: 0.85 },
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y + 1e-5, uv.x + 1e-5);
  float r = length(uv);
  float w0 = sin(ang * 2.0 + SEED * 4.0);
  float w1 = sin(ang * 3.0 + SEED * 7.0);
  float w2 = sin(ang * 5.0 + 1.7 + SEED * 3.0);
  float w3 = sin(ang * 8.0 + SEED * 11.0);
  float edgeNoise = vnoise(vec2(cos(ang), sin(ang)) * 2.3 + SEED * 5.0) - 0.5;
  float R = max((0.68 + 0.075 * w0 + 0.075 * w1 + 0.055 * w2 + 0.04 * w3 + 0.14 * edgeNoise) * clamp(p_spread, 0.0, 1.1) * 0.96, 1e-4);
  float rr = r / R;
  float d = (r - R) * 0.92;
  float q1 = fract(p_ripple * 1.7 + 0.12);
  float q2 = fract(p_ripple * 1.7 + 0.62);
  float r1 = abs(length(uv - vec2(-0.24, 0.10)) - (0.10 + 0.50 * q1));
  float r2 = abs(length(uv - vec2(0.20, -0.14)) - (0.08 + 0.46 * q2));
  float rip = (1.0 - smoothstep(0.0, 0.05, r1)) * (1.0 - q1)
            + (1.0 - smoothstep(0.0, 0.05, r2)) * (1.0 - q2);
  float swirl = vnoise(uv * 2.4 + vec2(SEED * 6.0, -T * 0.25));
  float mottle = vnoise(uv * 4.6 + vec2(SEED * 9.0, T * 0.4));
  float cloud = clamp(0.55 * vnoise(uv * 1.7 + vec2(SEED * 4.0, T * 0.12))
                    + 0.45 * vnoise(uv * 3.1 - vec2(SEED * 7.0, T * 0.2)), 0.0, 1.0);
  vec3 col = mix(c1, c0, 0.34 + 0.52 * cloud);
  col = mix(col, c1, smoothstep(0.30, 0.98, rr) * 0.50);
  col = mix(col, c0, smoothstep(0.50, 0.88, mottle) * 0.24);
  col = mix(col, c2, clamp(smoothstep(0.58, 0.95, swirl) * 0.18 * p_gloss, 0.0, 1.0));
  float hi = (1.0 - smoothstep(0.0, 0.11, abs(r - R * 0.78))) * smoothstep(-0.15, 0.55, -uv.y * 0.72 - uv.x * 0.42);
  col = mix(col, c2, clamp(hi * 0.75 * p_gloss + rip * 0.72 * p_gloss, 0.0, 1.0));
  float rim = smoothstep(0.74, 1.0, rr);
  col = mix(col, c0, rim * 0.42);
  float cover = fillw(d, 0.30);
  return vec4(inked(col, d * 1.2), cover);
}`,
});
