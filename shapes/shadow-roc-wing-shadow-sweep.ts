// Shapes for shadow.roc-wing-shadow-sweep: a giant gliding roc wing shadow with splayed pinions and a trailing grain-flare wave.
import { defineShape } from '../core/define.ts';

/**
 * A colossal gliding roc silhouette cast across the ground, pointing along +x: slender eagle neck and hooked head,
 * fanned tail, arched inner wings, swept outer wings, five crisp splayed primary pinion feathers per wingtip, subtle
 * wingbeat flex and an adjustable penumbra rim.
 * c0 is the deep wing umbra (secondary), c1 the outer penumbra and pinion rim (accent), c2 the trailing light kiss (primary).
 */
export const rocWingShadow = defineShape({
  name: 'roc-wing-shadow',
  about: 'A giant gliding bird shadow with splayed primary pinion feathers, wingbeat flex and an adjustable penumbra.',
  params: { open: 1, beat: 0, depth: 1, soft: 0.5 },
  thin: '',
  glsl: `float segD(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  if (p_open <= 0.02) return vec4(0.0);
  // Keep 16% margin inside the quad so splayed pinion tips and wide penumbras never clip against quad borders.
  float sc = max(p_open, 0.02) * 0.84;
  vec2 q = uv / sc;
  // Mirror across y = 0 for symmetric twin wings gliding toward +x.
  vec2 p = vec2(q.x, abs(q.y));
  float px = max(PIXEL / max(sc, 0.25), 0.004);

  // Organic wingbeat flex: outer span lifts and sweeps slightly back during the beat.
  float spanScale = 1.0 + 0.08 * p_beat;
  float sweepShift = -0.06 * p_beat;

  // Streamlined torso, outstretched eagle neck and tapered beak along +x.
  float torsoT = clamp((p.x + 0.22) / 0.72, 0.0, 1.0);
  float dTorso = segD(p, vec2(-0.22, 0.0), vec2(0.5, 0.0)) - mix(0.09, 0.02, torsoT * torsoT);
  float dHead = length(p - vec2(0.38, 0.0)) - 0.048;
  float dBody = smin(dTorso, dHead, 0.028);

  // Graceful fanned raptor tail along -x.
  float tailT = clamp((-p.x - 0.16) / 0.46, 0.0, 1.0);
  float tailHalfW = mix(0.052, 0.2, tailT * 0.88 + 0.12 * tailT * tailT);
  float tailMask = max(-0.62 - p.x, p.x + 0.16);
  float dTail = max(tailMask, p.y - tailHalfW);
  dTail += 0.02 * smoothstep(0.68, 1.0, tailT) * (0.5 + 0.5 * cos(p.y * 36.0));

  // Sweeping inner wing arm from shoulder forward to carpal wrist.
  vec2 w0 = vec2(0.04, 0.05);
  vec2 w1 = vec2(0.21 + 0.025 * p_beat, 0.37 * spanScale);
  float tIn = clamp((p.y - w0.y) / max(w1.y - w0.y, 0.001), 0.0, 1.0);
  float dInner = segD(p, w0, w1) - mix(0.145, 0.112, tIn);

  // Swept outer wing hand from wrist to wingtip base.
  vec2 w2 = vec2(0.03 + sweepShift, 0.59 * spanScale);
  float tOut = clamp((p.y - w1.y) / max(w2.y - w1.y, 0.001), 0.0, 1.0);
  float dOuter = segD(p, w1, w2) - mix(0.112, 0.064, tOut);

  float dWing = smin(dInner, dOuter, 0.06);
  dWing = smin(dWing, dBody, 0.05);
  dWing = smin(dWing, dTail, 0.045);

  // Five distinct, long splayed primary pinion feathers fanning cleanly from the outer wingtip.
  float dPinions = 10.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float frac = fi / 4.0;
    vec2 root = mix(vec2(0.13, 0.49 * spanScale), vec2(-0.08 + sweepShift, 0.56 * spanScale), frac);
    float ang = mix(0.95, 2.1, frac) + 0.07 * p_beat;
    float len = mix(0.35, 0.25, frac) * (0.94 + 0.1 * sin(frac * 3.14159));
    vec2 tip = root + vec2(cos(ang), sin(ang)) * len;
    vec2 pa = p - root;
    vec2 ba = tip - root;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
    float fW = mix(0.028, 0.01, h * h);
    float df = length(pa - ba * h) - max(fW, 0.85 * px);
    dPinions = min(dPinions, df);
  }

  float d = smin(dWing, dPinions, 0.018);

  // Adjustable penumbra: widens soft feathered shadow edge in soft themes and stepped contour band in flat themes.
  float penW = mix(0.018, 0.13, clamp(p_soft, 0.0, 1.0));
  float depthK = clamp(p_depth, 0.35, 1.8);
  float umbraCov = fill(d);
  float penCov = fill(d - penW * 0.62);
  float softHalo = EDGE * halo(max(d, 0.0), penW * 1.85 + 0.04) * (0.42 + 0.35 * clamp(depthK * 0.6, 0.0, 1.0));
  float edgeFade = 1.0 - smoothstep(0.92, 1.0, max(abs(uv.x), abs(uv.y)));

  // Flat themes show crisp two-tone umbra + penumbra shadow contour; soft themes feather smoothly.
  float rimOnly = clamp(penCov - umbraCov, 0.0, 1.0);
  float alpha = max(umbraCov * clamp(0.78 + 0.2 * depthK, 0.75, 1.0), max(rimOnly * mix(0.95, 0.48, EDGE), softHalo * edgeFade));

  // Subtle feather-vane & barley-furrow texture inside the wing shadow, deepened by shadeDepth.
  float vanes = 0.5 + 0.5 * sin(p.y * 28.0 + p.x * 10.0);
  float backEdge = (1.0 - smoothstep(-0.36, 0.2, q.x));
  vec3 umbraRgb = mix(c0, c1, clamp(vanes * 0.14 * (2.0 - depthK) + backEdge * 0.1, 0.0, 0.32));
  vec3 penRgb = mix(c1, c2, backEdge * 0.32);
  vec3 haloRgb = mix(c0, c1, 0.45);
  vec3 rgb = mix(penRgb, umbraRgb, clamp(umbraCov, 0.0, 1.0));

  // Ink outline around the outer penumbra silhouette in toon themes.
  vec3 inkedRgb = inked(rgb, (d - penW * 0.55) * 1.15);
  vec3 outRgb = mix(haloRgb, inkedRgb, clamp(max(umbraCov, rimOnly) / max(alpha, 0.0001), 0.0, 1.0));
  return vec4(outRgb, alpha * edgeFade);
}`,
});

