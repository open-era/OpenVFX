import { defineShape } from '../core/define.ts';

// Hand silhouette shared by the dent and its gloss: an open palm with a heel, four fanned fingers and a thumb.
const HAND = `
float ellDist(vec2 p, vec2 r) { return (length(p / r) - 1.0) * min(r.x, r.y); }
float segDist(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float smin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}
float handSDF(vec2 p, float splay) {
  float s = clamp(splay - 1.0, -0.4, 0.4);
  float cx = -0.068;
  vec2 tip;
  float d = ellDist(p - vec2(-0.068, -0.11), vec2(0.289, 0.323));
  d = smin(d, ellDist(p - vec2(-0.068, -0.323), vec2(0.230, 0.179)), 0.1);
  tip = vec2(cx + (-0.323 - cx) * (1.0 + 0.50 * s), 0.11 + (0.485 - 0.11) * (1.0 + 0.05 * s));
  d = smin(d, segDist(p, vec2(-0.255, 0.11), tip, 0.070), 0.064);
  tip = vec2(cx + (-0.128 - cx) * (1.0 + 0.44 * s), 0.145 + (0.638 - 0.145) * (1.0 + 0.03 * s));
  d = smin(d, segDist(p, vec2(-0.123, 0.145), tip, 0.073), 0.064);
  tip = vec2(cx + (0.043 - cx) * (1.0 + 0.46 * s), 0.128 + (0.570 - 0.128) * (1.0 + 0.04 * s));
  d = smin(d, segDist(p, vec2(0.009, 0.128), tip, 0.068), 0.064);
  tip = vec2(cx + (0.238 - cx) * (1.0 + 0.52 * s), 0.077 + (0.391 - 0.077) * (1.0 + 0.05 * s));
  d = smin(d, segDist(p, vec2(0.132, 0.077), tip, 0.060), 0.064);
  tip = vec2(cx + (0.417 - cx) * (1.0 + 0.48 * s), -0.213 + (-0.017 + 0.213) * (1.0 + 0.10 * s));
  d = smin(d, segDist(p, vec2(0.153, -0.213), tip, 0.081), 0.081);
  return d;
}
`;

