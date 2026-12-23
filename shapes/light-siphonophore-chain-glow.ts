// Custom shapes for light.siphonophore-chain-glow: a hanging deep-sea siphosome colony stem lined with paired
// glowing cormidium zooid pods and curved palpon tendrils lit sequentially by a descending bioluminescent fuse,
// a top pneumatophore float bell, and an organic traveling bioluminescent fuse pulse.
// Every shader uses only c0/c1/c2 for colour, evaluates neighbouring segment cells so distances are completely
// continuous with zero horizontal seam artifacts, and stays strictly WGSL-portable with generous quad margins.
import { defineShape } from '../core/define.ts';

const SPINE_GLSL = `
float siphonSpineX(float ny, float phase, float sway, float u, float motion) {
  float wave = sin(ny * 3.6 + phase * 6.2831853 + u * 3.14159265 * motion)
             + 0.32 * sin(ny * 6.8 - phase * 4.0 - u * 4.712389 * motion);
  return 0.145 * sway * wave;
}
float siphonSdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
`;

export const siphosomeChain = defineShape({
  name: 'siphosome-chain',
  about:
    'A curving deep-sea siphosome stem lined with paired glowing cormidium zooid pods and curved palpon tendrils ' +
    'that ignite sequentially as a descending fuse front runs from top to bottom and dim into a segmented afterglow.',
  params: {
    /** Vertical position of the descending fuse front in UV space (+0.68 top down past -0.68 bottom). */
    front: 0.2,
    /** Length of the dimming bioluminescent afterglow behind the fuse front in UV units. */
    trail: 0.78,
    /** Width multiplier for stem, cormidium pods and bioluminescent corona. */
    width: 1.0,
    /** Spacing multiplier between linked cormidium segments along the stem. */
    gap: 1.0,
    /** Horizontal curvature and gentle water-current sway of the hanging stem. */
    sway: 0.65,
    /** Motion multiplier: 1 for normal gentle sway, 0 for reduced motion. */
    motion: 1.0,
    /** Per-play random phase in 0..1, matched to the ribbons and fuse head. */
    phase: 0.0,
    /** Overall tail fade envelope (1 while burning, ramps cleanly to 0 before end). */
    env: 1.0,
    /** Subtle ambient visibility of unlit segments ahead of the fuse (fades out cleanly before end). */
    pre: 1.0,
  },
  glsl: `${SPINE_GLSL}
vec4 shape(vec2 uv) {
  float topY = 0.68;
  float botY = -0.68;
  float spanY = topY - botY;
  float sx = siphonSpineX(uv.y, p_phase, p_sway, U, p_motion);
  float dx = uv.x - sx;

  // Fuse activation profile along the vertical stem: bright flare at p_front, smooth dimming trail above it.
  float distBehind = uv.y - p_front;
  float ahead = smoothstep(-0.14, 0.02, distBehind);
  float afterglow = clamp(1.0 - max(distBehind, 0.0) / max(p_trail, 0.14), 0.0, 1.0);
  float preGlow = 0.24 * p_pre * (1.0 - ahead);
  float lit = (ahead * pow(afterglow, 1.05) + preGlow) * p_env;
  float hotFront = exp(-pow(abs(distBehind / (0.12 + 0.035 * p_width)), 2.0)) * p_env;

  // Vertical clamp smoothly inside [-0.68, +0.68] so nothing ever touches top/bottom quad borders.
  float yCap = max(uv.y - topY, botY - uv.y);
  float inStem = 1.0 - smoothstep(0.0, 0.04, yCap);

  // Main slender siphosome stem spine.
  float wScale = clamp(p_width, 0.4, 1.9);
  float stemHalf = (0.018 + 0.020 * wScale) * (0.35 + 0.65 * lit + 0.35 * hotFront);
  float dStem = max(abs(dx) - stemHalf, yCap);

  // Evaluate 3 neighbouring cormidium cells (k = -1, 0, +1) so pod SDFs and soft glows cross cell
  // boundaries seamlessly with zero horizontal stripe seams.
  float pitch = clamp(0.155 * p_gap, 0.085, 0.26);
  float nSeg = max(2.0, floor(spanY / pitch));
  float baseIdx = floor((topY - uv.y) / pitch);

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float edgeGuard = (1.0 - smoothstep(0.75, 0.94, abs(uv.x))) * (1.0 - smoothstep(0.76, 0.94, abs(uv.y)));

  float dPods = 2.0;
  float dFils = 2.0;
  float podA = 0.0;
  float filA = 0.0;
  float podGlow = 0.0;
  float bestPodPeak = 0.0;
  float bestPodAhead = 0.0;
  float bestPodCore = 0.0;

  for (int k = -1; k <= 1; k++) {
    float idx = baseIdx + float(k);
    if (idx >= 0.0 && idx < nSeg) {
      float cy = topY - (idx + 0.5) * pitch;
      float cx = siphonSpineX(cy, p_phase, p_sway, U, p_motion);
      float alt = mod(idx, 2.0) < 0.5 ? 1.0 : -1.0;

      float segBehind = cy - p_front;
      float segAhead = smoothstep(-0.08, 0.02, segBehind);
      float segTrail = clamp(1.0 - max(segBehind, 0.0) / max(p_trail, 0.14), 0.0, 1.0);
      float segPre = 0.26 * p_pre * (1.0 - segAhead);
      float segLit = (segAhead * pow(segTrail, 0.98) + segPre) * p_env;
      float segPeak = exp(-pow(abs(segBehind / 0.14), 2.0)) * p_env;

      float podScale = clamp(segLit * 0.94 + segPeak * 0.48, 0.0, 1.25);
      float podR = (0.064 + 0.032 * wScale) * podScale;
      vec2 podOff = vec2(alt * (0.056 + 0.024 * wScale), 0.0);
      vec2 qPod = (uv - vec2(cx, cy) - podOff) / vec2(1.22, 0.86);
      float dPod = (length(qPod) - max(podR, 1e-4)) * 0.9;

      float twinR = podR * 0.62;
      vec2 twinOff = vec2(-alt * (0.044 + 0.018 * wScale), -0.014);
      float dTwin = length((uv - vec2(cx, cy) - twinOff) / vec2(1.1, 0.9)) - max(twinR, 1e-4);
      float dPair = min(dPod, dTwin);

      float filLen = (0.14 + 0.068 * wScale) * podScale;
      vec2 fStart = vec2(cx, cy) + podOff * 0.55;
      vec2 fMid1 = fStart + vec2(alt * filLen * 0.62, -0.020 * podScale);
      vec2 fTip1 = fStart + vec2(alt * filLen, -0.062 * podScale);
      vec2 fTip2 = vec2(cx, cy) + twinOff + vec2(-alt * filLen * 0.70, -0.052 * podScale);
      float dFil1 = min(siphonSdSeg(uv, fStart, fMid1), siphonSdSeg(uv, fMid1, fTip1));
      float dFil2 = siphonSdSeg(uv, vec2(cx, cy) + twinOff, fTip2);
      float dFil = min(dFil1, dFil2) - (0.010 + 0.007 * wScale) * podScale;

      float vis = step(0.55 * px, podR) * step(0.04, segLit + segPeak);
      float pa = fillw(dPair, 0.14) * vis;
      float fa = fillw(dFil, 0.10) * vis * step(0.05, filLen);
      float g = EDGE * 0.72 * (segLit * 0.62 + segPeak * 0.72) * halo(max(dPair, 0.0), 0.095 + 0.065 * wScale) * edgeGuard;

      if (dPair < dPods) {
        dPods = dPair;
        bestPodPeak = segPeak;
        bestPodAhead = segAhead;
        bestPodCore = 1.0 - smoothstep(0.0, max(podR * 0.85, 0.01), length(qPod));
      }
      dFils = min(dFils, dFil);
      podA = max(podA, pa);
      filA = max(filA, fa);
      podGlow = max(podGlow, g);
    }
  }

  float stemVis = step(0.5 * px, stemHalf) * step(0.03, lit + hotFront) * inStem;
  float stemA = fillw(dStem, 0.18) * stemVis;
  float stemGlow = EDGE * 0.60 * lit * halo(max(dStem, 0.0), 0.08 + 0.055 * wScale) * inStem * edgeGuard;

  float solidA = max(max(stemA, podA), filA);
  float a = max(solidA, max(stemGlow, podGlow));

  // Rich three-role bioluminescent palette:
  // c1 = cooling trailing afterglow & outer bell skirts, c0 = bright front ignition & lantern crowns, c2 = palpon tendrils & hot nodes.
  vec3 stemCol = mix(c1, c0, clamp(hotFront * 0.85 + lit * 0.20, 0.0, 1.0));
  vec3 podCol = mix(c1, c0, clamp(0.18 + 0.82 * bestPodPeak, 0.0, 1.0));
  podCol = mix(podCol, c2, clamp(bestPodPeak * 0.58 + bestPodCore * 0.35 * bestPodAhead, 0.0, 1.0));
  vec3 filCol = mix(c2, c1, 0.42);

  vec3 solidCol = stemCol;
  solidCol = mix(solidCol, filCol, clamp(filA, 0.0, 1.0));
  solidCol = mix(solidCol, inked(podCol, dPods), clamp(podA, 0.0, 1.0));
  vec3 haloCol = mix(c1, mix(c0, c2, 0.50 * hotFront), clamp(0.35 + 0.65 * hotFront, 0.0, 1.0));
  vec3 rgb = mix(haloCol, solidCol, clamp(solidA / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

export const floatBell = defineShape({
  name: 'float-bell',
  about:
    'The translucent pneumatophore gas-float bell at the top of a siphonophore colony, pulsing brightly as the fuse ignites.',
  params: {
    /** Outer bell radius in UV units (kept <= 0.52 so bell and ripple never touch quad edges). */
    radius: 0.44,
    /** Expanding ignition ripple radius in UV units. */
    ring: 0.52,
    /** Ignition ripple stroke width; 0 hides the ripple cleanly. */
    ringW: 0.05,
    /** Pulse brightness 0..1. */
    pulse: 1.0,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Translucent dome bell elongated slightly vertically, with a scalloped lower skirt.
  vec2 q = uv / vec2(0.88, 1.08);
  float r = length(q);
  float skirt = 0.045 * sin(uv.x * 16.0) * (1.0 - smoothstep(-0.35, 0.05, uv.y));
  float dBell = (r - (p_radius + skirt)) * 0.92;
  // Inner luminous gas sac core inside the upper dome.
  float dCore = length((uv - vec2(0.0, p_radius * 0.14)) / vec2(0.68, 0.85)) - p_radius * 0.46;

  // Expanding bioluminescent ignition ring.
  float dRing = abs(length(uv) - p_ring) - p_ringW * 0.5;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float ringVis = step(0.55 * px, p_ringW);

  float bellA = fillw(dBell, 0.25);
  float coreA = fillw(dCore, 0.18);
  float ringA = fillw(dRing, 0.18) * ringVis;
  float edgeGuard = 1.0 - smoothstep(0.76, 0.95, length(uv));
  float haloA = EDGE * (0.48 + 0.30 * p_pulse) * halo(max(dBell, 0.0), 0.20) * edgeGuard;

  float solidA = max(bellA, ringA);
  float a = max(solidA, haloA);
  vec3 bellCol = mix(c0, c2, smoothstep(p_radius * 0.35, p_radius, r) * 0.78);
  bellCol = mix(bellCol, c1, clamp(coreA * (0.62 + 0.38 * p_pulse), 0.0, 1.0));
  vec3 shaded = inked(bellCol, dBell);
  vec3 ringCol = mix(c2, c1, 0.55);
  vec3 solidRgb = mix(shaded, ringCol, clamp(ringA * (1.0 - bellA * 0.6), 0.0, 1.0));
  vec3 rgb = mix(c0, solidRgb, clamp(solidA / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

export const fuseNode = defineShape({
  name: 'fuse-node',
  about:
    'The organic traveling bioluminescent fuse head burning down a siphonophore stem: a glowing droplet nucleus, soft jellyfish skirt and pulsing ripple.',
  params: {
    /** Core nucleus radius in UV units (kept <= 0.34 so glow stays cleanly inside the quad). */
    radius: 0.28,
    /** Expanding bioluminescent pulse ring radius in UV units. */
    ring: 0.48,
    /** Ring half-width in UV units. */
    ringW: 0.04,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Organic teardrop-bell bioluminescent pulse pointing downward along the burn direction (-y).
  vec2 dropUv = vec2(uv.x * (1.0 + 0.35 * smoothstep(-0.35, 0.45, uv.y)), uv.y * 0.88);
  float r = length(uv);
  float dDrop = length(dropUv) - p_radius;
  float dInner = length(uv - vec2(0.0, -p_radius * 0.12)) - p_radius * 0.54;
  float dRing = abs(r - p_ring) - p_ringW;

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float ringVis = step(0.55 * px, p_ringW);

  float dropA = fillw(dDrop, 0.24);
  float innerA = fillw(dInner, 0.18);
  float ringA = fillw(dRing, 0.18) * ringVis;
  float edgeGuard = 1.0 - smoothstep(0.75, 0.95, r);
  float haloA = EDGE * 0.78 * halo(max(dDrop, 0.0), 0.32) * edgeGuard;

  float solidA = max(dropA, ringA);
  float a = max(solidA, haloA);
  vec3 bodyCol = mix(c1, c2, smoothstep(0.0, max(p_radius, 0.01), length(dropUv)) * 0.65);
  bodyCol = mix(bodyCol, c0, clamp(innerA * 0.9, 0.0, 1.0));
  vec3 shaded = inked(bodyCol, dDrop);
  vec3 ringCol = mix(c2, c1, 0.55);
  vec3 solidRgb = mix(shaded, ringCol, clamp(ringA * (1.0 - dropA * 0.65), 0.0, 1.0));
  vec3 rgb = mix(c2, solidRgb, clamp(solidA / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});
