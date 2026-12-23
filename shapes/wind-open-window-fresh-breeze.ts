// Shapes for wind.open-window-fresh-breeze: open wooden casement window frame with sunlit sill,
// billowing pleated linen curtain panel with lifting hem, and slanted morning sunlight rays. All WGSL-portable.
import { defineShape } from '../core/define.ts';

/** Open wooden casement window frame, mullion bars, brass curtain rod and sunlit sill ledge. */
export const casementFrame = defineShape({
  name: 'casement-frame',
  about: 'An open casement window frame with glazing mullions, a brass rod across the top and a sunlit sill ledge at the base.',
  params: { glow: 0.6 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  // Outer window casing box and inner open aperture.
  vec2 qOut = abs(uv - vec2(-0.08, 0.04)) - vec2(0.70, 0.80);
  float dOut = length(max(qOut, 0.0)) + min(max(qOut.x, qOut.y), 0.0) - 0.02;

  vec2 qIn = abs(uv - vec2(-0.08, 0.06)) - vec2(0.56, 0.64);
  float dIn = length(max(qIn, 0.0)) + min(max(qIn.x, qIn.y), 0.0);

  // Frame border = outer box minus inner aperture.
  float dBorder = max(dOut, -dIn);

  // Glazing mullion cross inside the window aperture (offset subtly like an open casement sash).
  vec2 qVert = abs(uv - vec2(-0.18, 0.06)) - vec2(0.032, 0.65);
  float dVert = length(max(qVert, 0.0)) + min(max(qVert.x, qVert.y), 0.0);
  vec2 qHorz = abs(uv - vec2(-0.08, 0.14)) - vec2(0.57, 0.030);
  float dHorz = length(max(qHorz, 0.0)) + min(max(qHorz.x, qHorz.y), 0.0);
  float dMullion = min(dVert, dHorz);

  // Protruding wooden window sill ledge at the bottom.
  vec2 qSill = abs(uv - vec2(-0.04, -0.74)) - vec2(0.82, 0.095);
  float dSill = length(max(qSill, 0.0)) + min(max(qSill.x, qSill.y), 0.0) - 0.02;

  // Slender curtain rod across the top with small end finials.
  vec2 qRod = abs(uv - vec2(-0.04, 0.78)) - vec2(0.76, 0.026);
  float dRod = length(max(qRod, 0.0)) + min(max(qRod.x, qRod.y), 0.0);
  float dFinL = length(uv - vec2(-0.82, 0.78)) - 0.052;
  float dFinR = length(uv - vec2(0.74, 0.78)) - 0.052;
  float dRodAll = min(dRod, min(dFinL, dFinR));

  float dWood = min(min(dBorder, dMullion), dSill);
  float dAll = min(dWood, dRodAll);

  // Colouring: c0 (secondary) deep wooden casing, c1 (primary) sunlit top sill bevel & inner frame highlight,
  // c2 (accent) brass curtain rod & soft morning aperture light wash (soft themes only).
  float sillTop = smoothstep(-0.77, -0.66, uv.y) * step(dSill, 0.02);
  float frameHi = smoothstep(-0.20, 0.45, uv.x + uv.y * 0.4) * 0.55;
  float isRod = 1.0 - smoothstep(-0.015, 0.015, dRodAll - dWood);

  vec3 woodCol = mix(c0, c1, clamp(max(sillTop * 0.92, frameHi), 0.0, 1.0));
  vec3 solidCol = mix(woodCol, c2, isRod);

  float solidA = fill(dAll);
  // Morning sky glow inside the open casement aperture: soft luminous sky wash in glow themes,
  // crisp sunlit sky backdrop inside the window panes in flat themes so the open window reads immediately.
  float skyGrad = clamp(0.45 + 0.45 * uv.y - 0.20 * uv.x, 0.0, 1.0);
  float inPane = fillw(dIn, 0.45);
  float skyA = EDGE > 0.2
    ? (1.0 - smoothstep(-0.04, 0.04, dIn)) * 0.30 * p_glow * (0.55 + 0.45 * skyGrad)
    : inPane;
  float haloA = EDGE * 0.20 * halo(max(dAll, 0.0), 0.12) * (1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y))));

  vec3 skyCol = EDGE > 0.2 ? mix(c1, c2, 0.45 + 0.55 * skyGrad) : c2;
  vec3 finalCol = mix(skyCol, inked(solidCol, dAll), clamp(solidA / max(max(solidA, skyA), 0.001), 0.0, 1.0));
  float a = max(solidA, max(skyA, haloA));
  return vec4(finalCol, a);
}`,
});

/** Billowing pleated pale linen curtain hanging from the rod, swelling outward and lifting its hem on each gust. */
export const linenPanel = defineShape({
  name: 'linen-panel',
  about: 'A pleated pale linen curtain panel pinned at the top rod that swells outward and lifts its hem in a smooth rhythmic breeze.',
  params: { swell: 1, gusts: 2, weight: 0.8, folds: 5 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  // Smooth periodic morning breeze wave: 0 resting against sill, 1 full outward swell.
  float phase = (U * p_gusts + PLAY) * 6.2831853;
  float breath = 0.5 - 0.5 * cos(phase);
  // Subtle secondary flutter travelling down the fabric from rod to hem.
  float topY = 0.74;
  float v = clamp((topY - uv.y) / 1.42, 0.0, 1.0);
  float travel = sin(phase - v * 3.1) * 0.5 + 0.5;

  // Volumetric sail-belly curve: pinned at top rod (v=0), rounding outward past the right jamb and lifting at hem.
  float swellAmt = clamp(p_swell, 0.25, 1.85);
  float weightK = clamp((p_weight - 0.15) / 1.45, 0.0, 1.0);
  float bellyProfile = pow(sin(v * 3.14159265 * 0.86), 1.05);
  float hemFlare = pow(v, 1.55) * mix(1.05, 0.30, weightK);
  float push = (0.34 * bellyProfile + 0.28 * hemFlare) * swellAmt * (0.20 + 0.80 * breath);
  float flutter = 0.045 * swellAmt * pow(v, 1.15) * (travel - 0.5);

  // Horizontal bounds: left edge pinned gently near left jamb, right edge billowing in a round sail arc (+x).
  float xLeft = -0.60 + 0.20 * push + flutter * 0.4;
  float xRight = 0.08 + 0.84 * push + flutter;
  xRight = min(xRight, 0.90);
  float widthCur = max(xRight - xLeft, 0.14);
  float nx = clamp((uv.x - xLeft) / widthCur, 0.0, 1.0);

  // Lower hem lifts smoothly off the sill during each swell, moderated by hemWeight, with gentle drapery scallops.
  float lift = (0.38 * swellAmt * mix(1.15, 0.28, weightK)) * breath;
  float pleatPhase = nx * p_folds * 6.2831853 - breath * 0.9 + v * 1.1;
  float pleat = 0.5 + 0.5 * sin(pleatPhase);
  float scallop = (pleat - 0.5) * 0.042 * (0.35 + 0.65 * breath);
  float hemArch = sin(nx * 3.14159265) * 0.06 * swellAmt * breath;
  float hemTilt = nx * (0.18 * swellAmt * breath * mix(1.0, 0.32, weightK));
  float yHem = -0.66 + lift + hemTilt + hemArch + scallop;

  float dx = max(xLeft - uv.x, uv.x - xRight);
  float dy = max(yHem - uv.y, uv.y - topY);
  float dCloth = length(max(vec2(dx, dy), 0.0)) + min(max(dx, dy), 0.0);

  // Soft silky woven-linen lighting: primarily shaped by 3D sail-belly curvature & morning sun from right,
  // with subtle vertical drapery folds (never harsh awning stripes) and a sunlit luminous hem.
  float bellyRound = sin(v * 3.14159265) * sin(nx * 3.14159265);
  float sunGrad = clamp(0.28 + 0.56 * nx + 0.26 * bellyRound * (0.4 + 0.6 * breath) - 0.14 * (1.0 - v), 0.0, 1.0);
  float softFold = mix(0.80, 1.12, smoothstep(0.10, 0.90, pleat));
  float lightVal = clamp(sunGrad * softFold, 0.0, 1.0);
  float hemRim = (1.0 - smoothstep(0.0, 0.14, abs(uv.y - yHem))) * (0.50 + 0.50 * breath);
  float rightRim = (1.0 - smoothstep(0.0, 0.16, abs(uv.x - xRight))) * (0.35 + 0.65 * breath);

  // c2 (secondary) soft cool shadow near left jamb, c1 (primary) main pale linen, c0 (core) sunlit belly & hem.
  vec3 linenCol = mix(c2, c1, smoothstep(0.14, 0.54, lightVal));
  float hiMask = EDGE > 0.2
    ? clamp(smoothstep(0.56, 0.96, lightVal) + max(hemRim * 0.65, rightRim * 0.45), 0.0, 1.0)
    : smoothstep(0.58, 0.72, lightVal + max(hemRim * 0.42, rightRim * 0.30));
  linenCol = mix(linenCol, c0, hiMask);

  float bodyA = fill(dCloth);
  float edgeFade = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));
  float glowA = EDGE * 0.42 * (0.35 + 0.65 * breath) * halo(max(dCloth, 0.0), 0.16) * edgeFade;
  return vec4(inked(linenCol, dCloth), max(bodyA, glowA));
}`,
});

