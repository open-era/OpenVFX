import { defineShape } from '../core/define.ts';

// Geometry shared by the folded paper crown and the snow cap heaped on it, in the crown quad's uv (-1..1).
const CROWN = `
float crownSide(float y) {
  float t = clamp((y + 0.86) / 1.70, 0.0, 1.0);
  return mix(0.60, 0.41, smoothstep(0.0, 1.0, t)) + 0.035 * sin(t * 3.14159);
}
float crownTop(float x) {
  return 0.88 - 0.30 * abs(x) / 0.42;
}
float crownD(vec2 p) {
  float w = crownSide(p.y);
  return max(max(abs(p.x) - w, p.y - crownTop(p.x)), -0.86 - p.y);
}
`;

// Geometry shared by the flapping brim and the snow blanket along its rim, in the brim quad's uv (-1..1).
const BRIM = `
float brimBend(float qx, float qy, float ph, float amp) {
  float edge = 0.35 + 0.65 * smoothstep(0.10, 0.78, abs(qy));
  return amp * 0.19 * sin(qx * 3.4 - ph) * (0.35 + 0.65 * qx * qx) * edge;
}
float brimOuter(float th, float qx, float ph, float rim, float amp, float lobes, float curl) {
  float lob = sin(th * lobes - ph);
  float wing = smoothstep(0.30, 0.96, abs(qx));
  float cur = curl * 0.20 * wing * (0.45 + 0.55 * sin(ph - abs(qx) * 2.4));
  return rim * (1.0 + amp * 0.23 * lob + cur);
}
`;

