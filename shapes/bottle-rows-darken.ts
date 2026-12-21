import { defineShape } from '../core/define.ts';

// Isotropic helpers: every shape works in "q" units, where 1 q is half a bottle height, so round corners and
// soft edges stay even across layers of different quad size.
const sdf = `
float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float sminS(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
`;

/** A shelf row of bottle silhouettes, backlit when lit and deep glass when their light dies. */
export const bottleRow = defineShape({
  name: 'bottle-row',
  about: 'A row of rounded bottles with glass shine and liquid that darken one after another.',
  params: { count: 5, spacing: 0.82, fill: 0.78, level: 0.62, span: 3, t0: 0.24, step: 0.1, switchDur: 0.16, seed: 0.5, calm: 0 },
  glsl: `${sdf}
vec4 shape(vec2 uv) {
  float n = max(1.0, floor(p_count + 0.5));
  float qx = uv.x * p_span;
  float qy = uv.y * 1.45;
  float cs = max(0.1, p_spacing);
  float total = n * cs;
  float fcell = (qx + total * 0.5) / cs;
  float col = clamp(floor(fcell), 0.0, n - 1.0);
  float lx = qx - ((col + 0.5) * cs - total * 0.5);
  float h1 = hash21(vec2(col + 0.5, p_seed * 37.0));
  float h2 = hash21(vec2(col + 7.5, p_seed * 53.0 + 3.0));
  float h3 = hash21(vec2(col + 13.5, p_seed * 71.0 + 5.0));
  float hgt = 0.87 + 0.13 * h2;
  float bw = p_fill * cs * (0.88 + 0.12 * h1);
  // Local bottle coordinates: base at 0, rising up the silhouette.
  vec2 b = vec2(lx, (qy + 0.92) / hgt);
  float rBody = 0.175;
  float dBody = sdRoundBox(b - vec2(0.0, 0.52), vec2(bw - rBody, 0.33), rBody);
  float nw = max(bw * 0.36, 0.10);
  float dNeck = sdRoundBox(b - vec2(0.0, 1.33), vec2(nw - 0.05, 0.22), 0.05);
  float dShoulder = sminS(dBody, dNeck, 0.32);
  float dLip = sdRoundBox(b - vec2(0.0, 1.62), vec2(nw * 1.28 - 0.035, 0.022), 0.035);
  float dCork = sdRoundBox(b - vec2(0.0, 1.76), vec2(nw * 0.78 - 0.03, 0.065), 0.03);
  float dGlass = min(dShoulder, dLip);
  float dAll = min(dGlass, dCork);
  // The darkening passes bottle by bottle along the row.
  float tdark = p_t0 + col * p_step;
  float lit = 1.0 - smoothstep(0.0, max(0.02, p_switchDur), T - tdark);
  // Liquid with a slow meniscus sway.
  float yL = mix(0.08, 0.92, p_level);
  yL += 0.016 * (1.0 - 0.7 * p_calm) * sin(lx * 13.0 + p_seed * 6.283 + T * 1.5);
  float dLiq = max(dBody, b.y - yL);
  float liq = fillw(dLiq, 0.5);
  // Lit glass and glowing liquid.
  vec3 glass = mix(c0, c1, 0.35);
  vec3 dye = mix(mix(c0, c1, 0.15), c2, smoothstep(yL - 0.42, yL, b.y));
  vec3 bodyCol = mix(glass, dye, liq);
  float men = fillw(abs(b.y - yL) - 0.026, 0.22);
  bodyCol = mix(bodyCol, c1 * 0.85, 0.7 * men * liq);
  float shineD = sdRoundBox(b - vec2(-bw * 0.5, 0.58), vec2(0.026 + 0.016 * h3, 0.34), 0.03);
  float shine = fillw(shineD, 0.12);
  bodyCol = mix(bodyCol, c2, 0.58 * shine);
  float corkCov = fillw(dCork, 0.2) * (1.0 - fillw(dLip, 0.2));
  bodyCol = mix(bodyCol, mix(c1, c0, 0.32), corkCov);
  float edge = stroke(dGlass + 0.04, 0.03);
  bodyCol = mix(bodyCol, c2, 0.42 * edge);
  // The unlit bottle: a deep glass silhouette with a thin catch-light rim.
  vec3 darkCol = c1 * 0.42;
  darkCol = mix(darkCol, c1 * 0.95, 0.66 * edge);
  darkCol = mix(darkCol, c1 * 0.85, 0.5 * shine);
  darkCol = mix(darkCol, c1 * 0.58, corkCov);
  vec3 baseCol = mix(darkCol, bodyCol, lit);
  float cover = fill(dAll);
  vec3 colIn = inked(baseCol, dAll / 1.45);
  vec3 outC = mix(c0, c2, 0.15);
  float haloA = 0.0;
  if (EDGE >= 0.2) haloA = lit * 0.16 * halo(max(dAll, 0.0), 0.36);
  vec3 finalCol = mix(outC, colIn, cover);
  finalCol = mix(finalCol, c2, haloA * (1.0 - cover) * 0.25);
  return vec4(finalCol, max(cover, haloA));
}`,
});

