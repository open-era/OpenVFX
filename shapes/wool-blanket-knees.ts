import { defineShape } from '../core/define.ts';

// Shapes for a wool blanket falling over two knees. The cloth is one drape shape drawn in three panels
// (body, ribbed hem, fringe) so the same silhouette and motion stay lined up. Two knees and two shins are
// drawn as 3D dome and column meshes in three.js; their side-view fallback shapes share the same layout.
// The shadow is a ground layer lying flat on the floor under the seated figure.

const helpers = `
float wGauss(float d, float s) {
  float q = d / s;
  return exp(-q * q);
}
float wSMax(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (a - b) / k, 0.0, 1.0);
  return mix(b, a, h) + k * h * (1.0 - h);
}
float wCapsule(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
`;

export const woolBlanket = defineShape({
  name: 'wool-blanket',
  about: 'A thick wool blanket draped over two knees: a lifted billow drops onto two knee humps with a valley between, folding down to a ribbed hem and short fringe.',
  params: {
    sep: 0.46, width: 1.06, folds: 5, foldDepth: 0.34, hem: 0.145, fringe: 0.075, phase: 0,
    liftTop: 0, liftHem: 0, bob: 0, squash: 0, rippleAmp: 0, ripplePhase: 0, panel: 0,
  },
  glsl: `${helpers}
vec4 shape(vec2 uv) {
  // Design space at intensity 1: the quad spans world x -1.40..1.40 and y 0..2.10.
  float X = uv.x * 1.40;
  float Y = 1.05 + uv.y * 1.05;

  // How settled the cloth is: 0 while held up in the lifted billow, 1 at rest on the knees.
  float settle = clamp(1.0 - p_liftTop, 0.0, 1.0);
  float humpAmt = settle * settle * (3.0 - 2.0 * settle);
  float wf = 1.0 - 0.14 * p_liftTop + 0.07 * p_squash;

  // Bottom hem: drops from lifted to rest, with waves and a damped ripple running across it.
  float hemBase = 0.38 + 0.92 * p_liftHem + 0.55 * p_bob;
  float hemSpread = clamp(X * X / max(0.25, p_width * p_width), 0.0, 1.0);
  float hemY = hemBase + 0.026 * sin(X * 4.2 / max(p_width, 0.35) + p_phase)
    + p_rippleAmp * sin(X * 3.6 + p_ripplePhase) * (0.45 + 0.55 * abs(X) / max(p_width, 0.4))
    + 0.055 * hemSpread * (1.0 - p_liftHem)
    - 0.24 * hemSpread * p_liftHem;

  // Top edge: two rounded knee humps when settled, one narrower billow dome while lifted.
  float topBase = 0.98;
  float bumps = wGauss(X - p_sep, 0.35) + wGauss(X + p_sep, 0.35);
  float billow = exp(-(X * X) / max(0.08, 0.52 * p_width * p_width));
  float topY = topBase + 0.44 * bumps * humpAmt + 0.98 * p_liftTop * billow + p_bob;

  // Side edges flare from hem width up toward the knees.
  float peakRef = topBase + 0.44 + 0.98 * p_liftTop + max(p_bob, 0.0);
  float vert = clamp((Y - hemBase) / max(0.25, peakRef - hemBase), 0.0, 1.0);
  float halfW = p_width * wf * (1.0 - 0.15 * vert);

  float eSide = abs(X) - halfW;
  float eTop = Y - topY;
  float eBot = hemY - Y;
  float dW = wSMax(wSMax(eSide, eTop, 0.10), eBot, 0.075);
  float d = dW / 1.15;

  if (p_panel < 0.5) {
    // Body of the blanket: folds fan from the lap down to the hem, stretched taut over the knee caps.
    float fan = X / max(p_width, 0.35);
    float foldPhase = fan * p_folds * 3.141593 + p_phase
      + 0.55 * sin(fan * 2.1 + p_phase * 0.7) + 0.60 * vert * sin(fan * 1.4 + p_phase * 1.3)
      + 0.30 * sin(fan * 4.3 - p_phase * 0.4);
    float ridge = 0.5 + 0.5 * sin(foldPhase + 0.60 * sin(foldPhase + 0.8 + p_phase));
    float kneeHump = (wGauss(X - p_sep, 0.34) + wGauss(X + p_sep, 0.34)) * humpAmt;
    float valley = wGauss(X, 0.20) * humpAmt * smoothstep(0.30, 0.85, vert);
    float drape = p_foldDepth * (0.55 + 0.45 * vert) * (1.0 - 0.45 * kneeHump);
    float light = 0.44 + drape * (ridge - 0.5) * 2.1
      + 0.30 * kneeHump * smoothstep(0.42, 0.95, vert) - 0.24 * valley;
    light += 0.12 * p_liftTop * wGauss(X, p_width * 0.50) * smoothstep(0.30, 0.95, vert);
    light += 0.18 * smoothstep(-0.12, -0.012, eTop);
    light -= 0.12 * smoothstep(-0.16, -0.02, eBot);
    if (EDGE > 0.2) {
      float grain = vnoise(vec2(X * 13.0 + p_phase * 3.0, Y * 9.0)) - 0.5;
      float fibre = vnoise(vec2(X * 29.0 - p_phase * 5.0, Y * 22.0 + p_phase)) - 0.5;
      light += 0.10 * grain + 0.06 * fibre + 0.022 * sin(Y * 40.0 + X * 2.3 + p_phase);
    }
    light = clamp(light, 0.0, 1.0);
    float band = EDGE > 0.2 ? light : 0.10 + 0.45 * step(0.32, light) + 0.45 * step(0.74, light);
    vec3 col = mix(c1, c0, smoothstep(0.05, 0.60, band));
    col = mix(col, c2, smoothstep(0.74, 1.0, band) * 0.9);
    return vec4(inked(col, d), fillw(d, 0.40));
  }

  if (p_panel < 1.5) {
    // Ribbed knit hem band, inset a little so the body outline still shows around it.
    float hemW = max(0.11, p_hem * 1.35);
    float bandTop = hemY + hemW + 0.010 * sin(X * 24.0 + p_phase);
    float inset = 0.045;
    float eSideH = abs(X) - (halfW - inset);
    float eTopH = Y - (topY - inset);
    float eBotH = (hemY + inset) - Y;
    float dBandW = wSMax(wSMax(eSideH, eTopH, 0.09), wSMax(eBotH, Y - bandTop, 0.05), 0.07);
    float dH = dBandW / 1.15;
    float rib = 0.5 + 0.5 * sin(X * 52.0 + p_phase * 1.6);
    float across = clamp((Y - hemY) / max(0.05, hemW), 0.0, 1.0);
    float stitch = min(abs((Y - hemY) - hemW * 0.78), abs((Y - hemY) - hemW * 0.22)) - 0.007;
    float dash = step(0.35, fract(X * 17.0 + p_phase));
    vec3 hemCol = mix(c1, c0, EDGE > 0.2 ? smoothstep(0.20, 0.70, rib) : step(0.35, rib));
    hemCol = mix(hemCol, c1, (1.0 - across) * 0.32);
    hemCol = mix(hemCol, c2, smoothstep(0.0, 0.010, -stitch) * dash * 0.95);
    return vec4(hemCol, fillw(dH, 0.18));
  }

  // Short knitted fringe hanging below the hem line, swaying with the settling ripple.
  float N = floor(max(6.0, p_width * 2.0 / 0.16));
  float spanW = 2.0 * p_width;
  float cell = (X + p_width) / spanW * N;
  float fi = floor(cell);
  float ff = fract(cell) - 0.5;
  float spacing = spanW / N;
  float along = (hemY - Y) / max(0.03, p_fringe);
  float len = 0.72 + 0.28 * sin(fi * 4.1 + p_phase * 2.0);
  float sway = p_rippleAmp * 0.5 * sin(fi * 2.3 + p_ripplePhase + p_phase) * clamp(along, 0.0, 1.2)
    + 0.008 * sin(fi * 2.3 + p_phase + p_ripplePhase);
  float tHalf = mix(0.44, 0.18, clamp(along, 0.0, 1.0)) * spacing * 0.5;
  float dX = abs(ff * spacing - sway) - tHalf;
  float dAlong = max((along - len) * max(0.025, p_fringe), Y - (hemY + 0.025));
  float dFW = max(dX, max(dAlong, abs(X) - (halfW - 0.02)));
  float dF = dFW / 1.15;
  vec3 fcol = mix(c1, c0, step(0.5, fract(fi * 0.5 + 0.13)));
  fcol = mix(fcol, c2, smoothstep(0.62, 1.0, along) * 0.9);
  fcol = mix(fcol, c1, (1.0 - smoothstep(0.0, 0.22, along)) * 0.55);
  return vec4(fcol, fillw(dF, 0.045));
}`,
});

