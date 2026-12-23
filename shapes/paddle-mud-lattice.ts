import { defineShape } from '../core/define.ts';

// A panel seen face-on: uv spans the board quad, the lattice sits within x -0.88..0.88 and y -0.74..0.74.
const PANEL_X = '0.88';
const PANEL_Y = '0.74';

export const mudLattice = defineShape({
  name: 'paddle-mud-lattice',
  about: 'An open cross-slat lattice with wet mud pressed across it, embossed slats, dragged smear ridges and hanging tongues.',
  params: { layer: 0, front: -0.87, cells: 6, slat: 0.2, press: 0.72, ridges: 5, seed: 0, phase: 0 },
  glsl: `float boardCols() { return max(2.0, floor(p_cells + 0.5)); }
float boardRows() { return max(2.0, floor(boardCols() * 0.62 + 0.5)); }
// Rounded-square distance to the nearest opening: positive inside an opening, negative on a slat.
float holeSdf(vec2 q) {
  float cols = boardCols();
  float rows = boardRows();
  float cw = 2.0 * ${PANEL_X} / cols;
  float ch = 2.0 * ${PANEL_Y} / rows;
  vec2 p = q / vec2(cw, ch);
  vec2 f = fract(p) - 0.5;
  float rc = 0.075;
  vec2 b = abs(f) - (0.5 - 0.5 * p_slat - rc);
  float d = length(max(b, vec2(0.0))) + min(max(b.x, b.y), 0.0) - rc;
  return -d * 0.5 * (cw + ch);
}
float frameW() { return 0.045 + 0.09 * p_slat; }
// 0 in an opening, 1 on a slat or the frame.
float boardRaise(vec2 q) {
  float hole = holeSdf(q);
  float edgeIn = min(${PANEL_X} - abs(q.x), ${PANEL_Y} - abs(q.y));
  float solid = min(hole, edgeIn - frameW());
  return (1.0 - smoothstep(-0.035, 0.055, solid));
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float edgeIn = min(${PANEL_X} - abs(q.x), ${PANEL_Y} - abs(q.y));
  float fw = frameW();
  float hole = holeSdf(q);
  float panelD = max(abs(q.x) - ${PANEL_X}, abs(q.y) - ${PANEL_Y});
  float wav = 0.055 * sin(q.y * 7.5 + p_phase * 6.3) + 0.026 * sin(q.y * 17.0 + p_phase * 11.0 + q.x * 2.0);
  float bulge = 0.046 * smoothstep(0.0, 0.05, hole);
  float edgeX = p_front + wav + bulge;

  if (p_layer < 0.5) {
    // Open lattice slats and frame; the openings stay clear.
    float solid = min(hole, edgeIn - fw);
    float d = max(solid, panelD);
    float cols = boardCols();
    float rows = boardRows();
    float cw = 2.0 * ${PANEL_X} / cols;
    float ch = 2.0 * ${PANEL_Y} / rows;
    vec2 pc = q / vec2(cw, ch) + vec2(cols * 0.5, rows * 0.5);
    vec2 cell = floor(pc);
    vec2 f = pc - cell - 0.5;
    float vert = step(0.5 - abs(f.x), 0.5 - abs(f.y));
    float gv = vnoise(vec2(pc.x * 2.6 + cell.y * 1.7, pc.y * 1.05 + p_phase * 4.0));
    float gh = vnoise(vec2(pc.x * 1.05 + p_phase * 2.0, pc.y * 2.6 + cell.x * 1.9));
    float grain = mix(gh, gv, vert);
    float across = mix((abs(f.y) - (0.5 - 0.5 * p_slat)) / max(0.5 * p_slat, 0.02),
                       (abs(f.x) - (0.5 - 0.5 * p_slat)) / max(0.5 * p_slat, 0.02), vert);
    float sgn = mix(sign(f.y), sign(f.x), vert);
    float face = clamp(0.5 + 0.5 * across * sgn, 0.0, 1.0);
    float frame = 1.0 - smoothstep(fw - 0.012, fw + 0.008, edgeIn);
    vec3 wood = mix(c1, c0, clamp(0.18 + 0.34 * face + 0.34 * grain, 0.0, 1.0));
    wood = mix(wood, c2, 0.12 + 0.18 * face + 0.12 * grain);
    wood *= 0.86 + 0.22 * face;
    wood = mix(wood, mix(c0, c2, 0.4), frame * 0.5);
    float rim = 1.0 - smoothstep(0.0, 0.04, abs(solid));
    wood *= 1.0 - 0.26 * rim;
    return vec4(wood, fillw(d, 0.035));
  }

  if (p_layer < 1.5) {
    // Mud body pressed across the board up to the moving front.
    float pad = 0.016;
    float mudD = max(max(q.x - edgeX, abs(q.y) - (${PANEL_Y} + pad)), abs(q.x) - (${PANEL_X} + pad));
    float rise = boardRaise(q);
    float hc = boardRaise(q);
    float hl = boardRaise(q + vec2(-0.030, 0.042));
    float lit = clamp(0.5 + (hc - hl) * 3.8, 0.0, 1.0);
    float settle = 1.0 - smoothstep(p_front - 0.52, p_front + 0.02, q.x);
    float streak = vnoise(vec2(q.x * 2.2 + p_seed * 7.3, q.y * 13.0 + p_seed * 3.1));
    float streak2 = vnoise(vec2(q.x * 6.0 + p_seed * 2.0, q.y * 28.0));
    float roll = 1.0 - smoothstep(0.01, 0.13, p_front + wav + bulge - q.x);
    float emb = p_press * (0.35 + 0.65 * settle);
    float tone = clamp(0.34 + 0.30 * streak + 0.18 * streak2, 0.0, 1.0);
    vec3 col = mix(c1, c0, tone);
    float relief = (lit - 0.5) * 2.0;
    col = mix(col, c2, clamp(0.14 + 0.26 * max(relief, 0.0) * emb + 0.24 * roll, 0.0, 0.8));
    col *= 1.0 + 0.24 * relief * emb;
    col *= 1.0 - 0.15 * (1.0 - rise) * (0.5 + 0.5 * settle);
    col = mix(col, mix(c2, c0, 0.42), 0.30 * roll * (0.45 + 0.55 * smoothstep(0.3, 0.8, streak)));
    // dark contact band right at the front lip makes the thick roll read
    float lip = (1.0 - smoothstep(0.0, 0.035, abs(p_front + wav + bulge - q.x - 0.022)));
    col *= 1.0 - 0.26 * lip;
    float edgeDark = (1.0 - smoothstep(-0.04, 0.0, mudD));
    col *= 1.0 - 0.16 * edgeDark;
    return vec4(inked(col, mudD * 2.4), fillw(mudD, 0.035));
  }

  if (p_layer < 2.5) {
    // Dragged smear ridges and the wet crest behind the paddle.
    float edgeR = edgeX - 0.055;
    float insideR = max(max(q.x - edgeR, abs(q.y) - 0.73), abs(q.x) - 0.875);
    float kR = max(1.0, floor(p_ridges + 0.5)) / (2.0 * 0.74);
    float yw = (q.y + 0.74) + 0.072 * sin(q.x * 4.2 + p_seed * 6.3) + 0.026 * sin(q.x * 8.8 + p_phase * 5.0);
    float rc = yw * kR;
    float rid = floor(rc);
    float ff = fract(rc) - 0.5;
    float vary = hash21(vec2(rid, p_seed * 17.0 + 3.0));
    float brk = vnoise(vec2(q.x * 5.2 + p_seed * 11.0, rid * 1.7 + 0.5));
    float branch = smoothstep(0.06, 0.42, brk);
    float rw = 0.32 * (0.62 + 0.38 * vary) * (0.34 + 0.66 * branch) * mix(0.72, 1.0, boardRaise(q));
    float ridgeD = (abs(ff) - rw) / kR;
    float specX = edgeX - 0.085 + 0.024 * sin(q.y * 8.5 + p_seed * 8.0);
    float specD = abs(q.x - specX) - 0.024;
    float rCov = fillw(max(ridgeD, insideR), 0.022);
    float sCov = fillw(max(specD, insideR), 0.02);
    float topness = clamp(0.5 - 0.5 * ff / max(rw, 0.001), 0.0, 1.0);
    vec3 rcol = mix(c2 * 0.78, c1, smoothstep(0.02, 0.34, topness));
    rcol = mix(rcol, c0, smoothstep(0.54, 0.90, topness));
    vec3 col = mix(rcol, c0, step(rCov, sCov));
    return vec4(col, max(rCov, sCov));
  }

  // Tongues of mud squeezing through the bottom row of openings and hanging down.
  float cols = boardCols();
  float rows = boardRows();
  float cw = 2.0 * ${PANEL_X} / cols;
  float ch = 2.0 * ${PANEL_Y} / rows;
  float colId = floor((q.x + ${PANEL_X}) / cw);
  float valid = step(0.0, colId) * step(colId, cols - 0.5);
  float colX = (colId + 0.5) * cw - ${PANEL_X};
  float cy = -${PANEL_Y} + ch * 0.5;
  float holeBottom = cy - (0.5 - 0.5 * p_slat) * ch;
  float hsh = hash21(vec2(colId, p_seed * 23.0 + 5.0));
  float age = clamp((p_front - colX) / 0.55, 0.0, 1.0);
  float grow = smoothstep(0.0, 0.30, age);
  float len = (0.13 + 0.12 * hsh) * smoothstep(0.0, 0.72, age) * (0.55 + 0.45 * p_press);
  float rr = cw * (0.21 + 0.06 * hsh) * (0.35 + 0.65 * grow);
  vec2 A = vec2(colX, holeBottom + 0.025);
  vec2 B = vec2(colX + 0.014 * sin(hsh * 9.0), holeBottom - len);
  vec2 ba = B - A;
  vec2 pa = q - A;
  float hh = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  float dT = min(length(pa - ba * hh) - rr, length(q - B) - rr * 1.25);
  dT = mix(1.0, dT, valid * step(0.03, age));
  float acrossT = clamp(0.5 - (q.x - colX) / max(rr * 2.0, 0.001) * 0.9, 0.0, 1.0);
  float tip = smoothstep(rr * 1.15, 0.0, length(q - B));
  vec3 tcol = mix(c1, c0, 0.24 + 0.62 * acrossT);
  tcol = mix(tcol, c2, 0.16 + 0.5 * tip);
  tcol *= 0.78 + 0.34 * acrossT;
  return vec4(inked(tcol, dT * 1.6), fillw(dT, 0.025));
}`,
});

