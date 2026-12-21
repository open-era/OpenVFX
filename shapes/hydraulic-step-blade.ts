import { defineShape } from '../core/define.ts';

export const pressFrame = defineShape({
  name: 'hydraulic-press-frame',
  about: 'Upright hydraulic press frame: bolted anvil base, twin guide columns, heavy crosshead and a banded cylinder with a pressure gauge.',
  params: { bw: 0.82, cy: 1.26, open: 1, pressure: 0.4, surge: 0, solid: 0 },
  glsl: `float hsBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float hsSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.02) return vec4(0.0);
  vec2 q = uv * SIZE;
  vec2 w = vec2(q.x, q.y + p_cy) / open;
  float x = w.x;
  float y = w.y;
  float bw = max(p_bw, 0.3);
  float colX = bw + 0.38;
  float baseHW = bw + 0.60;
  float SU = max(SIZE.y, 1e-4);
  float op = open;
  float S = clamp(p_solid, 0.0, 1.0);
  float press = clamp(p_pressure, 0.0, 1.0);
  float surge = clamp(p_surge, 0.0, 1.0);

  vec2 sym = vec2(abs(x), y);
  float dFoot = hsBox(vec2(x, y + 0.33), vec2(baseHW, 0.19), 0.05);
  float dAnvil = hsBox(vec2(x, y + 0.07), vec2(baseHW - 0.05, 0.075), 0.028);
  float dCol = hsBox(vec2(sym.x - colX, y - 1.38), vec2(0.075, 1.48), 0.045);
  float dHead = hsBox(vec2(x, y - 2.91), vec2(colX + 0.18, 0.15), 0.05);
  float dCyl = hsBox(vec2(x, y - 2.59), vec2(0.44, 0.43), 0.07);
  float dBot = hsBox(vec2(x, y - 2.23), vec2(0.49, 0.07), 0.04);
  float dTop = hsBox(vec2(x, y - 2.94), vec2(0.48, 0.07), 0.04);
  float px0 = 0.42;
  float px1 = colX - 0.065;
  float pcx = (px0 + px1) * 0.5;
  float phx = max((px1 - px0) * 0.5, 0.02);
  float dPipeA = hsBox(vec2(sym.x - pcx, y - 2.38), vec2(phx, 0.055), 0.02);
  float dPipeB = hsBox(vec2(sym.x - pcx, y - 2.70), vec2(phx, 0.055), 0.02);
  float dAll = min(min(min(dFoot, dAnvil), min(dCol, dHead)), min(min(dCyl, dBot), min(dTop, min(dPipeA, dPipeB))));

  float dSlot = hsBox(vec2(x, y + 0.035), vec2(bw * 0.9, 0.04), 0.012);
  float dBolt = length(vec2(sym.x - (baseHW - 0.21), y + 0.34)) - 0.052;
  float dRail = hsBox(vec2(sym.x - (colX - 0.035), y - 1.32), vec2(0.016, 1.18), 0.008);
  vec2 gv = vec2(x, y - 2.58);
  float gr = length(gv);
  float dGRim = abs(gr - 0.215) - 0.032;
  float dGFace = gr - 0.183;
  float gang = atan(gv.y, gv.x);
  float gt = clamp((2.48 - gang) / 1.84, 0.0, 1.0);
  float gTick = 1.0 - smoothstep(0.32, 0.46, abs(fract(gt * 4.0 + 0.5) - 0.5));
  gTick = gTick * step(0.105, gr) * step(gr, 0.165) * step(-0.85, gv.y);
  float gAng = mix(2.40, 0.72, press);
  vec2 gDir = vec2(cos(gAng), sin(gAng));
  float dNeedle = hsSeg(gv, vec2(0.0), gDir * 0.155) - 0.023;
  float dHub = gr - 0.042;
  float dSlotBar = hsBox(vec2(sym.x - 0.34, y - 2.58), vec2(0.038, 0.25), 0.018);
  float slotFill = step(y, 2.35 + press * 0.50);

  vec3 col = mix(c1, c0, 0.28);
  vec3 footCol = mix(c1, c0, 0.16 + 0.34 * clamp((y + 0.52) / 0.38, 0.0, 1.0));
  col = mix(col, footCol, fillw(dFoot * op / SU, 0.12));
  vec3 anvilCol = mix(c1, c0, 0.34);
  col = mix(col, anvilCol, fillw(dAnvil * op / SU, 0.10));
  vec3 slotCol = mix(c1 * 0.7, c2, 0.42 + 0.58 * surge);
  col = mix(col, slotCol, fillw(dSlot * op / SU, 0.05));
  col = mix(col, mix(c1 * 0.62, c0, 0.12), fillw(dBolt * op / SU, 0.05));
  float colFace = clamp((sym.x - (colX - 0.075)) / 0.15, 0.0, 1.0);
  vec3 colCol = mix(c1, c0, 0.16 + 0.34 * colFace);
  colCol = mix(colCol, c0, 0.45 * smoothstep(0.55, 0.95, colFace));
  col = mix(col, colCol, fillw(dCol * op / SU, 0.10));
  col = mix(col, mix(c2, c0, 0.35 * surge), fillw(dRail * op / SU, 0.04));
  vec3 pipeCol = mix(c1, c0, 0.30 + 0.30 * surge);
  col = mix(col, pipeCol, fillw(dPipeA * op / SU, 0.06));
  col = mix(col, pipeCol, fillw(dPipeB * op / SU, 0.06));
  vec3 headCol = mix(c1, c0, 0.28 + 0.22 * clamp((y - 2.76) / 0.30, 0.0, 1.0));
  headCol = mix(headCol, c0, 0.30 * smoothstep(2.94, 3.04, y));
  col = mix(col, headCol, fillw(dHead * op / SU, 0.12));
  float cx = clamp(1.0 - abs(x) / 0.44, 0.0, 1.0);
  vec3 cylCol = mix(c1, c0, 0.20 + 0.30 * cx + 0.10 * clamp((y - 2.16) / 0.86, 0.0, 1.0));
  col = mix(col, cylCol, fillw(dCyl * op / SU, 0.12));
  vec3 capCol = mix(c1, c0, 0.34);
  capCol = mix(capCol, c2, 0.25 + 0.45 * surge);
  col = mix(col, capCol, fillw(dBot * op / SU, 0.08));
  col = mix(col, capCol, fillw(dTop * op / SU, 0.08));
  float barMask = fillw(dSlotBar * op / SU, 0.05);
  col = mix(col, mix(c1 * 0.55, c2, 0.62 + 0.38 * surge), barMask);
  col = mix(col, mix(c2, c0, 0.30), barMask * slotFill * (0.55 + 0.35 * press));
  col = mix(col, mix(c1, c2, 0.65 + 0.35 * surge), fillw(dGRim * op / SU, 0.04));
  col = mix(col, mix(c1 * 0.6, c0, 0.12 + 0.12 * surge), fillw(dGFace * op / SU, 0.06));
  col = mix(col, mix(c2, c0, 0.15), gTick * fillw(dGFace * op / SU, 0.05) * 0.9);
  col = mix(col, mix(c2, c0, 0.22 + 0.45 * surge), fillw(dNeedle * op / SU, 0.04));
  col = mix(col, mix(c0, c2, 0.22), fillw(dHub * op / SU, 0.04));

  float dUv = dAll * op / SU;
  float body = fillw(dUv, 0.16);
  float softGlow = (1.0 - S) * EDGE * (0.28 + 0.5 * surge) * halo(max(dUv, 0.0), 0.05);
  vec3 flatCol = inked(col, dUv * 1.8);
  vec3 rgb = mix(mix(c2, col, body), flatCol, S);
  float alpha = mix(max(body, softGlow), body, S);
  return vec4(rgb, clamp(alpha, 0.0, 1.0));
}`,
});

