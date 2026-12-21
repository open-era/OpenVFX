// Shape for ice.pale-lines-melt: a row of narrow jagged ice lines whose tops melt downward,
// each melt front marked by a small pale bead.
import { defineShape } from '../core/define.ts';

/** Sideways bend of line `fi` at height `y`, in quad half-height units. */
const BEND = `float meltLineX(float y, float fi, float h1, float h2, float h3) {
  float n = vnoise(vec2((y + 1.5) * 4.5 + h2 * 11.0, fi * 5.0 + 1.0)) - 0.5;
  float s = sin(y * (11.0 + 7.0 * h1) + h3 * 6.2831853);
  return (n * 0.05 + s * 0.011) * p_rough * (PIXEL > 0.0 ? 0.3 : 1.0);
}`;

export const iceLineMelt = defineShape({
  name: 'ice-line-melt',
  about: 'Narrow jagged pale ice lines receding from the top down, each front ending in a bright melt bead.',
  params: {
    count: 6,
    span: 0.82,
    length: 1.5,
    width: 0.023,
    stagger: 0.28,
    rough: 0.6,
    bead: 1.2,
    band: 0.22,
    pass: 0,
    group: -1,
  },
  glsl: `${BEND}

vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float n = clamp(floor(p_count + 0.5), 1.0, 8.0);
  float seed = floor(PLAY * 997.0);
  float tEnd = clamp(U / 0.93, 0.0, 1.0);
  float isBand = step(0.5, p_pass);
  vec3 col = vec3(0.0);
  float alpha = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float on = step(fi, n - 0.5) * (p_group < -0.5 ? 1.0 : step(abs(mod(fi, 4.0) - floor(p_group + 0.5)), 0.1));
    float h1 = hash21(vec2(fi * 1.7 + 3.1, seed + 5.0));
    float h2 = hash21(vec2(fi * 2.3 + 9.4, seed + 17.0));
    float h3 = hash21(vec2(fi * 3.1 + 1.2, seed + 31.0));
    float h4 = hash21(vec2(fi * 4.7 + 6.8, seed + 53.0));
    float t = n > 1.5 ? fi / (n - 1.0) : 0.5;
    float x = ((t * 2.0 - 1.0) * p_span * (0.86 + 0.14 * h1) + (h2 - 0.5) * 0.055) * ASPECT;
    float yTop = 0.80 - 0.05 * h2;
    float yBot = max(yTop - p_length * (0.78 + 0.22 * h3), -0.92);
    float delay = h4 * p_stagger;
    float local = clamp((tEnd - delay) / max(0.05, 1.0 - delay), 0.0, 1.0);
    float m = local * local * (3.0 - 2.0 * local);
    float yFront = mix(yTop, yBot, m);
    float seg = yFront - yBot;
    float alive = smoothstep(0.0, 0.05, seg);
    float baseW = p_width * (0.78 + 0.44 * h1);
    float hw = max(baseW * alive, 0.55 * PIXEL * alive);
    float lx = x + meltLineX(q.y, fi, h1, h2, h3);
    float tip = mix(0.18, 1.0, smoothstep(yBot, yBot + 0.36, q.y));
    float wHere = max(hw * tip, 0.55 * PIXEL * alive);
    float dLine = max(abs(q.x - lx) - wHere, max(q.y - yFront, yBot - q.y));
    float xFront = x + meltLineX(yFront, fi, h1, h2, h3);
    float rB = max(baseW * p_bead * alive, 0.6 * PIXEL * alive);
    float dB = length(vec2(q.x - xFront, q.y - yFront)) - rB;
    float aLine = fillw(dLine, max(hw * 2.6, 0.022));
    float aBead = fillw(dB, max(rB * 2.0, 0.022));
    // Body pass: the full line, its pale front and the bead.
    float glowB = EDGE * (0.16 * halo(max(dLine, 0.0), hw * 3.2 + 0.014) + 0.28 * halo(max(dB, 0.0), rB * 3.2 + 0.02));
    float aBody = clamp(max(max(aLine, aBead), glowB), 0.0, 1.0);
    float along = clamp((q.y - yBot) / max(1e-4, yTop - yBot), 0.0, 1.0);
    vec3 body = mix(c1, c0, smoothstep(0.0, 0.65, along));
    float frontY = yFront - p_band * 0.7;
    float wet = smoothstep(frontY - 0.22, frontY, q.y);
    body = mix(body, c2, wet * 0.82);
    vec3 beadCol = mix(c2, c0, 0.3);
    vec3 pcBody = mix(body, beadCol, smoothstep(0.0, 0.45, aBead));
    // Melting-cap pass: the wet band just under the bead, masked out where the bead covers it.
    float dBand = max(dLine, (yFront - p_band) - q.y);
    float clearBead = 1.0 - clamp(aBead, 0.0, 1.0);
    float glowBand = EDGE * 0.14 * halo(max(dBand, 0.0), hw * 3.2 + 0.014);
    float aBand = clamp(max(fillw(dBand, max(hw * 2.6, 0.022)), glowBand), 0.0, 1.0) * clearBead;
    float bt = clamp((q.y - (yFront - p_band)) / max(1e-4, p_band), 0.0, 1.0);
    vec3 bandCol = mix(c0, c2, 0.22 + 0.22 * bt);
    vec3 pc = mix(pcBody, bandCol, isBand);
    float a = mix(aBody, aBand, isBand) * on;
      // Later lines are nearer the row's centre; a stronger coverage takes the pixel.
    col = mix(col, pc, step(alpha, a));
    alpha = max(alpha, a);
  }
  if (alpha < 0.002) return vec4(0.0);
  return vec4(col, alpha);
}`,
});
