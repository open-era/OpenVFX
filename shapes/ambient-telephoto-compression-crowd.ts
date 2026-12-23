// Telephoto Compression Crowd shapes:
// - telephotoHaze: distant avenue streetlamp bokeh discs and pale telephoto air wash behind the crowd.
// - crowdRow: one cut-out depth plane of commuters in coats and domed umbrellas, compressed by a long lens.
import { defineShape } from '../core/define.ts';

const HAZE_GLSL = `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float bokehScale = clamp(p_bokeh, 0.2, 2.0);
  float wash = clamp(p_wash, 0.1, 1.2);
  float asp = max(ASPECT, 0.5);
  vec2 p = vec2(uv.x * asp, uv.y);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Soft elliptical avenue glow mask so the backdrop never shows hard rectangular quad borders.
  float mask = 1.0 - smoothstep(0.55, 0.96, length(uv * vec2(1.0, 1.12)));

  // Five round distant streetlamp bokeh circles in isotropic space along the upper avenue horizon.
  float dBokeh = 10.0;
  float lampTint = 0.0;
  float pulseAll = 0.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float h = hash21(vec2(fi + 3.0, floor(p_phase * 97.0)));
    float lx = (-0.64 + fi * 0.32 + (h - 0.5) * 0.08) * asp;
    float ly = 0.22 + 0.22 * sin(fi * 1.9 + p_phase * TURN) + 0.04 * sin(TURN * U + fi * 1.3) * p_sway;
    float lr = (0.14 + 0.08 * h) * (0.65 + 0.35 * bokehScale);
    float d = length(p - vec2(lx, ly)) - lr;
    if (d < dBokeh) {
      dBokeh = d;
      lampTint = fract(fi * 0.618 + h);
      pulseAll = 0.86 + 0.14 * sin(TURN * U + fi * 1.7);
    }
  }

  // --- Soft themes: pale atmospheric avenue wash + dreamy round lens bokeh orbs ---
  float orbSoft = (1.0 - smoothstep(-0.06, 0.09, dBokeh)) * pulseAll;
  float orbHalo = halo(max(dBokeh, 0.0), 0.22 * bokehScale) * 0.44 * mask;
  float bgWash = mask * (0.24 + 0.22 * wash) * (0.65 + 0.35 * smoothstep(-0.6, 0.5, uv.y));
  float softA = clamp(max(bgWash, max(orbSoft * 0.72, orbHalo)) * mask, 0.0, 0.88);
  vec3 lampCol = mix(c1, c2, step(0.45, lampTint));
  vec3 softRgb = mix(c0, lampCol, clamp(orbSoft * 0.82 + orbHalo * 0.55, 0.0, 1.0));

  // --- Flat themes (toon / pixel): crisp solid round bokeh circles (zero stray bars or alpha ghosts) ---
  float on = step(1.8 * px, 0.12 * bokehScale);
  float flatOrbs = fill(dBokeh) * on;
  vec3 orbCol = inked(mix(c0, mix(c1, c2, step(0.45, lampTint)), 0.72), dBokeh);

  return mix(vec4(softRgb, softA), vec4(orbCol, flatOrbs), S);
}
`;

/** Distant avenue bokeh lamps and soft atmospheric wash behind the telephoto crowd. */
export const telephotoHaze = defineShape({
  name: 'telephoto-haze',
  about:
    'Distant telephoto avenue streetlamp bokeh and atmospheric wash: c0 pale haze, c1 warm lamp orbs, c2 accent bokeh.',
  params: {
    bokeh: 1,
    wash: 0.65,
    sway: 1,
    solid: 0,
    phase: 0,
  },
  glsl: HAZE_GLSL,
});

