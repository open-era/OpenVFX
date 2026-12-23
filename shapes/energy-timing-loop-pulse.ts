// Shapes for energy.timing-loop-pulse:
// - asphaltLoop: grey tarmac strip with trackside kerb chequers and saw-cut trench border (space: 'ground')
// - loopField: buried multi-turn inductive wire coil with steady hum, trigger flash and travelling field ripple (space: 'ground')
// - timingBeacon: twin trackside transponder kerb lamps flanking the loop ends that flash on each trigger (space: 'view')
import { defineShape } from '../core/define.ts';

export const asphaltLoop = defineShape({
  name: 'asphalt-loop',
  about:
    'A tarmac road strip for space: "ground" with asphalt body (c0), trackside kerb markers (c1) and inner lane timing stripe (c2).',
  params: {
    /** Half-width of the tarmac strip inside the quad. */
    halfW: 0.88,
    /** Half-depth of the tarmac strip inside the quad. */
    halfH: 0.46,
    /** Trigger pulses per period (whole number 1..4). */
    pulses: 2,
    /** Glow boost multiplier on trigger. */
    glow: 1.0,
  },
  thin: '',
  glsl: `
float sdBoxL(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - (b - vec2(r));
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float dRoad = sdBoxL(uv, vec2(p_halfW, p_halfH), 0.05);
  float bodyA = fill(dRoad);

  // Trackside red/white style painted kerb segments along the left and right ends
  float kerbW = 0.11;
  float inKerb = step(p_halfW - kerbW, abs(uv.x)) * step(abs(uv.y), p_halfH - 0.02);
  float stripe = step(0.5, fract((uv.y + p_halfH) * 4.5));

  // Crisp centre road timing line running across the asphalt
  float dLine = abs(uv.y) - max(0.036, PIXEL * 1.1);
  float lineA = fillw(dLine, 0.07) * step(abs(uv.x), p_halfW - kerbW);

  // Subtle asphalt grain + trigger wash synced to pulseRate
  float nP = max(1.0, floor(p_pulses + 0.5));
  float ph = fract(U * nP);
  float trig = exp(-ph * 7.0) * clamp(p_glow, 0.3, 2.0);
  float grain = 0.90 + 0.10 * sin(uv.x * 46.0) * cos(uv.y * 42.0);

  // Tarmac surface in rich c0 (secondary), kerb stripes alternating c1/c2, centre strip brightening on trigger
  vec3 roadCol = c0 * (0.68 * grain + 0.14 * trig);
  vec3 kerbCol = mix(c1 * 0.95, c2 * 0.95, stripe);
  roadCol = mix(roadCol, kerbCol, inKerb * 0.92);
  roadCol = mix(roadCol, mix(c1, c2, 0.45 + 0.45 * min(1.0, trig)), lineA * 0.85);

  float edgeGuard = 1.0 - smoothstep(0.86, 0.99, max(abs(uv.x), abs(uv.y)));
  float haloGlow = EDGE * 0.34 * halo(max(dRoad, 0.0), 0.12) * edgeGuard;
  float a = clamp(max(bodyA, haloGlow), 0.0, 1.0);
  vec3 col = mix(c0, inked(roadCol, dRoad), clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(col, a);
}`,
});