/**
 * The sunlit grain-recovery flare line sweeping right behind the shadow's trailing edge: a clean luminous curved
 * band striated with fine recovering barley-stalk glints.
 * c0 is the warm sunlight flare body (primary), c1 the bright recovery seam (core), c2 the trailing shimmer (accent).
 */
export const barleyFlare = defineShape({
  name: 'barley-flare',
  about: 'A sweeping sunlit recovery flare line with shimmering grain striations trailing behind a passing shadow.',
  params: { open: 1, width: 0.22, shimmer: 0 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  if (p_open <= 0.02 || p_width <= 0.004) return vec4(0.0);
  float px = max(PIXEL, 0.004);
  float ySpan = 0.72 * clamp(p_open, 0.0, 1.0);
  float ay = abs(uv.y);
  if (ay > ySpan + 0.12) return vec4(0.0);

  // Curved crescent hugging the swept trailing edge of the giant bird shadow.
  float curveX = 0.18 - 0.42 * (uv.y * uv.y);
  float dx = uv.x - curveX;

  // Taper width cleanly toward the wingtip ends so it stays comfortably inside the quad border.
  float endTaper = smoothstep(ySpan, ySpan * 0.16, ay);
  float halfW = max(p_width * 0.5 * endTaper * p_open, 0.0);
  if (halfW < 0.65 * px && EDGE < 0.2) return vec4(0.0);

  // Fine shimmering grain-stalk ribs along the sunlit recovery edge.
  float stalks = 0.5 + 0.5 * sin(uv.y * 32.0 + p_shimmer * 6.2831853);
  float wMod = halfW * (0.82 + 0.24 * stalks);
  float d = abs(dx) - max(wMod, 0.85 * px);

  float edgeFade = 1.0 - smoothstep(0.74, 0.96, max(abs(uv.x), abs(uv.y)));
  float body = fillw(d, max(halfW * 2.2, 0.11)) * edgeFade;
  float bloom = EDGE * 0.72 * halo(max(d, 0.0), halfW * 2.2 + 0.05) * edgeFade;
  float alpha = max(body, bloom);

  // Bright leading recovery crest (+x side where sunlight returns), warm flare body in c0, trailing shimmer in c2.
  float seam = 1.0 - smoothstep(0.0, max(wMod * 0.72, 0.02), abs(dx - wMod * 0.24));
  float trail = smoothstep(0.0, -max(wMod, 0.03), dx);
  vec3 rgb = mix(c0, c2, trail * 0.45);
  rgb = mix(rgb, c1, clamp(seam * (0.55 + 0.35 * stalks), 0.0, 1.0));

  float inkD = d * max(1.0, 0.06 / max(halfW, 0.001));
  vec3 inkedRgb = inked(rgb, inkD);
  vec3 outRgb = mix(c0, inkedRgb, clamp(body / max(alpha, 0.0001), 0.0, 1.0));
  return vec4(outRgb, alpha);
}`,
});