export const woolKnees = defineShape({
  name: 'wool-knees',
  about: 'Two rounded knees in side view, lit from the upper left, the flat fallback of the 3D knee meshes.',
  params: { side: 1 },
  glsl: `${helpers}
vec4 shape(vec2 uv) {
  float X = uv.x * 0.52;
  float Y = 1.06 + uv.y * 0.30;
  float r = length(vec2(X, Y - 0.86)) / 0.40;
  float dW = max((r - 1.0) * 0.40, 0.86 - Y);
  float d = dW / 0.55;
  float qx = X / 0.40;
  float qy = (Y - 0.86) / 0.40;
  float light = clamp(0.56 - 0.42 * qx + 0.30 * (qy - 0.42), 0.0, 1.0);
  if (EDGE > 0.2) light += (vnoise(vec2(X * 18.0 + p_side * 7.0, Y * 16.0)) - 0.5) * 0.10;
  float band = EDGE > 0.2 ? light : 0.16 + 0.46 * step(0.38, light) + 0.32 * step(0.72, light);
  vec3 col = mix(c1, c0, smoothstep(0.12, 0.72, band));
  col = mix(col, c2, smoothstep(0.68, 0.96, band) * 0.75);
  return vec4(inked(col, d), fillw(d, 0.32));
}`,
});