export const mudPaddle = defineShape({
  name: 'paddle-mud-lattice-paddle',
  about: 'A wide hand paddle with a beveled flat blade, a ferrule, and a ribbed grip, its lower lip smeared with mud.',
  params: { press: 0.72, seed: 0 },
  glsl: `float sdRound(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = uv * 1.14;
  float bx = 0.64;
  float cy = -0.03;
  float dBlade = sdRound(q - vec2(0.0, cy), vec2(bx, 0.585), 0.16);
  float dFerrule = sdRound(q - vec2(0.02, 0.605), vec2(0.30, 0.05), 0.04);
  float dGrip = sdRound(q - vec2(0.04, 0.80), vec2(0.16, 0.175), 0.085);
  float d = min(dBlade, min(dFerrule, dGrip));
  float gx = clamp(0.5 + (q.x / bx) * 0.5, 0.0, 1.0);
  float gy = clamp((q.y - (cy - 0.585)) / 1.17, 0.0, 1.0);
  float brush = vnoise(vec2(q.x * 9.0 + p_seed * 3.0, q.y * 54.0));
  float sheen = 0.5 + 0.5 * sin((q.x * 0.8 + q.y * 0.6) * 5.0 - U * 7.0 + p_seed * 4.0);
  float diag = clamp(0.62 - 0.42 * q.x + 0.38 * (q.y - cy), 0.0, 1.0);
  vec3 blade = mix(c1, c0, clamp(0.08 + 0.48 * diag + 0.14 * brush + 0.10 * sheen, 0.0, 1.0));
  blade *= 0.74 + 0.32 * diag;
  // beveled rim: bright on the upper-left edge, deep on the lower-right
  float bev = 1.0 - smoothstep(0.0, 0.12, -dBlade);
  float rimLit = bev * clamp(0.5 - 0.5 * (q.x / bx) + 0.55 * (q.y - cy) / 0.585, 0.0, 1.0);
  blade = mix(blade, c2, 0.85 * rimLit);
  blade *= 1.0 - 0.46 * bev * clamp(0.5 + 0.5 * (q.x / bx) - 0.55 * (q.y - cy) / 0.585, 0.0, 1.0);
  // inner panel line on the blade face
  float groove = abs(sdRound(q - vec2(0.0, cy), vec2(bx - 0.13, 0.45), 0.09)) - 0.012;
  blade = mix(blade, c2, 0.34 * fillw(groove, 0.04));
  // mud smeared along the bottom lip
  float smear = (1.0 - smoothstep(0.0, 0.26, gy)) * p_press;
  float drips = vnoise(vec2(q.x * 7.5 + p_seed * 5.0, q.y * 12.0));
  blade = mix(blade, mix(c1, c2, 0.45), 0.55 * smear * smoothstep(0.3, 0.75, drips));
  // ferrule and grip
  vec3 metal = mix(c1, c0, 0.35 + 0.4 * gx);
  metal = mix(metal, c2, 0.5 * clamp(0.5 + 0.5 * (q.y - 0.58) / 0.07, 0.0, 1.0));
  vec3 grip = mix(c1, c0, 0.18 + 0.34 * gx);
  float rings = smoothstep(0.5, 0.86, 0.5 + 0.5 * sin(q.y * 34.0 + 0.7 * sin(q.x * 20.0)));
  grip = mix(grip, c2, 0.55 * rings);
  vec3 col = mix(blade, metal, smoothstep(0.53, 0.59, q.y));
  col = mix(col, grip, smoothstep(0.64, 0.69, q.y));
  col = inked(col, d * 2.0);
  return vec4(col, fillw(d, 0.035));
}`,
});
