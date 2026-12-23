// Custom shapes for light.capillary-light-network: an abstract standing silhouette and a fine
// inward-branching capillary light lacework that breathes in a seamless rolling wave from feet to crown.
import { defineShape } from '../core/define.ts';

const FIGURE_SDF = `
float clnSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float clnCapsule(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

float clnEllipse(vec2 p, vec2 r) {
  float k0 = length(p / r);
  float k1 = length(p / (r * r));
  return k0 * (k0 - 1.0) / max(k1, 1e-4);
}

// True smooth signed distance for an abstract standing cloaked figure centered in uv (-1..1), y in [-0.72, +0.72].
float clnFigure(vec2 uv) {
  // Crown / head oval.
  float head = clnEllipse(uv - vec2(0.0, 0.54), vec2(0.145, 0.165));
  // Neck pillar joining head to shoulders.
  float neck = clnCapsule(uv, vec2(0.0, 0.43), vec2(0.0, 0.30), 0.070);
  // Broad poised shoulders.
  float shoulders = clnEllipse(uv - vec2(0.0, 0.22), vec2(0.355, 0.145));
  // Draped standing cloak / torso with true negative interior SDF down to -0.26.
  float torsoT = clamp((uv.y + 0.68) / 0.90, 0.0, 1.0);
  float halfW = mix(0.31, 0.22, sin(torsoT * 2.4) * 0.5 + torsoT * 0.35);
  halfW += 0.08 * smoothstep(0.68, 1.0, torsoT) + 0.035 * (1.0 - smoothstep(0.0, 0.22, torsoT));
  vec2 tp = vec2(abs(uv.x) - halfW, abs(uv.y + 0.23) - 0.45);
  float torso = length(max(tp, vec2(0.0))) + min(max(tp.x, tp.y), 0.0) - 0.03;

  // Gently grounded lower hem / stance legs.
  float leftLeg = clnCapsule(uv, vec2(-0.14, -0.34), vec2(-0.17, -0.66), 0.105);
  float rightLeg = clnCapsule(uv, vec2(0.14, -0.34), vec2(0.17, -0.66), 0.105);

  float upper = clnSmin(head, neck, 0.06);
  upper = clnSmin(upper, shoulders, 0.09);
  float lower = clnSmin(torso, min(leftLeg, rightLeg), 0.075);
  return clnSmin(upper, lower, 0.09);
}

// Seamless foot-to-crown travelling wave (0 at feet y=-0.72 to 1 at crown y=+0.72), repeating cleanly with U.
float clnWave(float y, float u, float count, float phase) {
  const float TURN = 6.2831853;
  float yn = clamp((y + 0.72) / 1.44, 0.0, 1.0);
  float w = 0.5 + 0.5 * cos(TURN * (yn * count - u * count + phase));
  return pow(w, 2.2);
}

vec4 clnOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
`;

/** The dark standing silhouette figure that hosts the capillary light network. */
export const silhouetteBody = defineShape({
  name: 'cln-silhouette-body',
  about:
    'A calm dark standing figure silhouette: c0 deep figure body, c1 subtle outer rim catch, c2 rolling foot-to-crown internal glow.',
  params: {
    /** Softness of the silhouette boundary, 0.1 crisp to 1.0 velvety soft. */
    edgeSoft: 0.5,
    /** Reach of the soft outer mist glow around the silhouette. */
    falloff: 1.0,
    /** Whole number of rolling foot-to-crown waves per loop period. */
    waves: 1,
    /** Constant per-play phase offset, 0..1. */
    phase: 0,
    /** Breathing depth, 0 steady to 1 full wave. */
    breath: 1,
    /** 1 for flat themes (opaque inked silhouette), 0 for soft themes. */
    solid: 0,
  },
  glsl: `${FIGURE_SDF}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float d = clnFigure(uv);
  float edgeFade = (1.0 - smoothstep(0.78, 0.98, max(abs(uv.x), abs(uv.y))));

  float wCount = max(1.0, floor(p_waves + 0.5));
  float wave = mix(0.45, clnWave(uv.y, U, wCount, p_phase), clamp(p_breath, 0.0, 1.0));

  // Crisp silhouette in flat themes; adjustable soft edge in soft themes.
  float softW = mix(0.06 + 0.36 * clamp(p_edgeSoft, 0.05, 1.0), 0.12, S);
  float bodyA = fillw(d, softW);

  // Deep dark standing silhouette interior (preserves exact theme/recolour hue while reading as a dark host silhouette).
  float rimDepth = smoothstep(-0.22, -0.015, d);
  vec3 deepBody = c0 * mix(0.56, 0.62, S);
  vec3 col = mix(deepBody, c1, rimDepth * (0.14 + 0.20 * wave) * (1.0 - 0.45 * S));
  col = mix(col, c2, wave * (0.12 + 0.20 * rimDepth) * (1.0 - 0.35 * S));

  // Soft outer rim mist in soft themes only, scaled by edgeSoft and falloff.
  float mistR = (0.04 + 0.15 * clamp(p_edgeSoft, 0.05, 1.0)) * clamp(p_falloff, 0.2, 2.0);
  float mistA = (1.0 - S) * EDGE * 0.36 * halo(max(d, 0.0), mistR) * (0.55 + 0.45 * wave) * edgeFade;
  float alpha = max(bodyA * mix(0.92, 1.0, S), mistA);
  vec3 rgb = bodyA > 0.02 ? inked(col, d) : mix(c0, c2, 0.45);
  return vec4(rgb, clamp(alpha, 0.0, 1.0));
}`,
});

