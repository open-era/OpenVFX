// Shapes for fire.hammered-rivet-cooling: a flattened, hammered rivet head that cools from glowing orange to steel,
// a hammered metal seam whose heat drains along the line, and the radiant heat halo around both. All colour comes
// from c0, c1 and c2 so a game's recolour reaches every part; no colour value is written here.
import { defineShape } from '../core/define.ts';

/** Luminance helper used to derive a neutral steel tone from whichever roles the theme or a recolour supplies. */
const METAL_GLSL = `
float metalLum(vec3 c) {
  return c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
}
`;

/**
 * The flattened rivet head, front-on. A low hammered dome with peen dents and a rolled rim.
 * c0 = primary (hot metal at the start, and a trace of warmth in the steel), c1 = accent (hot glints, cooling front
 * and steel sheen), c2 = secondary (deep shade and the cooled steel body).
 * p_cool: 0 glowing orange, 1 cold steel. p_steel: how far the cold body desaturates to neutral steel.
 * p_close: 0..1 scale of the whole head toward its centre, for a clean shrink to nothing.
 * p_hammer: depth of the peen dents and roughness of the hammered rim. p_bloom: hot halo strength around the head.
 */
export const rivetHead = defineShape({
  name: 'hammered-rivet-head',
  about: 'A flattened hammered rivet dome that cools from glowing hot metal into steel, with peen facets and a rolled rim.',
  params: { cool: 0, hammer: 0.85, close: 1, steel: 0.74, bloom: 0.9 },
  thin: '',
  glsl: `${METAL_GLSL}
vec4 shape(vec2 uv) {
  float soft = smoothstep(0.1, 0.5, EDGE);
  float cl = max(p_close, 0.0001);
  vec2 q = uv / cl;
  vec2 e = q / 0.80;
  float r = length(e);
  float ang = atan(e.y, e.x);
  float rimN = fbm(vec2(cos(ang), sin(ang)) * 1.45 + vec2(PLAY * 9.1, PLAY * 4.7));
  float rim = 1.0 + p_hammer * 0.075 * (rimN - 0.5);
  float rr = r / max(rim, 0.55);
  float d = (rr - 1.0) * 0.66;

  // Hammer peens: six shallow dishes whose slopes tilt the dome's normal and whose nearest cell sets a bold facet tone.
  vec2 L = normalize(vec2(-0.52, 0.75));
  vec2 tilt = e * 0.42;
  float facet = 0.5;
  float best = -1.0;
  float second = -1.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    vec2 c = (vec2(hash21(vec2(fi * 1.37 + 3.1, PLAY * 11.0 + 0.7)),
                   hash21(vec2(fi * 2.13 + 7.9, PLAY * 17.0 + 4.3))) * 2.0 - 1.0) * vec2(0.56, 0.54);
    float pr = 0.24 + 0.16 * hash21(vec2(fi * 3.7 + 1.1, PLAY * 23.0 + 2.4));
    vec2 dv = q - c;
    float t = clamp(1.0 - dot(dv, dv) / (pr * pr), 0.0, 1.0);
    float w = t * t * (0.35 + 0.65 * p_hammer);
    tilt += (dv / pr) * w * 0.8;
    if (t > best) {
      second = best;
      best = t;
      facet = hash21(vec2(fi * 5.3 + 2.6, PLAY * 31.0 + 1.9));
    } else if (t > second) {
      second = t;
    }
  }
  vec3 n = normalize(vec3(tilt, 1.0));
  float dif = clamp(dot(n, normalize(vec3(L, 0.82))), 0.0, 1.0);
  float lit = clamp(0.42 + 0.58 * dif, 0.0, 1.0);
  float facetLight = 0.62 + 0.58 * facet;
  float crease = (1.0 - smoothstep(0.02, 0.16, max(best, 0.0) - max(second, 0.0))) * smoothstep(0.15, 0.5, best);
  float spec = pow(clamp(dot(n, normalize(vec3(-0.25, 0.45, 0.86))), 0.0, 1.0), 5.0);
  float rimBand = smoothstep(0.72, 0.90, rr) * (1.0 - smoothstep(0.96, 1.02, rr));
  float rimLit = clamp(0.5 + 0.5 * dot(e / max(r, 0.0001), L), 0.0, 1.0);

  // Hot metal: primary on the lit dome, secondary in the deep shade, with accent glints on the peen facets and rim.
  vec3 hot = mix(c2 * 0.90, c0 * 1.10, smoothstep(0.22, 0.82, lit * facetLight));
  hot = mix(hot, c1, clamp(0.08 + 0.26 * spec + 0.28 * rimBand * rimLit + 0.16 * crease, 0.0, 0.72));

  // Cold steel: neutral steel from the role luminances mixed with secondary, plus accent sheen on rim and facets.
  float nl = metalLum(c0) * 0.25 + metalLum(c2) * 0.55 + metalLum(c1) * 0.20;
  vec3 neutral = vec3(nl);
  vec3 cold = mix(neutral * (0.58 + 0.72 * lit) * (0.82 + 0.18 * facetLight), c2, clamp(1.0 - p_steel, 0.0, 1.0));
  cold = mix(cold, c1, clamp(0.12 + 0.34 * spec + 0.46 * rimBand * rimLit + 0.28 * crease, 0.0, 0.85));

  float cool = smoothstep(0.0, 1.0, clamp(p_cool, 0.0, 1.0));
  vec3 col = mix(hot, cold, cool);
  col *= 1.0 - 0.30 * crease;
  col *= 1.0 - 0.30 * rimBand * (1.0 - rimLit);
  col = mix(col, c1, rimBand * rimLit * (0.26 + 0.22 * (1.0 - cool)));

  float body = fillw(d, 0.55);
  float quadFade = 1.0 - smoothstep(0.84, 1.0, max(abs(uv.x), abs(uv.y)));
  float haloGlow = soft * p_bloom * (1.0 - cool) * halo(max(d, 0.0), 0.20) * quadFade;
  float cov = max(body, haloGlow);
  vec3 painted = inked(col, d);
  vec3 outRgb = mix(c1, painted, clamp(body / max(cov, 0.0001), 0.0, 1.0));
  return vec4(outRgb, clamp(cov, 0.0, 1.0));
}`,
});

