// Shapes for trail.contrail-sunset-fade: a twin-engine billowing jet contrail whose colour walks
// from pale daylight vapour through gold to evening rose, a low setting horizon sun throwing upward
// sunset rays, and a crisp distant sunlit swept-wing aircraft at the leading tip.
import { defineShape } from '../core/define.ts';

/** Long twin-engine billowing jet contrail with open centre twin-track and travelling sunset colour walk. */
export const contrailVapour = defineShape({
  name: 'contrail-vapour',
  about: 'A long twin-engine jet contrail with billowing vapour edges and a sunset colour walk from pale vapour through gold to rose.',
  params: { walk: 0.5, roseShift: 0.65, billow: 0.65, thick: 0.38, thinTail: 1.0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.45, EDGE);
  // Generous margin inside uv -1..1 so feathered vapour never clips the quad border.
  float halfLen = 0.78;
  float along = clamp((uv.x + halfLen) / (2.0 * halfLen), 0.0, 1.0);
  float openW = clamp(p_thinTail, 0.0, 1.0);
  if (openW < 0.02) return vec4(0.0);

  // Gentle wind-shear drift and organic billowing cirrus scallops along the contrail.
  float n1 = vnoise(vec2(along * 9.0 + PLAY * 11.0, T * 0.35 + 1.3)) - 0.5;
  float n2 = vnoise(vec2(along * 19.0 + PLAY * 23.0, -T * 0.25 + 4.7)) - 0.5;
  float shearY = 0.04 * sin(along * 3.8 + PLAY * 6.28) + 0.028 * n1;
  float scallop = (0.5 + 0.5 * sin(along * 24.0 + PLAY * 9.0)) * 0.38 + (n1 * 0.55 + n2 * 0.35);

  // Fresh aircraft tip (along -> 1) tapers cleanly to narrow twin needles; older sunward end fans wider & bills softly.
  float endTaper = smoothstep(0.0, 0.14, along) * (1.0 - smoothstep(0.90, 1.0, along));
  float ageFan = mix(1.32, 0.52, along);
  float billowAmp = clamp(p_billow, 0.0, 1.2) * mix(0.09, 0.025, along) * scallop;

  // Distinct twin parallel engine vapour tracks with an airy sky gap down the middle on the fresher half!
  float spread = mix(0.19, 0.075, along) * openW;
  float trackW = max((p_thick * 0.26 * ageFan + billowAmp) * endTaper * openW, PIXEL * 0.65);

  float xOut = max(0.0, abs(uv.x) - halfLen);
  float dTop = length(vec2(xOut, uv.y - (shearY + spread))) - trackW;
  float dBot = length(vec2(xOut, uv.y - (shearY - spread))) - trackW;

  // Older sunward half merges slightly with soft turbulence; fresher right half stays crisply split into twin tracks.
  float mergeK = mix(0.08, 0.008, smoothstep(0.15, 0.72, along)) * openW + 0.004;
  float h = clamp(0.5 + 0.5 * (dBot - dTop) / mergeK, 0.0, 1.0);
  float d = mix(dBot, dTop, h) - mergeK * h * (1.0 - h);

  // Travelling sunset colour walk from sunward end (along = 0) toward far end (along = 1):
  // ahead of walk -> bright pale daylight vapour; at crest -> glowing golden amber (c0 accent);
  // behind crest -> evening rose flush (c1 primary) with deeper shaded dusk underside (c2 secondary).
  float front = p_walk - along;
  float goldWave = exp(-front * front * 7.2);
  float roseDone = smoothstep(-0.18, 0.34, front);
  float duskShade = (1.0 - smoothstep(-0.24, 0.24, uv.y - shearY));
  float roseAmt = clamp(p_roseShift, 0.0, 1.0);

  vec3 paleCol = mix(c0, c1, 0.2);
  vec3 roseCol = mix(c1, c2, clamp(0.2 + 0.62 * duskShade * (0.4 + 0.6 * roseAmt) + 0.26 * roseAmt * smoothstep(0.15, 0.75, front), 0.0, 1.0));
  vec3 rgb = mix(paleCol, roseCol, roseDone);
  rgb = mix(rgb, c0, clamp(goldWave * (0.76 + 0.2 * (1.0 - duskShade)), 0.0, 1.0));

  // Warm sunlit golden rim catching the lower sun-facing underside and inner sunlit spine of each twin track.
  float sunEdge = (1.0 - smoothstep(-0.14, 0.08, uv.y - shearY)) * smoothstep(-0.2, -0.02, d) * smoothstep(-0.3, 0.4, front);
  float trackSpine = (1.0 - smoothstep(-0.11, -0.02, d)) * (1.0 - 0.55 * roseDone);
  rgb = mix(rgb, c0, clamp(sunEdge * 0.42 + trackSpine * 0.35, 0.0, 1.0));

  float body = fill(d);
  float feather = soft * 0.46 * halo(max(d, 0.0), 0.16);
  float a = max(body, feather) * (1.0 - smoothstep(0.84, 0.95, abs(uv.x))) * (1.0 - smoothstep(0.8, 0.95, abs(uv.y)));
  vec3 outCol = body > 0.01 ? inked(rgb, d) : mix(c0, c1, roseDone);
  return vec4(outCol, a);
}`,
});

/** Low setting sun orb resting on a crisp evening horizon band, casting upward golden sunset glow toward the contrail. */
export const contrailSun = defineShape({
  name: 'contrail-sun',
  about: 'A low setting sun orb on an evening horizon shelf casting upward sunset glow.',
  params: { radius: 0.42, rays: 0.75, warmth: 0.7 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.45, EDGE);
  float rad = max(0.04, p_radius);
  // Sun sits resting on a clean horizon line at y = -0.14 so it reads unmistakably as a setting sun!
  vec2 sp = uv - vec2(0.0, -0.08);
  float r = length(sp);
  float dDisc = max(r - rad, -sp.y - rad * 0.34);

  // Clean horizontal horizon bar beneath the setting sun.
  float dHoriz = max(abs(uv.y + 0.26) - max(0.036, PIXEL * 0.8), abs(uv.x) - 0.74);

  // Subtle upward sunset fan rays reaching toward the contrail above-right.
  float ang = atan(sp.y, sp.x);
  float upFan = smoothstep(-0.1, 0.35, sin(ang));
  float spoke = pow(0.5 + 0.5 * cos((ang - 0.7) * 5.0), 3.0) * upFan;

  // Delicate upper sunset corona arc above the horizon.
  float dArc = max(abs(r - rad * 1.32) - max(0.032, PIXEL * 0.85), -sp.y - rad * 0.26);

  float discCov = fill(dDisc);
  float horizCov = fillw(dHoriz, 0.24);
  float arcCov = fillw(dArc, 0.28) * (soft > 0.2 ? 0.5 : 1.0);
  float solidCov = max(discCov, max(horizCov, arcCov));

  float glowA = soft * (
    0.64 * halo(max(dDisc, 0.0), 0.38) +
    0.34 * spoke * halo(max(dDisc, 0.0), 0.46) * clamp(p_rays, 0.0, 1.4) +
    0.3 * halo(max(dHoriz, 0.0), 0.16)
  );
  float a = max(solidCov, glowA) * (1.0 - smoothstep(0.84, 0.98, length(uv)));

  float w = clamp(p_warmth, 0.0, 1.0);
  vec3 discCol = mix(c0, c1, smoothstep(0.0, rad, r) * (0.4 + 0.45 * w));
  vec3 rgb = discCov > 0.01
    ? inked(discCol, dDisc)
    : (horizCov > 0.01 ? inked(mix(c2, c1, 0.45), dHoriz) : mix(c0, c1, 0.55));
  return vec4(rgb, a);
}`,
});