/** A folded paper hat crown: tapered body, centre crease, folded base band and a lit paper shine. */
export const paperHatCrown = defineShape({
  name: 'paper-hat-crown',
  about: 'A folded paper hat crown with a centre crease, a folded base band and lit paper highlights. c0 paper, c1 paper light, c2 fold shade.',
  params: { phase: 0, crease: 0.75, sheen: 0.7 },
  glsl: `${CROWN}
vec4 shape(vec2 uv) {
  vec2 q = uv * 1.02;
  float ph = 6.2831853 * p_phase;
  q.x += 0.010 * sin(q.y * 9.0 + ph) * smoothstep(-0.3, 0.8, q.y);
  float d = crownD(q);
  float top = crownTop(q.x);
  float lit = smoothstep(-0.55, 0.70, -q.x * 0.55 + q.y * 0.45);
  vec3 col = mix(c2, c0, 0.30 + 0.70 * lit);
  // Centre fold: the left panel catches light and the crease itself sits in shade.
  float fold = q.x - 0.02 + 0.05 * (q.y - 0.05);
  col = mix(col, c1, 0.28 * p_crease * fillw(fold + 0.015, 0.22));
  col = mix(col, c2, 0.80 * p_crease * fillw(abs(fold) - 0.024, 0.07));
  // Folded side creases running from the peak down to the base corners.
  float diag = abs(q.y - (0.88 - 2.9 * abs(q.x)));
  col = mix(col, c2, 0.50 * p_crease * fillw(diag - 0.014, 0.07) * smoothstep(-0.62, -0.46, q.y));
  // Folded band around the base with a bright paper edge along its top.
  float bandY = q.y + 0.60 + 0.035 * q.x * q.x;
  col = mix(col, c2, 0.50 * fillw(bandY, 0.22));
  col = mix(col, c1, 0.80 * p_sheen * fillw(abs(bandY) - 0.018, 0.05));
  // Light catching the top rim and a soft shine down the lit panel.
  col = mix(col, c1, 0.85 * p_sheen * fillw((top - 0.11) - q.y, 0.16));
  vec2 sh = vec2((q.x + 0.17) / 0.17, (q.y - 0.20) / 0.44);
  col = mix(col, c1, 0.55 * p_sheen * fillw(length(sh) - 1.0, 0.28));
  col *= 1.0 - 0.055 * vnoise(q * vec2(24.0, 9.0) + PLAY * 7.0);
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * A wide pleated paper brim around a hat crown whose wavy rim lifts, bends and flutters in a travelling wave.
 * c0 paper, c1 lit rim highlights, c2 fold valleys and shade under the crown.
 */
export const paperHatBrim = defineShape({
  name: 'paper-hat-brim',
  about: 'A wide pleated paper brim whose wavy outer rim bends, lifts and flutters in a travelling wave.',
  params: { phase: 0, amp: 0.7, rim: 0.50, lobes: 2, curl: 0.5, pleats: 7 },
  glsl: `${BRIM}
vec4 shape(vec2 uv) {
  float ph = 6.2831853 * p_phase;
  float bend = brimBend(uv.x, uv.y, ph, p_amp);
  vec2 s = vec2(uv.x, uv.y - bend);
  float r = length(s);
  float th = atan(s.y, s.x);
  float rOuter = brimOuter(th, uv.x, ph, p_rim, p_amp, p_lobes, p_curl);
  float d = (r - rOuter) * 1.05;
  float crest = 0.5 + 0.5 * sin(th * p_lobes - ph);
  float pleatArg = th * p_pleats + 0.35 * sin(r * 7.0 - ph);
  float pleat = 0.5 + 0.5 * cos(pleatArg);
  float depth = clamp(r / max(rOuter, 0.001), 0.0, 1.0);
  vec3 col = mix(c2, c0, smoothstep(0.12, 0.88, 0.42 * pleat + 0.58 * crest));
  // Shadow where the sheet tucks beneath the crown.
  col = mix(c2, col, smoothstep(0.16, 0.60, depth));
  // Shaded valleys between the pleats.
  float valley = smoothstep(0.80, 1.0, 0.5 + 0.5 * cos(pleatArg));
  col = mix(col, c2, 0.38 * valley);
  // Bright paper edge along the rim, strongest where the wave lifts it.
  float rimW = 0.050 + 0.032 * p_curl;
  float rimBand = fillw(r - rOuter + rimW, 0.22);
  float catchLight = smoothstep(0.25, 0.92, 0.5 + 0.5 * sin(th * p_lobes - ph + 0.85));
  col = mix(col, c1, rimBand * (0.25 + 0.70 * catchLight));
  col *= 1.0 - 0.05 * vnoise(uv * vec2(22.0, 8.0) + PLAY * 5.0);
  return vec4(inked(col, d), fill(d));
}`,
});

/** A puffy cap of snow heaped on top of the crown, drooping in soft lobes over its upper folds. */
export const hatSnowCap = defineShape({
  name: 'hat-snow-cap',
  about: 'A puffy snow cap heaped on top of a paper hat crown, drooping in soft lumps over its upper folds.',
  params: { phase: 0, amount: 1 },
  glsl: `${CROWN}
vec4 shape(vec2 uv) {
  vec2 q = uv * 1.02;
  float ph = 6.2831853 * p_phase;
  float side = crownSide(q.y);
  float top = crownTop(q.x);
  float line = mix(0.68, 0.34, clamp(p_amount, 0.0, 1.0))
    + 0.11 * sin(q.x * 7.5 + PLAY * 5.0)
    + 0.05 * sin(q.x * 15.0 - ph)
    + 0.10 * (vnoise(vec2(q.x * 7.0, PLAY * 3.0)) - 0.5);
  // Soft lobes of snow drooping over the sides.
  line -= 0.10 * pow(max(0.0, 1.0 - abs(q.x + 0.24) / 0.15), 2.0);
  line -= 0.075 * pow(max(0.0, 1.0 - abs(q.x - 0.20) / 0.12), 2.0);
  float snowTop = top + 0.055 + 0.028 * sin(q.x * 10.0 + PLAY * 7.0);
  float d = max(max(abs(q.x) - (side + 0.03), q.y - snowTop), line - q.y);
  float h = clamp((q.y - line) / max(snowTop - line, 0.15), 0.0, 1.0);
  vec3 col = mix(c2, c0, smoothstep(0.0, 0.30, h));
  col = mix(col, c1, 0.26 * (0.5 + 0.5 * sin(q.x * 9.0 + PLAY * 6.0)) * (0.35 + 0.65 * h));
  // Shaded lip along the bottom of the snow.
  col = mix(col, c2, 0.55 * fillw((q.y - line) - 0.055, 0.15) * (1.0 - smoothstep(0.0, 0.12, q.y - line)));
  col *= 1.0 - 0.04 * vnoise(q * vec2(18.0, 10.0) + PLAY * 4.0);
  return vec4(inked(col, d), fill(d));
}`,
});

/** A lumpy blanket of snow resting on the wavy outer rim of the paper brim. */
export const hatSnowRim = defineShape({
  name: 'hat-snow-rim',
  about: 'A lumpy snow blanket resting on the wavy outer rim of a paper hat brim, with a soft shaded lip.',
  params: { phase: 0, amp: 0.7, rim: 0.50, lobes: 2, curl: 0.5, thick: 0.15 },
  glsl: `${BRIM}
vec4 shape(vec2 uv) {
  float ph = 6.2831853 * p_phase;
  float bend = brimBend(uv.x, uv.y, ph, p_amp);
  vec2 s = vec2(uv.x, uv.y - bend);
  float r = length(s);
  float th = atan(s.y, s.x);
  float rOuter = brimOuter(th, uv.x, ph, p_rim, p_amp, p_lobes, p_curl);
  float lump = 0.72 + 0.20 * sin(th * 5.0 + PLAY * 6.0) + 0.08 * sin(th * 11.0 - ph);
  float inner = rOuter - p_thick * lump;
  float d = max(r - rOuter, inner - r) * 1.05;
  float u = clamp((r - inner) / max(rOuter - inner, 0.01), 0.0, 1.0);
  vec3 col = mix(c2, c0, smoothstep(0.05, 0.62, u));
  col = mix(col, c1, 0.30 * smoothstep(0.55, 1.0, u) * (0.5 + 0.5 * sin(th * 7.0 + PLAY * 5.0)));
  col *= 1.0 - 0.05 * vnoise(uv * vec2(20.0, 8.0) + PLAY * 5.0);
  return vec4(inked(col, d), fill(d));
}`,
});
