// Shapes for nature.dust-part-mounted-silhouette: the billowing dust bank that backs the volume boxes, the warm
// dusty sun haze behind the figure, the settling dust on the floor, and the rising heat-shimmer veil.
import { defineShape } from '../core/define.ts';

/** A parting wall of dust: flat bottom on the floor, a ragged billowing crest, and an inner edge that tears away. */
export const dustBank = defineShape({
  name: 'dust-part-bank',
  about: 'A tall billowing bank of dust with a torn crest and a frayed edge that pulls back as it parts.',
  params: {
    /** Parting progress, 0 closed to 1 fully parted. */
    open: 0,
    /** Side facing the opening: +1 right bank, -1 left bank, 0 for a centred back veil that opens from the middle. */
    inner: 1,
    /** Per-bank noise offset. */
    seed: 0,
    /** Thickness and height of the billows. */
    thick: 1,
    /** Shift of the billow noise pattern. */
    phase: 0,
  },
  glsl: `float bankNoise(vec2 q) {
  return clamp(fbm(q) * 0.66 + fbm(q * 2.4 + vec2(3.7, 1.9)) * 0.34, 0.0, 1.0);
}
vec4 shape(vec2 uv) {
  float ny = uv.y * 0.5 + 0.5;
  float open = clamp(p_open, 0.0, 1.0);
  float th = max(p_thick, 0.0);
  vec2 q = vec2(uv.x * 1.35 + p_seed * 4.7, ny * 2.05 - U * 0.4 + p_phase * 0.9);
  float wisp = bankNoise(q + vec2(0.0, 0.22 * sin(uv.x * 2.1 + p_phase + U * 3.2)));
  float fine = bankNoise(q * 2.2 + vec2(5.3, -U * 0.7));
  float field = wisp * 0.64 + fine * 0.36;
  // Organic billow envelope: rolling sides, a torn crest and a ragged base on the floor.
  float roll = 0.16 * (field - 0.5) + 0.06 * sin(uv.x * 2.6 + p_phase);
  float envelopeX = 1.0 - smoothstep(0.55, 1.04, abs(uv.x) + roll);
  float fence = (1.0 - smoothstep(0.84, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.99, ny));
  float base = smoothstep(0.02, 0.17, ny);
  float top = ny + (0.62 - field) * 0.58 * th + 0.08 * sin(uv.x * 3.1 + p_phase * 1.7 + U * 1.6);
  float envelopeTop = 1.0 - smoothstep(0.46, 1.02, top);
  float cut;
  float outer;
  if (abs(p_inner) > 0.5) {
    float edge = 1.45 - 1.25 * open + 0.36 * (field - 0.5);
    cut = 1.0 - smoothstep(edge - 0.12, edge + 0.16, uv.x * p_inner);
    outer = smoothstep(-1.02, -0.58, uv.x * p_inner + 0.22 * (fine - 0.5));
  } else {
    float edge = -0.12 + 0.68 * open + 0.32 * (field - 0.5);
    cut = smoothstep(edge - 0.14, edge + 0.14, abs(uv.x));
    outer = 1.0;
  }
  float dens = base * envelopeTop * envelopeX * cut * outer * fence * (0.55 + 0.85 * field) * th;
  if (EDGE < 0.2) {
    float d = (0.54 - dens) * 2.4;
    float k = clamp((dens - 0.54) * 1.9, 0.0, 1.0);
    vec3 col = mix(c2, c1, k);
    col = mix(col, c0, smoothstep(0.72, 1.0, k) * 0.72 + smoothstep(0.66, 0.96, field) * envelopeTop * 0.2);
    col = mix(col, c2, (1.0 - base) * 0.25);
    return vec4(inked(col, d), fillw(d, 0.8));
  }
  float body = clamp(dens * 1.15, 0.0, 1.0);
  float a = smoothstep(0.06, 0.62, body);
  vec3 col = mix(c2, c1, smoothstep(0.22, 0.82, body));
  col = mix(col, c0, smoothstep(0.74, 1.0, body) * 0.7 + smoothstep(0.62, 0.95, field) * 0.2);
  return vec4(col, a);
}`,
});

