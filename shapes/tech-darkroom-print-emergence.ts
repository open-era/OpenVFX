// Shapes for Darkroom Print Emergence: the hanging ruby safelight fixture,
// the softening wall-reaching safelight beam cone, and the developer tray with emerging print sheet.
import { defineShape } from '../core/define.ts';

/**
 * A hanging darkroom safelight lamp: hooded shade on top, domed glowing ruby lens below,
 * and a softly breathing inner filament.
 * c0 is the glowing ruby glass dome, c1 the hot filament core, c2 the metal shade hood.
 */
export const safelightLamp = defineShape({
  name: 'safelight-lamp',
  about: 'A hanging darkroom safelight fixture with metal hood, glowing glass dome and breathing filament.',
  params: {
    breath: 0.5,
    depth: 1,
    width: 0.72,
  },
  glsl: `float lampBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  if (p_width <= 0.02) return vec4(0.0);

  vec2 p = uv / max(p_width, 0.02);
  float edgeMargin = (1.0 - smoothstep(0.84, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.84, 1.0, abs(uv.y)));
  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);

  // Metal suspension cord and hooded upper cap.
  float dCord = lampBox(p - vec2(0.0, 0.72), vec2(0.075, 0.32), 0.03);
  float dHood = lampBox(p - vec2(0.0, 0.24), vec2(0.56, 0.24), 0.14);
  float dShade = min(dCord, dHood);

  // Glowing domed ruby filter lens underneath the hood.
  float dDome = length(vec2(p.x, (p.y + 0.06) * 1.12)) - 0.45;
  dDome = max(dDome, p.y - 0.12);

  float domeFill = fill(dDome);
  float shadeFill = fill(dShade);

  // Breathing inner filament glow inside the ruby dome.
  float pulse = 0.72 + 0.28 * p_breath;
  float filR = 0.18 * (0.85 + 0.2 * p_breath) * clamp(p_depth, 0.5, 1.5);
  float dFil = length(p - vec2(0.0, -0.10)) - filR;
  float filFill = fill(dFil);

  // Warm ruby halo radiating from the glowing lens in soft themes only.
  float haloA = EDGE * (0.52 + 0.30 * p_breath) * clamp(p_depth, 0.4, 1.4) * halo(max(dDome, 0.0), 0.55) * edgeMargin;

  vec3 domeRgb = mix(c0, c1, clamp(filFill * 0.85 + (1.0 - smoothstep(0.0, 0.44, length(p - vec2(0.0, -0.10)))) * 0.36 * pulse, 0.0, 1.0));
  domeRgb = inked(domeRgb, dDome * 1.15);

  float hoodShade = smoothstep(-0.45, 0.45, p.x) * 0.22;
  vec3 shadeRgb = mix(c2, c0, 0.18 + hoodShade * (1.0 - hard * 0.4));
  shadeRgb = inked(shadeRgb, dShade * 1.15);

  // Hood overlaps the upper seam of the glass dome cleanly.
  float solidA = max(domeFill, shadeFill);
  float hoodShare = clamp(shadeFill / max(solidA, 1e-4), 0.0, 1.0);
  vec3 solidRgb = mix(domeRgb, shadeRgb, hoodShare);

  float a = solidA + haloA * (1.0 - solidA);
  vec3 rgb = (solidRgb * solidA + mix(c0, c1, 0.25 * pulse) * haloA * (1.0 - solidA)) / max(a, 1e-4);
  return vec4(rgb, clamp(a * mix(edgeMargin, 1.0, hard), 0.0, 1.0));
}`,
});

/**
 * Downward-flaring safelight cone that illuminates the workbench and softens at its edges toward the walls.
 * Soft themes draw a feathered volumetric glow; flat/pixel themes draw a 100%-solid cel-stepped beam with
 * zero semi-transparent mud or pixel checkerboard dither.
 * c0 is the main ruby beam, c1 the warm throat glow near the bulb, c2 the deep outer wall falloff.
 */