/** Crisp distant sunlit swept-wing aircraft silhouette glinting cleanly ahead of the fresh contrail tip. */
export const contrailJet = defineShape({
  name: 'contrail-jet',
  about: 'A crisp sunlit swept-wing aircraft silhouette glinting at the leading tip of a fresh contrail.',
  params: { glint: 0.85 },
  thin: '',
  glsl: `float sdSegJ(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.45, EDGE);
  // Crisp swept-wing jet silhouette pointing along +x.
  float dFuse = sdSegJ(uv, vec2(-0.58, 0.0), vec2(0.62, 0.0)) - max(0.08 * (1.0 - 0.45 * clamp(uv.x, 0.0, 1.0)), PIXEL * 0.8);
  float dWing = sdSegJ(vec2(uv.x, abs(uv.y)), vec2(0.18, 0.04), vec2(-0.34, 0.66)) - max(0.075, PIXEL * 0.8);
  float dTail = sdSegJ(vec2(uv.x, abs(uv.y)), vec2(-0.36, 0.02), vec2(-0.6, 0.28)) - max(0.055, PIXEL * 0.7);
  float d = min(min(dFuse, dWing), dTail);

  float body = fillw(d, 0.22);
  // Crisp sunlit 4-point glint star on the sunlit wingtip/fuselage.
  vec2 aq = abs(uv - vec2(0.08, 0.0));
  float e = sqrt(aq.x / 0.58) + sqrt(aq.y / 0.58);
  float dStar = (e * e - 1.0) * 0.14;
  float star = fillw(dStar, 0.18) * clamp(p_glint, 0.0, 1.0);

  float glowA = soft * 0.54 * halo(max(d, 0.0), 0.28);
  float a = max(max(body, star), glowA);
  vec3 rgb = mix(c1, c2, smoothstep(-0.4, 0.45, uv.x));
  rgb = mix(rgb, c0, clamp(star + smoothstep(0.2, 0.6, uv.x) * 0.55, 0.0, 1.0));
  vec3 outCol = body > 0.01 ? inked(rgb, d) : mix(c0, c2, 0.5);
  return vec4(outCol, a);
}`,
});
