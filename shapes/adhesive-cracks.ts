// Drying adhesive bead around a limpet shell: a ground-plane annulus that spreads, glosses over while wet,
// then splits into radial plates with fork cracks, lifted lips and a crumbly end.
import { defineShape } from '../core/define.ts';

export const adhesiveBead = defineShape({
  name: 'adhesive-bead',
  about: 'A wet-to-dry ring of glue on the floor that cracks into radial plates around a hollow centre.',
  params: {
    inner: 0.414,
    outer: 0.754,
    count: 7,
    grow: 0,
    fork: 0,
    open: 0,
    gap: 1,
    wander: 0.6,
    dry: 0,
    crumb: 0,
    lift: 1,
    lobe: 0.8,
    wet: 1,
    mode: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float TAU = 6.28318530718;
  float r = length(uv);
  float a = atan(uv.y, uv.x) / TAU + 0.5;
  float ph = PLAY;
  float n = max(1.0, floor(p_count + 0.5));
  // Organic rim: lobed outer edge, the inner edge hugs the shell base.
  float wav = 0.55 * sin(a * TAU * 3.0 + ph * TAU)
            + 0.32 * sin(a * TAU * 5.0 - ph * 4.1 + 1.6)
            + 0.16 * sin(a * TAU * 8.0 + ph * 9.0 + 0.4);
  float outR = p_outer * (1.0 + p_lobe * 0.055 * wav);
  float inR = p_inner * (1.0 + p_lobe * 0.010 * sin(a * TAU * 4.0 + ph * 3.0));
  float band = max(outR - inR, 1e-4);
  float t = clamp((r - inR) / band, 0.0, 1.0);

  // Main radial cracks: one per plate seam, meandering along the radius.
  float s = a * n + ph * 7.0;
  float k = floor(s + 0.5);
  float g = s - k;
  float hk = fract(sin(mod(k, n) * 137.31 + ph * 71.7) * 43758.5453);
  float wob1 = p_wander * (0.60 * sin(r * 8.5 + hk * TAU + ph * 5.0) + 0.40 * sin(r * 16.0 + hk * 3.1 + ph * 11.0));
  float dMain = abs(g + wob1 * 0.16) * (TAU / n) * r;
  float front = mix(inR, outR * 1.08, clamp(p_grow, 0.0, 1.0));
  float wMain = p_open * p_gap * 0.060 * (0.42 + 0.9 * hk) * mix(0.55, 1.0, smoothstep(inR, inR + band, r));
  wMain *= 1.0 + 0.35 * p_open * smoothstep(0.55, 1.0, t);
  float cMain = max(dMain - wMain, r - front) + (1.0 - smoothstep(0.0, 0.004, p_open)) * 0.8;

  // Shorter fork cracks branching toward the outer rim between the main seams.
  float s2 = s + 0.5;
  float k2 = floor(s2 + 0.5);
  float g2 = s2 - k2;
  float h2 = fract(sin(mod(k2, n) * 91.7 + ph * 47.3 + 3.3) * 43758.5453);
  float wob2 = p_wander * (0.70 * sin(r * 11.0 + h2 * TAU + 2.0) + 0.45 * sin(r * 19.0 + h2 * 4.0 + 1.0));
  float dFork = abs(g2 + wob2 * 0.17) * (TAU / n) * r;
  float fStart = inR + band * (0.24 + 0.34 * h2);
  float fFront = mix(fStart, outR * 1.04, clamp(p_fork, 0.0, 1.0));
  float wFork = p_open * p_gap * 0.042 * (0.5 + 0.7 * h2);
  float cFork = max(max(dFork - wFork, r - fFront), fStart - r) + (1.0 - smoothstep(0.0, 0.01, p_fork)) * 0.3;

  float crackS = min(cMain, cFork);

  // Body annulus and crumble holes that eat the dried plates away at the end.
  float bodyS = max(r - outR, inR - r);
  vec2 pq = uv * 8.5 + vec2(ph * 13.0, ph * 7.0);
  float cn = 0.62 * vnoise(pq) + 0.38 * vnoise(pq * 2.6 + vec2(3.1, 1.7));
  float hole = p_crumb * 1.42 - 0.16 - cn;
  float d = max(max(bodyS, -crackS), hole * 0.22);

  // Wet gloss ribbon hugging the rounded ridge of the squeezed bead; it fades as the glue sets.
  if (p_mode > 0.5) {
    float wet = clamp(p_wet, 0.0, 1.0);
    float arc1 = 0.55 + 0.45 * sin(a * TAU * 2.0 + ph * TAU + 0.8);
    float dArc = abs(t - 0.36) * band - (0.042 + 0.028 * arc1) * wet;
    dArc = max(dArc, (0.52 - arc1) * 0.22);
    float arc2 = 0.5 + 0.5 * sin(a * TAU * 3.0 - ph * 9.0 + 2.4);
    float dRim = abs(t - 0.78) * band - 0.014 * wet;
    dRim = max(dRim, (0.5 - arc2) * 0.22);
    float dS = max(min(dArc, dRim), d);
    dS += (1.0 - smoothstep(0.0, 0.02, wet)) * 0.2;
    vec3 sc = mix(c1, c0, 0.55 + 0.45 * smoothstep(0.0, 0.08, -dS));
    return vec4(sc, fillw(dS, 0.25));
  }

  // Rounded bead: main colour body, secondary on the inner slope, outer foot and crack seams, accent on the lit crest ridge.
  float innerSlope = 1.0 - smoothstep(0.24, 0.52, t);
  float outerFoot = smoothstep(0.76, 0.96, t);
  float crest = smoothstep(0.34, 0.44, t) * (1.0 - smoothstep(0.58, 0.72, t));
  vec3 col = mix(c0, c1, clamp(innerSlope * 0.92 + outerFoot * 0.45, 0.0, 0.95));
  col = mix(col, c2, crest * (0.55 + 0.35 * p_dry));
  col *= 0.86 + 0.28 * hk;
  float crust = smoothstep(0.60, 0.98, t) * p_dry;
  col = mix(col, c2, 0.45 * crust);
  float sheen = exp(-pow(abs((t - 0.38) / 0.16), 2.0)) * (0.55 + 0.45 * sin(a * TAU * 2.0 + ph * 8.0));
  col = mix(col, c2, 0.18 * sheen * (1.0 - p_dry));
  float nearCrack = (1.0 - smoothstep(0.0, 0.075, crackS));
  float lip = (1.0 - smoothstep(0.0, 0.036, crackS)) * clamp(p_open, 0.0, 1.0);
  col = mix(col, c1, 0.58 * nearCrack);
  col = mix(col, c2, clamp(lip * (0.45 + 0.45 * p_lift), 0.0, 0.95));
  return vec4(inked(col, d), fill(d));
}`,
});
