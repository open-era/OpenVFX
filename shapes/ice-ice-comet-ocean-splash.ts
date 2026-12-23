// Shapes for ice.ice-comet-ocean-splash: a craggy rough ice comet with a blazing atmospheric-entry leading face,
// a towering scalloped crown of ocean spray erupting on impact, and an expanding concentric sea shockwave ring.
// All three stay strictly inside their quads, scale ink outlines cleanly for flat themes, and convert to valid WGSL.
import { defineShape } from '../core/define.ts';

/**
 * Rough craggy ice ball plunging through high air along local +x: faceted frozen boulder body with a blazing
 * bow-shock glow along its leading (+x) face where atmospheric friction strips frost from it.
 * c0 = primary crystalline ice body, c1 = secondary shaded craggy rear facets, c2 = accent blazing entry bow shock.
 */
export const iceCometBall = defineShape({
  name: 'ice-comet-ball',
  about: 'A rough faceted ice comet with a blazing atmospheric-entry bow shock glowing along its leading face.',
  thin: '',
  params: {
    glow: 1,
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float u = clamp(U, 0.0, 1.0);
  // Crisp entry fade-in and immediate plunge-under cutoff at impact (u = 1).
  float rise = smoothstep(0.0, 0.1, u);
  float plunge = (1.0 - smoothstep(0.9, 1.0, u));
  float env = rise * plunge;

  float scl = p_solid > 0.5 ? (0.28 + 0.72 * env) : 1.0;
  vec2 p = uv / max(scl, 0.05);

  // Rough craggy ice-comet boulder silhouette using angular multi-frequency facet ridges.
  float ang = atan(p.y, p.x);
  float r = length(p);
  float crag = 0.45 + 0.038 * cos(ang * 4.0 + 0.4) + 0.035 * sin(ang * 5.0 - 0.8) + 0.022 * cos(ang * 7.0 + 1.3);
  float dIce = r - crag;

  // Blazing bow-shock crescent hugging the leading (+x) entry face of the plunging comet.
  float g = clamp(p_glow, 0.35, 1.9);
  float leadDir = smoothstep(-0.15, 0.72, p.x / max(r, 0.05));
  float bowR = crag + 0.1 + 0.06 * g;
  float dBow = abs(r - (crag + 0.04)) - (0.075 + 0.045 * g);
  // Subtle crystal fracture planes across the rough ice core.
  float facet = 0.5 + 0.5 * cos((p.x * 8.0 + p.y * 5.0) + sin(p.y * 9.0));

  if (p_solid > 0.5) {
    float cut = step(0.16, env);
    float mIce = fill(dIce) * cut;
    float mBow = fill(dBow) * step(0.35, leadDir) * cut;
    float mAll = clamp(max(mIce, mBow), 0.0, 1.0);

    vec3 col = mix(c1, c0, step(-0.08, p.x + 0.12 * facet));
    col = mix(col, c2, clamp(max(mBow, step(0.65, leadDir) * smoothstep(crag * 0.55, crag, r) * mIce), 0.0, 1.0));
    float inkD = min(dIce, dBow) * 1.25;
    return vec4(inked(col, inkD), mAll);
  }

  float quadSafe = (1.0 - smoothstep(0.72, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.72, 0.98, abs(uv.y)));
  float aIce = (1.0 - smoothstep(-0.025, 0.055, dIce));
  float aBow = (1.0 - smoothstep(-0.02, 0.14, dBow)) * leadDir * (0.68 + 0.28 * g);
  float halo = exp(-pow(max(r - crag, 0.0) / max(0.18 + 0.1 * g, 0.1), 2.0)) * (0.38 + 0.38 * leadDir) * (0.55 + 0.3 * g);

  vec3 col = mix(c1, c0, clamp(0.45 + 0.55 * leadDir + 0.18 * facet, 0.0, 1.0));
  col = mix(col, c2, clamp(aBow * 0.95 + halo * 0.72, 0.0, 1.0));
  float a = clamp((max(aIce * 0.96, aBow) + halo * 0.52) * env * quadSafe, 0.0, 0.98);
  return vec4(col, a);
}`,
});

/**
 * Towering scalloped crown of ocean spray erupting upward from the sea on impact: rises swiftly into flared
 * lacy water spikes crowned with white foam, pauses briefly at peak, then collapses cleanly back into the sea.
 * c0 = primary surging translucent water sheet, c1 = secondary deep sea base shadow, c2 = accent foaming crown rim.
 */
export const oceanSplashCrown = defineShape({
  name: 'ocean-splash-crown',
  about: 'A flared scalloped crown of ocean spray rising from sea impact and collapsing back into the water.',
  thin: '',
  params: {
    glow: 1,
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float u = clamp(U, 0.0, 1.0);
  // Rapid erupting climb (0..0.28), brief dramatic hang (0.28..0.52), graceful collapse into sea (0.52..0.94).
  float rise = smoothstep(0.0, 0.24, u);
  float fall = (1.0 - smoothstep(0.44, 0.94, u));
  float hEnv = pow(max(0.0, rise * fall), 0.72);
  float clear = (1.0 - smoothstep(0.76, 0.95, u));

  // Crown base rests near uv.y = -0.64; liquid splash spires climb upward and flare outward into an organic water chalice.
  float yFromBase = (uv.y + 0.64) / max(0.2 + 0.94 * hEnv, 0.05);
  // Smooth curved trumpet flare: narrow crater throat curving gracefully outward as spray rises.
  float yClamped = clamp(yFromBase, 0.0, 1.3);
  float halfW = (0.3 + 0.44 * pow(yClamped, 1.15)) * (0.55 + 0.45 * rise);
  float xNorm = uv.x / max(halfW, 0.08);

  // Organic irregular liquid splash plumes (varied height & width, smooth rounded crests — not rigid sawtooth zigzags).
  float plumeA = cos(xNorm * 9.424778) * 0.14;
  float plumeB = cos(xNorm * 15.70796 + 0.85) * 0.095;
  float edgeLift = 0.08 * xNorm * xNorm;
  float rimHeight = 0.8 + edgeLift + (plumeA + plumeB) * smoothstep(0.05, 0.72, yFromBase);
  float topEdge = yFromBase - rimHeight;
  // Gently curved oval bottom base so the splash crown sits seamlessly inside the circular sea shockwave ring.
  float botEdge = -0.05 - 0.11 * clamp(1.0 - xNorm * xNorm * 1.25, 0.0, 1.0) - yFromBase;
  float sideEdge = abs(uv.x) - halfW;
  // Concave translucent hollow in the middle of the water chalice + vertical sheet-curtain streaks.
  float hollow = (1.0 - smoothstep(0.06, 0.62, abs(xNorm))) * smoothstep(0.16, 0.78, yFromBase);
  float curtain = 0.5 + 0.5 * cos(xNorm * 18.0);
  float dCrown = max(max(topEdge, botEdge), sideEdge);

  // Frothy white-blue foam lace crowning the curling upper splash rim.
  float foamTip = smoothstep(-0.28, -0.02, topEdge) * (1.0 - smoothstep(-0.03, 0.06, topEdge));

  if (p_solid > 0.5) {
    float cut = step(0.18, clear) * step(0.16, hEnv);
    float mCrown = fill(dCrown) * cut;
    float mFoam = step(0.32, foamTip) * mCrown;
    float mBase = step(yFromBase, 0.24) * mCrown;
    vec3 col = mix(c0, c1, clamp(max(mBase, step(0.45, hollow) * 0.65), 0.0, 1.0));
    col = mix(col, c2, mFoam);
    float inkD = dCrown * 1.25;
    return vec4(inked(col, inkD), mCrown);
  }

  float quadSafe = (1.0 - smoothstep(0.74, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.74, 0.98, abs(uv.y)));
  float aCrown = (1.0 - smoothstep(-0.03, 0.09, dCrown)) * (0.94 - 0.34 * hollow) * (0.86 + 0.14 * curtain);
  float aFoam = foamTip * (0.78 + 0.25 * clamp(p_glow, 0.4, 1.8));
  vec3 col = mix(c1, c0, clamp(smoothstep(0.04, 0.68, yFromBase) * (1.0 - 0.36 * hollow), 0.0, 1.0));
  col = mix(col, c2, clamp(aFoam * 0.96, 0.0, 1.0));
  float a = clamp((aCrown * 0.9 + aFoam * 0.36) * clear * quadSafe, 0.0, 0.96);
  return vec4(col, a);
}`,
});