export const loopField = defineShape({
  name: 'loop-field',
  about:
    'A buried multi-turn inductive wire coil for space: "ground" with steady hum, passing trigger brighten and expanding field ripple (c0 wire, c1 pulse field, c2 flash).',
  params: {
    /** Outer loop half-width inside quad. */
    halfW: 0.72,
    /** Outer loop half-depth inside quad. */
    halfH: 0.32,
    /** Number of nested saw-cut wire turns (1..4). */
    turns: 2,
    /** Trigger pulses per period (whole number 1..4). */
    pulses: 2,
    /** Strip glow and flash strength (0.35..2.0). */
    glow: 1.0,
  },
  thin: '',
  glsl: `
float sdLoopBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - (b - vec2(r));
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float nP = max(1.0, floor(p_pulses + 0.5));
  float ph = fract(U * nP);
  float trig = exp(-ph * 6.5);
  float hum = 0.52 + 0.16 * sin(6.2831853 * U * nP * 2.0);
  float g = clamp(p_glow, 0.35, 2.0);

  // Nested buried inductive saw-cut wire turns (up to 4)
  float nTurns = clamp(floor(p_turns + 0.5), 1.0, 4.0);
  float wireW = max(0.032 * (0.85 + 0.25 * g), PIXEL * 1.2);
  float dWire = 10.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    if (fi < nTurns) {
      float inset = fi * 0.072;
      vec2 b = max(vec2(p_halfW - inset, p_halfH - inset * 0.82), vec2(0.06));
      float dLoop = abs(sdLoopBox(uv, b, max(0.04, 0.09 - inset * 0.5))) - wireW * 0.5;
      dWire = min(dWire, dLoop);
    }
  }
  // Diagonal lead-in feed wires connecting the loop out to the right timing kerb
  float dLead = max(abs(uv.y) - wireW * 0.45, max(p_halfW - uv.x, uv.x - (p_halfW + 0.15)));
  dWire = min(dWire, dLead);

  float wireA = fillw(dWire, max(wireW * 1.8, 0.08));

  // Expanding inductive field pulse wave rippling outward from the outer loop on each trigger.
  // Flat themes thin the wave to zero width instead of fading alpha, preventing pixel checkerboards and toon ghosts.
  float dOuter = sdLoopBox(uv, vec2(p_halfW, p_halfH), 0.09);
  float waveR = 0.26 * (1.0 - exp(-ph * 5.0));
  float waveA = 0.0;
  if (EDGE <= 0.2) {
    float flatW = 0.046 * g * clamp(1.0 - ph / 0.52, 0.0, 1.0);
    float dWave = abs(dOuter - waveR) - flatW * 0.5;
    waveA = fillw(dWave, 0.08) * step(max(0.012, PIXEL * 1.15), flatW) * step(0.02, ph);
  } else {
    float waveW = 0.044 * (1.0 - ph * 0.72) * g;
    float dWave = abs(dOuter - waveR) - waveW * 0.5;
    float waveEnv = smoothstep(0.0, 0.05, ph) * (1.0 - smoothstep(0.45, 0.90, ph));
    waveA = fillw(dWave, 0.09) * waveEnv;
  }

  // Passing crossover sweep gliding rapidly across x when a car triggers the loop
  float sweepX = -p_halfW * 1.15 + p_halfW * 2.30 * clamp(ph / 0.45, 0.0, 1.0);
  float sweepEnv = step(ph, 0.46) * (1.0 - smoothstep(0.32, 0.46, ph));
  float inLoop = fillw(dOuter, 0.06);
  float sweepBand = exp(-pow(abs((uv.x - sweepX) / 0.16), 2.0)) * inLoop * sweepEnv;

  float edgeGuard = 1.0 - smoothstep(0.86, 0.99, max(abs(uv.x), abs(uv.y)));
  float softHalo = EDGE * (0.35 * hum + 0.55 * trig) * g * halo(max(dWire, 0.0), 0.12) * edgeGuard;

  float solidA = max(wireA, max(waveA * (EDGE > 0.2 ? 0.85 : 1.0), sweepBand * (EDGE > 0.2 ? 0.7 : 0.0)));
  float a = clamp(max(solidA, softHalo), 0.0, 1.0);
  if (a <= 0.001) return vec4(0.0);

  vec3 wireCol = mix(c0 * (0.75 + 0.35 * hum), c2, clamp(trig * 0.85 * g, 0.0, 0.95));
  vec3 fieldCol = mix(c1, c2, 0.35 + 0.5 * trig);
  vec3 col = mix(fieldCol, wireCol, clamp(wireA / max(solidA, 1e-4), 0.0, 1.0));
  col = mix(mix(c0, c1, 0.5), col, clamp(solidA / max(a, 1e-4), 0.0, 1.0));
  return vec4(col, a);
}`,
});

export const timingBeacon = defineShape({
  name: 'timing-beacon',
  about: 'Twin trackside kerb transponder beacons flanking the timing loop that flash on each pulse (c0 lamp, c1 hot flash, c2 post).',
  params: {
    /** Horizontal half-separation between left and right kerb beacons in uv units. */
    spanX: 0.78,
    /** Trigger pulses per period (whole number 1..4). */
    pulses: 2,
    /** Beacon flash brightness (0.35..2.0). */
    glow: 1.0,
  },
  thin: '',
  glsl: `
float sdBoxB(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - (b - vec2(r));
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float nP = max(1.0, floor(p_pulses + 0.5));
  float ph = fract(U * nP);
  float trig = exp(-ph * 7.5);
  float g = clamp(p_glow, 0.35, 2.0);

  // Mirror left and right beacons at (+-p_spanX, 0) in round 1:1 world proportions using ASPECT
  vec2 q = vec2((abs(uv.x) - p_spanX) * max(ASPECT, 0.5), uv.y);
  float dPost = sdBoxB(q - vec2(0.0, -0.06), vec2(0.095, 0.26), 0.03);
  float dLamp = length(q - vec2(0.0, 0.20)) - max(0.14, PIXEL * 1.4);
  float dBody = min(dPost, dLamp);

  float bodyA = fillw(dBody, 0.10);
  float lampA = fillw(dLamp, 0.09);

  float edgeGuard = 1.0 - smoothstep(0.88, 0.99, max(abs(uv.x), abs(uv.y)));
  float haloGlow = EDGE * (0.38 + 0.62 * trig) * g * halo(max(dLamp, 0.0), 0.24) * edgeGuard;
  float a = clamp(max(bodyA, haloGlow), 0.0, 1.0);
  if (a <= 0.001) return vec4(0.0);

  vec3 lampCol = mix(c0 * (0.75 + 0.3 * trig), c1, clamp(0.2 + 0.75 * trig * g, 0.0, 0.95));
  vec3 colBody = mix(c2 * 0.72, lampCol, lampA);
  float inkD = dBody * max(1.0, 0.14 / 0.09);
  vec3 col = mix(c0, inked(colBody, inkD), clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(col, a);
}`,
});
