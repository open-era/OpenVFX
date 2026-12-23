import { defineShape } from '../core/define.ts';

// A vertical arch: straight walls from base to cy, with a semicircular top of radius w above it.
const ARCH = `
float archSd(vec2 p, float w, float top, float base) {
  float cy = top - w;
  vec2 hd = vec2(w, (cy - base) * 0.5);
  vec2 b = vec2(abs(p.x), abs(p.y - (cy + base) * 0.5)) - hd;
  float box = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0);
  float cap = length(vec2(p.x, p.y - cy)) - w;
  return min(box, cap);
}
`;

/** A rough clay tunnel mouth: layered sediment walls around a dark bore that recedes into the passage. */
export const tunnelMouth = defineShape({
  name: 'mud-tunnel',
  about: 'A rough clay tunnel mouth with layered sediment walls and a dark bore receding inside.',
  params: { opening: 0.6, wear: 1, phase: 0, wet: 0.5 },
  glsl: `${ARCH}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float seed = p_phase;
  float ang = atan(q.y, q.x);
  float rad = length(q);
  float dOuter = archSd(q, 0.84, 0.88, -0.84);
  float wob = (vnoise(q * 3.4 + vec2(seed * 2.3, 1.7)) - 0.5) * 0.075
            + (vnoise(q * 8.2 - vec2(seed * 1.1, 4.1)) - 0.5) * 0.032
            + 0.018 * sin(ang * 7.0 + seed * 5.0);
  dOuter += wob * p_wear;
  float dInner = archSd(q, p_opening, 0.60, -0.62);
  float dRing = max(dOuter, -dInner);
  // clay frame with sediment bands
  float strataC = rad * 11.0 + ang * 1.2 + (vnoise(q * 4.2 + vec2(seed * 3.1, 2.0)) - 0.5) * 3.0
                + 0.55 * sin(ang * 3.0 + seed * 2.0);
  float bandC = fract(strataC);
  float band = smoothstep(0.0, 0.2, bandC) * (1.0 - smoothstep(0.78, 1.0, bandC));
  float mottle = vnoise(q * 6.4 + vec2(seed * 1.7, 4.0)) - 0.5;
  float pore = vnoise(q * 20.0 - vec2(seed * 2.0, 1.0)) - 0.5;
  float lit = clamp(0.42 + 0.26 * band + 0.20 * (0.35 - q.y) + 0.16 * mottle + 0.08 * pore, 0.0, 1.0);
  vec3 clay = mix(c1, c0, lit);
  clay *= 0.93 + 0.12 * p_wear * pore;
  clay = mix(clay, c1, 0.30 * (1.0 - smoothstep(-0.9, -0.35, q.y)));
  // inner rim: lit lip highlight and shadow
  float rim = (1.0 - smoothstep(0.0, 0.14, dInner));
  float lightSide = clamp(0.55 - 0.55 * q.y - 0.28 * q.x, 0.0, 1.0);
  clay = mix(clay, c1, 0.30 * rim * (1.0 - lightSide));
  clay = mix(clay, c2, 0.62 * rim * lightSide * (0.55 + 0.45 * p_wet));
  // embedded pebbles
  vec2 cellP = q * 9.0 + vec2(seed * 4.0, 2.0);
  float hPeb = hash21(floor(cellP));
  vec2 fPeb = fract(cellP) - 0.5;
  float peb = step(0.83, hPeb) * (1.0 - smoothstep(0.12, 0.2, length(fPeb)));
  clay = mix(clay, c2, 0.55 * peb);
  // wet streaks on the lower wall
  float wetS = smoothstep(0.52, 0.8, vnoise(vec2(q.x * 4.5, q.y * 2.2) + vec2(seed * 3.0, 7.0)));
  clay = mix(clay, c2, 0.40 * p_wet * wetS * (1.0 - smoothstep(-0.5, 0.1, q.y)));
  // receding dark bore
  float deep = clamp(-dInner / 0.66, 0.0, 1.0);
  float archBands = 0.5 + 0.5 * sin(deep * 23.0 - 0.6);
  vec3 bore = mix(c1 * 0.72, c1 * 0.26, smoothstep(0.0, 1.0, deep));
  bore = mix(bore, c0 * 0.5, 0.16 * archBands * smoothstep(0.1, 0.8, deep));
  bore = mix(bore, c1 * 0.18, smoothstep(0.45, 0.75, deep) * 0.55);
  bool isRing = dInner > 0.0;
  float dd = isRing ? dRing : dInner;
  vec3 col = isRing ? clay : bore;
  col = inked(col, dd);
  return vec4(col, fillw(dd, 0.32));
}
`,
});