export const safelightCone = defineShape({
  name: 'safelight-cone',
  about: 'A downward safelight cone with breathing flicker waves and soft wall falloff.',
  params: {
    breath: 0.5,
    depth: 1,
    spread: 0.78,
    wavePhase: 0,
    width: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (p_width <= 0.04 || p_depth <= 0.02) return vec4(0.0);

  // s = 0 at the lamp top (uv.y = +0.82), s = 1 at the workbench floor (uv.y = -0.82).
  float s = clamp((0.82 - uv.y) / 1.64, 0.0, 1.0);
  float edgeMargin = (1.0 - smoothstep(0.82, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.84, 1.0, abs(uv.y)));
  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);

  // Trapezoidal light cone widening from the lamp bulb down across the workbench toward the walls.
  float maxSpread = clamp(p_spread, 0.38, 0.84);
  float halfW = mix(0.15, maxSpread, pow(s, 0.78)) * p_width;
  float ax = abs(uv.x);
  float dSide = ax - halfW;
  float dVert = max(uv.y - 0.82, -0.82 - uv.y);
  float d = max(dSide, dVert);

  // Soft breathing flicker ripple running downward through the safelight glow.
  float ripple = 0.86 + 0.14 * sin(s * 7.5 - p_wavePhase * 6.2831853);
  float pulse = (0.76 + 0.24 * p_breath) * ripple;

  // Soft themes: feathered volumetric cone melting smoothly toward the walls.
  float softCone = (1.0 - smoothstep(-halfW * 0.42, halfW * 0.52 + 0.16, dSide)) * smoothstep(0.0, 0.14, s) * (1.0 - smoothstep(0.76, 1.0, s));
  float softA = softCone * clamp(0.54 * p_depth * pulse, 0.0, 0.82) * edgeMargin;

  // Flat/pixel themes: 100% solid cel-shaded stepped spotlight beam (zero checkerboard dither or grey wash).
  float flatBody = fill(d) * step(0.18, p_width);
  float radial = clamp(ax / max(halfW, 0.01), 0.0, 1.0);
  float celInner = step(radial, 0.54 + 0.06 * p_breath);
  float celHot = step(radial, 0.30) * step(s, 0.42 + 0.08 * p_breath);

  vec3 softCol = mix(c0, c2, smoothstep(0.24, 0.94, radial) * 0.76 + s * 0.22);
  softCol = mix(softCol, c1, (1.0 - smoothstep(0.0, 0.58, s)) * (1.0 - smoothstep(0.0, 0.65, radial)) * 0.68 * pulse);

  vec3 flatCol = mix(c2, c0, celInner);
  flatCol = mix(flatCol, c1, celHot * 0.65);
  flatCol = inked(flatCol, d * max(1.0, 0.12 / max(p_width, 0.1)));

  vec3 col = mix(softCol, flatCol, hard);
  float a = mix(softA, flatBody, hard);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/**
 * The darkroom developer tray resting on the workbench, holding a softly emerging photographic print sheet
 * whose tonal bands and liquid meniscus breathe with the safelight.
 * c0 is the tray rim, c1 the wet specular highlight, c2 the emerging print sheet tone.
 */
export const darkroomTray = defineShape({
  name: 'darkroom-tray',
  about: 'A rounded darkroom developer tray on the workbench with a glowing emerging print sheet and liquid sheen.',
  params: {
    breath: 0.5,
    emerge: 0.7,
    width: 1,
  },
  glsl: `float trayBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  if (p_width <= 0.04) return vec4(0.0);

  vec2 p = uv / max(p_width, 0.04);
  float edgeMargin = (1.0 - smoothstep(0.84, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.84, 1.0, abs(uv.y)));
  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);

  // Outer developer tray body and inner liquid basin.
  float dOuter = trayBox(p, vec2(0.78, 0.52), 0.12);
  float dBasin = trayBox(p, vec2(0.65, 0.40), 0.08);
  // Emerging print sheet lying inside the developer bath.
  float dSheet = trayBox(p - vec2(0.0, -0.01), vec2(0.46, 0.28), 0.04);

  float trayFill = fill(dOuter);
  float basinFill = fill(dBasin);
  float sheetFill = fill(dSheet);
  float haloA = EDGE * 0.52 * halo(max(dOuter, 0.0), 0.22) * edgeMargin;

  // Gentle chemical emergence pattern on the submerged print sheet + slow liquid sheen wave.
  float seed = fract(SEED * 7.1 + PLAY * 5.3) * 11.0;
  float blotch = fbm(p * 4.2 + vec2(seed, -seed));
  float horizon = smoothstep(-0.08, 0.14, p.y + (blotch - 0.5) * 0.14);
  float sheen = exp(-pow(abs((p.x * 0.6 + p.y * 1.15 - 0.12 * sin(p_breath * 3.14159)) * 4.2), 2.0)) * (0.35 + 0.35 * p_breath);

  vec3 rimRgb = mix(c0, c1, 0.16 * p_breath);
  vec3 bathRgb = mix(c0, c2, 0.45) * 0.72;
  vec3 sheetRgb = mix(c2, c1, clamp(horizon * 0.45 * p_emerge + sheen * 0.55, 0.0, 0.88));

  vec3 col = mix(rimRgb, bathRgb, basinFill);
  col = mix(col, sheetRgb, sheetFill);
  col = inked(col, dOuter * max(1.0, 0.14 / max(p_width, 0.05)));
  if (hard > 0.5) {
    col = mix(col, c1, stroke(dSheet, 0.022) * 0.55 * trayFill);
  }

  float a = trayFill + haloA * (1.0 - trayFill);
  vec3 rgb = (col * trayFill + mix(c0, c2, 0.45) * haloA * (1.0 - trayFill)) / max(a, 1e-4);
  return vec4(rgb, clamp(a * mix(edgeMargin, 1.0, hard), 0.0, 1.0));
}`,
});
