import { defineShape } from '../core/define.ts';

// Shapes for reward.glow-grain-sack-rows: one shader draws a pyramid rack of burlap grain sacks swelling as they
// fill, glowing mounds of kernels crowning every open mouth, and the light they shed, chosen by `pass`:
// 0 light (soft halos and a base glow on soft styles, crisp star glints on flat styles),
// 1 the sack cloth, 2 the glowing grain heaps.
// Everything is laid out in rack units of one sack: the effect sizes the quad in the same units, so
// p = uv * SIZE / sackSize is the rack coordinate: sack height 0.9, half-width 0.40, column pitch 0.98,
// row step 0.468, mound 0.216 * heap. Rows are drawn bottom first so the upper row sits on top.
export const sackRows = defineShape({
  name: 'glow-grain-sack-rows',
  about: 'A pyramid rack of plump burlap sacks swelling as they fill, glowing mounds of kernels crowning each open mouth, and soft halos or crisp star glints.',
  params: {
    pass: 0, count: 4, rows: 2, fill: 0.95, wave: 1, heap: 0.85, glow: 1, stagger: 0.9, kern: 1, sackSize: 1, calm: 0,
  },
  thin: '',
  glsl: `float srRowY(float rows, float r) {
  float totalH = 0.9 + (rows - 1.0) * 0.468;
  return -0.5 * totalH + r * 0.468;
}
float srFill(float col, float r, float cols, float rows) {
  float spread = max(0.05, p_stagger);
  float maxK = max(0.001, (cols - 1.0) + (rows - 1.0) * 0.65) + spread;
  float order = col + r * 0.65;
  return clamp((p_wave * maxK - order) / spread, 0.0, 1.0) * clamp(p_fill, 0.0, 1.0);
}
float srMound(float tH, float f) {
  return tH * 0.52 * max(p_heap, 0.0) * mix(0.20, 1.0, f);
}
float srBody(vec2 q, float tH, float gw, out float ty, out float wp) {
  ty = clamp(q.y / max(tH, 1e-3), 0.0, 1.0);
  // Heavy settled foot, full belly, pinched neck under the rolled cuff.
  float prof = mix(0.90, 1.0, smoothstep(0.0, 0.36, ty)) * mix(1.0, 0.80, smoothstep(0.62, 0.94, ty));
  wp = max(gw * prof, 1e-3);
  vec2 nr = vec2(q.x / wp, (q.y - 0.5 * tH) / max(0.5 * tH, 1e-3));
  float rad = pow(pow(abs(nr.x), 2.4) + pow(abs(nr.y), 2.8), 0.32);
  return (rad - 1.0) * min(gw, 0.5 * tH) * 0.92;
}
// Open mouth: an ellipse cut into the top of the cloth, inside the rolled cuff.
float srMouth(vec2 q, float tH, float gw) {
  vec2 m = vec2(q.x / max(gw * 0.78, 1e-3), (q.y - tH * 0.93) / max(tH * 0.12, 1e-3));
  return (length(m) - 1.0) * tH * 0.12;
}
float srCuff(vec2 q, float tH, float gw) {
  vec2 b = abs(vec2(q.x, q.y - tH * 0.93)) - vec2(gw * 0.90, tH * 0.085);
  return length(max(b + 0.05 * tH, 0.0)) + min(max(b.x, b.y), 0.0) - 0.05 * tH;
}
vec4 shape(vec2 uv) {
  float sc = max(p_sackSize, 0.25);
  vec2 p = uv * SIZE / sc;
  float cols = max(1.0, floor(p_count + 0.5));
  float rows = clamp(floor(p_rows + 0.5), 1.0, min(3.0, cols));
  float pitch = 0.98;
  float hh = 0.45;
  float hw = 0.40;
  float gk = clamp(p_glow, 0.0, 2.0);
  float calm = clamp(p_calm, 0.0, 1.0);
  float edgeFade = (1.0 - smoothstep(0.90, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.90, 1.0, abs(uv.y)));
  float soft = step(0.2, EDGE);

  if (p_pass < 0.5) {
    if (soft > 0.5) {
      vec3 acc = vec3(0.0);
      float wsum = 0.0;
      for (int i = 0; i < 3; i++) {
        float r = float(i);
        if (r < rows - 0.5) {
          float nr = max(1.0, cols - r);
          float rowY = srRowY(rows, r);
          float col = clamp(floor(p.x / pitch + nr * 0.5), 0.0, nr - 1.0);
          float cx = (col - (nr - 1.0) * 0.5) * pitch;
          float hv = hash21(vec2(col + PLAY * 17.0, r + 3.0));
          float f = srFill(col, r, cols, rows);
          float tH = 0.9 * mix(0.72, 1.0, f);
          float gw = hw * mix(0.78, 1.0, f) * (0.95 + 0.1 * hv);
          vec2 top = vec2(cx, rowY + tH * 0.94 + srMound(tH, f));
          float dist = length((p - top) * vec2(1.0, 1.15));
          float R = (0.30 + 0.12 * f) * (0.55 + 0.45 * gk);
          float rr = clamp(dist / max(R, 1e-3), 0.0, 1.0);
          float tw = 1.0 - 0.65 * calm * (0.5 + 0.5 * sin(6.2831 * U * 1.4 + col * 1.31 + r * 2.1 + PLAY * 6.28));
          float hv2 = halo(dist, R) * (0.14 + 0.70 * f) * gk * tw;
          vec3 colr = mix(mix(c2, c1, smoothstep(0.0, 0.5, rr)), c0, smoothstep(0.42, 1.0, rr));
          acc += colr * hv2;
          wsum += hv2;
        }
      }
      float row0 = srRowY(rows, 0.0);
      float strip = halo(abs(p.y - (row0 + 0.02)), 0.20 + 0.10 * gk) * 0.26 * gk
        * (1.0 - smoothstep(0.45, 1.0, abs(p.x) / max(0.5 * cols * pitch, 1e-3)));
      acc += mix(c2, c1, 0.4) * strip;
      wsum += strip;
      float ga = clamp(wsum, 0.0, 0.8) * edgeFade;
      return vec4(acc / max(wsum, 1e-4), ga);
    }
    vec3 grow = vec3(0.0);
    float ga2 = 0.0;
    float gOn = smoothstep(0.0, 0.1, gk);
    for (int i = 0; i < 3; i++) {
      float r = float(i);
      if (r < rows - 0.5) {
        float nr = max(1.0, cols - r);
        float rowY = srRowY(rows, r);
        float col = clamp(floor(p.x / pitch + nr * 0.5), 0.0, nr - 1.0);
        float cx = (col - (nr - 1.0) * 0.5) * pitch;
        float hv = hash21(vec2(col + PLAY * 17.0, r + 3.0));
        float f = srFill(col, r, cols, rows);
        float tH = 0.9 * mix(0.72, 1.0, f);
        float gw = hw * mix(0.78, 1.0, f) * (0.95 + 0.1 * hv);
        vec2 top = vec2(cx, rowY + tH * 0.94 + srMound(tH, f) + 0.06);
        vec2 dv = p - top;
        float tw = 0.58 + 0.42 * (1.0 - 0.9 * calm) * sin(U * 15.0 + col * 1.9 + r * 2.4 + PLAY * 6.28);
        float sr = (0.13 + 0.08 * f) * (0.45 + 0.55 * gk) * tw;
        float ee = sqrt(abs(dv.x)) + sqrt(abs(dv.y));
        float sd = (ee * ee - sr) * 0.72;
        float cov = fillw(sd, 0.12) * step(0.04, f) * gOn * step(0.008, sr);
        float rr = clamp((ee * ee) / max(sr, 1e-3), 0.0, 1.0);
        vec3 colr = mix(c2, mix(c1, c0, rr), smoothstep(0.0, 0.75, rr));
        grow = mix(grow, colr, cov);
        ga2 = ga2 + cov * (1.0 - ga2);
      }
    }
    return vec4(grow, ga2 * edgeFade);
  }

  vec3 outRgb = vec3(0.0);
  float outA = 0.0;
  if (p_pass < 1.5) {
    for (int i = 0; i < 3; i++) {
      float r = float(i);
      if (r < rows - 0.5) {
        float nr = max(1.0, cols - r);
        float rowY = srRowY(rows, r);
        float col = clamp(floor(p.x / pitch + nr * 0.5), 0.0, nr - 1.0);
        float cx = (col - (nr - 1.0) * 0.5) * pitch;
        vec2 q = vec2(p.x - cx, p.y - rowY);
        float hv = hash21(vec2(col + PLAY * 17.0, r + 3.0));
        float f = srFill(col, r, cols, rows);
        float tH = 0.9 * mix(0.72, 1.0, f);
        float gw = hw * mix(0.78, 1.0, f) * (0.95 + 0.1 * hv);
        float ty; float wp;
        float dBody = srBody(q, tH, gw, ty, wp);
        float dMouth = srMouth(q, tH, gw);
        float dCuff = srCuff(q, tH, gw);
        float dCloth = max(min(dBody, dCuff), -dMouth);
        float cov = fillw(dCloth, 0.10);
        float aa = max(fwidth(dCloth), 0.0012);
        // Rounded burlap body: lit belly and right shoulder, shadowed hem and left flank.
        vec2 nr2 = vec2(q.x / max(wp, 1e-3), (q.y - 0.5 * tH) / max(0.5 * tH, 1e-3));
        float shade = clamp(0.50 + 0.22 * (-nr2.x) + 0.24 * (-nr2.y) + 0.16 * sin(9.0 * nr2.x + nr2.y * 3.0) * 0.5, 0.0, 1.0);
        vec3 cloth = mix(c1, c0, shade);
        // Woven jute cross-hatch.
        vec2 wv = q * 46.0;
        float weave = sin(wv.x) * sin(wv.y);
        cloth *= 0.94 + 0.06 * weave * mix(1.0, 0.3, step(0.001, PIXEL));
        // One wide woven band across the belly and a stitched hem at the foot (accent).
        float band = 1.0 - smoothstep(-aa, aa, abs(q.y - 0.36 * tH) - 0.095 * tH);
        float hem = 1.0 - smoothstep(-aa, aa, abs(q.y - 0.075 * tH) - 0.045 * tH);
        float bandCol = max(band, hem * 0.9);
        cloth = mix(cloth, mix(c2, c0, 0.18 * step(0.0, weave)), bandCol * 0.95);
        // Cuff: rolled open mouth rim, accent with a darker seam where it meets the neck.
        float cuff = fillw(dCuff, 0.10);
        float seam = 1.0 - smoothstep(-aa, aa, abs(q.y - 0.845 * tH) - 0.022 * tH);
        vec3 cuffCol = mix(c2, c0, 0.12 + 0.30 * smoothstep(-0.7, 0.7, nr2.x));
        cloth = mix(cloth, cuffCol, cuff);
        cloth = mix(cloth, c1 * 0.72, seam * (1.0 - 0.6 * cuff) * 0.7);
        // Soft rim light on the filled shoulder for glowing styles.
        float rimL = smoothstep(0.30, 0.85, ty) * smoothstep(0.35, 0.95, abs(nr2.x)) * soft * gk * (1.0 - cuff);
        cloth = mix(cloth, c2, rimL * 0.42);
        // Low breath of light over the filled belly in soft styles.
        cloth = mix(cloth, c2, soft * gk * f * smoothstep(0.55, 0.95, ty) * 0.16);
        vec3 lrgb = inked(cloth, dCloth);
        outRgb = mix(outRgb, lrgb, cov);
        outA = outA + cov * (1.0 - outA);
      }
    }
    return vec4(outRgb, outA);
  }

  for (int i = 0; i < 3; i++) {
    float r = float(i);
    if (r < rows - 0.5) {
      float nr = max(1.0, cols - r);
      float rowY = srRowY(rows, r);
      float col = clamp(floor(p.x / pitch + nr * 0.5), 0.0, nr - 1.0);
      float cx = (col - (nr - 1.0) * 0.5) * pitch;
      vec2 q = vec2(p.x - cx, p.y - rowY);
      float hv = hash21(vec2(col + PLAY * 17.0, r + 3.0));
      float f = srFill(col, r, cols, rows);
      float tH = 0.9 * mix(0.72, 1.0, f);
      float gw = hw * mix(0.78, 1.0, f) * (0.95 + 0.1 * hv);
      float mw = gw * 0.80;
      float baseY = tH * 0.905;
      float mh = srMound(tH, f);
      float mx = clamp(q.x / max(mw, 1e-3), -1.0, 1.0);
      float dome = sqrt(max(0.0, 1.0 - mx * mx));
      float capY = baseY + mh * (0.35 + 0.65 * dome);
      // Foot of the heap sits in the mouth: a shallow ellipse lower rim keeps its base rounded.
      float mxu = clamp(q.x / max(gw * 0.78, 1e-3), -1.0, 1.0);
      float yLow = baseY - 0.10 * tH * sqrt(max(0.0, 1.0 - mxu * mxu));
      float dM = max(max(q.y - capY, abs(q.x) - mw), yLow - q.y);
      float cover = 0.0;
      for (int j = 0; j < 3; j++) {
        float rr = r + 1.0 + float(j);
        if (rr < rows - 0.5) {
          float nu = max(1.0, cols - rr);
          float ruY = srRowY(rows, rr);
          float cu = clamp(floor(p.x / pitch + nu * 0.5), 0.0, nu - 1.0);
          float cxu = (cu - (nu - 1.0) * 0.5) * pitch;
          vec2 qu = vec2(p.x - cxu, p.y - ruY);
          float hvu = hash21(vec2(cu + PLAY * 17.0, rr + 3.0));
          float fu = srFill(cu, rr, cols, rows);
          float tHu = 0.9 * mix(0.72, 1.0, fu);
          float gwu = hw * mix(0.78, 1.0, fu) * (0.95 + 0.1 * hvu);
          float tyu; float wpu;
          float dBodyU = srBody(qu, tHu, gwu, tyu, wpu);
          float dClothU = max(min(dBodyU, srCuff(qu, tHu, gwu)), -srMouth(qu, tHu, gwu));
          cover = max(cover, fillw(dClothU, 0.10));
        }
      }
      float cov = fillw(dM, 0.08) * (1.0 - cover) * step(0.001, max(p_heap, 0.0));
      float ks = 0.17 / max(p_kern, 0.3);
      vec2 kp = q / max(ks, 1e-3) + vec2(PLAY * 7.3 + hv * 3.0, PLAY * 3.1 + r * 1.7);
      kp.x += 0.5 * floor(kp.y);
      vec2 kc = floor(kp);
      vec2 kf = fract(kp) - 0.5;
      vec2 kj = vec2(hash21(kc + 1.7), hash21(kc + 5.3)) - 0.5;
      float kd = length((kf - kj * 0.30) * vec2(1.0, 1.18));
      float kr = 0.33 + 0.09 * hash21(kc + 9.1);
      float kern = 1.0 - smoothstep(kr - 0.09, kr + 0.06, kd);
      float hy = clamp((q.y - baseY) / max(mh, 1e-3), 0.0, 1.0);
      float h1 = hash21(kc + 2.9);
      // Kernels shade from deep amber at the foot to hot glowing gold at the crest.
      vec3 body = mix(c2, c1, smoothstep(0.0, 0.45, hy + 0.30 * h1));
      body = mix(body, c0, smoothstep(0.30, 0.92, hy + 0.32 * h1) * (0.78 + 0.22 * f));
      body *= mix(0.70, 1.0, f);
      vec3 grgb = mix(mix(c2, c0, 0.35) * 0.52, body, kern);
      float gl = soft * EDGE * 0.52 * gk * f * halo(max(dM, 0.0), 0.26) * edgeFade * (1.0 - cover);
      vec3 lrgb = inked(grgb, dM);
      lrgb = mix(mix(c2, c0, 0.35) * 0.72, lrgb, clamp(cov, 0.0, 1.0));
      float la = max(cov, gl);
      outRgb = mix(outRgb, lrgb, la);
      outA = outA + la * (1.0 - outA);
    }
  }
  return vec4(outRgb, outA);
}`,
});
