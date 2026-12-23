// Shapes for the Emote Icon Reaction Burst effect: an unrolling question-mark tulip shoot
// and a scalloped petal-pop bloom ring.
import { defineShape } from '../core/define.ts';

/**
 * A question-mark emote icon sprouting like a tulip shoot from its base, unrolling its curl
 * as it rises and leaning sideways toward the light, with twin sprout leaves cradling the base.
 * c0 is the main icon body, c1 the glossy inner highlight, c2 the tulip leaves and rim accent.
 */
export const questionSprout = defineShape({
  name: 'question-sprout',
  about: 'An unrolling cartoon question mark with twin tulip sprout leaves that bends sideways as it grows.',
  params: {
    unroll: 1,
    bend: 0.4,
    thick: 0.165,
    leaves: 1,
    dotPop: 1,
  },
  glsl: `float qSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0));
}

// Point along the classic question-mark spine from bottom of stem (t = 0) up around the top curl (t = 1).
vec2 qMarkPt(float t, float unroll) {
  // Keep the hook coiled tighter early on so it visibly unrolls like a tulip shoot as unroll rises.
  float curlOpen = mix(0.48, 1.0, smoothstep(0.12, 0.96, unroll));
  if (t < 0.20) {
    float k = t / 0.20;
    return mix(vec2(0.0, -0.20), vec2(0.0, 0.02), k);
  }
  float u = (t - 0.20) / 0.80;
  float ang = mix(-1.42, 3.24, u);
  float r = 0.295 * curlOpen;
  vec2 c = vec2(0.0, 0.295 * curlOpen + 0.04);
  vec2 arcPt = c + vec2(cos(ang), sin(ang)) * r;
  return mix(vec2(0.0, 0.02), arcPt, smoothstep(0.0, 0.14, u));
}

vec4 shape(vec2 uv) {
  if (p_thick <= 0.008 || p_unroll <= 0.02) return vec4(0.0);

  // Bend the whole shoot smoothly toward the light (quadratic lean with height).
  float hNorm = clamp((uv.y + 0.78) / 1.56, 0.0, 1.0);
  float lean = p_bend * 0.30 * hNorm * hNorm;
  vec2 p = vec2(uv.x - lean, uv.y);

  // Evaluate the unrolling question-mark curve with 7 segments (within the 8-step loop cap).
  float dMark = 1e3;
  float tMax = clamp(p_unroll, 0.06, 1.0);
  vec2 prev = qMarkPt(0.0, p_unroll);
  for (int i = 1; i <= 7; i++) {
    float t = (float(i) / 7.0) * tMax;
    vec2 next = qMarkPt(t, p_unroll);
    dMark = min(dMark, qSeg(p, prev, next));
    prev = next;
  }
  dMark -= p_thick;

  // Bold round period dot sitting cleanly beneath the stem, with a clear gap above the twin tulip leaves.
  float dotR = p_thick * 1.12 * clamp(p_dotPop, 0.0, 1.25);
  float dDot = dotR > 0.008 ? length(p - vec2(0.0, -0.46)) - dotR : 1e3;
  float dIcon = min(dMark, dDot);

  // Twin plump tulip-shoot leaves unfurling symmetrically from the base collar.
  float leafScale = clamp(p_leaves, 0.0, 1.25);
  float dLeaves = 1e3;
  if (leafScale > 0.03) {
    vec2 lp = p - vec2(0.0, -0.76);
    vec2 mp = vec2(abs(lp.x), lp.y);
    vec2 rL = rot2(-0.56) * (mp - vec2(0.21 * leafScale, 0.09 * leafScale));
    vec2 eL = rL / max(vec2(0.24 * leafScale, 0.095 * leafScale), vec2(0.005));
    dLeaves = (length(eL) - 1.0) * 0.12 * leafScale;
  }

  float edgeMargin = (1.0 - smoothstep(0.86, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.86, 1.0, abs(uv.y)));
  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);

  float iconFill = fill(dIcon);
  float leafFill = fill(dLeaves);
  float dAll = min(dIcon, dLeaves);
  float haloA = EDGE * 0.68 * halo(max(dAll, 0.0), 0.22) * edgeMargin;

  // Glossy sticker sheen inside the question mark and dot.
  float shine = fill(min(dMark + p_thick * 0.45, dDot + dotR * 0.42));
  float rimShift = smoothstep(-p_thick, 0.0, dIcon);
  vec3 iconRgb = mix(c0, c1, shine * mix(0.68, 0.48, hard));
  iconRgb = mix(iconRgb, c2, rimShift * 0.22);
  float inkIcon = dIcon * max(1.0, 0.12 / max(p_thick, 0.02));
  iconRgb = inked(iconRgb, inkIcon);

  // Tulip leaves painted primarily in c2 (accent) with a bright c1 inner highlight.
  float leafTip = smoothstep(-0.08, 0.0, dLeaves + 0.04);
  vec3 leafRgb = mix(c2, c1, (1.0 - leafTip) * 0.30);
  leafRgb = inked(leafRgb, dLeaves * 1.15);

  float solidA = max(iconFill, leafFill);
  float iconShare = clamp(iconFill / max(solidA, 1e-4), 0.0, 1.0);
  vec3 solidRgb = mix(leafRgb, iconRgb, iconShare);

  float a = solidA + haloA * (1.0 - solidA);
  vec3 haloRgb = mix(c0, c2, 0.42);
  vec3 rgb = (solidRgb * solidA + haloRgb * haloA * (1.0 - solidA)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});

/**
 * A scalloped petal-burst pop ring that snaps open when the question mark pops into dots.
 * Stays solid and clean in flat/pixel themes (cuts off cleanly before breaking into single-pixel dots).
 * c0 is the main bloom ring, c1 the hot inner edge, c2 the outer petal tips.
 */
export const bloomRing = defineShape({
  name: 'bloom-ring',
  about: 'A scalloped flower-pop ring that bursts outward and thins cleanly away.',
  params: {
    radius: 0.72,
    width: 0.18,
    petals: 7,
    scallop: 0.14,
  },
  glsl: `vec4 shape(vec2 uv) {
  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);
  float minW = mix(0.006, 0.052, hard);
  if (p_width <= minW || p_radius <= 0.01) return vec4(0.0);

  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float seed = fract(SEED * 7.3 + PLAY * 4.1) * 6.2831853;
  float wave = cos(ang * p_petals + seed);
  float targetR = p_radius * (1.0 + p_scallop * wave);
  float hw = max(p_width * 0.5, hard * PIXEL * 0.75);
  float d = abs(r - targetR) - hw;

  float edgeMargin = (1.0 - smoothstep(0.86, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.86, 1.0, abs(uv.y)));
  float body = fill(d);
  float glowA = EDGE * 0.60 * halo(max(d, 0.0), p_width * 1.45 + 0.04) * edgeMargin;

  float band = clamp((r - targetR) / max(p_width, 0.01) + 0.5, 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.0, 0.52, band));
  col = mix(col, c2, smoothstep(0.52, 1.0, band));

  float inkD = d * max(1.0, 0.13 / max(p_width, 0.02));
  vec3 bodyRgb = inked(col, inkD);

  float a = body + glowA * (1.0 - body);
  vec3 rgb = (bodyRgb * body + mix(c0, c2, 0.5) * glowA * (1.0 - body)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});
