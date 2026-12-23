import { defineShape } from '../core/define.ts';

// Shared signed-distance helpers for the coach, its wheels and its cast shadow.
const SDF = `
float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
float sdBar(vec2 p, vec2 a, vec2 b, float w) {
  vec2 v = b - a;
  float h = clamp(dot(p - a, v) / max(dot(v, v), 1e-6), 0.0, 1.0);
  return length(p - a - v * h) - w;
}
float sdSpokes(vec2 p, float hubR, float reachR, float spokeW, float spokes, float phase) {
  float seg = 6.2831853 / max(spokes, 3.0);
  float a = atan(p.y, p.x + 1e-5) + phase;
  float k = floor(a / seg + 0.5);
  float ang = k * seg - phase;
  vec2 e = vec2(cos(ang), sin(ang));
  vec2 l = vec2(dot(p, e), dot(p, vec2(-e.y, e.x)));
  return sdBar(l, vec2(hubR * 0.55, 0.0), vec2(reachR, 0.0), spokeW);
}
float sdWheel(vec2 q, vec2 c, float R, float rimW, float hubR, float spokeW, float spokes) {
  vec2 p = q - c;
  float r = length(p);
  float rim = abs(r - (R - rimW * 0.5)) - rimW * 0.5;
  float hub = r - hubR;
  float spoke = sdSpokes(p, hubR, R - rimW * 0.7, spokeW, spokes, 0.0);
  return min(min(rim, hub), spoke);
}
// The whole stagecoach in side view: coach-local x to the front, height y up from the wheel contact line.
// detail 0 draws the fine fittings; detail 1 thickens the narrow parts for a readable cast shadow.
float carriageShape(vec2 q, float spokes, float detail) {
  float spokeW = mix(0.026, 0.050, detail);
  float rimW = mix(0.052, 0.070, detail);
  float hubR = mix(0.084, 0.102, detail);
  float d = min(sdWheel(q, vec2(-0.52, 0.41), 0.41, rimW, hubR, spokeW, spokes),
                sdWheel(q, vec2(0.62, 0.33), 0.33, rimW * 0.9, hubR * 0.88, spokeW * 0.92, spokes));
  // Chassis beam, springs and axle.
  d = min(d, sdBar(q, vec2(-0.54, 0.42), vec2(0.64, 0.34), mix(0.030, 0.038, detail)));
  d = min(d, sdBar(q, vec2(-0.60, 0.64), vec2(-0.52, 0.41), 0.032));
  d = min(d, sdBar(q, vec2(0.52, 0.64), vec2(0.62, 0.33), 0.030));
  // Cabin, roof cornice and roof rail posts.
  d = min(d, sdRoundBox(q - vec2(-0.22, 0.98), vec2(0.62, 0.34), 0.13));
  d = min(d, sdRoundBox(q - vec2(-0.22, 1.33), vec2(0.66, 0.06), 0.055));
  d = min(d, sdRoundBox(q - vec2(-0.84, 1.45), vec2(0.024, 0.075), 0.02));
  d = min(d, sdRoundBox(q - vec2(0.40, 1.45), vec2(0.024, 0.075), 0.02));
  // Roof luggage: a strapped trunk and a tied parcel.
  d = min(d, sdRoundBox(q - vec2(-0.26, 1.49), vec2(0.36, 0.105), 0.05));
  d = min(d, sdRoundBox(q - vec2(0.18, 1.45), vec2(0.14, 0.072), 0.035));
  // Rear boot.
  d = min(d, sdRoundBox(q - vec2(-0.94, 0.86), vec2(0.11, 0.17), 0.05));
  // Driver's box, backrest, footboard and foot rail.
  d = min(d, sdRoundBox(q - vec2(0.56, 1.03), vec2(0.20, 0.15), 0.055));
  d = min(d, sdRoundBox(q - vec2(0.40, 1.23), vec2(0.05, 0.11), 0.03));
  d = min(d, sdBar(q, vec2(0.74, 0.93), vec2(0.98, 0.74), 0.034));
  d = min(d, sdRoundBox(q - vec2(0.98, 0.725), vec2(0.045, 0.022), 0.015));
  // Front coach lantern and its bracket.
  d = min(d, sdRoundBox(q - vec2(0.88, 1.22), vec2(0.052, 0.072), 0.018));
  d = min(d, sdRoundBox(q - vec2(0.88, 1.305), vec2(0.068, 0.022), 0.012));
  d = min(d, sdBar(q, vec2(0.76, 1.19), vec2(0.84, 1.22), 0.018));
  // Shafts reaching down to rest their tips on the road, and their crossbar.
  d = min(d, sdBar(q, vec2(0.76, 0.80), vec2(1.60, 0.03), mix(0.030, 0.038, detail)));
  d = min(d, sdBar(q, vec2(1.30, 0.29), vec2(1.42, 0.50), mix(0.024, 0.032, detail)));
  // Coachman's whip above the box (drawn on the coach only).
  if (detail < 0.5) {
    d = min(d, sdBar(q, vec2(0.66, 1.17), vec2(0.78, 1.39), 0.014));
    d = min(d, sdBar(q, vec2(0.78, 1.39), vec2(0.90, 1.53), 0.011));
  }
  return d;
}
`;

