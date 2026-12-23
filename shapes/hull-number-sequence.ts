// Shapes for vehicle.hull-number-sequence: the armored hull plate, the glow around each lit digit and the
// light pooled on the deck beneath it.
import { defineShape } from '../core/define.ts';

export const hullPlate = defineShape({
  name: 'hull-plate',
  about:
    'A chamfered armored hull slab with a recessed digit well, rivet rows, an engraved conduit channel and a worn ' +
    'hazard-paint band; lit, front, sweep and lock wash the steel and the well lip with the glow of the numbers.',
  params: { lit: 0, front: 0, sweep: 0, lock: 0, wear: 0.5, wellW: 1.05 },
  glsl: `
float rbox(vec2 p, vec2 b, float r) {
  vec2 e = abs(p) - b + r;
  return length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  // q is in hull-height units: x spans +-1.42, y spans +-1.
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float hw = 1.325 - 0.05 * q.y;
  float cTop = mix(0.30, 0.16, smoothstep(-0.5, 0.5, q.x));
  float dOuter = max(abs(q.x) - hw, abs(q.y) - 0.93);
  float topCut = (abs(q.x) - hw + q.y - 0.93 + cTop) * 0.7071;
  float botCut = (abs(q.x) - hw - q.y - 0.93 + 0.13) * 0.7071;
  float plateD = max(dOuter, max(topCut, botCut));

  float grain = vnoise(q * vec2(2.6, 11.0) + PLAY * 9.0);
  float fine = vnoise(q * vec2(6.0, 18.0) + 5.0 + PLAY * 6.0 + p_wear * 4.0);
  vec3 steel = mix(c0 * 0.30, c0 * 0.72, clamp(0.30 + 0.44 * (q.y * 0.5 + 0.5) + 0.24 * grain, 0.0, 1.0));
  steel = mix(steel, c1, 0.04 * fine);

  float edge = -plateD;
  float bevel = (1.0 - smoothstep(0.012, 0.085, edge));
  float lightDir = smoothstep(-0.9, 0.7, dot(q, vec2(-0.50, 0.86)));
  steel = mix(steel, c1, bevel * (0.20 + 0.52 * lightDir));
  steel *= 1.0 - 0.30 * bevel * (1.0 - lightDir);

  // Painted hazard band along the lower plate, chipped away by wear.
  float bandD = max(abs(q.y + 0.815) - 0.075, abs(q.x) - (hw - 0.17));
  float stripe = step(0.5, fract((q.x + q.y * 1.4) * 2.6 + 0.18));
  float chip = smoothstep(0.58, 0.80, vnoise(q * vec2(8.5, 12.0) + 3.1 + p_wear * 6.0));
  float paint = fillw(bandD, 0.10) * (1.0 - 0.92 * chip);
  vec3 bandCol = mix(c2 * 0.92, c0 * 0.26, 0.78 * stripe);
  steel = mix(steel, mix(bandCol, c1, 0.20 * p_lock), paint);

  float wellW = clamp(p_wellW, 0.5, 1.05);

  // Engraved conduit channel under the well, where the trace ribbon runs.
  float chan = max(abs(q.y + 0.500) - 0.055, abs(q.x) - (wellW + 0.03));
  steel = mix(steel, c0 * 0.22, fillw(chan, 0.12) * 0.85);
  steel = mix(steel, c1 * 0.8, fillw(abs(chan - 0.026) - 0.010, 0.05) * 0.5);

  // Raised bolted frame around a recessed, squared-off digit well.
  vec2 well = q - vec2(0.0, 0.10);
  float frameD = rbox(well, vec2(wellW + 0.085, 0.535), 0.06);
  float wellD = rbox(well, vec2(wellW, 0.45), 0.045);
  float groove = fillw(abs(frameD - 0.040) - 0.018, 0.06);
  steel = mix(steel, steel * 0.46, groove * 0.82);
  steel = mix(steel, mix(steel, c1, 0.22 + 0.16 * lightDir), fillw(frameD, 0.14));
  steel = mix(steel, c1, fillw(abs(frameD + 0.006) - 0.011, 0.05) * (0.45 + 0.3 * lightDir));
  float fg = exp(-(well.x - p_front) * (well.x - p_front) / 0.42);
  float wash = clamp(p_lit * mix(0.56, 0.26 + 0.74 * fg, p_sweep) + p_lock * 0.55, 0.0, 1.45);
  vec3 wellCol = mix(c0 * 0.24, c0 * 0.42, grain);
  wellCol = mix(wellCol, c2, clamp(0.06 + wash * 0.44, 0.0, 0.80));
  wellCol = mix(wellCol, c1, clamp(wash * 0.36 * (0.40 + 0.60 * fg), 0.0, 0.52));
  steel = mix(steel, wellCol, fillw(wellD, 0.22));
  float lip = fillw(abs(wellD + 0.008) - 0.016, 0.05);
  steel = mix(steel, mix(c1, c2, clamp(wash * 0.85, 0.0, 0.86)), lip * 0.92);

  // Rivet rows above and below the frame (three pairs mirrored across the centre).
  float rivet = 0.0;
  for (int i = 0; i < 3; i++) {
    float rx = 0.32 + 0.39 * float(i);
    vec2 rt = vec2(abs(q.x) - rx, q.y - 0.795);
    vec2 rb = vec2(abs(q.x) - rx, q.y + 0.660);
    float dt = length(rt) - 0.048;
    float db = length(rb) - 0.046;
    steel = mix(steel, steel * 0.42, fillw(abs(dt) - 0.011, 0.03) * 0.78);
    steel = mix(steel, mix(c0 * 0.52, c1, (1.0 - smoothstep(-0.030, 0.022, length(rt + vec2(-0.014, 0.015))))), fillw(dt, 0.08));
    steel = mix(steel, steel * 0.42, fillw(abs(db) - 0.011, 0.03) * 0.78);
    steel = mix(steel, mix(c0 * 0.52, c1, (1.0 - smoothstep(-0.030, 0.022, length(rb + vec2(-0.014, 0.015))))), fillw(db, 0.08));
    rivet = max(rivet, fillw(dt, 0.08));
  }

  // Scratches, worn edges and chips.
  float scratch = smoothstep(0.84, 0.98, vnoise(vec2(q.x * 1.2 + q.y * 0.7, q.y * 15.0) + 8.0 + PLAY * 4.0 + p_wear * 3.0));
  steel = mix(steel, c1, scratch * 0.20 * (1.0 - rivet));
  float chipEdge = smoothstep(0.62, 0.86, vnoise(q * vec2(6.5, 9.5) + 11.0 + p_wear * 5.0));
  steel = mix(steel, c1, smoothstep(-0.085, -0.010, plateD) * chipEdge * 0.45);

  // The lit numbers throw their glow over the rim and bevel.
  float rimGlow = (1.0 - smoothstep(0.0, 0.16, edge)) * clamp(wash * 0.85 + p_lock * 0.35, 0.0, 1.0);
  steel = mix(steel, mix(c2, c1, 0.34 + 0.34 * lightDir), rimGlow * 0.72);

  return vec4(inked(steel, plateD), fill(plateD));
}`,
});