/**
 * Expanding dark-sea impact wave ring: concentric surging ocean crest spreading outward across the water surface
 * from the point where the ice comet strikes.
 * c0 = secondary deep ocean trough, c1 = primary surging wave wall, c2 = accent foaming outer wave crest.
 */
export const oceanImpactRing = defineShape({
  name: 'ocean-impact-ring',
  about: 'Concentric ocean impact wave rings expanding outward across the sea from a comet strike.',
  thin: '',
  params: {
    glow: 1,
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float u = clamp(U, 0.0, 1.0);
  float clear = (1.0 - smoothstep(0.74, 0.96, u));
  float expU = 1.0 - pow(1.0 - u, 2.2);

  float r = length(uv);
  float r1 = 0.2 + 0.62 * expU;
  float r2 = 0.1 + 0.44 * expU;
  float w1 = (p_solid > 0.5 ? 0.16 : 0.15) * (1.0 - 0.55 * u);
  float w2 = (p_solid > 0.5 ? 0.11 : 0.1) * (1.0 - 0.55 * u);
  float d1 = abs(r - r1) - w1 * 0.5;
  float d2 = abs(r - r2) - w2 * 0.5;
  float dMin = min(d1, d2);

  if (p_solid > 0.5) {
    float cut = step(0.18, clear) * step(0.065, w1);
    float m1 = fill(d1) * cut;
    float m2 = fill(d2) * cut;
    float mAll = clamp(max(m1, m2), 0.0, 1.0);
    float mCrest = fill(abs(r - (r1 + w1 * 0.15)) - w1 * 0.28) * m1;
    vec3 col = mix(c0, c1, m1);
    col = mix(col, c2, clamp(max(mCrest, m2 * 0.72), 0.0, 1.0));
    float inkD = dMin * max(1.0, 0.14 / max(w1 * 0.5, 0.01));
    return vec4(inked(col, inkD), mAll);
  }

  float quadSafe = (1.0 - smoothstep(0.72, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.72, 0.98, abs(uv.y)));
  float a1 = (1.0 - smoothstep(-0.02, 0.1, d1)) * (1.0 - 0.45 * u);
  float a2 = (1.0 - smoothstep(-0.02, 0.09, d2)) * 0.72 * (1.0 - 0.55 * u);
  float a = clamp(max(a1, a2) * clear * quadSafe, 0.0, 0.92);
  vec3 col = mix(c0, c1, clamp(a1, 0.0, 1.0));
  col = mix(col, c2, clamp((1.0 - smoothstep(-0.01, 0.06, abs(r - r1))) * (0.65 + 0.25 * clamp(p_glow, 0.4, 1.8)) + a2 * 0.5, 0.0, 1.0));
  return vec4(col, a);
}`,
});