/** A warm dusty sun low behind the figure: a glowing disc with drifting dust bars across its face. */
export const dustSun = defineShape({
  name: 'dust-part-sun',
  about: 'A dusty sun low in the haze with a broad soft halo and drifting horizontal dust bars.',
  params: {
    /** Opening progress: the sun brightens as the dust parts. */
    open: 0,
    /** Drift phase of the dust bars. */
    phase: 0,
    /** How fast the dust bars drift across the disc. */
    drift: 1,
    /** Overall brightness of the disc and its halo. */
    strength: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float op = 0.34 + 0.66 * clamp(p_open, 0.0, 1.0);
  float str = clamp(p_strength, 0.0, 1.6);
  float drift = p_drift * U;
  float band = fbm(vec2(uv.x * 0.85 + p_phase * 2.0 + drift * 0.55, uv.y * 6.2 - drift * 0.3));
  float bars = smoothstep(0.42, 0.68, band);
  float discR = 0.5;
  if (EDGE < 0.2) {
    float d = r - discR;
    float barMask = bars * (1.0 - smoothstep(discR - 0.1, discR + 0.03, r)) * smoothstep(0.1, 0.24, r);
    vec3 col = mix(c2, c0, smoothstep(0.0, discR, r));
    col = mix(col, c1, barMask * 0.92);
    return vec4(inked(col, d), fillw(d, 0.9) * clamp(op * str * 1.1, 0.0, 1.0));
  }
  float disc = 1.0 - smoothstep(discR - 0.14, discR + 0.06, r);
  float glow = halo(max(r - discR * 0.4, 0.0), 0.82);
  float hot = clamp(1.0 - r / max(discR, 0.001), 0.0, 1.0);
  vec3 col = mix(c0, c2, hot * hot * 0.85);
  col = mix(col, c1, bars * 0.55);
  float a = clamp((disc * 0.62 + glow * 0.78) * op * str, 0.0, 1.0) * (1.0 - smoothstep(0.84, 1.0, r));
  return vec4(col, a);
}`,
});

/** The dust and contact shadow lying on the floor beneath the figure, with a ring settling outward. */
export const dustFloor = defineShape({
  name: 'dust-part-floor',
  about: 'A soft oval pool of settled dust with a darker hoof shadow and an expanding ragged ring.',
  params: {
    /** Progress of the ring settling outward, 0 near the hooves to 1 wide. */
    ring: 0,
    /** Noise and ring phase. */
    phase: 0,
    /** Strength of the drifting dust skirt around the ring. */
    skirt: 1,
    /** Strength of the contact shadow under the hooves. */
    contact: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float n = fbm(vec2(uv.x * 2.3 + p_phase * 2.0, uv.y * 2.3 + p_phase));
  float prog = clamp(p_ring, 0.0, 1.0);
  float ringR = mix(0.32, 0.88, prog);
  float ringW = mix(0.12, 0.06, prog);
  float rr = r - ringR - 0.05 * sin(ang * 5.0 + p_phase) - 0.08 * (n - 0.5);
  float line = abs(rr) - ringW;
  float pool = halo(max(r - 0.16, 0.0), 0.72) * p_contact;
  float skirt = smoothstep(0.26, 0.55, r + 0.22 * (n - 0.5))
    * (1.0 - smoothstep(0.58, 0.98, r + 0.2 * (n - 0.5))) * p_skirt;
  if (EDGE < 0.2) {
    float bodyD = r - (0.48 + 0.12 * (n - 0.5)) - 0.18 * p_skirt;
    float d = min(bodyD, line);
    vec3 col = mix(c2, c1, smoothstep(0.15, 0.62, r));
    col = mix(col, c0, 1.0 - smoothstep(0.0, max(ringW, 0.01), abs(rr)));
    return vec4(inked(col, d), fillw(d, 0.7));
  }
  float lineA = 1.0 - smoothstep(0.0, max(ringW, 0.02), abs(rr));
  float a = clamp(pool * 0.7 + skirt * 0.44 + lineA * 0.3 * (1.0 - prog * 0.35), 0.0, 1.0);
  a *= 1.0 - smoothstep(0.82, 1.0, r);
  vec3 col = mix(c0, c1, clamp(pool * 0.85, 0.0, 1.0));
  col = mix(col, c1, lineA * 0.45);
  col = mix(col, c2, lineA * 0.3);
  return vec4(col, a);
}`,
});

/** The rising heat-shimmer veil around the figure: thin sinuous strands of hot air wavering upward. */
export const shimmerVeil = defineShape({
  name: 'shimmer-veil',
  about: 'Thin sinuous strands of hot air rising and wavering in front of the scene.',
  thin: 'width',
  params: {
    /** Width and waver of the strands. */
    width: 1,
    /** Phase of the waver. */
    phase: 0,
    /** Offset selecting a different strand layout. */
    seed: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float ny = uv.y * 0.5 + 0.5;
  float w0 = clamp(p_width, 0.0, 2.0);
  float thick = EDGE < 0.2 ? 0.95 : 1.0;
  float taper = sin(3.14159 * clamp(ny, 0.0, 1.0));
  float dmin = 1.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float cx = -0.48 + fi * 0.48 + (0.09 + 0.04 * w0) * sin(ny * 4.6 + p_phase + p_seed + fi * 2.1 - U * 4.8);
    float w = (0.05 + 0.024 * sin(ny * 8.0 + fi * 2.3 + p_seed + U * 5.2)) * (0.25 + 0.85 * taper) * (0.35 + 0.65 * w0) * thick;
    dmin = min(dmin, abs(uv.x - cx) - w);
  }
  float env = smoothstep(0.03, 0.28, ny) * (1.0 - smoothstep(0.64, 0.98, ny))
    * (1.0 - smoothstep(0.74, 0.96, abs(uv.x)));
  if (EDGE < 0.2) {
    float d = max(dmin, (0.35 - env) * 0.25);
    vec3 col = mix(c0, c2, (1.0 - smoothstep(-0.1, -0.02, dmin)) * 0.55);
    col = mix(col, c1, smoothstep(-0.02, 0.02, dmin) * 0.45);
    return vec4(col, fillw(d, 0.3));
  }
  float a = (1.0 - smoothstep(-0.05, 0.05, dmin)) * smoothstep(0.05, 0.35, env) * 0.5;
  vec3 col = mix(c1, c0, 1.0 - smoothstep(-0.05, 0.02, dmin));
  col = mix(col, c2, (1.0 - smoothstep(-0.12, -0.04, dmin)) * 0.5);
  return vec4(col, a);
}`,
});
