// Custom shapes for tech.board-dust-air-blast:
// 1. airBlastCone: a directional pressurised air jet cone flaring from a straw nozzle along +x,
//    with a curved parabolic blast front, laminar flow channels, moving pressure chevrons,
//    and crisp cel-shaded wind streams on flat/pixel themes.
// 2. boardTraceGlint: etched circuit-board traces and solder via pads that flash boldly into view
//    behind a sweeping diagonal metallic glint wave as dust clears off the board.
import { defineShape } from '../core/define.ts';

/** Pressurised expanding air cone leaving a narrow straw nozzle on the left (-x) toward +x. */
export const airBlastCone = defineShape({
  name: 'tech-air-blast-cone',
  about:
    'A directional pressurised air cone flaring from a narrow nozzle throat along +x with curved blast front, ' +
    'laminar shear filaments and moving pressure chevrons. c0 is the main jet, c1 the hot core spine, c2 the outer apron.',
  params: {
    /** Leading front of the blast along the cone, 0 (nozzle) to 1 (far end). */
    head: 1,
    /** Trailing cutoff clearing out behind the puff, 0 to 1. */
    tail: 0,
    /** Half-width of the narrow nozzle throat in uv units. */
    throat: 0.08,
    /** Overall width multiplier for the cone flare (also used for solid thinning). */
    width: 1,
    /** Animated laminar flow phase (kept small, 0..2, to avoid hash precision loss). */
    flow: 0,
    /** Turbulence / curl wave amplitude along the outer shear edge. */
    swirl: 1,
    /** Strength of the inner hot core jet spine, 0..1.5. */
    core: 0.95,
    /** Soft-theme density boost from hiss strength. */
    strength: 1,
  },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float segLen = p_head - p_tail;
  if (segLen <= 0.015 || p_width <= 0.01) return vec4(0.0);

  float tx = (uv.x + 1.0) * 0.5;
  // Flared cone wall expanding smoothly from straw throat (tx=0) to open fan (tx=1).
  float rBase = mix(p_throat, 0.86, pow(clamp(tx, 0.0, 1.0), 0.88)) * p_width;
  float sgn = uv.y >= 0.0 ? 1.0 : -1.0;
  float wave = p_swirl * 0.06 * tx * sin(tx * 14.0 - p_flow * 9.0 + sgn * 1.3 + SEED * 6.2831853);
  float rEdge = max(0.025, rBase + wave);

  float yn = uv.y / max(rEdge, 0.045);
  float ay = abs(yn);

  // Curved parabolic leading blast front (centre leads, outer shear lips trail slightly)
  // and feathered trailing cutoff so the cone never looks like a blunt box.
  float feather = 0.075 * cos(yn * 9.424778 + SEED * 6.2831853);
  float headX = p_head - 0.14 * min(ay * ay, 1.2) + 0.045 * feather;
  float tailX = p_tail + 0.09 * (1.0 - min(ay * ay, 1.0)) + 0.055 * feather;

  float dy = abs(uv.y) - rEdge;
  float dxFront = (tx - headX) * 1.45;
  float dxBack = (tailX - tx) * 1.55;
  float dx = max(dxFront, dxBack);
  vec2 q = max(vec2(dy, dx), 0.0);
  float d = length(q) + min(max(dy, dx), 0.0);

  // Laminar flow streaks & high-speed pressure chevrons inside the jet.
  float streakWave = cos(yn * 10.99557 + sin(tx * 8.0 - p_flow * 10.0) * p_swirl * 0.65);
  float streak = 0.5 + 0.5 * streakWave;
  float turb = fbm(vec2(tx * 3.4 - p_flow * 2.4 + fract(SEED) * 5.0, yn * 2.4 + 1.7));
  float chev = 0.5 + 0.5 * cos((tx - ay * 0.22) * 24.0 - p_flow * 17.0);
  float chevCrest = smoothstep(0.6, 0.94, chev) * (1.0 - ay * 0.55);

  // Three-role colour stratification: c2 outer shear apron, c0 laminar mid-jet, c1 hot nozzle spine & crests.
  float outerMix = smoothstep(0.26, 0.88, ay * 0.85 + tx * 0.34);
  vec3 col = mix(c0, c2, outerMix);
  float coreMask = (1.0 - smoothstep(0.06, 0.5, ay)) * (1.0 - tx * 0.45) + chevCrest * 0.42;

  if (EDGE < 0.2) {
    // Flat/pixel themes: carve crisp laminar wind channels in the wide rear of the cone so it reads as
    // rushing pressurised air streams rather than a heavy solid wedge.
    if (rEdge < 0.85 * px) return vec4(0.0);
    // Two slender flow gaps open up downstream (tx > 0.25) between the central jet spine and outer shear lips.
    float gapCenter = abs(ay - 0.52);
    float gapOpen = smoothstep(0.22, 0.72, tx) * (0.095 + 0.055 * (1.0 - chevCrest));
    float dChannel = gapOpen - gapCenter * rEdge;
    float dFlat = max(d, dChannel);
    float body = fill(dFlat);
    vec3 flatCol = mix(c0, c2, step(0.56, ay * 0.85 + tx * 0.26));
    flatCol = mix(flatCol, c1, step(0.45, coreMask * p_core));
    float inkD = dFlat * max(1.0, 0.14 / max(rEdge, 0.04));
    return vec4(inked(flatCol, inkD), body);
  }

  // Soft themes: glowing volumetric air jet with laminar filaments and soft outer halo.
  col = mix(col, c1, clamp(coreMask * p_core, 0.0, 1.0));
  float bodyFill = fill(d);
  float edgeFade = (1.0 - smoothstep(0.18, 1.05, ay));
  float tailFade = smoothstep(tailX, tailX + min(0.22, segLen * 0.55), tx);
  float headFade = smoothstep(headX, headX - min(0.14, segLen * 0.35), tx);
  float filament = 0.52 + 0.48 * streak * (0.62 + 0.38 * turb);
  float innerA = bodyFill * edgeFade * tailFade * headFade * filament * clamp(0.68 + 0.34 * p_strength, 0.4, 1.25);
  float outerGlow = EDGE * 0.42 * halo(max(d, 0.0), 0.14) * tailFade * headFade;
  float a = clamp(max(innerA, outerGlow), 0.0, 1.0);
  return vec4(col, a);
}`,
});

/** Sweeping specular glint over etched PCB circuit traces and solder vias on the cleared board path. */
export const boardTraceGlint = defineShape({
  name: 'tech-board-trace-glint',
  about:
    'Three bold etched circuit-board traces with 45-degree doglegs and round solder via pads that flash into view ' +
    'behind a sweeping diagonal specular sheen. c0 is the copper trace body, c1 the specular crest, c2 the rim glow.',
  params: {
    /** Progress of the sweeping glint wave across the quad, -0.35 to 1.35. */
    sweep: 0.5,
    /** Half-width of the active glint reveal window along x. */
    band: 0.36,
    /** Trace line half-thickness in uv units. */
    width: 0.075,
    /** Pad radius in uv units. */
    pad: 0.145,
  },
  thin: 'width',
  glsl: `float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  if (p_width <= 0.002) return vec4(0.0);

  // Three bold PCB traces with iconic 45-degree bends, framed with margin inside -1..1 so halos never clip.
  float dC = min(
    segDist(uv, vec2(-0.74, -0.02), vec2(-0.14, -0.02)),
    min(
      segDist(uv, vec2(-0.14, -0.02), vec2(0.04, 0.14)),
      segDist(uv, vec2(0.04, 0.14), vec2(0.70, 0.14))
    )
  );
  float dU = min(
    segDist(uv, vec2(-0.62, 0.34), vec2(-0.14, 0.34)),
    min(
      segDist(uv, vec2(-0.14, 0.34), vec2(0.08, 0.56)),
      segDist(uv, vec2(0.08, 0.56), vec2(0.64, 0.56))
    )
  );
  float dL = min(
    segDist(uv, vec2(-0.58, -0.34), vec2(-0.04, -0.34)),
    min(
      segDist(uv, vec2(-0.04, -0.34), vec2(0.18, -0.56)),
      segDist(uv, vec2(0.18, -0.56), vec2(0.62, -0.56))
    )
  );
  float dLines = min(dC, min(dU, dL));

  // Round solder via pads (crisp copper rings with hollow drill centres).
  float dPad1 = abs(length(uv - vec2(-0.74, -0.02)) - p_pad * 0.72);
  float dPad2 = abs(length(uv - vec2(0.70, 0.14)) - p_pad * 0.78);
  float dPad3 = abs(length(uv - vec2(0.64, 0.56)) - p_pad * 0.7);
  float dPad4 = abs(length(uv - vec2(0.62, -0.56)) - p_pad * 0.7);
  float dPad5 = abs(length(uv - vec2(-0.14, 0.34)) - p_pad * 0.6);
  float dPad6 = abs(length(uv - vec2(-0.04, -0.34)) - p_pad * 0.6);
  float dPads = min(min(dPad1, dPad2), min(min(dPad3, dPad4), min(dPad5, dPad6)));

  float dRaw = min(dLines, dPads);

  // Diagonal metallic specular sheen sweeping left-to-right across the cleared board path.
  float tx = (uv.x + 1.0) * 0.5;
  float diag = tx - uv.y * 0.18;
  float distWave = abs(diag - p_sweep);
  float win = smoothstep(p_band, p_band * 0.1, distWave);
  if (win <= 0.01) return vec4(0.0);

  float crest = smoothstep(p_band * 0.44, 0.0, distWave);
  float w = p_width * (0.28 + 0.72 * win);
  float d = dRaw - w;

  if (EDGE < 0.2) {
    // Flat/pixel: solid bold traces swelling in and zipping away cleanly with no alpha dither.
    if (w < 0.72 * px) return vec4(0.0);
    float a = fillw(d, max(w * 2.2, 0.1));
    vec3 col = mix(c2, c0, step(0.24, win));
    col = mix(col, c1, step(0.64, crest));
    float inkD = d * max(1.0, 0.12 / max(w, 0.03));
    return vec4(inked(col, inkD), a);
  }

  // Soft themes: razor-sharp metallic copper traces with a tight sheen halo and crisp diagonal glint flash.
  float wSoft = w * 0.74;
  float dSoft = dRaw - wSoft;
  float coreLine = fillw(dSoft, 0.045);
  float glowLine = EDGE * 0.52 * halo(max(dSoft, 0.0), wSoft * 1.45 + 0.022) * win;
  // Crisp diagonal specular glint flash sweeping cleanly across the copper traces, faded softly before quad edges.
  float edgeMask = (1.0 - smoothstep(0.72, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.62, 0.96, abs(uv.y)));
  float sheenBar = EDGE * 0.26 * pow(crest, 4.2) * edgeMask;
  float a = clamp(max(max(coreLine * win, glowLine), sheenBar), 0.0, 1.0);
  vec3 col = mix(c2, c0, smoothstep(0.12, 0.5, win));
  col = mix(col, c1, crest * 0.85);
  return vec4(col, a);
}`,
});
