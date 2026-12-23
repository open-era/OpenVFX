import { defineShape } from '../core/define.ts';

/**
 * One receding row of upholstered theater benches. The quad holds a whole row: each bench lifts, rocks and drops
 * in sequence with the travelling wave, and its floor shadow shrinks as it clears the ground. Local units are
 * bench half-widths with y = 0 at the floor line, so the same shape draws near and far rows through its parameters.
 */
export const theaterBenchRow = defineShape({
  name: 'theater-bench-row',
  about: 'A row of upholstered theater benches that rise, rock and settle in sequence above shrinking floor shadows.',
  params: {
    count: 4,
    pitch: 2.3,
    sy: 1,
    yMid: 0.8,
    lift: 0.42,
    tilt: 0.1,
    tempo: 2,
    lag0: 0,
    lagStep: 0.2,
    phase0: 0,
    shade: 0,
    sheen: 1,
  },
  glsl: `float benchBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 benchPut(vec4 acc, vec3 rgb, float d, float detail, float on) {
  float m = fillw(d, detail) * on;
  return vec4(mix(acc.rgb, rgb, m), mix(acc.a, 1.0, m));
}
vec4 shape(vec2 uv) {
  vec2 pt = vec2(uv.x * ASPECT, uv.y);
  vec2 q = vec2(pt.x * p_sy, pt.y * p_sy + p_yMid);
  vec4 acc = vec4(0.0);
  for (int si = 0; si < 6; si++) {
    float fi = float(si);
    float on = step(fi, p_count - 0.5);
    float seatX = (fi - (p_count - 1.0) * 0.5) * p_pitch;
    float phase = 6.2831853 * (p_tempo * U - p_phase0 - p_lag0 - p_lagStep * fi);
    float w = sin(phase);
    float k = clamp(w, 0.0, 1.0);
    float up = k * k * (3.0 - 2.0 * k);
    float rise = p_lift * up;
    float theta = p_tilt * 1.4 * cos(phase) * k;
    float ct = cos(theta);
    float st = sin(theta);
    vec2 lp = vec2(q.x - seatX, q.y - rise);
    vec2 l = vec2(lp.x * ct + lp.y * st, -lp.x * st + lp.y * ct);

    // Contact shadow on the floor under the bench, shrinking as it lifts.
    float shs = 1.0 - 0.34 * up;
    vec2 shq = vec2((q.x - seatX) / (0.86 * shs), (q.y - 0.02) / (0.15 * shs));
    float shd = (length(shq) - 1.0) * 0.15 * shs;
    float sha = (EDGE > 0.2) ? 0.4 * (1.0 - 0.5 * up) : 1.0;
    vec4 tile = vec4(c1 * (0.5 + 0.08 * up), fillw(shd, 0.16) * sha);

    // Backrest frame and three-seat padded panel.
    float dFrame = benchBox(l - vec2(0.0, 0.86), vec2(0.94, 0.36), 0.16);
    vec3 frameCol = mix(c1, c0, 0.1) * (0.82 + 0.2 * up);
    tile = benchPut(tile, inked(frameCol, dFrame), dFrame, 0.2, on);

    vec2 bp = l - vec2(0.0, 0.86);
    float dPanel = benchBox(bp, vec2(0.84, 0.265), 0.1);
    float vp = clamp((bp.y + 0.265) / 0.53, 0.0, 1.0);
    vec3 panelCol = mix(c0 * 0.78, c0, 0.25 + 0.75 * vp);
    panelCol = mix(panelCol, c2, 0.06 + 0.34 * up + 0.2 * smoothstep(0.55, 0.95, vp) * (0.4 + 0.6 * up));
    float seamB = 1.0 - smoothstep(0.014, 0.036, abs(abs(bp.x) - 0.28));
    panelCol = mix(panelCol, c1 * 0.66, seamB * 0.9);
    tile = benchPut(tile, inked(panelCol, dPanel), dPanel, 0.16, on);

    // Padded top rail, brighter at the crest of the wave.
    float dRail = benchBox(l - vec2(0.0, 1.215), vec2(0.93, 0.06), 0.055);
    vec3 railCol = mix(c2 * 0.68, c2, 0.25 + 0.75 * up);
    railCol = mix(railCol, c0, 0.22 * (1.0 - up));
    tile = benchPut(tile, inked(railCol, dRail), dRail, 0.09, on);

    // Legs, seat apron, seat cushion.
    float dLegs = min(benchBox(l - vec2(-0.66, 0.09), vec2(0.075, 0.09), 0.03),
      benchBox(l - vec2(0.66, 0.09), vec2(0.075, 0.09), 0.03));
    tile = benchPut(tile, inked(c1 * 0.78, dLegs), dLegs, 0.08, on);

    float dApron = benchBox(l - vec2(0.0, 0.25), vec2(0.93, 0.1), 0.05);
    vec3 apronCol = mix(c1, c0, 0.1) * 0.82;
    apronCol = mix(apronCol, c2, 0.2 * up);
    tile = benchPut(tile, inked(apronCol, dApron), dApron, 0.14, on);

    vec2 sp = l - vec2(0.0, 0.45);
    float dSeat = benchBox(sp, vec2(0.9, 0.14), 0.075);
    float ss = clamp((sp.y + 0.14) / 0.28, 0.0, 1.0);
    vec3 seatCol = mix(c0 * 0.84, c0, 0.3 + 0.7 * ss);
    float topL = smoothstep(0.5, 0.95, ss);
    seatCol = mix(seatCol, mix(c0, c2, 0.5 + 0.4 * up), topL * (0.5 + 0.4 * p_sheen * up));
    seatCol = mix(seatCol, c1 * 0.8, (1.0 - smoothstep(0.08, 0.42, ss)) * 0.5);
    float seamS = 1.0 - smoothstep(0.014, 0.036, abs(abs(sp.x) - 0.28));
    seatCol = mix(seatCol, c1 * 0.7, seamS * 0.8);
    tile = benchPut(tile, inked(seatCol, dSeat), dSeat, 0.16, on);

    // Armrest posts and padded caps at both ends.
    float dPost = min(benchBox(l - vec2(-0.955, 0.46), vec2(0.045, 0.22), 0.04),
      benchBox(l - vec2(0.955, 0.46), vec2(0.045, 0.22), 0.04));
    tile = benchPut(tile, inked(c1 * 0.82, dPost), dPost, 0.07, on);
    float dCap = min(benchBox(l - vec2(-0.94, 0.66), vec2(0.085, 0.05), 0.045),
      benchBox(l - vec2(0.94, 0.66), vec2(0.085, 0.05), 0.045));
    vec3 capCol = mix(c2 * 0.78, c2, 0.28 + 0.72 * up);
    tile = benchPut(tile, inked(capCol, dCap), dCap, 0.07, on);

    acc.rgb = mix(acc.rgb, tile.rgb, tile.a * on);
    acc.a = max(acc.a, tile.a * on);
  }
  acc.rgb *= 1.0 - 0.42 * p_shade;
  acc.rgb = mix(acc.rgb, c1 * (1.0 - 0.42 * p_shade), 0.18 * p_shade);
  return vec4(acc.rgb, acc.a);
}`,
});