/** Slanted morning sunbeams streaming through the open casement window onto the billowing linen and sill. */
export const morningRays = defineShape({
  name: 'morning-rays',
  about: 'Slanted shafts of pale morning sunlight streaming through the open casement, softly glowing in glow themes and crisp capsule rays in flat themes.',
  params: { width: 0.34, strength: 0.68, gusts: 2 },
  thin: 'width',
  glsl: `float segDistRay(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float breath = 0.5 - 0.5 * cos((U * p_gusts + PLAY) * 6.2831853);
  vec2 r = rot2(-0.42) * (uv - vec2(0.08, 0.04));
  float halfW = max(p_width, 0.001) * (0.76 + 0.24 * breath);

  float env = (1.0 - smoothstep(0.54, 0.95, abs(uv.x))) * (1.0 - smoothstep(0.54, 0.95, abs(uv.y)));
  float spine = 1.0 - clamp(abs(r.x) / max(halfW, 0.001), 0.0, 1.0);

  vec3 col = mix(c0, c2, smoothstep(0.15, 0.65, spine));
  col = mix(col, c1, smoothstep(0.52, 0.95, spine));

  float softMain = smoothstep(halfW * 1.60, 0.0, abs(r.x));
  float softSide = 0.55 * smoothstep(halfW * 0.58, 0.0, abs(r.x - halfW * 1.38));
  float softA = clamp(max(softMain, softSide) * env * p_strength * (0.70 + 0.30 * breath), 0.0, 1.0);

  float rad1 = halfW * 0.25;
  float rad2 = halfW * 0.16;
  float ray1 = segDistRay(r, vec2(-halfW * 0.26, -0.44), vec2(-halfW * 0.26, 0.56)) - rad1;
  float ray2 = segDistRay(r, vec2(halfW * 0.54, -0.32), vec2(halfW * 0.54, 0.48)) - rad2;
  float dFlat = min(ray1, ray2);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float flatA = fillw(dFlat, 0.30) * step(0.08, env) * step(max(0.075, px * 2.4), halfW);

  float a = EDGE > 0.2 ? softA : flatA;
  return vec4(col, a);
}`,
});