export const hullHalo = defineShape({
  name: 'hull-halo',
  about:
    'The glow around one lit hull digit: a soft bloom on dark, and a crisp backlit stencil tile with an ink edge in ' +
    'flat styles.',
  params: { power: 2.0 },
  glsl: `
float rbox(vec2 p, vec2 b, float r) {
  vec2 e = abs(p) - b + r;
  return length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  if (EDGE < 0.2) {
    float d = rbox(uv, vec2(0.78, 0.78), 0.24);
    vec3 col = mix(c0, c1, (1.0 - smoothstep(-0.62, 0.12, d)) * 0.86);
    return vec4(inked(col, d), fillw(d, 0.35));
  }
  vec2 q = vec2(uv.x, uv.y * 1.10);
  float x = clamp(1.0 - length(q), 0.0, 1.0);
  return vec4(mix(c0, c1, pow(x, 2.0) * 0.84), pow(x, p_power));
}`,
});

export const hullPool = defineShape({
  name: 'hull-pool',
  about:
    'Light spilled onto the deck beneath the hull: a soft pool on dark, and a flat bright patch with an ink edge in ' +
    'flat styles.',
  params: { power: 2.1 },
  glsl: `vec4 shape(vec2 uv) {
  if (EDGE < 0.2) {
    float d = length(uv) - 0.90;
    vec3 col = mix(c0, c1, (1.0 - smoothstep(-0.55, 0.24, d)) * 0.34);
    return vec4(inked(col, d), fillw(d, 0.4));
  }
  float x = clamp(1.0 - length(uv), 0.0, 1.0);
  return vec4(mix(c0, c1, pow(x, 1.8) * 0.42), pow(x, p_power));
}`,
});