/** Churning water filling an arched passage, with a wavy surface and foam squeezed around a plug. */
export const floodWater = defineShape({
  name: 'mud-flood',
  about: 'Churning water filling an arched passage, with a wavy surface and foam squeezed around a plug.',
  params: { opening: 0.6, level: 0.4, flow: 1, churn: 1, plug: 0.2, phase: 0 },
  glsl: `${ARCH}
vec4 shape(vec2 uv) {
  float dOpen = archSd(uv, p_opening, 0.60, -0.62);
  float seed = p_phase;
  float t = T * p_flow;
  float surf = p_level
    + p_churn * (0.030 * sin(uv.x * 7.5 + t * 4.0 + seed * 3.0)
               + 0.016 * sin(uv.x * 15.0 - t * 6.5 + 1.7)
               + 0.010 * sin(uv.x * 3.2 + t * 2.2 - 0.8 + seed));
  float dSurf = uv.y - surf;
  float d = max(dOpen, dSurf);
  float depth = clamp((surf - uv.y) / 1.04, 0.0, 1.0);
  float s1 = vnoise(vec2(uv.x * 3.4 - t * 1.5, uv.y * 8.5 + 2.0) + vec2(seed * 4.0, 0.0));
  float s2 = sin(uv.y * 21.0 + uv.x * 5.0 - t * 7.0 + s1 * 4.2);
  float streak = smoothstep(0.35, 0.85, 0.5 + 0.5 * s2) * smoothstep(0.03, 0.35, depth);
  vec3 water = mix(c0, c1, smoothstep(0.0, 0.85, depth) * 0.88);
  water = mix(water, c2, 0.46 * streak);
  // foam and crest near the surface
  float foam = (1.0 - smoothstep(0.0, 0.075, surf - uv.y)) * (0.45 + 0.55 * sin(uv.x * 23.0 - t * 8.0 + 1.0));
  water = mix(water, c2, clamp(0.72 * foam, 0.0, 1.0));
  float crest = (1.0 - smoothstep(0.0, 0.020, abs(uv.y - surf - 0.006)));
  water = mix(water, c2, 0.85 * crest);
  // water squeezed around the plug edge
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float edgeFoam = (1.0 - smoothstep(0.0, 0.085, abs(r - p_plug - 0.015)))
    * (0.42 + 0.58 * sin(ang * 6.0 - T * p_flow * 9.0 + r * 13.0 + seed * 5.0));
  water = mix(water, c2, clamp(0.70 * edgeFoam, 0.0, 1.0));
  // a few glinting bubbles
  vec2 bq = uv * 7.0 + vec2(seed * 3.0, t * 0.7);
  float bub = step(0.86, hash21(floor(bq))) * (1.0 - smoothstep(0.1, 0.22, length(fract(bq) - 0.5)));
  water = mix(water, c2, 0.5 * bub * smoothstep(0.15, 0.5, depth));
  return vec4(water, fillw(d, 0.30));
}
`,
});

