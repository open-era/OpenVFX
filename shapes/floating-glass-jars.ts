import { defineShape } from '../core/index.ts';

// Shared layout and motion of the suspended jars. Every layer draws all the jars in one quad. The quad's declared
// half extents are passed as halfW/halfH, so geometry laid out in effect units at q = uv * declared + offY scales
// with the layer's own quad (a game's scale, and the release's size/alpha close). The bobbing, rocking, flame sway
// and the bending of the refracted light are whole harmonics of the layer's time U (0..1 of the 3 s loop), so the
// loop closes exactly and every layer agrees on which jar is where; the effect file mirrors the same formulas for
// the moving halo volumes.
const jarCore = `
const float FJ_TAU = 6.2831853;
float fjSoft() { return EDGE > 0.2 ? 1.0 : 0.0; }
vec2 fjRot(vec2 p, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}
float fjBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
float fjSeg(vec2 p, vec2 a, vec2 b) {
  vec2 e = b - a;
  return length(p - a - e * clamp(dot(p - a, e) / max(dot(e, e), 1e-5), 0.0, 1.0));
}
// Jar silhouette in local jar coordinates (1.0 = the jar quad half-size); silhouette spans y -0.69..0.727.
float fjBody(vec2 v) { return fjBox(vec2(v.x, v.y + 0.23), vec2(0.40, 0.46), 0.17); }
float fjNeck(vec2 v) { return fjBox(vec2(v.x, v.y - 0.31), vec2(0.22, 0.11), 0.06); }
float fjLip(vec2 v) { return fjBox(vec2(v.x, v.y - 0.43), vec2(0.27, 0.06), 0.045); }
float fjRing(vec2 v) { return abs(length(v - vec2(0.0, 0.585)) - 0.115) - 0.026; }
float fjShell(vec2 v) { return min(min(fjBody(v), fjNeck(v)), fjLip(v)); }
vec4 fjOver(vec4 dst, vec3 src, float sa) {
  float oa = sa + dst.a * (1.0 - sa);
  vec3 c = oa > 1e-4 ? (src * sa + dst.rgb * dst.a * (1.0 - sa)) / oa : src;
  return vec4(c, oa);
}
float fjJarX(float i, float n, float spread) { return n > 1.5 ? (i / (n - 1.0) - 0.5) * spread : 0.0; }
float fjJarBaseY(float i, float baseY, float seed) { return baseY + 0.10 * sin(i * 2.3 + seed); }
float fjJarPh(float i, float seed) { return seed + i * 1.7; }
float fjJarBob(float i, float amp, float cycles, float seed) {
  float ph = fjJarPh(i, seed);
  float a = cycles * FJ_TAU * U;
  return amp * (0.72 * sin(a + ph) + 0.28 * sin(2.0 * a + ph * 1.3));
}
float fjJarSwayX(float i, float amp, float cycles, float seed) {
  float ph = fjJarPh(i, seed);
  float a = cycles * FJ_TAU * U;
  return 0.26 * amp * sin(a + ph + 0.6);
}
float fjJarTilt(float i, float amp, float cycles, float seed) {
  float ph = fjJarPh(i, seed);
  float a = cycles * FJ_TAU * U;
  return 0.14 * (amp / 0.15) * (0.7 * sin(a + ph + 0.9) + 0.3 * sin(2.0 * a + ph * 1.7));
}
float fjJarBend(float i, float bend, float cycles, float seed) {
  float ph = fjJarPh(i, seed);
  float a = cycles * FJ_TAU * U;
  return bend * (0.65 * sin(a + ph + 1.57) + 0.35 * sin(2.0 * a + ph * 1.5 + 0.4));
}
float fjJarHeat(float i, float flicker, float seed) {
  float ph = fjJarPh(i, seed);
  float a = FJ_TAU * U;
  return 0.86 + flicker * (0.14 * sin(3.0 * a + ph) + 0.10 * sin(5.0 * a + ph * 1.3) + 0.06 * sin(a + ph * 0.7));
}
float fjJarFlameSway(float i, float flicker, float seed) {
  float ph = fjJarPh(i, seed);
  float a = FJ_TAU * U;
  return flicker * (0.50 * sin(2.0 * a + ph * 1.4) + 0.35 * sin(3.0 * a + ph + 0.6) + 0.15 * sin(a + ph * 2.0));
}
`;