export const ramRod = defineShape({
  name: 'hydraulic-ram-rod',
  about: 'Polished hydraulic piston rod with a heavy collared gland resting on the blade clamp.',
  params: { bot: 0.6, cy: 0.9, open: 1, surge: 0, solid: 0 },
  glsl: `float hsBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.02) return vec4(0.0);
  vec2 q = uv * SIZE;
  vec2 w = vec2(q.x, q.y + p_cy) / open;
  float op = open;
  float SU = max(SIZE.y, 1e-4);
  float S = clamp(p_solid, 0.0, 1.0);
  float surge = clamp(p_surge, 0.0, 1.0);
  float yBot = p_bot;
  float yTop = 2.22;
  float midY = (yBot + yTop) * 0.5;
  float halfH = max((yTop - yBot) * 0.5 + 0.02, 0.04);
  float dShaft = hsBox(vec2(w.x, w.y - midY), vec2(0.105, halfH), 0.018);
  float dCollar = hsBox(vec2(w.x, w.y - (yBot + 0.07)), vec2(0.175, 0.115), 0.035);
  float dAll = min(dShaft, dCollar);
  float lit = 1.0 - smoothstep(-0.55, 0.35, w.x / 0.105);
  vec3 col = mix(c1, c0, lit);
  float spec = 1.0 - smoothstep(0.0, 0.045, abs(w.x + 0.048));
  col = mix(col, c0, 0.45 * spec);
  float groove = 1.0 - smoothstep(0.0, 0.03, abs(fract((w.y - yBot) * 2.2 + 0.5) - 0.5) / 2.2);
  col = mix(col, mix(c1, c0, 0.15), 0.35 * groove);
  vec3 collarCol = mix(c2, c0, 0.10 + 0.20 * surge);
  collarCol = mix(collarCol, c0, 0.45 * (1.0 - smoothstep(0.0, 0.035, abs(w.y - (yBot + 0.15)))));
  collarCol = mix(collarCol, c1, 0.55 * (1.0 - smoothstep(0.0, 0.028, abs(w.y - (yBot + 0.002)))));
  float mCol = fillw(dCollar * op / SU, 0.08);
  col = mix(col, collarCol, mCol);
  float dUv = dAll * op / SU;
  float body = fillw(dUv, 0.14);
  float softGlow = (1.0 - S) * EDGE * (0.22 + 0.4 * surge) * halo(max(dUv, 0.0), 0.04);
  vec3 flatCol = inked(col, dUv);
  vec3 rgb = mix(mix(c2, col, body), flatCol, S);
  float alpha = mix(max(body, softGlow), body, S);
  return vec4(rgb, clamp(alpha, 0.0, 1.0));
}`,
});

