import { defineShape } from '../core/define.ts';

// A frosted window pane with the channel a beam cuts through the frost. One shape draws three layers
// (p_layer): 0 the glass pane and its frame, 1 the frost film, 2 the glowing wet rim of the melted channel.
export const frostPane = defineShape({
  name: 'frost-pane',
  about: 'A frosted window pane: frame and glare, a frost film melted along a tilted beam path, and the wet rim of the channel.',
  params: {
    layer: 0, phase: 0, slope: 0, head: -0.95, melt: -0.12, frost: 1, hot: 0.55, cool: 1, fade: 1, warm: 1,
  },
  glsl: `float paneD(vec2 q) {
  vec2 b = vec2(0.93, 0.89);
  vec2 d = abs(q) - b + 0.11;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - 0.11;
}
float meltD(vec2 q) {
  float off = q.y - p_slope * q.x;
  vec2 rel = q - vec2(p_head, p_slope * p_head);
  return min(abs(off), length(rel)) - p_melt;
}
float hard(float d, float s) {
  return EDGE > 0.2 ? fillw(d, s) : step(d, 0.0);
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float bd = paneD(q);
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  if (p_layer < 0.5) {
    // ---- glass pane: frame, diagonal glare, faint tint, dissolved to nothing at the end
    float thick = 0.075;
    float dFrame = max(bd, -bd - thick);
    float frame = hard(dFrame, 0.05);
    float inner = hard(bd + thick, 0.07);
    float s = q.x * 0.58 + q.y * 0.81;
    float gla1 = hard(abs(s - 0.34) - 0.10, 0.06);
    float gla2 = hard(abs(s - 0.60) - 0.035, 0.04);
    float glare = clamp(gla1 * 0.85 + gla2, 0.0, 1.0) * inner;
    float rim = hard(abs(bd + thick * 0.55) - 0.014, 0.03) * inner;
    vec3 col = mix(c0, c1, clamp(0.18 + 0.72 * frame + 0.5 * glare, 0.0, 1.0));
    col = mix(col, c2, clamp(0.45 * rim + 0.72 * glare, 0.0, 1.0));
    float aGlare = soft > 0.5 ? glare * 0.55 : max(gla1, gla2) * inner;
    float aRim = soft > 0.5 ? rim * 0.7 : rim;
    float tint = inner * soft * 0.22;
    float a = clamp(max(max(frame, aGlare), max(aRim, tint)), 0.0, 1.0);
    float dis = vnoise(q * 4.4 + vec2(p_phase, 2.0)) * 0.7 + vnoise(q * 11.0 + vec2(4.0, p_phase)) * 0.3;
    float th = 1.06 - 1.36 * p_fade;
    float keep = soft > 0.5 ? fillw((th - dis) * 0.7, 0.16) : step(th, dis);
    vec3 rgb = mix(col, inked(col, dFrame * 2.6), frame);
    return vec4(rgb, a * keep);
  }
  if (p_layer < 1.5) {
    // ---- frost film: feathery crystalline rime carved away inside the melt channel
    float n1 = fbm(q * vec2(2.7, 3.3) + vec2(p_phase * 0.11, 1.9));
    float n2 = fbm(q * vec2(5.2, 6.1) + vec2(4.3, p_phase * 0.17));
    float det = clamp(0.64 * n1 + 0.36 * n2, 0.0, 1.0);
    float coverTh = 0.55 - 0.27 * p_frost;
    float edgeNoise = 0.08 * (vnoise(q * vec2(6.0, 7.6) + vec2(p_phase, 1.3)) - 0.5);
    float dM = meltD(q);
    float dFrost = max(max(bd + 0.075, -dM + edgeNoise), (coverTh - det) * 0.5);
    float mask = hard(dFrost, 0.18);
    float f1 = 1.0 - abs(2.0 * vnoise(rot2(0.35) * q * 6.5 + vec2(p_phase, 2.0)) - 1.0);
    float f2 = 1.0 - abs(2.0 * vnoise(rot2(-0.55) * q * 10.0 + vec2(5.0, p_phase)) - 1.0);
    float edgeHeavy = 1.0 - clamp((bd + 0.075) / -0.24, 0.0, 1.0);
    float shade = clamp(0.25 + 0.45 * n1 + 0.30 * edgeHeavy, 0.0, 1.0);
    vec3 col = mix(c1, c0, shade);
    float vein1 = hard(0.82 + 0.04 * p_frost - f1, 0.08);
    float vein2 = hard(0.89 - f2, 0.07) * 0.65;
    float glint = hard(0.87 - vnoise(q * vec2(19.0, 25.0) + vec2(p_phase * 1.3, 3.0)), 0.05);
    col = mix(col, c2, clamp(0.72 * vein1 + 0.5 * vein2 + 0.30 * edgeHeavy + 0.45 * glint * (0.5 + 0.5 * p_frost), 0.0, 1.0));
    return vec4(col, mask);
  }
  // ---- melt rim: glowing wet boundary of the channel, hot behind the beam and cooling after
  if (p_cool <= 0.002) return vec4(0.0);
  float dM = meltD(q);
  float insideM = hard(bd + 0.06, 0.07);
  float localHeat = clamp(1.0 - (p_head - q.x) / max(p_hot, 0.05), 0.0, 1.0);
  float heat = p_cool * (0.20 + 0.80 * localHeat * p_warm);
  float thick = 0.072 * p_cool;
  float dEdge = abs(dM + 0.02);
  float dRim = dEdge - thick;
  float rim = hard(dRim, 0.09) * insideM;
  vec3 coolCol = mix(c0, c1, 0.35);
  vec3 hotCol = mix(c1, c2, clamp(heat * 1.35 - 0.1, 0.0, 1.0));
  vec3 col = mix(coolCol, hotCol, clamp(heat * 1.2 - 0.05, 0.0, 1.0));
  if (soft > 0.5) {
    float glow = halo(max(dRim, 0.0), 0.17) * insideM;
    float wet = fillw(dM + 0.05, 0.14) * insideM * (1.0 - rim);
    float sheen = wet * (0.25 + 0.55 * heat) * p_cool;
    col = mix(col, mix(c0, c2, 0.45), clamp(sheen, 0.0, 1.0));
    float a = clamp(max(rim, glow * (0.32 + 0.58 * heat)) + sheen * 0.32, 0.0, 1.0);
    return vec4(col, a);
  }
  float wetT = thick * 0.36;
  float wet = hard(abs(dM + thick * 0.6) - wetT, 0.06) * insideM * step(0.5, p_cool);
  col = mix(col, mix(c0, c2, 0.45), 0.6 * wet);
  return vec4(col, max(rim, wet));
}`,
});