export const woolLegs = defineShape({
  name: 'wool-legs',
  about: 'Two shins standing on the floor below the knees, lit from the upper left, the flat fallback of the 3D leg meshes.',
  params: { side: 1 },
  glsl: `${helpers}
vec4 shape(vec2 uv) {
  float X = uv.x * 0.27;
  float Y = 0.44 + uv.y * 0.62;
  vec2 p = vec2(X, Y);
  float dW = wCapsule(p, vec2(-p_side * 0.05, 0.05), vec2(0.0, 0.84), 0.205);
  dW = max(dW, -Y);
  float d = dW / 0.50;
  float qx = (X + p_side * 0.025) / 0.205;
  float light = clamp(0.54 - 0.42 * qx + 0.13 * (Y - 0.4), 0.0, 1.0);
  if (EDGE > 0.2) light += (vnoise(vec2(X * 22.0 + p_side * 5.0, Y * 18.0)) - 0.5) * 0.09;
  float band = EDGE > 0.2 ? light : 0.14 + 0.44 * step(0.36, light) + 0.34 * step(0.70, light);
  vec3 col = mix(c1, c0, smoothstep(0.10, 0.70, band));
  col = mix(col, c2, smoothstep(0.70, 0.97, band) * 0.7);
  return vec4(inked(col, d), fillw(d, 0.30));
}`,
});

export const woolShadow = defineShape({
  name: 'wool-shadow',
  about: 'A soft contact shadow lying on the floor under the seated knees and blanket.',
  params: {},
  glsl: `
vec4 shape(vec2 uv) {
  float r = length(uv);
  if (EDGE > 0.2) {
    float a = halo(max(r - 0.35, 0.0), 0.65);
    vec3 col = mix(c1, c0, (1.0 - smoothstep(0.2, 0.9, r)) * 0.55);
    return vec4(col, a * a * 0.5);
  }
  float band = step(r, 0.58);
  vec3 col = mix(c0, c1, step(r, 0.38) * 0.2) * 0.5;
  return vec4(col, band);
}`,
});
