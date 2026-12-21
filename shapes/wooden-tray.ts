import { defineShape } from '../core/define.ts';

// A shallow timber tray seen from slightly above the front: tapered top rim with two side grips cut
// into the rails, a recessed slatted well, and a panelled front wall whose lip catches the low sun.
// Content stays inside uv 0.9 so the quad edge is clear in every theme.
export const woodenTray = defineShape({
  name: 'wooden-tray',
  about: 'A shallow wooden tray in three-quarter view with a grained rim, side grip cutouts, a slatted recessed well and a panelled front wall.',
  params: { planks: 3, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float ph = p_phase;
  float yT = 0.58;
  float yF = -0.08;
  float yBot = -0.60;
  float yIT = 0.46;
  float yIF = 0.02;
  float tTop = clamp((y - yF) / (yT - yF), 0.0, 1.0);
  float tWall = clamp((y - yBot) / (yF - yBot), 0.0, 1.0);
  float wOut = y >= yF ? mix(0.87, 0.70, tTop) : mix(0.81, 0.87, tWall);
  float dOuter = max(max(abs(x) - wOut, y - yT), yBot - y);
  float dTop = max(max(abs(x) - wOut, y - yT), yF - y);
  float tBed = clamp((y - yIF) / (yIT - yIF), 0.0, 1.0);
  float wBed = mix(0.715, 0.585, tBed);
  float dBed = max(max(abs(x) - wBed, y - yIT), yIF - y);
  float dWall = max(dOuter, y - yF);

  float inTop = fillw(dTop, 0.22);
  float inBed = fillw(dBed, 0.22);
  float inWall = fillw(dWall, 0.22);

  float g1 = sin(y * 46.0 + 2.2 * sin(x * 3.1 + ph) + ph * 1.7);
  float g2 = sin(y * 19.0 + 1.2 * sin(x * 5.3 - ph) + ph * 2.3);
  float gv = sin(x * 42.0 + 2.0 * sin(y * 4.4 + ph * 1.3) + ph);

  // Rim top: timber grain catching the low sun, with a warm bevel around the recess.
  vec3 rim = mix(c0, c2, 0.15 + 0.08 * g2) * (0.92 + 0.10 * g1);
  float bevel = fillw(abs(dBed - 0.024) - 0.022, 0.06) * inTop * (1.0 - inBed);
  rim = mix(rim, c2, 0.55 * bevel);
  float backGlint = fillw(abs(y - (yT - 0.050)) - 0.028, 0.07) * inTop;
  rim = mix(rim, mix(c0, c2, 0.45), 0.60 * backGlint);
  rim = mix(rim, c2, 0.22 * (1.0 - smoothstep(-0.85, 0.15, x)) * inTop);

  // Recessed slatted bed: deep shade with plank seams and grainy boards.
  vec3 bed = mix(c1, c0, 0.10 + 0.06 * g1) * (0.86 + 0.08 * g2);
  float seams = 0.0;
  for (int i = 1; i < 4; i++) {
    if (float(i) < p_planks) {
      float sy = mix(yIF, yIT, float(i) / p_planks);
      seams = max(seams, fillw(abs(y - sy - 0.045 * x) - 0.011, 0.05));
    }
  }
  bed = mix(bed, c1 * 0.42, 0.80 * seams * inBed);
  float well = clamp(smoothstep(yIT - 0.15, yIT, y) * 0.60 + smoothstep(0.36, 0.60, -x) * 0.28, 0.0, 0.78);
  bed = mix(bed, c1 * 0.50, well * inBed);
  bed = mix(bed, c2, 0.16 * (1.0 - smoothstep(-0.65, 0.30, x)) * (1.0 - smoothstep(yIF, yIT, y)) * inBed);

  // Two grip cutouts sliced into the side rails.
  vec2 gp = vec2((abs(x) - 0.742) / 0.034, (y - 0.15) / 0.088);
  float dGrip = (length(gp) - 1.0) * 0.034;
  float grip = fillw(dGrip, 0.06) * inTop * (1.0 - inBed);
  rim = mix(rim, c1 * 0.40, 0.90 * grip);
  rim = mix(rim, c0, 0.45 * fillw(dGrip - 0.020, 0.05) * (1.0 - grip) * inTop * (1.0 - inBed));

  // Front wall: accent timber with vertical grain, darkening toward the floor and under the rim.
  vec3 wall = mix(c2, c0, 0.14 + 0.10 * gv) * (1.0 - 0.30 * tWall);
  wall = mix(wall, c1, 0.42 * tWall * tWall);
  wall = mix(wall, c1 * 0.58, 0.50 * fillw(abs(y - (yF - 0.105)) - 0.013, 0.05));
  // Joins between the front boards.
  wall = mix(wall, c1 * 0.62, 0.55 * fillw(abs(abs(x) - 0.29) - 0.012, 0.05));
  float lipBand = fillw(abs(y - (yF - 0.040)) - 0.028, 0.08);
  wall = mix(wall, mix(c0, c2, 0.28), 0.62 * lipBand);
  float lipGlint = fillw(abs(y - (yF - 0.040)) - 0.010, 0.04);
  wall = mix(wall, c0, 0.55 * lipGlint);
  wall = mix(wall, c1, 0.32 * fillw(0.715 - abs(x), 0.12));

  vec3 col = rim;
  col = mix(col, bed, inBed);
  col = mix(col, wall, inWall);
  return vec4(inked(col, dOuter * 1.5), fillw(dOuter, 0.14));
}`,
});

// A low sun peeking behind the stack with three puffy dusk cloud bands lit from below. Solid opaque
// paint so the flat themes stay crisp; the layer's glow bloom carries the soft falloff in soft themes.
export const duskClouds = defineShape({
  name: 'dusk-clouds',
  about: 'A low setting sun and three puffy dusk cloud bands lit from below in warm evening colours.',
  params: { sun: 0.46, aspect: 2.02, phase: 0 },
  glsl: `float cloudBand(vec2 p, float x0, float x1, float cy, float rr, float sd) {
  float d = 10.0;
  for (int i = 0; i < 8; i++) {
    float t = (float(i) + 0.5) / 8.0;
    float cx = x0 + (x1 - x0) * t;
    float r = rr * (0.74 + 0.40 * sin(t * 3.14159) + 0.14 * sin(t * 9.0 + sd * 2.0));
    float off = 0.018 * sin(t * 6.5 + sd * 1.7);
    d = min(d, length(p - vec2(cx, cy + off)) - max(r, 0.026));
  }
  float bx = clamp(p.x, x0 + rr * 0.30, x1 - rr * 0.30);
  d = min(d, length(vec2(p.x - bx, (p.y - cy) * 1.25)) - rr * 0.74);
  return d;
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_aspect, uv.y);
  float ph = p_phase;
  float drift = 0.06 * sin(U * 3.14159 + ph);

  vec2 sunC = vec2(-1.16, 0.30);
  float dSun = length(q - sunC) - p_sun;
  float sunIn = fillw(dSun, 0.16);
  float sr = clamp(length(q - sunC) / max(p_sun, 0.01), 0.0, 1.0);
  vec3 sunCol = mix(c2, c0, smoothstep(0.10, 0.90, sr));
  sunCol = mix(sunCol, c1, 0.40 * smoothstep(0.72, 1.0, sr));
  vec3 col = inked(sunCol, dSun * 1.5);
  float cov = sunIn;

  vec2 qc = vec2(q.x - drift, q.y);

  // High cloud across the top.
  float dA = cloudBand(qc, -1.42, 0.55, 0.60, 0.105, 1.3 + ph);
  float inA = fillw(dA, 0.12);
  float vA = clamp((qc.y - 0.495) / 0.210, 0.0, 1.0);
  vec3 cA = mix(c0, c1, smoothstep(0.38, 1.0, vA));
  cA = mix(cA, c2, 0.55 * (1.0 - smoothstep(0.0, 0.34, vA)));
  col = mix(col, inked(cA, dA * 1.5), inA);
  cov = max(cov, inA);

  // Right-hand cloud behind the stack's shoulder.
  float dB = cloudBand(qc, -0.05, 1.55, 0.38, 0.085, 2.4 + ph);
  float inB = fillw(dB, 0.12);
  float vB = clamp((qc.y - 0.295) / 0.170, 0.0, 1.0);
  vec3 cB = mix(c0, c1, smoothstep(0.38, 1.0, vB));
  cB = mix(cB, c2, 0.55 * (1.0 - smoothstep(0.0, 0.34, vB)));
  col = mix(col, inked(cB, dB * 1.5), inB);
  cov = max(cov, inB);

  // Low cloud crossing the foot of the sun.
  float dC = cloudBand(qc, -1.55, -0.30, 0.02, 0.075, 3.6 + ph);
  float inC = fillw(dC, 0.12);
  float vC = clamp((qc.y + 0.055) / 0.150, 0.0, 1.0);
  vec3 cC = mix(c0, c1, smoothstep(0.38, 1.0, vC));
  cC = mix(cC, c2, 0.55 * (1.0 - smoothstep(0.0, 0.34, vC)));
  col = mix(col, inked(cC, dC * 1.5), inC);
  cov = max(cov, inC);

  return vec4(col, cov);
}`,
});

// A dark pool of shade on the floor: darkened from the layer's own role so a recolour still moves it
// and the flat themes get an opaque shadow instead of a glowing plate.
export const trayShade = defineShape({
  name: 'tray-shade',
  about: 'A soft pool of shade beneath the stack, darkened from its role so it reads as shadow in every theme.',
  params: { radius: 0.84 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  float k = clamp(r / max(p_radius, 0.01), 0.0, 1.0);
  vec3 col = c0 * (0.28 + 0.20 * k);
  return vec4(col, fillw(d, 0.18));
}`,
});