/** A swelling lumpy plug of wet clay with rolling folds, seams and a glossy sheen. */
export const mudPlug = defineShape({
  name: 'mud-plug',
  about: 'A swelling lumpy plug of wet clay with rolling folds, seams and a glossy sheen.',
  params: { lumps: 5, phase: 0, swell: 1, rough: 1, sheen: 0.8 },
  glsl: `
float plugHeight(vec2 p) {
  float a = atan(p.y, p.x);
  float r = length(p);
  float folds = 0.5 + 0.5 * sin(r * 11.0 - p_phase * 1.3 + 1.35 * sin(a * 2.0 + p_phase));
  float knot = 0.5 + 0.5 * cos(a * p_lumps + p_phase + r * 5.5);
  float grit = vnoise(p * 5.5 + vec2(p_phase * 3.0, 1.0));
  return 0.40 * folds * (0.4 + 0.6 * p_swell) + 0.27 * knot + 0.28 * grit + 0.12 * vnoise(p * 13.0 - p_phase);
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float seed = p_phase;
  float ang = atan(q.y, q.x);
  vec2 dir = vec2(cos(ang), sin(ang));
  float r = length(q);
  float lobes = 0.018 * cos(p_lumps * ang + seed)
              + 0.010 * cos(2.0 * ang - seed * 1.7)
              + 0.014 * cos((p_lumps + 1.0) * ang + seed * 2.3);
  float n = (vnoise(dir * 2.1 + vec2(seed * 2.0, 3.0)) - 0.5) * 0.018
          + (vnoise(dir * 4.6 - vec2(seed * 1.5, 1.0)) - 0.5) * 0.010;
  float R = 0.87 + (lobes + n) * p_swell;
  float wob = (vnoise(q * 6.5 + vec2(seed * 4.0, 2.0)) - 0.5) * 0.030 * p_rough;
  float d = (r - R - wob) * 0.9;
  float e = max(0.01, PIXEL * 0.85);
  float gx = plugHeight(q + vec2(e, 0.0)) - plugHeight(q - vec2(e, 0.0));
  float gy = plugHeight(q + vec2(0.0, e)) - plugHeight(q - vec2(0.0, e));
  vec3 nrm = normalize(vec3(-gx / (2.0 * e) * 0.55, -gy / (2.0 * e) * 0.55, 1.0));
  vec3 L = normalize(vec3(-0.46, 0.68, 0.62));
  float diff = clamp(0.26 + 0.74 * dot(nrm, L), 0.0, 1.0);
  float mott = vnoise(q * 4.4 + vec2(seed * 5.0, 1.0)) - 0.5;
  float pore = vnoise(q * 17.0 - vec2(seed * 2.0, 3.0)) - 0.5;
  vec3 clay = mix(c1, c0, clamp(0.05 + 0.64 * diff + 0.12 * mott, 0.0, 1.0));
  clay *= 0.93 + 0.14 * p_rough * pore;
  float foldLine = sin(r * 9.5 - seed * 1.3 + 1.35 * sin(ang * 2.0 + seed));
  clay = mix(clay, c1, 0.44 * (1.0 - smoothstep(-0.55, 0.35, foldLine)) * p_swell);
  float valley = smoothstep(0.35, 0.95, -cos(p_lumps * ang + seed + r * 3.0));
  clay = mix(clay, c1, 0.40 * valley * p_swell);
  clay = mix(clay, c1, 0.32 * (1.0 - smoothstep(-0.62, 0.05, q.y)));
  vec3 H = normalize(vec3(L.x, L.y, L.z + 1.0));
  float spec = pow(max(dot(nrm, H), 0.0), 8.0);
  float glint = pow(max(dot(nrm, H), 0.0), 26.0);
  float wetPatch = smoothstep(0.58, 0.85, vnoise(q * 3.6 + vec2(seed * 3.5, 2.0)));
  clay = mix(clay, c2, clamp(p_sheen * (0.22 * spec + 0.38 * glint + 0.10 * wetPatch * smoothstep(0.5, 0.9, diff)), 0.0, 0.55));
  vec2 cellP = q * 8.0 + vec2(seed * 3.0, 5.0);
  float peb = step(0.9, hash21(floor(cellP))) * (1.0 - smoothstep(0.12, 0.2, length(fract(cellP) - 0.5)));
  clay = mix(clay, c2, 0.45 * peb);
  return vec4(inked(clay, d), fillw(d, 0.35));
}
`,
});