/** A wet mud patch with a rolled edge and glossy streaks around the print. */
export const mudBed = defineShape({
  name: 'mud-hand-bed',
  about: 'A wet mud patch with an uneven rolled edge and glossy wet streaks.',
  params: { heave: 0.6, wet: 0.85, grain: 1, salt: 0, ripple: 0 },
  glsl: `
float bedEdge(vec2 q, vec2 seed) {
  float blob = (vnoise(q * 2.5 + seed) - 0.5) * 0.13
             + (vnoise(q * 6.2 + seed * 1.7) - 0.5) * 0.05
             + (vnoise(q * 15.0 - seed) - 0.5) * 0.02;
  float ang = atan(q.y, q.x);
  return 1.02 + p_grain * blob + 0.025 * cos(3.0 * ang + 0.4 + PLAY * 6.28);
}
float bedHeight(vec2 q, vec2 seed) {
  float d = (length(q) - bedEdge(q, seed)) * 0.9;
  float inner = (1.0 - smoothstep(-0.55, 0.02, d));
  float rim = exp(-pow(abs((d + 0.05) / 0.10), 2.0));
  float wave = sin(3.14159 * clamp(p_ripple, 0.0, 1.0));
  float ring = exp(-pow(abs((length(q) - (0.52 + 0.46 * p_ripple)) / 0.065), 2.0));
  return 0.15 * inner + 0.04 * p_heave * rim + 0.14 * p_heave * wave * ring
       + 0.04 * p_grain * (vnoise(q * 8.0 + seed) - 0.5);
}
vec4 shape(vec2 uv) {
  vec2 q = rot2(0.55 * (PLAY - 0.5)) * uv * vec2(1.30, 1.24);
  vec2 seed = vec2(PLAY * 7.1 + p_salt * 2.7, PLAY * 3.3 - p_salt * 1.9);
  float d = (length(q) - bedEdge(q, seed)) * 0.9;
  float e = max(0.01, PIXEL * 0.85);
  float gx = bedHeight(q + vec2(e, 0.0), seed) - bedHeight(q - vec2(e, 0.0), seed);
  float gy = bedHeight(q + vec2(0.0, e), seed) - bedHeight(q - vec2(0.0, e), seed);
  vec3 n = normalize(vec3(-gx / (2.0 * e) * 0.8, -gy / (2.0 * e) * 0.8, 1.0));
  vec3 L = normalize(vec3(-0.5, 0.7, 0.62));
  vec3 H = normalize(vec3(L.x, L.y, L.z + 1.0));
  float diff = clamp(0.24 + 0.76 * dot(n, L), 0.0, 1.0);
  float pore = vnoise(q * 27.0 + seed * 2.0) - 0.5;
  float mottle = vnoise(q * 7.2 - seed * 1.4) - 0.5;
  vec3 mud = mix(c1, c0, clamp(0.20 + 0.56 * diff + 0.10 * mottle, 0.0, 1.0));
  mud *= 0.9 + 0.2 * p_grain * pore + 0.1 * mottle;
  float sheen = pow(max(dot(n, H), 0.0), 5.0);
  float glint = pow(max(dot(n, H), 0.0), 28.0);
  float streak = smoothstep(0.5, 0.78, vnoise(q * 4.8 + seed * 1.7 + n.xy * 2.4));
  mud = mix(mud, c2, clamp(p_wet * (0.16 * sheen + 0.30 * streak * smoothstep(0.55, 0.95, diff)), 0.0, 0.55));
  mud = mix(mud, c2, clamp(0.34 * p_wet * glint, 0.0, 0.6));
  float lip = exp(-pow(abs((d + 0.05) / 0.09), 2.0));
  float wave = sin(3.14159 * clamp(p_ripple, 0.0, 1.0));
  float rip = exp(-pow(abs((length(q) - (0.52 + 0.46 * p_ripple)) / 0.070), 2.0)) * wave;
  mud = mix(mud, c2, clamp(0.46 * p_wet * lip * smoothstep(0.45, 0.9, diff), 0.0, 0.55));
  mud = mix(mud, c1, 0.36 * lip * smoothstep(0.05, 0.65, -dot(n, L)));
  mud = mix(mud, c2, clamp(0.58 * p_wet * rip * smoothstep(0.58, 0.95, diff), 0.0, 0.62));
  mud = mix(mud, c1, 0.34 * rip * smoothstep(0.1, 0.7, -dot(n, L)));
  return vec4(inked(mud, d), fillw(d, 0.34));
}`,
});

