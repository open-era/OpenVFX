// Shapes for a welding cell: the steel panel with the seams to be welded, and the six-jointed arm that reaches over it.
// Both work in "arm units" (the arm's lower link is 1.8 long) and read their quad as qx by qy of them, centred on
// (cx, cy): the effect passes the same numbers it scales its own positions by.
import { defineShape } from '../core/define.ts';

/** The panel: a steel plate with corner mounting brackets, bolts, metallic sheen and a groove along each seam. */
export const weldPlate = defineShape({
  name: 'weld-plate',
  about: 'A steel plate with corner mounting brackets, bolts and a groove along each of two seams to be welded.',
  params: { qx: 2.3, qy: 2.8, cx: 0, cy: -0.35, hx: 1.75, hy: 1, seam1: 0.3, seam2: -0.3, len: 1.3 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 w = uv * vec2(p_qx, p_qy) + vec2(p_cx, p_cy);
  vec2 q = abs(w) - vec2(p_hx, p_hy);
  float d = (length(max(q, 0.0)) + min(max(q.x, q.y), 0.0)) / p_qy;
  float sheen = 0.76 + 0.36 * smoothstep(-0.85, 0.9, (w.x - w.y) / p_hx);
  vec3 col = c0 * sheen;
  // Machined bevel border near the outer edge.
  float inner = max(abs(w.x) - (p_hx - 0.11), abs(w.y) - (p_hy - 0.11)) / p_qy;
  float bevel = fillw(d, 0.18) * (1.0 - fillw(inner, 0.14));
  col = mix(col, mix(c0 * 0.65, c2, step(0.0, w.y - w.x * 0.3) * 0.35), bevel * 0.7);
  // Grooves: a recessed line along each seam, only as long as the seam.
  float g1 = max(abs(w.y - p_seam1) - 0.038, abs(w.x) - p_len - 0.06) / p_qy;
  float g2 = max(abs(w.y - p_seam2) - 0.038, abs(w.x) - p_len - 0.06) / p_qy;
  float groove = max(fillw(g1, 0.09), fillw(g2, 0.09));
  col = mix(col, c0 * 0.3, groove);
  // Corner clamping brackets and bolts in the accent colour, holding the panel in the welding jig.
  vec2 cq = abs(w) - vec2(p_hx - 0.28, p_hy - 0.24);
  float bracket = (max(abs(cq.x) - 0.24, abs(cq.y) - 0.18)) / p_qy;
  col = mix(col, c1 * 0.88, fillw(bracket, 0.08));
  float bolt = (length(cq) - 0.08) / p_qy;
  col = mix(col, mix(c1, c2, 0.45), fillw(bolt, 0.07));
  // Twin fixture clamp bars along the top and bottom edges of the panel.
  float clampBar = max(abs(w.x) - 0.48, abs(abs(w.y) - (p_hy - 0.11)) - 0.075) / p_qy;
  col = mix(col, c1 * 0.92, fillw(clampBar, 0.07));
  return vec4(inked(col, d), fillw(d, 0.2));
}`,
});

/**
 * One rigid piece of the welding arm (base, lower link, upper link or torch) on its own upright card in space. Every
 * card draws the arm in its own arm coordinates w = uv * q + c, exactly as the single arm drawing did, and keeps only
 * its own piece's pixels, so the four cards together reproduce the arm drawing exactly while each stands at its own
 * depth and facing. The torch's tip is at (tx, ty); the links are placed by two-link reach: the elbow bends out to the
 * left. The wrist stands a torch length back from the tip, so the torch always points down and a little to the left.
 */
export const weldArm = defineShape({
  name: 'weld-arm-part',
  about: 'One rigid piece of a six-jointed welding arm whose torch tip is put at (tx, ty), reaching from a pedestal.',
  params: { qx: 2.3, qy: 2.8, cx: 0, cy: -0.35, tx: 0, ty: 0, base: -1.9, link: 1.92, part: 0 },
  glsl: `float armSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  vec2 w = uv * vec2(p_qx, p_qy) + vec2(p_cx, p_cy);
  vec2 S = vec2(0.0, p_base);
  vec2 tp = vec2(p_tx, p_ty);
  vec2 dT = normalize(vec2(-0.3, -1.0));
  float L1 = p_link;
  float L3 = 0.36;
  vec2 W = tp - L3 * dT;
  vec2 sw = W - S;
  float dist = clamp(length(sw), 0.3, 2.0 * L1 - 0.04);
  vec2 dir = sw / max(length(sw), 0.001);
  W = S + dir * dist;
  float a = 0.5 * dist;
  float h = sqrt(max(L1 * L1 - a * a, 0.0));
  vec2 E = S + dir * a + vec2(-dir.y, dir.x) * h;

  vec2 bq = abs(w - vec2(0.0, p_base - 0.36)) - vec2(0.56, 0.36);
  float dBase = length(max(bq, 0.0)) + min(max(bq.x, bq.y), 0.0);
  float dLinks = min(armSeg(w, S, E) - 0.19, min(armSeg(w, E, W) - 0.15, armSeg(w, W, tp) - 0.075));
  float dBody = min(dBase, dLinks);
  float dJoints = min(
    min(length(w - S) - 0.28, length(w - E) - 0.22),
    min(length(w - W) - 0.16, length(w - mix(W, tp, 0.45)) - 0.1)
  );
  float d = min(dBody, dJoints) / p_qy;

  // Keep each piece to its own pixels: joints go to the piece they sit on, then the link capsules, then the base box.
  float rS = length(w - S);
  float rE = length(w - E);
  float rW = length(w - W);
  float rM = length(w - mix(W, tp, 0.45));
  bool inS = rS <= 0.28;
  bool inE = rE <= 0.22;
  bool inW = rW <= 0.16;
  bool inM = rM <= 0.1;
  bool inBase = dBase <= 0.0;
  bool inL1 = armSeg(w, S, E) <= 0.19;
  bool inL2 = armSeg(w, E, W) <= 0.15;
  bool inL3 = armSeg(w, W, tp) <= 0.075;
  bool own = false;
  if (p_part < 0.5) {
    own = inS || (inBase && !inL1 && !inL2 && !inL3 && !inE && !inW && !inM);
  } else if (p_part < 1.5) {
    own = !inS && (inE || (inL1 && !inL2 && !inL3 && !inW && !inM));
  } else if (p_part < 2.5) {
    own = !inS && !inE && (inW || (inL2 && !inL3 && !inM));
  } else {
    own = !inS && !inE && !inW && (inM || inL3);
  }
  if (!own) return vec4(0.0);

  // Subtle cylindrical shading along the arm body and base.
  float shade = 0.85 + 0.25 * smoothstep(-0.6, 0.8, (w.x - w.y) * 0.5);
  vec3 col = c0 * shade;
  // Accent stripe across the pedestal base and on all articulated joints.
  float baseBand = step(abs(w.y - (p_base - 0.2)), 0.08) * step(dBase, 0.0);
  col = mix(col, c1, max(step(dJoints, dBody), baseBand));
  // Bright copper-white nozzle tip at the torch end.
  col = mix(col, c2, step(length(w - tp), 0.085));
  return vec4(inked(col, d), fillw(d, 0.14));
}`,
});
