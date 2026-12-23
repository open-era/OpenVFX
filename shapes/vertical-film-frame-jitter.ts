import { defineShape } from '../core/define.ts';

// The film sits in the projector gate: its frame border, frame lines, perforations and scratches ride together
// and slip vertically off register. Distances are in screen heights (the screen is 2 high) so the frame keeps its
// proportions on tall and wide views.
const gate = `
float filmBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0) - r;
}
float filmAspect(float aperture) {
  return min(aperture * 1.42, ASPECT - 0.34);
}
float filmBand(float y, float a, float b, float soft) {
  float lo = min(a, b);
  float hi = max(a, b);
  if (hi - lo < 0.0005) return 0.0;
  return smoothstep(lo - soft, lo + soft, y) * (1.0 - smoothstep(hi - soft, hi + soft, y));
}`;

/** The opaque celluloid border around the film aperture, jolting with the frame. */
export const filmFrame = defineShape({
  name: 'vertical-film-gate-frame',
  about: 'A rounded film aperture cut out of a mottled celluloid border that slips up and down.',
  params: { jump: 0, slide: 0, aperture: 0.62 },
  glsl: `${gate}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y) - vec2(0.0, p_jump);
  float ah = p_aperture;
  float aw = filmAspect(ah);
  float d = filmBox(q, vec2(aw, ah), 0.07);
  // Negative d is inside the aperture: the frame paints the celluloid border outside it.
  float border = 1.0 - fill(d);
  float depth = max(0.0, d);
  vec3 dye = mix(c1, c0, 0.85 * (1.0 - smoothstep(0.0, 0.62, depth)));
  dye = mix(dye, c2, 0.45 * halo(depth, 0.09));
  float grain = 0.55 * vnoise(vec2(q.x * 3.4, q.y * 2.2 + p_slide * 4.0))
              + 0.45 * vnoise(vec2(q.x * 11.0, q.y * 7.0 + p_slide * 6.0));
  dye *= 0.9 + 0.2 * grain;
  float corner = max(abs(q.y), abs(q.x) / max(ASPECT, 0.4));
  dye = mix(dye, c1, 0.6 * smoothstep(0.78, 1.18, corner));
  // The painted region is outside the aperture (d > 0), so the ink rim follows its inner edge with -d.
  return vec4(inked(dye, -d), border);
}`,
});

/** The bright aperture rim and the horizontal frame lines between exposures. */
export const filmLip = defineShape({
  name: 'vertical-film-gate-lip',
  about: 'A bright rim around the aperture plus the two hairlines of the frame line, riding on the slipping frame.',
  params: { jump: 0, aperture: 0.62, rim: 0.014 },
  glsl: `${gate}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y) - vec2(0.0, p_jump);
  float ah = p_aperture;
  float aw = filmAspect(ah);
  float d = filmBox(q, vec2(aw, ah), 0.07);
  float w = max(p_rim * 0.6, 0.4 * PIXEL);
  float rim = stroke(d, w);
  float gap = 0.055 + 0.12 * (1.0 - ah);
  float lineY = min(abs(q.y - (ah + gap)), abs(q.y + (ah + gap)));
  float line = stroke(lineY, max(p_rim * 0.55, 0.35 * PIXEL));
  float lipGlow = halo(max(-d + 0.02, 0.0), 0.16) * 0.34;
  float cov = clamp(max(max(rim, line), lipGlow), 0.0, 1.0);
  vec3 dye = mix(c2, c0, clamp(0.55 * rim + 0.8 * line + 0.2, 0.0, 1.0));
  dye = mix(dye, c1, 0.4 * lipGlow);
  return vec4(dye, cov);
}`,
});

/** Sprocket perforations down both rails of the strip, with a faint double exposure when the frame slips. */
export const filmPerfs = defineShape({
  name: 'vertical-film-gate-perfs',
  about: 'Two columns of rounded sprocket perforations that jolt with the film, trailing a softened echo.',
  params: { jump: 0, prev: 0, aperture: 0.62, perfs: 8, smear: 0.55 },
  glsl: `${gate}
float perfDist(vec2 q, float px, float pitch, float shift) {
  float cy = (fract((q.y - shift) / pitch + 0.5) - 0.5) * pitch;
  vec2 h = vec2(abs(q.x) - px, cy);
  return filmBox(h, vec2(0.064, 0.29 * pitch), 0.032);
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float ah = p_aperture;
  float aw = filmAspect(ah);
  float px = aw + 0.17;
  float pitch = 2.0 / max(p_perfs, 1.0);
  float d1 = perfDist(q, px, pitch, p_jump);
  float d2 = perfDist(q, px, pitch, p_prev);
  float slip = clamp(abs(p_jump - p_prev) * 8.0 * (0.35 + 0.65 * p_smear), 0.0, 1.0);
  float mainCov = fillw(d1, 0.06);
  float echo = fillw(d2, 0.06) * slip * 0.7;
  float spill = halo(max(d1, 0.0), 0.045) * 0.3;
  float cov = clamp(max(max(mainCov, echo), spill), 0.0, 1.0);
  vec3 dye = mix(c2, c0, smoothstep(-0.012, 0.012, -d1) * mainCov);
  dye = mix(dye, c1, 0.55 * echo);
  return vec4(dye, cov);
}`,
});