// The energy beam itself: a bright sheath and hot core with a rounded head, clipped to the pane.
export const frostBeam = defineShape({
  name: 'frost-beam',
  about: 'A bright energy beam with a hot core and rounded head, clipped to the window pane.',
  params: { phase: 0, slope: 0, head: 0.95, width: 0.125, power: 1, flick: 1 },
  glsl: `float paneD(vec2 q) {
  vec2 b = vec2(0.93, 0.89);
  vec2 d = abs(q) - b + 0.11;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - 0.11;
}
float hard(float d, float s) {
  return EDGE > 0.2 ? fillw(d, s) : step(d, 0.0);
}
vec4 shape(vec2 uv) {
  if (p_power <= 0.02) return vec4(0.0);
  vec2 q = uv;
  float bd = paneD(q);
  float inside = hard(bd + 0.055, 0.07);
  float inv = inversesqrt(1.0 + p_slope * p_slope);
  float off = (q.y - p_slope * q.x) * inv;
  float d = abs(off);
  float w = p_width;
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  vec2 hp = vec2(p_head, p_slope * p_head);
  if (soft > 0.5) {
    float flick = 1.0 + p_flick * (0.10 * sin(T * 43.0 + p_phase * 9.0) + 0.06 * sin(T * 71.0 + p_phase * 3.0));
    float behind = 1.0 - smoothstep(p_head - w * 0.2, p_head + w * 1.8, q.x);
    float sheath = exp(-pow(abs(d / (w * 1.15 * flick)), 2.0)) * behind * inside * 0.9;
    float core = exp(-pow(abs(d / (w * 0.36 * flick)), 2.0)) * (1.0 - smoothstep(p_head - w * 0.6, p_head + w * 0.2, q.x)) * inside;
    float bulb = exp(-pow(abs(length(q - hp) / (w * 1.8)), 2.0)) * inside;
    float aS = clamp(sheath + bulb * 0.8, 0.0, 1.0);
    float aC = clamp(core + bulb * 0.85, 0.0, 1.0);
    vec3 colS = mix(c0, c1, clamp(d / (w * 1.8), 0.0, 1.0));
    vec3 col = mix(colS, c2, clamp(aC / max(aS + aC, 0.0001), 0.0, 1.0));
    float pw = p_power;
    return vec4(col, clamp(aS + aC * 0.6, 0.0, 1.0) * pw);
  }
  float we = max(w * p_power, 0.001);
  float nose = length(q - hp) - we * 1.6;
  float body = min(max(q.x - p_head, d - we), nose);
  float dS = max(body, bd + 0.055);
  float dC = max(max(q.x - p_head + we * 0.5, d - we * 0.42), bd + 0.055);
  float sheath = hard(dS, 0.08);
  float core = hard(dC, 0.07);
  vec3 colS = mix(c0, c1, clamp(0.2 + 0.6 * d / we, 0.0, 1.0));
  vec3 col = mix(colS, c2, core);
  float sc = max(1.0, 0.1 / we);
  return vec4(inked(col, dS * sc), max(sheath, core));
}`,
});
