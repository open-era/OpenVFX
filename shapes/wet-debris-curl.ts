import { defineShape } from '../core/index.ts';

// One scatter of drying flakes shared by every pass of the debris layers, so sheen and grime stay registered.
export const wetDebris = defineShape({
  name: 'wet-debris-curl',
  about: 'Scattered wet debris flakes that dry from the edges inward, roll up their rims and show wet glints.',
  params: { pass: 0, count: 8, curl: 0.6, dry: 0, gloss: 0.85, wrinkle: 0.5, clear: 0, lift: 0.35 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 seed = vec2(PLAY * 17.3, PLAY * 9.1);
  float dry = clamp(p_dry, 0.0, 1.0);
  float curl = clamp(p_curl, 0.0, 1.0);
  float wrinkle = clamp(p_wrinkle, 0.0, 1.0);
  float clear = clamp(p_clear, 0.0, 1.0);
  if (p_pass < 1.5) {
    vec3 oCol = vec3(0.0);
    float oA = 0.0;
    float best = 10.0;
    float bG = 1.0;
    float bE = 0.0;
    float bBand = 0.1;
    float bS = 0.22;
    vec2 bQ = vec2(0.0);
    for (int i = 0; i < 8; i++) {
      float fi = float(i);
      if (fi < p_count) {
        float h1 = hash21(seed + vec2(fi * 1.73 + 0.37, fi * 9.17));
        float h2 = hash21(seed + vec2(fi * 4.31 + 3.0, fi * 2.57));
        float h3 = hash21(seed + vec2(fi * 6.19 + 7.0, fi * 5.21));
        float ang0 = fi * 2.3999632 + (h1 - 0.5) * 0.6 + PLAY * 6.2831853;
        float rad0 = 0.58 * sqrt((fi + 0.55) / 8.0) + (h2 - 0.5) * 0.08;
        vec2 c = vec2(cos(ang0), sin(ang0)) * rad0;
        float theta = h3 * 6.2831853;
        float s = 0.165 * (0.80 + 0.44 * h2);
        float asp = 1.0 + 0.36 * h1;
        vec2 q = uv - c;
        q = vec2(cos(theta) * q.x + sin(theta) * q.y, -sin(theta) * q.x + cos(theta) * q.y);
        q /= s;
        q.x /= asp;
        float r = length(q) + 1e-4;
        float th = atan(q.y, q.x);
        float g = clamp(dry * 1.42 - 0.30 * h3, 0.0, 1.0);
        float cAmt = curl * g;
        float phi = h2 * 6.2831853 + h1 * 3.1;
        float lops = 0.45 + 0.55 * max(0.0, cos(th - phi));
        float shapeR = 1.0 + 0.10 * sin(3.0 * th + h1 * 6.283) + 0.06 * sin(5.0 * th + h2 * 6.283)
          + 0.04 * sin(8.0 * th + h3 * 6.283) + 0.12 * cos(th - phi);
        shapeR *= 1.0 + wrinkle * cAmt * 0.085 * sin(11.0 * th + h2 * 9.0 + cAmt * 3.0);
        shapeR *= 1.0 - 0.08 * cAmt - 0.15 * cAmt * lops;
        float R0 = shapeR * max(0.0, 1.0 - 1.25 * clear);
        float e = R0 - r;
        float d_uv = -e * s * 0.82;
        float band = (0.15 + 0.95 * cAmt * (0.35 + 0.85 * lops)) * (0.72 + 0.42 * vnoise(q * 3.6 + seed + h1));
        float rim = 1.0 - smoothstep(band * 0.58, max(band, 0.022), e);
        float creaseD = (e - band) / (0.07 + 0.18 * cAmt);
        float crease = exp(-creaseD * creaseD) * smoothstep(0.03, 0.2, cAmt);
        float mott = vnoise(q * 3.3 + seed * 1.3 + vec2(h1, h2) * 4.0);
        float crink = (vnoise(q * vec2(3.0, 6.5) + seed + h3 * 5.0) - 0.5) * (0.35 + 0.85 * wrinkle) * cAmt;
        float wet = (1.0 - g) * (1.0 - rim * 0.85);
        vec3 bc = mix(c0, c1, wet * (0.80 + 0.14 * (mott - 0.5)));
        bc *= mix(0.74, 1.04, smoothstep(0.0, 0.85, g));
        float dryMask = smoothstep(0.02, 0.28, cAmt + 0.20 * g);
        bc = mix(bc, c2, rim * 0.92 * dryMask);
        bc *= 0.80 + 0.30 * mott + 0.22 * crink;
        bc *= 1.0 - 0.20 * wet * (1.0 - smoothstep(0.0, 0.16, e));
        bc = mix(bc, bc * 0.42, clamp(crease, 0.0, 1.0) * 0.66);
        float vein = smoothstep(0.62, 0.72, vnoise(q * vec2(4.5, 1.4) + seed * 1.7 + vec2(th, h1)));
        bc = mix(bc, bc * 0.62, vein * 0.35 * smoothstep(0.1, 0.5, g));
        if (d_uv < best) {
          best = d_uv; bG = g; bE = e; bBand = band; bS = s; bQ = q;
        }
        if (p_pass < 0.5) {
          float ci = fillw(d_uv, 0.14);
          if (ci > 0.002) {
            oCol = mix(oCol, inked(bc, d_uv), ci);
            oA = max(oA, ci);
          }
        }
      }
    }
    if (p_pass < 0.5) {
      return vec4(oCol, oA);
    }
    // Wet sheen: broken glints only across the still-wet core of the flakes, receding as they dry.
    float inner = bE - bBand * 0.92;
    float wetness = clamp(1.0 - bG * 1.15, 0.0, 1.0);
    float flow = vnoise(bQ * vec2(2.4, 6.8) + seed * 1.9 + vec2(0.0, bG * 2.4));
    float streak = vnoise(bQ * vec2(1.2, 5.4) + seed * 0.7 + vec2(PLAY * 3.0, 0.0));
    float shine = streak * 0.70 + flow * 0.30 + 0.10 * wetness;
    float threshold = 0.72 - 0.14 * p_gloss + 0.46 * bG;
    float sd = (threshold - shine) * 0.34;
    float ds = max(max(best, -inner * bS * 0.82), max(sd, best + 0.012));
    vec3 sc = mix(c0, c1, clamp(shine * 1.35 - 0.45, 0.0, 1.0));
    return vec4(sc, fillw(ds, 0.07));
  }
  // Flat fallback for the lifted curling shards on hosts without ground meshes.
  float bestChip = 10.0;
  vec3 chipCol = c0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < p_count) {
      float h1 = hash21(seed + vec2(fi * 1.73 + 0.37, fi * 9.17));
      float h2 = hash21(seed + vec2(fi * 4.31 + 3.0, fi * 2.57));
      float h3 = hash21(seed + vec2(fi * 6.19 + 7.0, fi * 5.21));
      float ang0 = fi * 2.3999632 + (h1 - 0.5) * 0.6 + PLAY * 6.2831853;
      float rad0 = 0.58 * sqrt((fi + 0.55) / 8.0) + (h2 - 0.5) * 0.08;
      vec2 c = vec2(cos(ang0), sin(ang0)) * rad0;
      float g = clamp(dry * 1.42 - 0.30 * h3, 0.0, 1.0);
      float rise = smoothstep(0.04, 0.5, g);
      float spinA = U * 3.6 * (0.35 + p_lift) * (h1 - 0.5) + h2 * 6.2831853;
      vec2 off = c + vec2(cos(spinA + h3 * 6.283), sin(spinA + h3 * 6.283)) * (0.05 + 0.10 * g)
        + vec2(0.0, 0.14 * p_lift * rise);
      vec2 qq = uv - off;
      qq = vec2(cos(spinA) * qq.x + sin(spinA) * qq.y, -sin(spinA) * qq.x + cos(spinA) * qq.y);
      float cs = (0.10 + 0.05 * h3) * (0.45 + 0.65 * curl) * (0.35 + 0.75 * smoothstep(0.05, 0.5, g))
        * max(0.0, 1.0 - clear * 1.25);
      qq /= max(cs, 0.001);
      float cr = length(qq) + 1e-4;
      float cth = atan(qq.y, qq.x);
      float ring = abs(cr - 0.62) - 0.15 * (0.45 + 0.55 * curl);
      float angDist = abs(cth) - 1.35 - 0.3 * sin(3.0 * cth + h1 * 6.283);
      float cd = max(ring, angDist * 0.6) * cs;
      vec3 cc = mix(c0, c1, clamp(cr - 0.3, 0.0, 1.0) * 0.75);
      cc = mix(cc, c2, (1.0 - smoothstep(0.34, 0.62, cr)));
      if (cd < bestChip) { bestChip = cd; chipCol = cc; }
    }
  }
  return vec4(inked(chipCol, bestChip), fillw(bestChip, 0.12));
}`,
});