/** Vertical double exposure of the aperture edges and rails during a slip. */
export const filmSlip = defineShape({
  name: 'vertical-film-gate-slip',
  about: 'Vertical smear bands and a ghosted aperture outline showing where the frame was a moment ago.',
  params: { jump: 0, prev: 0, aperture: 0.62, smear: 0.55 },
  glsl: `${gate}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float ah = p_aperture;
  float aw = filmAspect(ah);
  float strength = clamp(abs(p_jump - p_prev) * 10.0 * (0.3 + 0.7 * p_smear), 0.0, 1.0);
  float soft = 0.025 + 0.07 * p_smear;
  float dPrev = filmBox(q - vec2(0.0, p_prev), vec2(aw, ah), 0.07);
  float ghost = stroke(dPrev, 0.012 + 0.018 * p_smear);
  float top = filmBand(q.y, p_jump + ah, p_prev + ah, soft);
  float bot = filmBand(q.y, p_jump - ah, p_prev - ah, soft);
  float delta = max(abs(p_jump - p_prev), 0.001);
  float gapEdge = min(abs(q.y - (p_jump + ah)), abs(q.y - (p_jump - ah)));
  float weight = 0.3 + 0.7 * (1.0 - clamp(gapEdge / (delta * 1.15), 0.0, 1.0));
  float xMask = 1.0 - smoothstep(aw - 0.03, aw + 0.03, abs(q.x));
  float bars = max(top, bot) * xMask * weight;
  float rail = (1.0 - smoothstep(0.06, 0.17, abs(abs(q.x) - (aw + 0.17))));
  float railBand = filmBand(q.y, p_jump, p_prev, 0.15) * rail * 0.7;
  float cov = clamp(max(max(bars, railBand), ghost * 0.85), 0.0, 1.0) * strength;
  vec3 dye = mix(c1, c0, clamp(0.35 + 0.5 * bars + 0.4 * railBand, 0.0, 1.0));
  dye = mix(dye, c2, 0.6 * ghost);
  return vec4(dye, cov);
}`,
});

/** Hairline vertical scratches and dust flecks travelling on the film strip. */
export const filmScratches = defineShape({
  name: 'vertical-film-gate-scratches',
  about: 'Thin vertical scratches and stray dust that belong to the celluloid and move with the slipping frame.',
  params: { jump: 0, wear: 0.55, width: 0.006 },
  glsl: `${gate}
vec4 shape(vec2 uv) {
  if (p_wear <= 0.001) return vec4(0.0);
  vec2 q = vec2(uv.x * ASPECT, uv.y) - vec2(0.0, p_jump);
  float w = max(p_width, 0.42 * PIXEL);
  float cov = 0.0;
  float hot = 0.0;
  float reach = max(ASPECT, 0.5) * 0.94;
  for (int i = 0; i < 6; ++i) {
    float fi = float(i);
    float h = hash21(vec2(fi * 7.13 + 3.1, PLAY * 31.7 + 1.7));
    float x = (h * 2.0 - 1.0) * reach;
    float wander = 0.016 * (vnoise(vec2(fi * 3.1, q.y * 1.7 + h * 9.0)) - 0.5);
    float gap = vnoise(vec2(fi * 5.3, q.y * 2.1 + h * 7.0));
    float on = smoothstep(0.3, 0.5, gap + 0.3 * h);
    float line = fillw(abs(q.x - x + wander) - w, 0.012);
    float weight = 0.4 + 0.6 * h;
    cov += line * on * weight;
    hot += line * on * step(0.55, h);
  }
  vec2 dq = vec2(q.x / max(ASPECT, 0.5) * 4.5, q.y * 3.5);
  vec2 id = floor(dq);
  vec2 f = fract(dq) - 0.5;
  float hd = hash21(id + PLAY * 13.0);
  float hx = hash21(id + 1.3);
  float hy = hash21(id + 2.7);
  float hr = 0.045 + 0.045 * hash21(id + 4.1);
  vec2 c = (vec2(hx, hy) - 0.5) * 0.7;
  float speck = fillw(length(f - c) - hr, 0.05) * step(0.8, hd);
  float alpha = clamp(cov * 0.85 + speck * 0.9, 0.0, 1.0) * clamp(0.35 + p_wear, 0.0, 1.25);
  vec3 dye = mix(c1, c0, clamp(hot + 0.7 * speck, 0.0, 1.0));
  dye = mix(dye, c2, 0.25 * (1.0 - clamp(hot + speck, 0.0, 1.0)));
  return vec4(dye, alpha);
}`,
});
