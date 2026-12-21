// Shapes for the amber pulse exoskeleton: a segmented armor shell whose seams and pores light along a travelling wave, the
// bright wavefront crest that rides down it, and a soft back aura (an outlined sheath ring in the flat themes).
import { defineShape } from '../core/define.ts';

/**
 * Segmented armor shell of overlapping plates. Plates shade from c0 (lit face) to c1 (deep shade) with c2 glowing seams,
 * vent pores and a hot wash where the wave passes (p_wave, 0 above the top to 1 below the bottom).
 */
export const exoShell = defineShape({
  name: 'exoskeleton-shell',
  about: 'Overlapping armor plates with seams, vent pores and a ridge that glow along a descending wave.',
  params: { plates: 5, wave: 1.4, lead: 0.1, trail: 0.62, arch: 0.09, bend: 0.16, heat: 1, idle: 0.22 },
  glsl: `vec4 shape(vec2 uv) {
  float A = max(ASPECT, 0.05);
  float t = clamp((uv.y + 1.0) * 0.5, 0.0, 1.0);
  float N = clamp(floor(p_plates + 0.5), 1.0, 8.0);
  float span = 1.54;
  float vB = -0.80;
  float stepH = span / N;
  float spine = p_bend * sin(3.14159265 * t);
  float dx = (uv.x - spine) * A;
  float wS = A * mix(0.58, 0.90, pow(t, 0.75)) / 1.12;
  float nx = dx / max(wS, 1e-4);
  float nxc = clamp(nx, -1.0, 1.0);
  float arc = p_arch * (1.0 - nxc * nxc);
  float v = uv.y - arc;
  float dv = v - p_wave;
  float leadS = max(p_lead, 0.02);
  float trailS = max(p_trail, 0.03);
  float dl = max(-dv, 0.0) / leadS;
  float dtv = max(dv, 0.0) / trailS;
  float front = exp(-(dl * dl));
  float tail = exp(-pow(dtv, 1.35));
  float heat = p_heat * (dv < 0.0 ? front : tail);
  heat *= smoothstep(-1.35, -0.72, p_wave);
  float seamCoord = (v - vB) / stepH + 0.16;
  float bph = fract(seamCoord);
  float seamDist = min(bph, 1.0 - bph) * stepH;
  float seam = exp(-(seamDist * seamDist) / 0.0008);
  float spill = exp(-(seamDist * seamDist) / 0.0196);
  float idle = p_idle;
  float drive = idle + heat;
  float hw = wS * 0.97;
  vec3 rgb = vec3(0.0);
  float alpha = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < N - 0.5) {
      float c = vB + (fi + 0.5) * stepH;
      float halfH = stepH * 0.66;
      float py = v - c;
      float r = min(hw, halfH) * 0.45;
      vec2 qq = vec2(abs(dx) - hw + r, abs(py) - halfH + r);
      float dRect = length(max(qq, 0.0)) + min(max(qq.x, qq.y), 0.0) - r;
      if (dRect < 0.18) {
        float pv = py / max(halfH, 1e-4);
        float cyl = sqrt(max(0.0, 1.0 - 0.92 * nxc * nxc));
        float b1 = (pv + 0.70) / 0.17;
        float bevel = exp(-(b1 * b1)) * (0.34 + 0.45 * cyl);
        float lipShade = smoothstep(-0.05, 0.45, pv) * 0.34;
        float f1 = (abs(nx) - 0.78) / 0.05;
        float flange = exp(-(f1 * f1)) * 0.22;
        float lum = clamp(0.20 + 0.50 * cyl + bevel - lipShade - flange - 0.18 * smoothstep(0.86, 1.0, abs(nx)) - 0.14 * smoothstep(0.88, 1.0, abs(pv)), 0.0, 1.0);
        vec3 body = mix(c1, c0, lum);
        float kx = dx / max(wS * 0.075, 1e-4);
        float keel = exp(-(kx * kx));
        body = mix(body, c0, keel * 0.20);
        body = mix(body, c2, clamp(spill * (idle * 0.22 + heat * 0.42), 0.0, 0.85));
        body = mix(body, c2, clamp(heat * 0.36, 0.0, 0.76));
        body = mix(body, c0, clamp(heat * heat * 0.30, 0.0, 0.72));
        float poreX = (0.48 + 0.05 * sin(fi * 2.7 + PLAY * 6.0)) * hw;
        float pdX = abs(dx) - poreX;
        float pdY = v - (c - 0.26 * stepH);
        float pd = sqrt(pdX * pdX + pdY * pdY);
        float pore = 1.0 - smoothstep(0.026, 0.050, pd);
        body = mix(body, c1 * 0.35, pore * clamp(1.0 - heat * 1.2, 0.0, 1.0));
        body = mix(body, c2, pore * clamp(heat * 1.4 + idle * 0.22, 0.0, 1.0));
        float pg = pd / 0.12;
        body = mix(body, c2, exp(-(pg * pg)) * heat * 0.32);
        float cov = fillw(dRect, 0.12);
        if (cov > 0.002) {
          vec3 plateRgb = inked(body, dRect);
          plateRgb = mix(plateRgb, c2, clamp(seam * (0.22 + drive * 1.3), 0.0, 1.0));
          plateRgb = mix(plateRgb, c0, clamp(seam * heat * 0.5, 0.0, 0.9));
          rgb = mix(rgb, plateRgb, cov);
          alpha = max(alpha, cov);
        }
      }
    }
  }
  return vec4(rgb, alpha);
}`,
});