/** Fine glowing capillary outline and inward-branching web breathing in a rolling wave from feet to crown. */
export const capillaryWeb = defineShape({
  name: 'cln-capillary-web',
  about:
    'A luminous web of fine lines tracing the silhouette outline and branching inward: c0 main web, c1 bright wave crest, c2 fine branch tips and glow halo.',
  params: {
    /** Line thickness multiplier for outline and branching filaments. */
    width: 1.0,
    /** Softness of the capillary filaments and silhouette edge mask. */
    edgeSoft: 0.5,
    /** Outer glow falloff radius and luminance multiplier. */
    falloff: 1.0,
    /** How deeply the capillary lacework branches inward from the outline, 0.25 rim-only to 1.35 full core. */
    depth: 0.85,
    /** Whole number of rolling foot-to-crown waves per loop period. */
    waves: 1,
    /** Constant per-play phase offset, 0..1. */
    phase: 0,
    /** Breathing modulation strength, 0 calm steady to 1 deep rolling wave. */
    breath: 1,
    /** 1 for flat themes (crisp solid filaments, color-shifted by wave), 0 for luminous additive web. */
    solid: 0,
  },
  glsl: `${FIGURE_SDF}

// Symmetric inward-forking major vascular filaments curving from the silhouette outline into the central spine.
float clnRibFilaments(vec2 uv) {
  vec2 p = vec2(abs(uv.x), uv.y);
  // Central luminous trunk rising from lower stance up to the crown.
  float trunk = clnCapsule(p, vec2(0.0, -0.58), vec2(0.0, 0.56), 0.0);
  // Paired arched ribs branching inward from the outline toward the spine.
  float b1 = clnCapsule(p, vec2(0.26, -0.56), vec2(0.02, -0.34), 0.0);
  float b2 = clnCapsule(p, vec2(0.26, -0.26), vec2(0.01, -0.05), 0.0);
  float b3 = clnCapsule(p, vec2(0.24, 0.02), vec2(0.01, 0.19), 0.0);
  float b4 = clnCapsule(p, vec2(0.32, 0.22), vec2(0.01, 0.34), 0.0);
  float b5 = clnCapsule(p, vec2(0.13, 0.51), vec2(0.00, 0.64), 0.0);
  // Secondary forks splitting off the main ribs toward the shoulders and mid-cloak.
  float f1 = clnCapsule(p, vec2(0.15, -0.45), vec2(0.11, -0.18), 0.0);
  float f2 = clnCapsule(p, vec2(0.14, -0.15), vec2(0.18, 0.12), 0.0);
  float f3 = clnCapsule(p, vec2(0.17, 0.26), vec2(0.08, 0.45), 0.0);
  float major = min(min(trunk, min(b1, b2)), min(min(b3, b4), b5));
  float forks = min(f1, min(f2, f3));
  return min(major, forks);
}

// Organic capillary lacework ridge field (loop-free domain-warped dual ridges).
float clnLaceField(vec2 uv) {
  vec2 q = uv * 5.8 + vec2(p_phase * 5.0, 1.7);
  vec2 warp = vec2(vnoise(q * 0.75 + 2.3), vnoise(q * 0.75 + 7.9)) - 0.5;
  vec2 wp = q + warp * 1.45;
  float r1 = abs(vnoise(wp) - 0.5);
  float r2 = abs(vnoise(rot2(0.95) * wp * 1.45 + 3.4) - 0.5);
  return min(r1, r2) / 5.8;
}

vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float dFig = clnFigure(uv);
  float edgeFade = (1.0 - smoothstep(0.76, 0.98, max(abs(uv.x), abs(uv.y))));

  float wCount = max(1.0, floor(p_waves + 0.5));
  float waveRaw = clnWave(uv.y, U, wCount, p_phase);
  float wave = mix(0.55, waveRaw, clamp(p_breath, 0.0, 1.0));
  float breathAmp = 0.42 + 0.58 * wave;

  float lw = clamp(p_width, 0.3, 2.5);
  float fall = clamp(p_falloff, 0.25, 2.2);
  float soft = clamp(p_edgeSoft, 0.05, 1.0);

  // 1) Crisp silhouette outline thread that brightens as the foot-to-crown wave rolls past.
  float outW = max(0.017 * lw * (0.85 + 0.38 * wave), 0.90 * PIXEL);
  float outLine = stroke(dFig, outW);
  float outHaloR = (0.032 + 0.068 * fall + 0.035 * soft) * (0.75 + 0.45 * wave);
  float outGlow = (1.0 - S) * EDGE * 0.85 * clamp(fall * 0.75, 0.25, 1.3) * halo(abs(dFig), outHaloR) * breathAmp * edgeFade;
  float outA = max(outLine * mix(0.68 + 0.32 * wave, 1.0, S), outGlow);
  vec3 outCol = mix(c0, mix(c2, c1, 0.65), clamp(wave * 0.92, 0.0, 1.0));
  vec4 acc = vec4(outCol, clamp(outA, 0.0, 1.0));

  // Inside mask: branching web lives strictly inside the standing silhouette, reaching inward by p_depth.
  float inside = 1.0 - smoothstep(-0.012, 0.015, dFig);
  float reach = clamp(p_depth, 0.15, 1.5);
  float inwardMask = smoothstep(-0.28 * reach - 0.035, -0.015, dFig);
  float innerWeight = mix(inwardMask, 1.0, smoothstep(0.82, 1.30, reach));

  // 2) Major symmetric inward-branching capillary ribs.
  float dRib = clnRibFilaments(uv);
  float ribW = max(mix(0.0125, 0.017, S) * lw * (0.78 + 0.42 * wave), 0.85 * PIXEL);
  float ribStroke = stroke(dRib, ribW);
  float ribGlow = (1.0 - S) * EDGE * 0.68 * fall * halo(dRib, 0.036 * fall + 0.015) * breathAmp;
  float ribA = max(ribStroke * mix(0.55 + 0.45 * wave, 1.0, S), ribGlow) * inside * innerWeight;
  vec3 ribCol = mix(mix(c0, c2, 0.55 * S), c1, clamp(wave * 0.88, 0.0, 1.0));
  acc = clnOver(vec4(ribCol, clamp(ribA, 0.0, 1.0)), acc);

  // 3) Fine organic capillary lacework filling between the outline and major ribs.
  float dLace = clnLaceField(uv);
  float laceW = max(0.007 * lw, 0.75 * PIXEL);
  float laceLine = (1.0 - smoothstep(laceW * 0.35, laceW * (1.2 + 0.75 * soft), dLace)) * step(0.4 * px, laceW + 0.008);
  float laceGlow = (1.0 - S) * EDGE * 0.40 * fall * halo(dLace, 0.022 * fall) * breathAmp;
  // In flat themes show crisp lace highlights where the wave crest passes so the rolling wave reads boldly.
  float laceGate = mix(0.42 + 0.58 * wave, step(0.42, wave) * 0.95, S);
  float laceA = max(laceLine * laceGate, laceGlow) * inside * innerWeight * mix(0.84, 0.92, S);
  vec3 laceCol = mix(c2, c1, clamp(wave * 0.78, 0.0, 1.0));
  acc = clnOver(vec4(laceCol, clamp(laceA, 0.0, 1.0)), acc);

  // 4) Luminous junction nodes where the ribs meet the central spine, pulsing brightly as the wave climbs.
  vec2 np = vec2(abs(uv.x), uv.y);
  float n1 = length(np - vec2(0.0, -0.34));
  float n2 = length(np - vec2(0.0, -0.05));
  float n3 = length(np - vec2(0.0, 0.19));
  float n4 = length(np - vec2(0.0, 0.34));
  float n5 = length(np - vec2(0.0, 0.56));
  float dNode = min(min(n1, n2), min(n3, min(n4, n5))) - max(0.026 * lw * (0.7 + 0.45 * wave), 1.0 * PIXEL);
  float nodeA = max(fillw(dNode, 0.14), (1.0 - S) * EDGE * 0.72 * fall * halo(max(dNode, 0.0), 0.05 * fall)) * (0.48 + 0.52 * wave);
  vec3 nodeCol = mix(c2, c1, clamp(0.42 + 0.58 * wave, 0.0, 1.0));
  acc = clnOver(vec4(nodeCol, clamp(nodeA, 0.0, 1.0)), acc);

  return vec4(acc.rgb, clamp(acc.a * edgeFade, 0.0, 1.0));
}`,
});