/** The suspended glass jars: hanging ring, glass wall, a bent refraction band and sliding highlights. */
export const glassJar = defineShape({
  name: 'floating-glass-jar',
  about: 'Suspended glass jars with hanging rings, a refracted light band that bends as they bob, and rim highlights.',
  params: { n: 3, spread: 1.75, baseY: 0.92, bob: 0.15, cycles: 2, scale: 0.68, bend: 0.6, flicker: 0.7, seed: 0,
    halfW: 1.42, halfH: 0.92, offY: 0.85 },
  glsl: `${jarCore}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(p_halfW, p_halfH) + vec2(0.0, p_offY);
  vec4 acc = vec4(0.0);
  float soft = fjSoft();
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi + 0.5 <= p_n) {
      float cx = fjJarX(fi, p_n, p_spread) + fjJarSwayX(fi, p_bob, p_cycles, p_seed);
      float cy = fjJarBaseY(fi, p_baseY, p_seed) + fjJarBob(fi, p_bob, p_cycles, p_seed);
      float tilt = fjJarTilt(fi, p_bob, p_cycles, p_seed);
      vec2 l = fjRot(q - vec2(cx, cy), -tilt) / p_scale;
      float heat = fjJarHeat(fi, p_flicker, p_seed);
      float bend = fjJarBend(fi, p_bend, p_cycles, p_seed);
      float x = l.x;
      float y = l.y;
      float shell = fjShell(l);
      float lip = fjLip(l);
      float ring = fjRing(l);
      float side = clamp(x / 0.40, -1.0, 1.0);
      float bandX = 0.07 + 0.17 * clamp(bend * 1.1, -1.4, 1.4) + 0.04 * sin(y * 5.0 + bend * 3.0 + fi);
      float hlSd = fjSeg(l, vec2(-0.285, 0.02), vec2(-0.30, -0.42)) - 0.030;
      float hl2Sd = fjSeg(l, vec2(0.315, 0.10), vec2(0.32, -0.10)) - 0.018;
      float hl3Sd = abs(fjBox(vec2(x, y + 0.50), vec2(0.25, 0.10), 0.10)) - 0.022;
      if (soft > 0.5) {
        vec4 a = vec4(0.0);
        // Glass body tint, slightly deeper away from the light side.
        a = fjOver(a, mix(c1, c0, 0.22 + 0.18 * side + 0.10 * heat), fill(shell) * (0.13 + 0.06 * heat));
        // Refracted light band inside the glass: it shears with the jar's bob (bend).
        float band = fillw(abs(x - bandX) - 0.075, 0.14) * fill(shell + 0.02);
        a = fjOver(a, mix(c1, c2, 0.45 + 0.30 * smoothstep(-0.4, 0.45, y)), band * (0.26 + 0.34 * heat));
        float band2 = fillw(abs(x + 0.19 - 0.07 * bend) - 0.018, 0.06) * fill(shell + 0.02);
        a = fjOver(a, mix(c0, c2, 0.55), band2 * 0.34 * heat);
        // Glass wall, lip and highlights.
        a = fjOver(a, mix(c0, c2, 0.35 + 0.35 * smoothstep(-0.45, 0.45, -side)), stroke(shell, 0.030) * (0.66 + 0.26 * heat));
        a = fjOver(a, mix(c2, c0, 0.40), stroke(lip, 0.026) * (0.60 + 0.28 * heat));
        a = fjOver(a, mix(c2, c0, 0.40), fillw(hlSd, 0.07) * fill(shell + 0.03) * (0.45 + 0.35 * heat));
        a = fjOver(a, c2, fillw(hl2Sd, 0.05) * fill(shell + 0.03) * 0.45);
        a = fjOver(a, c2, fillw(hl3Sd, 0.06) * fill(shell + 0.02) * 0.35);
        // Hanging ring of the suspension.
        a = fjOver(a, mix(c2, c1, 0.25), fill(ring) * (0.85 + 0.15 * heat));
        acc = fjOver(acc, a.rgb, clamp(a.a, 0.0, 1.0));
      } else {
        // Flat themes: a cool glass body (accent-led) with a warm refracted band and slash highlights painted in,
        // so the warm flame and rays inside the jar stand off the glass.
        vec3 glassCol = mix(c2, c0, 0.18 + 0.10 * clamp(heat, 0.0, 1.4));
        float bandMask = fillw(abs(x - bandX) - 0.09, 0.12);
        glassCol = mix(glassCol, c0, 0.88 * bandMask);
        glassCol = mix(glassCol, c1, 0.30 * fillw(abs(x + 0.24 - 0.06 * bend) - 0.05, 0.08));
        vec4 a = vec4(inked(glassCol, shell), fill(shell));
        a = fjOver(a, mix(c0, c1, 0.40), fillw(hlSd, 0.09) * fill(shell));
        a = fjOver(a, mix(c0, c2, 0.30), fillw(hl3Sd, 0.07) * fill(shell));
        a = fjOver(a, inked(mix(c0, c2, 0.45), lip), fill(lip));
        a = fjOver(a, mix(c0, c1, 0.50), fill(ring));
        acc = fjOver(acc, a.rgb, clamp(a.a, 0.0, 1.0));
      }
    }
  }
  return acc;
}`,
});