/**
 * The hammered metal seam. Heat drains along the line from left to right, leaving cold steel behind a bright front.
 * c0 = primary (hot seam body), c1 = accent (hot core, the cooling front and the steel bevel), c2 = secondary
 * (deep shade and the cooled steel body).
 * p_halfLen and p_width are the seam's half length and band half thickness in uv units.
 * p_cool: 0 whole seam hot, 1 whole seam cold. p_steel: how far the cold band desaturates to neutral steel.
 * p_close: 0..1 scale of the whole seam toward the rivet, for a clean shrink to nothing.
 * p_hammer: depth of the hammered dents and roughness of the band edge.
 */
export const coolingSeam = defineShape({
  name: 'hammered-cooling-seam',
  about: 'A hammered metal seam whose glowing heat cools along the line from orange into steel behind a bright cooling front.',
  params: { halfLen: 0.8, width: 0.14, hammer: 0.85, cool: 0, close: 1, steel: 0.74 },
  thin: '',
  glsl: `${METAL_GLSL}
vec4 shape(vec2 uv) {
  float soft = smoothstep(0.1, 0.5, EDGE);
  float cl = max(p_close, 0.0001);
  vec2 q = uv / cl;
  float hl = max(p_halfLen, 0.001);
  float x = q.x;
  float s = clamp((x + hl) / (2.0 * hl), 0.0, 1.0);

  float wave = (vnoise(vec2(x * 3.4 + PLAY * 13.0, 2.4)) - 0.5) * 0.08 * p_hammer;
  float taper = smoothstep(0.0, 0.05, s) * (1.0 - smoothstep(0.95, 1.0, s));
  float edgeN = fbm(vec2(x * 6.2 + PLAY * 7.3, 1.8));
  float halfH = p_width * (0.55 + 0.45 * taper) * (0.86 + p_hammer * 0.32 * (edgeN - 0.5));
  float dy = q.y - wave;
  vec2 box = abs(vec2(x, dy)) - vec2(hl, halfH);
  float d = length(max(box, 0.0)) + min(max(box.x, box.y), 0.0) - 0.010 * p_hammer;

  // Cooling front travelling left to right. cooled = 1 behind the front (cold steel), 0 ahead of it (orange hot).
  float f = mix(-0.22, 1.32, clamp(p_cool, 0.0, 1.0));
  float cooled = 1.0 - smoothstep(f - 0.16, f + 0.10, s);
  float fd = (s - f) / 0.09;
  float front = exp(-fd * fd);

  // Hammered peen dents along the band and the bevel shading across it.
  float dentN = vnoise(vec2(x * 15.0 + PLAY * 5.0, 2.7));
  float peen = smoothstep(0.38, 0.70, dentN);
  float cross = dy / max(halfH, 0.001);
  float topLit = smoothstep(-0.05, 0.68, cross);
  float topBevel = smoothstep(0.58, 0.86, cross) * (1.0 - smoothstep(0.92, 1.04, cross));
  float bottomRim = smoothstep(0.55, 0.95, -cross);
  float mid = exp(-(cross / 0.45) * (cross / 0.45));
  float lit = clamp(0.42 + 0.42 * topLit + 0.16 * (peen - 0.5) * p_hammer, 0.0, 1.0);

  // Hot seam body: primary lit, secondary shaded, with accent along its glowing core and top bevel.
  vec3 hot = mix(c2 * 0.90, c0 * 1.08, smoothstep(0.25, 0.85, lit * (0.90 + 0.15 * peen)));
  hot = mix(hot, c1, clamp(0.10 + 0.26 * mid + 0.24 * topBevel + 0.16 * peen * mid, 0.0, 0.72));

  // Cold steel: neutral steel from the role luminances with a share of secondary, accent bevel and peen glints.
  float nl = metalLum(c0) * 0.25 + metalLum(c2) * 0.55 + metalLum(c1) * 0.20;
  vec3 neutral = vec3(nl);
  vec3 cold = mix(neutral * (0.46 + 0.56 * lit) * (0.88 + 0.16 * (peen - 0.5) * p_hammer), c2, clamp(1.0 - p_steel, 0.0, 1.0));
  cold = mix(cold, c1, clamp(0.08 + 0.30 * topBevel + 0.22 * peen * topLit + 0.14 * mid * (0.4 + 0.6 * peen), 0.0, 0.80));

  vec3 col = mix(hot, cold, smoothstep(0.0, 1.0, cooled));
  col *= 1.0 - 0.26 * bottomRim;
  col = mix(col, c1, clamp(front * 0.85, 0.0, 0.85));
  col = mix(col, c1, 0.18 * topBevel);

  float body = fillw(d, max(halfH * 2.0, 0.08));
  float glow = (1.0 - cooled) * 0.45 + front * 0.85;
  float edgeFade = (1.0 - smoothstep(0.82, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.84, 1.0, abs(uv.y)));
  float haloGlow = soft * glow * halo(max(d, 0.0), max(p_width * 1.35, 0.09)) * edgeFade;
  float cov = max(body, haloGlow);
  float inkD = d * max(1.0, 0.10 / max(p_width * 2.0, 0.02));
  vec3 painted = inked(col, inkD);
  vec3 haloCol = mix(c0, c1, clamp(front, 0.0, 1.0));
  vec3 outRgb = mix(haloCol, painted, clamp(body / max(cov, 0.0001), 0.0, 1.0));
  return vec4(outRgb, clamp(cov, 0.0, 1.0));
}`,
});