const ROW_GLSL = `
float crowdBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float count = clamp(floor(p_density + 0.5), 3.0, 10.0);
  float umbShare = clamp(p_umbrellas, 0.0, 1.0);
  float depthFade = clamp(p_depth, 0.0, 1.0);
  float swayAmt = p_sway;
  float asp = max(ASPECT, 0.5);
  vec2 p = vec2(uv.x * asp, uv.y);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Isotropic horizontal span [-0.86 * asp, 0.86 * asp] holds 'count' overlapping cut-out commuter cards.
  float span = 1.72 * asp;
  float stepX = span / count;
  float baseCell = floor((p.x + span * 0.5) / stepX);

  float dCoatAll = 10.0;
  float dUmbAll = 10.0;
  float coatShade = 0.5;
  float umbShade = 0.5;

  // Check current and immediate neighbor slots so overlapping coats & domed umbrellas blend cleanly.
  for (int k = -1; k <= 1; k++) {
    float idx = baseCell + float(k);
    if (idx >= 0.0 && idx < count) {
      float h1 = hash21(vec2(idx + 5.0, floor(p_seed * 97.0)));
      float h2 = hash21(vec2(idx + 23.0, floor(p_seed * 61.0)));
      float h3 = hash21(vec2(idx + 41.0, floor(p_seed * 83.0)));

      float cx = -span * 0.5 + (idx + 0.5) * stepX + (h1 - 0.5) * stepX * 0.28;
      float figS = (0.86 + 0.22 * h2);
      float bob = 0.032 * swayAmt * sin(TURN * U + h3 * TURN);
      float lean = 0.025 * swayAmt * cos(TURN * U + h1 * TURN);

      // Natural human coat silhouette resting cleanly on baseline y = -0.82.
      float coatW = min(stepX * 0.42, 0.24) * figS;
      float coatH = 0.46 * figS;
      vec2 coatPos = vec2(cx + lean, -0.82 + coatH + bob * 0.5);
      vec2 cp = p - coatPos;
      float shoulder = mix(1.08, 0.76, clamp((cp.y / max(coatH, 0.05)) * 0.5 + 0.5, 0.0, 1.0));
      float dCoat = crowdBox(vec2(cp.x / shoulder, cp.y), vec2(coatW, coatH), coatW * 0.42);

      // Perfectly round commuter head perched cleanly above the coat shoulders.
      float headR = coatW * 0.52;
      vec2 headPos = vec2(cx + lean * 1.35, coatPos.y + coatH + headR * 0.78);
      float dHead = length(p - headPos) - headR;
      float dFig = min(dCoat, dHead);

      if (dFig < dCoatAll) {
        dCoatAll = dFig;
        coatShade = h2;
      }

      // Classic semi-circular domed commuter umbrella with crisp top finial over the head.
      if (h3 < umbShare) {
        float umbR = min(stepX * 0.66, 0.40) * (0.86 + 0.20 * h1);
        vec2 umbC = vec2(cx + lean * 1.7, headPos.y + headR * 0.82 + bob * 0.65);
        vec2 up = p - umbC;
        // True round umbrella dome (flat rim at y = 0, gently arched canopy above).
        float dDome = max(length(up * vec2(0.84, 1.18)) - umbR * 0.86, -up.y);
        // Tiny umbrella tip finial on the crown.
        float dTip = crowdBox(up - vec2(0.0, umbR * 0.74), vec2(0.018, 0.045), 0.012);
        float dUmb = min(dDome, dTip);
        if (dUmb < dUmbAll) {
          dUmbAll = dUmb;
          umbShade = h1;
        }
      }
    }
  }

  // Near row stays razor-crisp via fillw(); deeper rows soften progressively into a pale telephoto wash via depthFade.
  float sharpCoat = fillw(dCoatAll, 0.18);
  float sharpUmb = fillw(dUmbAll, 0.18);
  float blurW = (1.0 - S) * EDGE * depthFade * 0.075;
  float softCoat = 1.0 - smoothstep(-blurW - 0.014, blurW + 0.022, dCoatAll);
  float softUmb = 1.0 - smoothstep(-blurW - 0.014, blurW + 0.022, dUmbAll);
  float blurMix = (1.0 - S) * smoothstep(0.05, 0.25, depthFade);
  float coatCov = mix(sharpCoat, softCoat, blurMix);
  float umbCov = mix(sharpUmb, softUmb, blurMix);

  // Clean fade at outer left/right borders and hard baseline trim along the curb.
  float trim = smoothstep(-0.96, -0.84, uv.x) * (1.0 - smoothstep(0.84, 0.96, uv.x)) * step(-0.84, uv.y);
  coatCov *= trim;
  umbCov *= trim;

  float cov = max(coatCov, umbCov);
  float on = step(mix(1e-4, 1.4 * px, S), 0.16);
  cov *= on;

  // Palette: coats in c0 (washed toward c2 with depthFade), umbrellas in c1 (accent) with subtle highlight rim.
  vec3 coatCol = mix(c0, c2, clamp(0.10 + 0.26 * coatShade + depthFade * 0.46, 0.0, 0.86));
  vec3 umbCol = mix(c1, c2, clamp(0.12 + 0.24 * umbShade + depthFade * 0.38, 0.0, 0.84));
  float dUnion = min(dCoatAll, dUmbAll);

  vec3 coatFinal = inked(coatCol, dCoatAll);
  vec3 umbFinal = inked(umbCol, dUmbAll);
  vec3 rgb = mix(coatFinal, umbFinal, clamp(umbCov / max(cov, 1e-4), 0.0, 1.0));
  rgb = mix(rgb, inked(rgb, dUnion), 0.35 * S);

  float alphaOut = cov * mix(1.0 - 0.38 * depthFade, 1.0, S);
  return vec4(rgb, alphaOut);
}
`;

/** One stacked telephoto depth plane of commuter cut-outs in coats and domed umbrellas. */
export const crowdRow = defineShape({
  name: 'crowd-row',
  about:
    'A compressed telephoto row of commuter silhouettes in coats (c0) and domed umbrellas (c1), softened toward c2 with depth.',
  params: {
    density: 5,
    umbrellas: 0.55,
    depth: 0,
    sway: 1,
    solid: 0,
    seed: 0.2,
  },
  glsl: ROW_GLSL,
});