/** The candle inside each jar: wax stub, swaying flame and the warm glow it throws on the inner glass. */
export const flames = defineShape({
  name: 'floating-jar-flames',
  about: 'Candle stubs with teardrop flames that sway and brighten, plus the warm glow on the inner glass.',
  params: { n: 3, spread: 1.75, baseY: 0.92, bob: 0.15, cycles: 2, scale: 0.68, flicker: 0.7, seed: 0,
    halfW: 1.42, halfH: 0.92, offY: 0.85 },
  glsl: `${jarCore}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(p_halfW, p_halfH) + vec2(0.0, p_offY);
  vec4 acc = vec4(0.0);
  float soft = fjSoft();
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi + 0.5 <= p_n) {
      float cx = fjJarX(fi, p_n, p_spread) + fjJarSwayX(fi, p_bob, p_cycles, p_seed);
      float cy = fjJarBaseY(fi, p_baseY, p_seed) + fjJarBob(fi, p_bob, p_cycles, p_seed);
      float tilt = fjJarTilt(fi, p_bob, p_cycles, p_seed);
      vec2 l = fjRot(q - vec2(cx, cy), -tilt) / p_scale;
      float heat = fjJarHeat(fi, p_flicker, p_seed);
      float sway = fjJarFlameSway(fi, p_flicker, p_seed);
      float x = l.x;
      float y = l.y;
      // Wax stub standing on the jar floor, with a short dribble.
      float stub = fjBox(vec2(x, y + 0.475), vec2(0.105, 0.175), 0.035);
      float drip = min(fjSeg(l, vec2(-0.095, -0.36), vec2(-0.108, -0.47)) - 0.022,
                       fjSeg(l, vec2(0.098, -0.35), vec2(0.104, -0.43)) - 0.018);
      float wax = min(stub, drip);
      // Flame: a teardrop that leans with the flicker.
      float fbase = -0.30;
      float height = 0.40 + 0.05 * heat;
      float tt = clamp((y - fbase) / height, 0.0, 1.0);
      float fcx = sway * height * (0.26 * tt * tt + 0.06 * tt) + 0.012 * sin(tt * 6.0 + fi * 2.0 + p_seed);
      float fw = 0.118 * sin(3.14159 * pow(tt, 0.62)) * (0.85 + 0.18 * heat);
      float sdF = max(abs(x - fcx) - fw, max(fbase - y, y - (fbase + height)));
      float sdC = max(abs(x - fcx * 0.78) - fw * 0.46, max(fbase - y, y - (fbase + height * 0.62)));
      if (soft > 0.5) {
        vec4 a = vec4(0.0);
        float glowBody = fill(fjBody(l) + 0.02) * halo(length(vec2(x, y + 0.12)), 0.60);
        a = fjOver(a, mix(c1, c0, 0.45), glowBody * (0.26 + 0.22 * heat));
        float haloF = halo(max(sdF, 0.0), 0.17) * (0.40 + 0.30 * heat);
        a = fjOver(a, c1, haloF);
        float bodyA = min(1.0, 0.82 + 0.18 * heat);
        a = fjOver(a, mix(c0, c1, smoothstep(0.10, 0.80, tt)), fill(sdF) * bodyA);
        a = fjOver(a, mix(c2, c0, 0.20), fill(sdC) * min(1.0, 0.72 + 0.20 * heat));
        float waxShade = smoothstep(-0.62, -0.32, y) * 0.5 + 0.25 * smoothstep(-0.10, 0.10, x);
        a = fjOver(a, inked(mix(c1, c0, 0.30 + waxShade * 0.35), wax), fill(wax));
        a = fjOver(a, c2, fillw(abs(x + 0.05) - 0.014, 0.05) * fill(stub) * 0.5);
        acc = fjOver(acc, a.rgb, clamp(a.a, 0.0, 1.0));
      } else {
        vec4 a = vec4(0.0);
        a = fjOver(a, inked(mix(c1, c0, 0.40), wax), fill(wax));
        a = fjOver(a, inked(mix(c0, c1, 0.22), sdF), fill(sdF));
        a = fjOver(a, c2, fill(sdC));
        acc = fjOver(acc, a.rgb, clamp(a.a, 0.0, 1.0));
      }
    }
  }
  return acc;
}`,
});