export const stepBlade = defineShape({
  name: 'hydraulic-step-blade',
  about: 'Broad heavy shear blade in a bolted clamp bar, with a bright ground bevel, a sweeping sheen and a glowing cutting edge.',
  params: { bw: 0.82, bh: 0.58, cy: 0.32, bevel: 0.16, glint: 9, hot: 0, open: 1, solid: 0 },
  glsl: `float hsBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.02) return vec4(0.0);
  vec2 q = uv * SIZE;
  vec2 w = vec2(q.x, q.y + p_cy) / open;
  float op = open;
  float SU = max(SIZE.y, 1e-4);
  float S = clamp(p_solid, 0.0, 1.0);
  float bw = max(p_bw, 0.3);
  float bh = max(p_bh, 0.2);
  float bevel = clamp(p_bevel, 0.02, bh * 0.45);
  float hot = clamp(p_hot, 0.0, 1.0);
  float wx = w.x;
  float wy = w.y - p_cy;
  float edgeY = -bh * 0.5;
  float topY = bh * 0.5;
  float tBevel = clamp((wy - edgeY) / bevel, 0.0, 1.0);
  float halfW = bw * (0.80 + 0.20 * tBevel);
  float dPlate = max(abs(wx) - halfW, max(edgeY - wy, wy - (topY - 0.08)));
  float dClamp = hsBox(vec2(wx, wy - (topY - 0.06)), vec2(bw * 0.86, 0.075), 0.025);
  float dAll = min(dPlate, dClamp);
  float face = clamp(wx / bw, -1.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(-0.10, 0.55, face));
  float band = 1.0 - smoothstep(0.0, 0.16, abs(face + 0.46));
  col = mix(col, c0, 0.35 * band);
  col = mix(col, c1, 0.22 * smoothstep(0.55, 0.95, abs(face)));
  float mBevel = 1.0 - smoothstep(-0.012, 0.012, wy - (edgeY + bevel));
  vec3 bevelCol = mix(c2, c0, 0.28 + 0.28 * tBevel);
  col = mix(col, bevelCol, mBevel * (1.0 - smoothstep(topY - 0.10, topY - 0.06, wy)));
  float seam = 1.0 - smoothstep(0.008, 0.022, abs(wy - (edgeY + bevel)));
  col = mix(col, mix(c1 * 0.6, c2, 0.35), 0.55 * seam);
  float edgeLine = 1.0 - smoothstep(0.0, 0.035, wy - edgeY);
  col = mix(col, mix(c2, c0, 0.25 + 0.25 * hot), clamp(0.45 + 0.5 * hot, 0.0, 1.0) * edgeLine);
  float gg = wx + wy * 0.45 - p_glint;
  float mGlint = 1.0 - smoothstep(0.0, 0.10, abs(gg));
  col = mix(col, mix(c2, c0, 0.35), 0.72 * mGlint * (1.0 - smoothstep(topY - 0.10, topY, wy)));
  vec3 clampCol = mix(c1, c0, 0.26);
  clampCol = mix(clampCol, c0, 0.32 * smoothstep(topY - 0.035, topY - 0.005, wy));
  clampCol = mix(clampCol, c1, 0.45 * (1.0 - smoothstep(0.0, 0.022, abs(wy - (topY - 0.13)))));
  float mClamp = fillw(dClamp * op / SU, 0.09);
  col = mix(col, clampCol, mClamp);
  vec2 bv = vec2(abs(wx) - bw * 0.60, wy - (topY - 0.06));
  float dBolt = length(bv) - 0.034;
  col = mix(col, mix(c1 * 0.7, c0, 0.25), fillw(dBolt * op / SU, 0.04));
  float dBoltHole = length(bv) - 0.018;
  col = mix(col, c2, 0.55 * fillw(dBoltHole * op / SU, 0.03));
  float dUv = dAll * op / SU;
  float body = fillw(dUv, 0.16);
  float softGlow = (1.0 - S) * EDGE * (0.25 + 0.45 * hot) * halo(max(dUv, 0.0), 0.10);
  vec3 flatCol = inked(col, dUv);
  vec3 rgb = mix(mix(c2, col, body), flatCol, S);
  float alpha = mix(max(body, softGlow), body, S);
  return vec4(rgb, clamp(alpha, 0.0, 1.0));
}`,
});