/**
 * The bright wavefront crest: a crescent band with a sharp leading edge below, a softer trailing shoulder above, a hot
 * core line (c0) and warm body (c1) that thins to c2 at its tips.
 */
export const exoPulse = defineShape({
  name: 'exoskeleton-pulse',
  about: 'A crescent wavefront band with a hot leading core and a soft trailing glow.',
  params: { arch: 0.38, thick: 0.26, gain: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float yc = p_arch * (1.0 - 1.21 * uv.x * uv.x);
  float d = uv.y - yc;
  float xw = clamp(abs(uv.x), 0.0, 1.0);
  float taper = sqrt(max(0.0, 1.0 - xw * xw * xw));
  float w = max(p_thick * taper, 0.03);
  float lead = w;
  float trail = w * 1.7;
  float sd = d < 0.0 ? (-d - lead) : (d - trail);
  float edgeMask = 1.0 - smoothstep(0.66, 0.88, xw);
  float cov = fillw(sd, 0.16) * edgeMask;
  float hot = 1.0 - smoothstep(-lead * 0.35, trail * 0.85, d);
  float coreD = abs(d + lead * 0.22) - w * 0.40;
  float core = fillw(coreD, 0.10) * edgeMask;
  vec3 body = mix(c1, c0, clamp(hot * 0.72 + core * 0.72, 0.0, 1.0));
  body = mix(body, c2, smoothstep(0.5, 1.0, xw) * 0.45);
  float tipFade = 1.0 - smoothstep(0.60, 0.88, xw);
  float vMask = (1.0 - smoothstep(0.70, 0.97, uv.y)) * (1.0 - smoothstep(0.70, 0.97, -uv.y));
  float haloA = EDGE * p_gain * 0.60 * halo(max(sd, 0.0), 0.34) * tipFade * vMask;
  float wakeA = EDGE * p_gain * 0.30 * halo(max(d - trail * 0.6, 0.0), 0.40) * tipFade * vMask;
  float total = clamp(max(cov, max(haloA, wakeA)), 0.0, 1.0);
  vec3 bodyInked = inked(body, sd);
  vec3 glowRgb = mix(c1, c0, 0.18);
  vec3 outRgb = mix(glowRgb, bodyInked, clamp(cov / max(total, 1e-4), 0.0, 1.0));
  return vec4(outRgb, total);
}`,
});

/**
 * Back glow of the shell: a soft tall oval aura in the soft themes, and an outlined sheath ring around the shell in the
 * flat themes (EDGE 0.2 or less). c0 is the hot inner tone, c1 the quiet outer tone.
 */
export const exoAura = defineShape({
  name: 'exoskeleton-aura',
  about: 'A tall oval back glow: soft aura in the soft themes, an outlined sheath ring in the flat ones.',
  params: { band: 0.09, gain: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 e = uv / 0.78;
  float k = 0.78;
  float d = (length(e) - 1.0) * k;
  float ringD = abs(d + p_band) - 0.055;
  float softMix = clamp(EDGE * 1.15, 0.0, 1.0);
  float ringCov = fillw(ringD, 0.25);
  float inner = 1.0 - smoothstep(-0.60, 0.0, d);
  float haloA = EDGE * p_gain * 0.72 * halo(max(d, 0.0), 0.17)
    * (1.0 - smoothstep(0.88, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.88, 1.0, abs(uv.y)));
  float covRing = max(ringCov, haloA);
  float covSoft = max(inner * 0.55 * p_gain, haloA);
  float cov = mix(covRing, covSoft, softMix);
  float ridge = smoothstep(-0.6, 0.12, d);
  vec3 colRing = inked(mix(c1, c0, 0.45 + 0.55 * ridge), ringD);
  vec3 colSoft = mix(c1, c0, clamp(inner * 0.85, 0.0, 1.0));
  return vec4(mix(colRing, colSoft, softMix), clamp(cov, 0.0, 1.0));
}`,
});