/** Fallback and glow blob of the warm halo volume around each flame. */
export const flameHalo = defineShape({
  name: 'floating-flame-halo',
  about: 'A soft warm halo around a candle flame, drawn as the fallback of the halo volume.',
  params: { heat: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float h = clamp(p_heat, 0.2, 1.8);
  if (EDGE > 0.2) {
    float a = halo(r, 1.0) * (0.30 + 0.16 * h);
    return vec4(mix(c2, c0, clamp(1.0 - r, 0.0, 1.0)), a);
  }
  float d = r - 0.62;
  return vec4(inked(mix(c2, c0, 0.35), d), fillw(d, 0.5));
}`,
});

/** Refracted candlelight: a converging cone of bent rays from each jar onto a caustic focus on its floor pool. */
export const refractFan = defineShape({
  name: 'floating-jar-refract-fan',
  about: 'A bundle of bent light rays leaving each glass jar and converging on a swaying caustic focus on the floor.',
  params: { n: 3, spread: 1.75, baseY: 0.92, bob: 0.15, cycles: 2, scale: 0.68, bend: 0.6, flicker: 0.7, seed: 0,
    rays: 4, width: 0.085, halfW: 1.61, halfH: 0.9, offY: 0.85 },
  glsl: `${jarCore}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(p_halfW, p_halfH) + vec2(0.0, p_offY);
  vec4 acc = vec4(0.0);
  float soft = fjSoft();
  float wMin = 0.55 * PIXEL * p_halfH;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi + 0.5 <= p_n) {
      float cx = fjJarX(fi, p_n, p_spread) + fjJarSwayX(fi, p_bob, p_cycles, p_seed);
      float cy = fjJarBaseY(fi, p_baseY, p_seed) + fjJarBob(fi, p_bob, p_cycles, p_seed);
      float heat = fjJarHeat(fi, p_flicker, p_seed);
      float bend = fjJarBend(fi, p_bend, p_cycles, p_seed);
      // The caustic focus on the floor slides sideways as the bobbing jar bends the light.
      vec2 F = vec2(cx + 0.50 * p_scale * bend, 0.06);
      for (int j = 0; j < 8; j++) {
        float fj2 = float(j);
        if (fj2 + 0.5 <= p_rays) {
          float u = p_rays > 1.5 ? fj2 / (p_rays - 1.0) : 0.5;
          float sr = (u - 0.5) * 0.62 * p_scale * (0.85 + 0.15 * sin(fj2 * 1.9 + p_seed));
          vec2 S = vec2(cx + sr, cy - (0.30 + 0.08 * sin(fj2 * 2.3 + p_seed)) * p_scale);
          vec2 E = F + vec2((u - 0.5) * 0.20 * p_scale, 0.0);
          vec2 dv = E - S;
          float sl = max(length(dv), 0.0001);
          vec2 dr = dv / sl;
          vec2 rel = q - S;
          float t = clamp(dot(rel, dr) / sl, 0.0, 1.0);
          float perp = dot(rel, vec2(-dr.y, dr.x));
          // Bowed ray: the ray leans out mid-flight, proportional to the jar's bend.
          float bow = bend * 0.24 * p_scale * 4.0 * t * (1.0 - t) * (0.6 + 0.4 * sin(fj2 * 1.7 + p_seed));
          float cross = abs(perp - bow);
          float wHalf = p_width * p_scale * (0.50 + 0.40 * t) * (0.72 + 0.28 * sin(fj2 * 2.3 + p_seed));
          wHalf = max(wHalf, wMin * (0.5 + 0.5 * t));
          vec3 rc = mix(c1, c0, smoothstep(0.10, 0.58, t));
          rc = mix(rc, c2, smoothstep(0.60, 0.94, t) * 0.85);
          if (soft > 0.5) {
            float taper = smoothstep(0.05, 0.22, t) * (1.0 - smoothstep(0.82, 0.99, t)) * smoothstep(0.01, 0.06, q.y);
            float cover = fillw(cross - wHalf, 0.14) * taper;
            float glow = halo(max(cross - wHalf * 0.4, 0.0), 0.10 * p_scale) * taper;
            vec4 a = vec4(0.0);
            a = fjOver(a, rc, glow * (0.16 + 0.20 * heat));
            a = fjOver(a, rc, cover * (0.34 + 0.42 * heat));
            acc = fjOver(acc, a.rgb, clamp(a.a, 0.0, 1.0));
          } else {
            float flatOn = step(0.07, t) * step(t, 0.965) * step(0.03, q.y);
            float cover = fillw(cross - wHalf, 0.14) * flatOn;
            acc = fjOver(acc, rc, clamp(cover, 0.0, 1.0));
          }
        }
      }
      // Focus caustic where the rays converge, just over the floor pool.
      vec2 frel = (q - F) * vec2(1.0, 1.55);
      float fd = length(frel) - 0.075 * p_scale;
      if (soft > 0.5) {
        float foc = (fillw(fd, 0.10) * 0.55 + halo(max(fd, 0.0), 0.16 * p_scale) * 0.40) * (0.45 + 0.45 * heat);
        acc = fjOver(acc, mix(c2, c0, 0.25), clamp(foc, 0.0, 1.0));
      } else {
        acc = fjOver(acc, c2, clamp(fillw(fd, 0.10), 0.0, 1.0));
      }
    }
  }
  return acc;
}`,
});

/** Warm caustic pool on the floor under each jar, its rippling rings shifting as the jar bends the light. */
export const groundPool = defineShape({
  name: 'floating-jar-ground-pool',
  about: 'A warm caustic pool of refracted candlelight on the floor, with rippling rings tied to the jars bob.',
  params: { n: 3, spread: 1.75, baseY: 0.92, bob: 0.15, cycles: 2, scale: 0.68, bend: 0.6, flicker: 0.7, seed: 0,
    poolW: 0.41, halfW: 1.43, halfH: 0.23 },
  glsl: `${jarCore}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(p_halfW, p_halfH);
  vec4 acc = vec4(0.0);
  float soft = fjSoft();
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi + 0.5 <= p_n) {
      float cx = fjJarX(fi, p_n, p_spread) + 0.5 * fjJarSwayX(fi, p_bob, p_cycles, p_seed);
      float heat = fjJarHeat(fi, p_flicker, p_seed);
      float bend = fjJarBend(fi, p_bend, p_cycles, p_seed);
      vec2 v = vec2((q.x - cx) / p_poolW, q.y / (0.46 * p_poolW));
      float r = length(v);
      float ang = atan(v.y, v.x);
      float poolR = 0.80 + 0.045 * sin(ang * 3.0 + p_seed + fi * 1.3)
        + 0.035 * clamp(bend, -1.6, 1.6) * sin(ang * 2.0 + fi * 0.9);
      float poolD = r - poolR;
      float ring1 = abs(r - (0.42 + 0.07 * sin(ang * 4.0 + fi + p_seed + bend * 1.2))) - 0.045;
      float ring2 = abs(r - (0.64 + 0.05 * sin(ang * 3.0 - fi * 1.7 + bend * 1.0))) - 0.035;
      if (soft > 0.5) {
        vec4 a = vec4(0.0);
        float base = halo(r, poolR + 0.16) * (0.40 + 0.26 * heat);
        a = fjOver(a, mix(c0, c1, 0.50 + 0.30 * heat), base);
        float fil = max(fillw(ring1, 0.14), fillw(ring2, 0.12) * 0.85) * fillw(poolD + 0.02, 0.15);
        a = fjOver(a, mix(c1, c2, 0.40 + 0.25 * heat), fil * (0.35 + 0.35 * heat));
        float core = halo(r, 0.36) * (0.40 + 0.30 * heat);
        a = fjOver(a, mix(c2, c1, 0.35), core);
        a.a *= 1.0 - smoothstep(0.86, 0.99, r);
        acc = fjOver(acc, a.rgb, clamp(a.a, 0.0, 1.0));
      } else {
        vec4 a = vec4(inked(mix(c0, c1, 0.45 + 0.20 * heat), poolD), fillw(poolD, 0.4));
        float fil = max(fillw(ring1, 0.14), fillw(ring2, 0.12) * 0.9);
        a = fjOver(a, mix(c1, c2, 0.45), fil * fillw(poolD + 0.02, 0.15));
        float coreD = r - 0.24;
        a = fjOver(a, c2, fillw(coreD, 0.3) * 0.85);
        acc = fjOver(acc, a.rgb, clamp(a.a, 0.0, 1.0));
      }
    }
  }
  return acc;
}`,
});