/**
 * Radiant heat halo behind hot metal. Soft themes draw a smooth additive-looking glow; flat themes draw a crisp
 * solid halo that shrinks cleanly to nothing as the metal cools, with no translucent ghost.
 * c0 = primary (outer halo), c1 = accent (mid glow), c2 = core (hot centre).
 * p_heat: 1 fully hot halo, 0 gone. p_spread: share of the quad the halo fills. p_power: falloff softness.
 */
export const heatBloom = defineShape({
  name: 'hammered-heat-bloom',
  about: 'A radiant heat halo around hot metal that shrinks cleanly as the metal cools.',
  params: { heat: 1, spread: 0.84, power: 1.8 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.1, 0.5, EDGE);
  float heat = clamp(p_heat, 0.0, 1.0);
  float rad = p_spread * (0.30 + 0.70 * heat);
  float r = length(uv);
  float edgeFade = 1.0 - smoothstep(0.84, 1.0, max(abs(uv.x), abs(uv.y)));
  float softCov = pow(clamp(1.0 - r / max(rad, 0.04), 0.0, 1.0), max(p_power, 0.2)) * heat * edgeFade * 0.60;
  float flatW = rad * 0.56 * smoothstep(0.08, 0.55, heat);
  float flatCov = fillw(r - flatW, max(flatW * 1.8, 0.08)) * step(0.012, flatW) * 0.68;
  float cov = mix(flatCov, softCov, soft) * step(0.004, p_heat);
  float inner = clamp(1.0 - r / max(rad, 0.01), 0.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(0.15, 0.75, inner));
  col = mix(col, c2, smoothstep(0.50, 0.95, inner) * heat * 0.55);
  return vec4(col, clamp(cov, 0.0, 1.0));
}`,
});