/** The hand-shaped depression: body pass, and a separate gloss pass with solid reflection patches. */
export const mudHandDent = defineShape({
  name: 'mud-hand-dent',
  about: 'A hand-shaped depression in wet mud with a rebounding lip, a glossy bowl and deepening shade.',
  params: { deep: 0.8, rebound: 0.8, splay: 1, gloss: 1, grain: 1, shine: 0 },
  glsl: `${HAND}
float dentHeight(vec2 p) {
  float d = handSDF(p, p_splay);
  float inside = (1.0 - smoothstep(-0.16, 0.015, d));
  float bowl = (1.0 - smoothstep(-0.40, 0.015, d));
  float h = -(0.62 * inside + 0.38 * bowl) * p_deep;
  float rim = exp(-pow(abs((d - 0.052) / 0.048), 2.0));
  float lumps = 0.58 + 0.42 * vnoise(p * 7.2 + vec2(PLAY * 11.0, PLAY * 5.0));
  h += p_rebound * 0.34 * rim * lumps;
  h += 0.016 * p_grain * (vnoise(p * 4.5 + PLAY * 9.0) - 0.5) * smoothstep(0.02, 0.2, d);
  return h;
}
vec4 shape(vec2 uv) {
  float flatT = 1.0 - smoothstep(0.16, 0.24, EDGE);
  float d = handSDF(uv, p_splay);
  float e = max(0.008, PIXEL * 0.85);
  float gx = dentHeight(uv + vec2(e, 0.0)) - dentHeight(uv - vec2(e, 0.0));
  float gy = dentHeight(uv + vec2(0.0, e)) - dentHeight(uv - vec2(0.0, e));
  vec3 n = normalize(vec3(-gx / (2.0 * e) * 0.72, -gy / (2.0 * e) * 0.72, 1.0));
  vec3 L = normalize(vec3(-0.5, 0.7, 0.62));
  vec3 H = normalize(vec3(L.x, L.y, L.z + 1.0));
  float light = dot(n, L);
  float diff = clamp(0.24 + 0.76 * light, 0.0, 1.0);
  float rim = exp(-pow(abs((d - 0.058) / 0.060), 2.0));
  float bowl = (1.0 - smoothstep(-0.18, 0.02, d));
  float edgeD = d - 0.135;
  float spec = dot(n, H);
  float grainN = vnoise(uv * 36.0 + PLAY * 23.0) - 0.5;
  float mott = vnoise(uv * 8.4 - PLAY * 13.0) - 0.5;
  float breaks = vnoise(uv * 11.0 + PLAY * 29.0);
  if (p_shine > 0.5) {
    float drop = mix(smoothstep(0.50, 0.68, breaks), step(0.58, breaks), flatT);
    float broad = fillw(0.925 - spec, 0.11) * drop;
    float hot = fillw(0.962 - spec, 0.07);
    vec2 pool = rot2(-0.35) * (uv - vec2(-0.01, -0.14));
    float poolEdge = ellDist(pool, vec2(0.152, 0.082) * (0.55 + 0.45 * clamp(p_gloss, 0.0, 1.5)));
    float poolLine = max(poolEdge, 0.035 - (vnoise(uv * 9.0 + PLAY * 17.0) - 0.32) * 0.32);
    float floorMask = mix((1.0 - smoothstep(-0.34, -0.22, d)), step(d, -0.27), flatT);
    float poolMask = fillw(poolLine, 0.13) * floorMask;
    float lipKey = mix(smoothstep(0.34, 0.78, light), step(0.5, light), flatT);
    float lipBreak = mix(smoothstep(0.38, 0.58, vnoise(uv * 12.0 + PLAY * 5.0)), step(0.48, vnoise(uv * 12.0 + PLAY * 5.0)), flatT);
    float lip = fillw(0.76 - rim, 0.09) * lipKey * lipBreak * clamp(p_rebound * 1.15, 0.3, 1.15);
    float mask = clamp(max(max(broad * 0.82, hot * 0.9), max(poolMask * 0.88, lip * 0.9)), 0.0, 1.0);
    mask *= fillw(edgeD + 0.02, 0.18) * step(0.02, p_gloss);
    float warm = clamp(0.25 + 0.60 * hot + 0.15 * spec, 0.0, 1.0);
    vec3 glint = mix(c2, c0, clamp(0.40 + 0.50 * hot + 0.25 * spec, 0.0, 1.0));
    return vec4(mix(glint, c1, warm * 0.45), mask);
  }
  vec3 mud = mix(c1, c0, clamp(0.20 + 0.56 * diff + 0.10 * mott, 0.0, 1.0));
  mud *= 0.9 + 0.2 * p_grain * grainN + 0.1 * mott;
  float deepAmt = clamp(p_deep / 1.05, 0.0, 1.0);
  float cavity = (1.0 - smoothstep(-0.13, 0.008, d));
  float ao = exp(-pow(abs((d + 0.025) / 0.075), 2.0));
  mud = mix(mud, c1, cavity * (0.10 + 0.60 * deepAmt));
  mud = mix(mud, c1, 0.32 * ao * (1.0 - smoothstep(-0.35, 0.35, light)));
  float wet = smoothstep(0.35, 0.72, breaks);
  float sheen = pow(max(spec, 0.0), 7.0);
  mud = mix(mud, c2, clamp(p_gloss * (0.18 * sheen + 0.14 * wet * smoothstep(0.5, 0.9, diff)), 0.0, 0.5));
  float rimLit = smoothstep(0.25, 0.85, light);
  mud = mix(mud, c0, clamp(0.62 * rim * rimLit, 0.0, 0.7));
  mud = mix(mud, c2, clamp(0.26 * p_gloss * rim * rimLit, 0.0, 0.4));
  mud = mix(mud, c1, 0.58 * rim * (1.0 - rimLit));
  return vec4(mud, fillw(edgeD, 0.28));
}`,
});