export const nightMoon = defineShape({
  name: 'moonlit-moon',
  about: 'A cratered full moon with a soft halo, thin night cloud, stars and a faint moonbeam shaft.',
  params: { moon: 0.36, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rd = r - p_moon;
  vec3 col = vec3(0.0);
  float alpha = 0.0;
  if (EDGE >= 0.2) {
    float hR = 0.70 - 0.45 * p_moon;
    float h1 = halo(max(r - p_moon * 0.8, 0.0), hR);
    float h2 = halo(max(r - p_moon, 0.0), 0.26);
    col = mix(c1, c2, 0.62) * (0.55 * h1 + 0.50 * h2);
    alpha = clamp(0.42 * h1 * h1 + 0.52 * h2, 0.0, 0.90);
    // Moonbeam shaft slanting down to the right across the panel.
    float sh = 1.0 - smoothstep(0.0, 0.30, abs((uv.x - 0.20) * 0.72 + (uv.y + 0.05) * 0.54));
    float shA = sh * (1.0 - smoothstep(-0.15, 0.95, uv.y)) * 0.12;
    col = mix(col, c2, shA * 1.5);
    alpha = max(alpha, shA * 1.1);
    // Thin cloud wisps drifting across the lower half of the moon.
    vec2 w1 = vec2(uv.x * 1.7 + p_phase * 0.47, uv.y * 6.2 + p_phase * 1.3);
    vec2 w2 = vec2(uv.x * 2.4 - p_phase * 0.31, uv.y * 9.0 + 4.2);
    float cloud = smoothstep(0.54, 0.86, vnoise(w1)) * (1.0 - smoothstep(0.10, 0.46, abs(uv.y - 0.12)))
      + 0.7 * smoothstep(0.58, 0.88, vnoise(w2)) * (1.0 - smoothstep(0.06, 0.32, abs(uv.y + 0.26)));
    cloud *= smoothstep(-0.95, -0.35, uv.x + 0.08);
    col = mix(col, mix(c1, c2, 0.45), clamp(cloud, 0.0, 1.0) * 0.72);
    alpha = max(alpha, clamp(cloud, 0.0, 1.0) * 0.62);
    // A few stars around the moon.
    vec2 sg = uv * 2.4 + vec2(0.73, 0.41) + p_phase * 0.6;
    vec2 si = floor(sg);
    vec2 sf = fract(sg) - 0.5;
    float star = step(0.80, hash21(si + 3.7)) * max(0.0, 0.085 - length(sf)) * 24.0;
    star *= 1.0 - smoothstep(p_moon * 1.25, p_moon * 1.6, r);
    col = mix(col, c0, clamp(star, 0.0, 1.0));
    alpha = max(alpha, clamp(star, 0.0, 1.0));
  } else {
    // Flat themes: a crisp ring stands in for the soft halo.
    float ring = abs(r - (p_moon + 0.16)) - 0.048;
    col = mix(c1, c2, 0.35);
    alpha = fillw(ring, 0.18);
  }
  // Moon disc with soft craters.
  vec2 m = uv / max(p_moon, 0.01) + vec2(0.22 * (hash21(vec2(p_phase, 1.7)) - 0.5), 0.0);
  float crater = min(min(length(m - vec2(-0.36, 0.28)) - 0.24, length(m - vec2(0.28, 0.10)) - 0.17),
                     min(length(m - vec2(-0.08, -0.36)) - 0.15, length(m - vec2(0.44, -0.32)) - 0.10));
  vec3 moon = mix(c0, c2, 0.12 + 0.26 * clamp(r / p_moon, 0.0, 1.0));
  float crM = fillw(crater, 0.22);
  moon = mix(moon, mix(c1, c2, 0.32), 0.50 * crM);
  moon = mix(moon, c2, 0.18 * (1.0 - smoothstep(0.0, 0.60, crater + 0.20)) * fillw(rd + 0.06, 0.3));
  float disc = fillw(rd, 0.55);
  col = mix(col, inked(moon, rd), disc);
  alpha = mix(alpha, 1.0, disc);
  return vec4(col, alpha);
}`,
});

export const moonlitLane = defineShape({
  name: 'moonlit-lane',
  about: 'A cobbled country lane lit by a pool of moonlight, with a kerb and dark grassy far bank.',
  params: { cx: 0, cy: 0, hx: 1, hy: 1, cols: 11, beam: 0, grain: 0, paper: 0 },
  glsl: `${SDF}
vec4 shape(vec2 uv) {
  vec2 g = vec2(p_cx, p_cy) + uv * vec2(p_hx, p_hy);
  float pp = p_paper;
  float ragged = 0.10 * (vnoise(g * 1.5 + p_grain) - 0.5) + 0.05 * (vnoise(g * 3.9 + 2.0) - 0.5);
  float bound = sdRoundBox(g - vec2(p_cx, p_cy), vec2(p_hx - 0.32, p_hy - 0.32), 0.62) + ragged;
  float cover = 1.0 - smoothstep(-0.34, 0.0, bound);
  if (EDGE < 0.2) cover = fillw(bound, 0.35);
  if (cover <= 0.0) return vec4(0.0);
  float yFar = 0.66;
  float yNear = -2.40;
  // Soft pool of moonlight on the lane, drifting with the lowering moon.
  vec2 poolC = vec2(-0.20 + 0.75 * p_beam, 0.08 - 0.30 * p_beam);
  float poolD = length((g - poolC) / vec2(2.35, 1.85));
  float pool = halo(max(poolD - 0.30, 0.0), 1.15);
  float lum = 0.22 + 0.78 * pool;

  // ---- Near verge (below the lane): dark mossy earth.
  float nearN = fbm(g * vec2(2.3, 3.1) + p_grain);
  vec3 nearCol = mix(c1 * mix(0.62, 0.84, pp), c0 * mix(0.52, 0.76, pp), 0.22 + 0.40 * nearN) * (mix(0.46, 0.72, pp) + mix(0.54, 0.30, pp) * pool);

  // ---- Cobbled lane.
  float sw = 4.0 / max(p_cols, 2.0);
  float sh = sw * 0.72;
  float rowF = (g.y - yNear) / sh;
  float row = floor(rowF);
  float stagger = 0.5 * mod(row, 2.0) + 0.34 * (hash21(vec2(row, p_grain)) - 0.5);
  float colF = g.x / sw + stagger;
  vec2 id = vec2(floor(colF), row);
  float st = hash21(id + p_grain * 1.7);
  vec2 jit = (vec2(hash21(id + p_grain + 17.3), hash21(id + p_grain + 41.1)) - 0.5) * 0.17;
  vec2 c = vec2((id.x + 0.5 - stagger) * sw, yNear + (row + 0.5) * sh) + jit * sw;
  vec2 q = g - c;
  float dStone = sdRoundBox(q, vec2(0.41 * sw, 0.38 * sh), 0.19 * sh + 0.10 * sw * st);
  float stone = 1.0 - smoothstep(-0.026, 0.026, dStone);
  vec3 jointCol = mix(c1, c0, 0.08) * (mix(0.10, 0.48, pp) + mix(0.14, 0.26, pp) * pool);
  float side = clamp(0.50 - 0.50 * (q.x / sw * 0.80 - q.y / sh * 0.70) + 0.24 * (st - 0.5), 0.0, 1.0);
  vec3 stoneCol = mix(c1, c0, 0.16 + 0.72 * side) * (0.78 + 0.42 * st);
  stoneCol = mix(stoneCol, mix(c0, c2, 0.45), 0.30 * smoothstep(0.0, 0.22, q.y / sh) * side);
  // Bevel: a moonlit lip on the upper-left edge and a darker lower edge.
  float bevel = smoothstep(0.0, -0.060 * sw, dStone);
  float lip = clamp(-(q.x * 0.72 - q.y * 0.69) / (0.40 * sw) + 0.5, 0.0, 1.0);
  stoneCol = mix(stoneCol, c2, 0.46 * bevel * lip);
  stoneCol *= mix(0.66, 0.82, pp) + mix(0.34, 0.18, pp) * smoothstep(-0.11 * sw, -0.015 * sw, dStone);
  vec3 lane = mix(jointCol, stoneCol * (mix(0.40, 0.86, pp) + mix(0.84, 0.44, pp) * pool), stone);
  // Kerb shadow along the far lip of the lane.
  lane *= mix(mix(0.48, 0.68, pp), 1.0, smoothstep(yFar, yFar - 0.16, g.y));
  // Worn wheel tracks.
  float track = 1.0 - smoothstep(0.0, 0.70, min(abs(g.y + 0.16), abs(g.y - 0.24)));
  lane = mix(lane, lane * 1.14 + c2 * 0.05 * pool, track * 0.35 * stone);

  // ---- Far verge: kerb blocks and a grassy bank behind the lane.
  float kx = g.x / 0.80 + 0.31 * hash21(vec2(floor(g.y * 4.0), p_grain));
  float ki = floor(kx);
  float kf = fract(kx);
  float ktone = hash21(vec2(ki, p_grain + 2.3));
  float kerbTop = yFar + 0.22;
  float inKerb = smoothstep(yFar - 0.02, yFar + 0.02, g.y) * (1.0 - smoothstep(kerbTop - 0.02, kerbTop + 0.02, g.y));
  float kjoint = smoothstep(0.045, 0.09, kf) * (1.0 - smoothstep(0.91, 0.955, kf));
  float kl = smoothstep(yFar, kerbTop, g.y);
  vec3 kerbCol = mix(c1, c0, 0.20 + 0.44 * kl + 0.20 * ktone) * (mix(0.58, 0.92, pp) + mix(0.58, 0.40, pp) * pool);
  kerbCol = mix(kerbCol, mix(c2, c0, 0.30 + 0.25 * ktone), 0.40 + 0.16 * kl);
  kerbCol = mix(kerbCol, c2, 0.30 * smoothstep(kerbTop - 0.06, kerbTop - 0.005, g.y) * (0.6 + 0.4 * ktone));
  kerbCol = mix(kerbCol * mix(0.38, 0.62, pp), kerbCol, kjoint);
  float bankN = fbm(g * vec2(1.9, 2.7) + p_grain * 2.1);
  float bladeN = vnoise(vec2(g.x * 14.0, g.y * 5.5 + 3.0));
  vec3 bankCol = mix(c1 * mix(0.34, 0.52, pp), c0 * mix(0.26, 0.42, pp), 0.16 + 0.50 * bankN) * (mix(0.36, 0.62, pp) + mix(0.56, 0.38, pp) * pool);
  bankCol += c2 * mix(0.16, 0.26, pp) * smoothstep(0.58, 0.95, bladeN) * bankN * (0.4 + 0.6 * pool);
  bankCol *= 1.0 - mix(0.40, 0.28, pp) * smoothstep(kerbTop + 0.08, kerbTop + 0.55, g.y);
  vec3 farCol = mix(bankCol, kerbCol, inKerb);

  // ---- Assemble the three regions with crisp seams.
  vec3 col = nearCol;
  col = mix(col, lane, smoothstep(yNear - 0.02, yNear + 0.02, g.y));
  col = mix(col, farCol, smoothstep(yFar - 0.015, yFar + 0.015, g.y));
  return vec4(col, cover);
}`,
});

export const carriageCast = defineShape({
  name: 'carriage-cast',
  about: 'The sheared, stretching cast shadow of a spoked stagecoach on the ground, with penumbra and umbra passes.',
  params: { cx: 0, cy: 0, hx: 1, hy: 1, sx: 1, sy: -0.5, k: 1, spokes: 12, soft: 0.04, fringe: 0, tint: 0, paper: 0 },
  glsl: `${SDF}
vec4 shape(vec2 uv) {
  vec2 g = vec2(p_cx, p_cy) + uv * vec2(p_hx, p_hy);
  float pp = p_paper;
  // Invert the shadow shear: g = (k * X + Sx * H, Sy * H) in coach-local height H.
  float H = g.y / (p_sy < -0.015 ? p_sy : -0.015);
  float X = (g.x - p_sx * H) / p_k;
  float d = carriageShape(vec2(X, H), p_spokes, 1.0);
  float t = clamp(H / 1.6, 0.0, 1.0);
  if (p_fringe > 0.5) {
    if (EDGE < 0.2) return vec4(0.0);
    float blur = p_soft * (0.90 + 1.50 * t);
    float cov = 1.0 - smoothstep(-blur * 1.7, blur * 1.7, d);
    vec3 fringe = mix(c1, c0, 0.24 + 0.18 * t) * mix(0.36 + 0.10 * t, 0.66 + 0.12 * t, pp);
    fringe = mix(fringe, mix(c2, c1, 0.35) * 0.55, 0.26);
    fringe = mix(fringe, c2, p_tint * 0.78);
    return vec4(fringe, cov);
  }
  float blur = p_soft * (0.30 + 0.55 * t);
  float cov = 1.0 - smoothstep(-blur, blur, d);
  if (EDGE < 0.2) cov = fillw(d, 0.16);
  vec3 shade = mix(c1, c0, mix(0.15 + 0.16 * t, 0.30 + 0.18 * t, pp)) * mix(0.080 + 0.050 * t, 0.46 + 0.12 * t, pp);
  shade = mix(shade, mix(c0, c2, 0.35), p_tint * 0.74);
  return vec4(shade, cov);
}`,
});

export const coachWheels = defineShape({
  name: 'coach-wheels',
  about: 'A pair of spoked wooden carriage wheels with iron tyres and hubs, in near or far tone.',
  params: { spokes: 12, phase: 0, tone: 0, paper: 0 },
  glsl: `${SDF}
vec4 wheelPaint(vec2 q, vec2 c, float R, float spokes, float phase, float tone) {
  vec2 p = q - c;
  float r = length(p);
  float rimW = R * 0.120;
  float hubR = R * 0.21;
  float spokeW = R * 0.066;
  float rim = abs(r - (R - rimW * 0.5)) - rimW * 0.5;
  float hub = r - hubR;
  float spoke = sdSpokes(p, hubR, R - rimW * 0.78, spokeW, spokes, phase);
  float d = min(min(rim, hub), spoke);
  float nl = clamp(0.5 + 0.5 * (-0.62 * p.x + 0.78 * p.y) / R, 0.0, 1.0);
  float band = rimW * 0.42;
  float tyre = abs(r - (R - band * 0.5)) - band * 0.5;
  vec3 wood = mix(c1, c0, 0.22 + 0.52 * nl);
  vec3 iron = mix(c1 * mix(0.42, 0.62, p_paper), c2, 0.24 + 0.55 * nl);
  vec3 hubCol = mix(c1, c0, 0.12 + 0.30 * nl) * mix(0.74, 0.92, p_paper);
  vec3 col = wood;
  col = mix(col, iron, fillw(tyre, 0.06));
  // Spoke edge toward the moon.
  float spokeEdge = fillw(spoke, 0.05) - fillw(spoke + 0.016, 0.05);
  col = mix(col, c2, 0.44 * spokeEdge * (0.35 + 0.65 * nl));
  col = mix(col, hubCol, fillw(hub, 0.08));
  col = mix(col, mix(c2, c0, 0.45), fillw(r - hubR * 0.42, 0.05) * 0.94);
  // Seam between the wooden felloe and the iron tyre.
  float seam = abs(r - (R - rimW)) - 0.009;
  col = mix(col, mix(c1, c0, 0.14) * mix(0.72, 0.86, p_paper), fillw(seam, 0.05) * 0.75);
  // Tone down the far wheels so the near pair reads in front.
  col = mix(col, mix(c1, c0, 0.14) * mix(0.40, 0.62, p_paper), tone * 0.74);
  return vec4(inked(col, d), fillw(d, 0.08));
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(0.01, 0.41) + uv * vec2(1.03, 0.49);
  vec4 a = wheelPaint(q, vec2(-0.52, 0.41), 0.41, p_spokes, p_phase, p_tone);
  vec4 b = wheelPaint(q, vec2(0.62, 0.33), 0.33, p_spokes, p_phase * 1.3 + 0.4, p_tone);
  return a.a >= b.a ? a : b;
}`,
});

export const stageCoach = defineShape({
  name: 'stage-coach',
  about: 'A moonlit stagecoach in side view: panelled cabin with a glazed window, roof luggage, driver box, boot, lantern and shafts.',
  params: { spokes: 12, grain: 0, paper: 0 },
  glsl: `${SDF}
vec4 shape(vec2 uv) {
  vec2 q = vec2(0.29, 0.80) + uv * vec2(1.40, 0.84);
  float pp = p_paper;
  float d = carriageShape(q, p_spokes, 0.0);
  if (fillw(d, 0.08) <= 0.0) return vec4(0.0);
  float nl = clamp(0.52 + 0.50 * (-0.62 * (q.x - 0.12) + 0.78 * (q.y - 0.94)) / 1.3, 0.0, 1.0);
  // Chassis, springs and brackets.
  vec3 col = mix(c1, c0, 0.10 + 0.30 * nl) * mix(0.56, 0.84, pp);
  // Shafts and crossbar.
  float dShaft = min(sdBar(q, vec2(0.76, 0.80), vec2(1.60, 0.03), 0.028), sdBar(q, vec2(1.30, 0.29), vec2(1.42, 0.50), 0.022));
  col = mix(col, mix(c1, c0, 0.34 + 0.46 * nl), fillw(dShaft, 0.12));
  col = mix(col, c2, fillw(sdBar(q, vec2(1.50, 0.085), vec2(1.60, 0.03), 0.038), 0.08) * 0.85);
  // Rear boot.
  float dBoot = sdRoundBox(q - vec2(-0.94, 0.86), vec2(0.11, 0.17), 0.05);
  float mBoot = fillw(dBoot, 0.12);
  col = mix(col, mix(c1, c0, 0.16 + 0.54 * nl) * mix(0.86, 1.0, pp), mBoot);
  col = mix(col, mix(c0, c2, 0.35), mBoot * fillw(abs(q.y - 0.72) - 0.014, 0.05) * 0.8);
  // Cabin body.
  float dBody = sdRoundBox(q - vec2(-0.22, 0.98), vec2(0.62, 0.34), 0.13);
  float mBody = fillw(dBody, 0.16);
  vec3 body = mix(c1, c0, 0.16 + 0.68 * nl);
  // Moonlit top-left rim on the cabin.
  body = mix(body, mix(c0, c2, 0.55), 0.50 * smoothstep(-0.070, -0.005, dBody) * clamp(0.4 + nl, 0.0, 1.0));
  // Belt rail and lower panel moulding.
  body = mix(body, mix(c1, c2, 0.45), fillw(abs(q.y - 0.88) - 0.016, 0.05) * 0.8);
  float dPanel = abs(sdRoundBox(q - vec2(-0.30, 0.76), vec2(0.28, 0.085), 0.04)) - 0.010;
  body = mix(body, mix(c1, c2, 0.40), 0.65 * fillw(dPanel, 0.05));
  // Arched cabin window.
  float dWin = sdRoundBox(q - vec2(-0.22, 1.10), vec2(0.235, 0.165), 0.115);
  body = mix(body, mix(c2, c0, 0.25) * 0.95, fillw(dWin + 0.040, 0.12));
  float mWin = fillw(dWin, 0.12);
  vec3 glass = mix(c1, c0, 0.10) * mix(0.32, 0.58, pp);
  // Curtains folded at the sides.
  float curtain = smoothstep(0.085, 0.155, abs(q.x + 0.22));
  float folds = 0.72 + 0.28 * sin((q.x + 0.22) * 95.0 + p_grain * 2.0);
  glass = mix(glass, mix(c2, c1, 0.48) * (0.58 + 0.34 * folds), curtain * 0.85);
  // A sliver of moon reflection on the pane.
  float glint = abs(length(q - vec2(-0.31, 1.11)) - 0.092) - 0.019;
  glass = mix(glass, mix(c2, c0, 0.72), fillw(max(glint, dWin + 0.02), 0.06) * 0.82);
  body = mix(body, glass, mWin);
  // Window mullions.
  float mul = min(abs(q.x + 0.22) - 0.013, abs(q.y - 1.095) - 0.012);
  body = mix(body, mix(c2, c0, 0.30), mWin * fillw(mul, 0.05) * 0.9);
  // Door handle.
  body = mix(body, c2, fillw(length(q - vec2(0.02, 0.82)) - 0.020, 0.04) * 0.9);
  col = mix(col, body, mBody);

  // Roof cornice and rail posts.
  float dCornice = sdRoundBox(q - vec2(-0.22, 1.33), vec2(0.66, 0.06), 0.055);
  col = mix(col, mix(c1, c2, 0.55 + 0.35 * nl), fillw(dCornice, 0.16));
  col = mix(col, mix(c1, c0, 0.25 + 0.45 * nl), fillw(abs(q.y - 1.385) - 0.018, 0.05) * fillw(dCornice - 0.02, 0.1) * 0.7);
  float dPost = min(sdRoundBox(q - vec2(-0.84, 1.45), vec2(0.024, 0.075), 0.02), sdRoundBox(q - vec2(0.40, 1.45), vec2(0.024, 0.075), 0.02));
  col = mix(col, mix(c2, c1, 0.25), fillw(dPost, 0.08));

  // Roof luggage: strapped trunk and tied parcel.
  float dTrunk = sdRoundBox(q - vec2(-0.26, 1.49), vec2(0.36, 0.105), 0.05);
  float mTrunk = fillw(dTrunk, 0.12);
  vec3 trunk = mix(c1, c0, 0.22 + 0.56 * nl) * 0.92;
  trunk *= 0.86 + 0.14 * hash21(vec2(floor(q.x * 22.0), p_grain));
  float strap = abs(abs(q.x + 0.26) - 0.18) - 0.020;
  trunk = mix(trunk, mix(c2, c1, 0.30), fillw(strap, 0.06) * 0.85);
  col = mix(col, trunk, mTrunk);
  col = mix(col, mix(c2, c0, 0.5), mTrunk * fillw(max(abs(abs(q.x + 0.26) - 0.18) - 0.042, abs(q.y - 1.445) - 0.020) - 0.008, 0.04) * 0.9);
  float dParcel = sdRoundBox(q - vec2(0.18, 1.45), vec2(0.14, 0.072), 0.035);
  vec3 parcel = mix(c0, c2, 0.42) * (0.72 + 0.28 * nl);
  float string = min(abs(q.x - 0.18), abs(q.y - 1.45));
  parcel = mix(parcel, mix(c1, c2, 0.35), fillw(string - 0.012, 0.05) * 0.9);
  col = mix(col, parcel, fillw(dParcel, 0.10));

  // Driver's box, backrest and footboard.
  float dBox = sdRoundBox(q - vec2(0.56, 1.03), vec2(0.20, 0.15), 0.055);
  float mBox = fillw(dBox, 0.14);
  vec3 box = mix(c1, c0, 0.16 + 0.58 * nl);
  box = mix(box, mix(c2, c0, 0.55), 0.72 * smoothstep(1.125, 1.165, q.y));
  box = mix(box, mix(c1, c2, 0.40), 0.62 * fillw(abs(sdRoundBox(q - vec2(0.56, 1.01), vec2(0.15, 0.085), 0.035)) - 0.010, 0.05));
  col = mix(col, box, mBox);
  float dBack = sdRoundBox(q - vec2(0.40, 1.23), vec2(0.05, 0.11), 0.03);
  col = mix(col, mix(c1, c0, 0.30 + 0.50 * nl), fillw(dBack, 0.10));
  float dStep = sdBar(q, vec2(0.74, 0.93), vec2(0.98, 0.74), 0.030);
  col = mix(col, mix(c1, c0, 0.25 + 0.50 * nl), fillw(dStep, 0.12));
  col = mix(col, mix(c2, c0, 0.45), fillw(sdBar(q, vec2(0.76, 0.95), vec2(1.00, 0.76), 0.012), 0.06) * 0.85);
  col = mix(col, mix(c1, c0, 0.22 + 0.45 * nl), fillw(sdRoundBox(q - vec2(0.98, 0.725), vec2(0.045, 0.022), 0.015), 0.08));

  // Lantern cap and bracket (the glowing pane is its own layer).
  col = mix(col, mix(c1, c0, 0.30 + 0.45 * nl), fillw(sdRoundBox(q - vec2(0.88, 1.305), vec2(0.068, 0.022), 0.012), 0.08));
  col = mix(col, mix(c2, c0, 0.35), fillw(sdBar(q, vec2(0.76, 1.19), vec2(0.84, 1.22), 0.018), 0.08));
  col = mix(col, mix(c2, c0, 0.40), fillw(sdRoundBox(q - vec2(0.88, 1.145), vec2(0.058, 0.016), 0.010), 0.08));

  // Coachman's whip.
  float dWhip = min(sdBar(q, vec2(0.66, 1.17), vec2(0.78, 1.39), 0.014), sdBar(q, vec2(0.78, 1.39), vec2(0.90, 1.53), 0.011));
  col = mix(col, mix(c2, c0, 0.55), fillw(dWhip, 0.08) * 0.92);

  return vec4(inked(col, d), fillw(d, 0.07));
}`,
});

export const lanternGlow = defineShape({
  name: 'coach-lantern-glow',
  about: 'A warm coach lantern pane with a soft halo, or a crisp diamond flare in the flat themes.',
  params: { lamp: 1 },
  glsl: `${SDF}
vec4 shape(vec2 uv) {
  vec2 q = vec2(0.88, 1.22) + uv * vec2(0.50, 0.50);
  vec2 c = vec2(0.88, 1.22);
  float r = length(q - c);
  float glass = sdRoundBox(q - vec2(0.88, 1.215), vec2(0.030, 0.056), 0.016);
  float gM = fillw(glass, 0.12);
  vec3 core = mix(c2, c0, 0.60 + 0.40 * (1.0 - clamp(r / 0.06, 0.0, 1.0)));
  vec3 col = core;
  float alpha = gM;
  if (EDGE >= 0.2) {
    float h = halo(max(r - 0.035, 0.0), 0.20 * p_lamp);
    vec3 haloCol = mix(c2, c0, 0.20 + 0.42 * h);
    float aHalo = clamp(h * (0.55 + 0.26 * p_lamp), 0.0, 0.9);
    col = mix(haloCol, core, gM);
    alpha = max(aHalo, gM);
  } else {
    float dia = (abs(q.x - 0.88) + abs(q.y - 1.22)) * 0.72 - 0.11 * p_lamp;
    float mDia = fillw(dia, 0.2);
    col = mix(mix(c2, c0, 0.30), core, gM);
    alpha = max(mDia, gM);
  }
  // Lantern mullion bars across the pane.
  float bar = min(abs(q.x - 0.88) - 0.006, abs(q.y - 1.215) - 0.014);
  col = mix(col, mix(c1, c2, 0.35), gM * fillw(bar, 0.06) * 0.72);
  return vec4(col, alpha);
}`,
});

export const lampPool = defineShape({
  name: 'coach-lamp-pool',
  about: 'The warm oval pool of lantern light on the cobbles beneath the coach’s lantern.',
  params: { lamp: 1 },
  glsl: `
vec4 shape(vec2 uv) {
  vec2 q = vec2(0.95, -0.10) + uv * vec2(0.92, 0.44);
  vec2 d = (q - vec2(0.98, -0.08)) / vec2(0.52 * p_lamp, 0.23 * p_lamp);
  float r = length(d);
  float core = 1.0 - smoothstep(0.10, 1.0, r);
  vec3 col = mix(c2, c0, 0.18 + 0.50 * core);
  float alpha;
  if (EDGE >= 0.2) {
    float glint = 0.78 + 0.22 * vnoise(q * vec2(9.0, 6.0));
    alpha = core * (0.30 + 0.24 * p_lamp) * glint;
    col = mix(col, c2, 0.28 * (1.0 - core));
  } else {
    alpha = fillw(r - 1.0, 0.4);
    col = mix(col, c2, 0.36);
  }
  return vec4(col, alpha);
}`,
});