/** The backlight panels and lamp strips behind every shelf, dimming column by column with the bottles. */
export const rackGlow = defineShape({
  name: 'rack-glow',
  about: 'Backlit shelf panels and thin lamp strips that dim from left to right as the bottles darken.',
  params: {
    rows: 3, count: 5, spacing: 0.82, span: 4, sy: 2, qyc: 0, pitch: 2.32,
    t0: 0.24, rowSpan: 0.48, colStep: 0.1, switchDur: 0.16,
  },
  glsl: `${sdf}
vec4 shape(vec2 uv) {
  float qx = uv.x * p_span;
  float qy = uv.y * p_sy + p_qyc;
  float n = max(1.0, floor(p_count + 0.5));
  float cs = max(0.1, p_spacing);
  float panelW = n * cs * 0.5 + 0.50;
  float stripW = n * cs * 0.5 + 0.34;
  float fx = (qx + n * cs * 0.5) / cs;
  vec3 col = vec3(0.0);
  float a = 0.0;
  for (int r = 0; r < 4; r++) {
    float on = step(float(r) + 0.5, p_rows);
    float ry = qy + float(r) * p_pitch;
    float td = p_t0 + float(r) * p_rowSpan + (fx - 0.5) * p_colStep;
    float lit = 1.0 - smoothstep(td, td + p_switchDur * 1.8, T);
    float dP = sdRoundBox(vec2(qx, ry - 0.86), vec2(panelW - 0.20, 0.62), 0.20);
    float dI = sdRoundBox(vec2(qx, ry - 0.88), vec2(panelW - 0.54, 0.48), 0.24);
    float dS = sdRoundBox(vec2(qx, ry - 1.95), vec2(stripW - 0.05, 0.012), 0.04);
    vec3 pcol = mix(c1 * 0.16, mix(c0, c2, 0.04), lit);
    float inner = fillw(dI, 0.6);
    pcol = mix(pcol, mix(c1 * 0.20, mix(c0, c2, 0.34), lit), 0.68 * inner);
    float covP;
    if (EDGE >= 0.2) covP = 0.30 * halo(max(dP, 0.0), 0.40);
    else covP = fillw(dP, 0.6);
    float covS = fillw(dS, 0.07);
    vec3 scol = mix(c1 * 0.20, mix(c0, c2, 0.55), lit);
    float cover = max(covP, covS) * on;
    vec3 rcol = mix(pcol, scol, covS / max(max(covP, covS), 0.001));
    if (cover > a) { a = cover; col = rcol; }
  }
  return vec4(col, a);
}`,
});