/**
 * Two floor ripple rings on the theatre floor whose bright arc travels along with the wave crest, leaving a
 * glowing wake behind it. With a narrow spread the benches lift together and both rings pulse instead.
 */
export const theaterFloorWave = defineShape({
  name: 'theater-floor-wave',
  about: 'Two floor ripple rings whose bright arc travels with the wave crest and pulses when the benches lift together.',
  params: { tempo: 2, phase0: 0, spread: 0.55, strength: 1, headW: 0.34, wake: 0.42 },
  glsl: `vec4 shape(vec2 uv) {
  float ex = length(vec2(uv.x / 0.82, uv.y / 0.78));
  float d1 = (ex - 1.0) * 0.42;
  float d2 = (ex - 0.66) * 0.42;
  float outer = stroke(d1, 0.045);
  float inner = stroke(d2, 0.032);
  float lines = max(outer, inner * 0.72);
  float tm = p_tempo * U - p_phase0;
  float head = fract(tm - 0.25);
  float u = clamp(head / max(p_spread, 0.06), 0.0, 1.0);
  float cx = mix(-0.9, 0.9, u);
  float live = 1.0 - smoothstep(p_spread - 0.02, p_spread + 0.1, head);
  float uni = 1.0 - smoothstep(0.16, 0.34, p_spread);
  float pulse = 0.5 + 0.5 * sin(6.2831853 * (tm - 0.25));
  float dx = uv.x - cx;
  float band = halo(abs(dx), p_headW);
  float wakeE = halo(max(-dx, 0.0), p_wake) * 0.55 * step(dx, 0.0);
  float trav = clamp((band * 1.05 + wakeE) * live, 0.0, 1.0);
  float energy = mix(trav, pulse, uni);
  float rip = 0.5 + 0.5 * cos(dx * 15.0 + uv.y * 5.0 + tm * 6.2831853);
  float e = smoothstep(0.08, 0.85, energy);
  vec3 col = mix(c1 * 0.78, c0, e * 0.85);
  col = mix(col, c0, smoothstep(0.68, 1.0, energy) * (0.45 + 0.55 * rip));
  col *= 0.68 + 0.32 * p_strength;
  return vec4(col, lines);
}`,
});