/** The wooden shelf boards that carry the rows. */
export const rackShelf = defineShape({
  name: 'rack-shelf',
  about: 'Evenly spaced wooden shelf boards with a lit front edge.',
  params: { rows: 3, span: 4, sy: 2, qyc: 0, pitch: 2.32, hw: 3 },
  glsl: `${sdf}
vec4 shape(vec2 uv) {
  float qx = uv.x * p_span;
  float qy = uv.y * p_sy + p_qyc;
  float d = 100.0;
  vec3 col = c0 * 0.6;
  for (int r = 0; r < 4; r++) {
    float on = step(float(r) + 0.5, p_rows);
    float ry = qy + float(r) * p_pitch;
    float db = sdRoundBox(vec2(qx, ry + 0.06), vec2(p_hw - 0.03, 0.03), 0.03) + (1.0 - on) * 100.0;
    if (db < d) {
      d = db;
      vec3 wood = mix(c0 * 0.28, c0 * 0.40, smoothstep(-0.12, 0.0, ry));
      float topEdge = fillw(max(-0.045 - ry, ry), 0.12);
      wood = mix(wood, c1, 0.74 * topEdge);
      float under = fillw(max(-0.12 - ry, ry + 0.095), 0.12);
      wood = mix(wood, c0 * 0.2, 0.8 * under);
      col = wood;
    }
  }
  float cover = fillw(d, 0.5);
  return vec4(inked(col, d), cover);
}`,
});

/** The brief glint and rising light motes that leave each bottle as it goes dark. */
export const bottleMotes = defineShape({
  name: 'bottle-motes',
  about: 'A small star at the bottle mouth and a few light motes drifting up as each bottle goes dark.',
  params: { count: 5, spacing: 0.82, span: 3, t0: 0.24, step: 0.1, switchDur: 0.16, seed: 0.5, motes: 3, calm: 0 },
  glsl: `
vec4 shape(vec2 uv) {
  float n = max(1.0, floor(p_count + 0.5));
  float qx = uv.x * p_span;
  float qy = uv.y * 1.425 + 0.375;
  float cs = max(0.1, p_spacing);
  float total = n * cs;
  float fcell = (qx + total * 0.5) / cs;
  float col = clamp(floor(fcell), 0.0, n - 1.0);
  float lx = qx - ((col + 0.5) * cs - total * 0.5);
  float h1 = hash21(vec2(col + 0.5, p_seed * 37.0));
  float h2 = hash21(vec2(col + 7.5, p_seed * 53.0 + 3.0));
  float hgt = 0.87 + 0.13 * h2;
  float mouth = -0.92 + 1.855 * hgt;
  float tdark = p_t0 + col * p_step;
  vec3 outCol = c0;
  float a = 0.0;
  // Four pointed glint at the bottle mouth as the light dies.
  float ga = T - tdark - p_switchDur * 0.5;
  if (ga > 0.0 && ga < 0.32 && p_motes > 0.5) {
    float gk = ga / 0.32;
    float gr = 0.24 * sin(3.14159 * gk) * (0.85 + 0.15 * h1);
    vec2 gq = vec2(lx, qy - mouth - 0.03);
    vec2 ag = abs(gq);
    float gd = ag.x + 0.8 * ag.y + 5.0 * ag.x * ag.y - gr;
    float gc = fillw(gd, 0.07);
    if (gc > a) { a = gc; outCol = c1; }
  }
  // A few motes drift up out of the mouth and shrink away.
  for (int j = 0; j < 5; j++) {
    float mj = float(j);
    float on = step(mj + 0.5, p_motes);
    float hb = hash21(vec2(col + 3.0 + mj * 9.1, p_seed * 13.0 + 1.0));
    float tb = tdark + 0.03 + mj * 0.05;
    float ag2 = T - tb;
    float life = 0.5 + 0.16 * hb;
    if (ag2 > 0.0 && ag2 < life) {
      float k = ag2 / life;
      float hd = hash21(vec2(col + 1.3 + mj * 5.7, p_seed * 29.0 + 4.0));
      float kd = 1.0 - 0.55 * p_calm;
      float ox = (hd - 0.5) * 0.28 * kd * (1.0 - exp(-3.2 * ag2)) + 0.028 * sin(ag2 * 5.0 + hb * 6.283 + mj);
      float oy = 1.0 * (ag2 - 0.16 * ag2 * ag2) * kd;
      float rr = (0.042 + 0.024 * hb) * smoothstep(0.0, 0.07, ag2) * (1.0 - smoothstep(0.5, 1.0, k));
      float dm = length(vec2(lx - ox, qy - mouth - oy)) - rr;
      float mc = fillw(dm, 0.05) * on;
      if (mc > a) { a = mc; outCol = mix(c0, c1, 0.2); }
    }
  }
  return vec4(outCol, a);
}`,
});
