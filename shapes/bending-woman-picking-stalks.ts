import { defineShape } from '../core/define.ts';

// Shared helpers for the field scene: a tapered capsule (a stem, a limb, a leaf blend) and a flat ellipse SDF.
const HELPERS = `float segD(vec2 p, vec2 a, vec2 b, float w0, float w1) {
  vec2 ab = b - a;
  float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0);
  return length(p - (a + ab * t)) - mix(w0, w1, t);
}
float ellD(vec2 p, vec2 c, vec2 r) {
  vec2 d = (p - c) / max(r, vec2(1e-4));
  return (length(d) - 1.0) * min(r.x, r.y);
}
`;

/**
 * A row of tall seed stalks standing upright in space. Each stalk has a curved stem, two blade leaves, a plump
 * seed ear with a chevron texture and three bristle awns. Heights and leaf sides repeat deterministically so the
 * picked stalk can be left out of the row (p_pick) and drawn as its own carried layer.
 * c0 = stalk body, c1 = deeper shade and leaf, c2 = seed ear and awns.
 */
export const stalkRow = defineShape({
  name: 'bending-woman-stalk-row',
  about: 'A row of tall seed stalks with blade leaves and bristle awns swaying in the breeze.',
  params: { count: 5, sway: 0.06, lean: 0, pick: -1, salt: 1 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  vec2 p = vec2(q.x, q.y + SIZE.y);
  float X = max(SIZE.x, 0.001);
  float H = max(2.0 * SIZE.y, 0.001);
  vec3 col = vec3(0.0);
  float best = 1e4;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    if (fi < p_count) {
      float hx = mod(fi * 23.0 + p_salt * 5.0, 7.0) / 6.0;
      float hy = mod(fi, 3.0) / 2.0;
      float skip = step(0.0, p_pick) * (1.0 - step(0.5, abs(fi - p_pick)));
      if (skip < 0.5) {
        float bx = X * (-0.56 + 1.12 * (fi + 0.5) / max(p_count, 1.0));
        float top = H * (0.80 + 0.16 * hy);
        float sw = 0.55 + 0.45 * hx;
        float bend = X * (p_lean + p_sway * sw * sin(T * 1.9 + fi * 1.3 + p_salt * 1.7));
        vec2 p0 = vec2(bx, 0.052);
        vec2 p1 = vec2(bx + bend * 0.30, top * 0.55);
        vec2 p2 = vec2(bx + bend, top * 0.86);
        float dStem = min(segD(p, p0, p1, 0.030, 0.021), segD(p, p1, p2, 0.021, 0.013));
        float side = 1.0 - 2.0 * step(0.5, mod(fi, 2.0));
        float ly0 = top * (0.24 + 0.12 * hx);
        vec2 lb = vec2(bx + bend * 0.16, ly0);
        vec2 lm = lb + vec2(side * X * 0.14, top * 0.14);
        vec2 lt = lb + vec2(side * X * 0.21, top * 0.27);
        float dL0 = min(segD(p, lb, lm, X * 0.038, X * 0.028), segD(p, lm, lt, X * 0.028, X * 0.005));
        float ly1 = top * (0.42 + 0.10 * hy);
        vec2 lb1 = vec2(bx + bend * 0.28, ly1);
        vec2 lm1 = lb1 + vec2(-side * X * 0.11, top * 0.13);
        vec2 lt1 = lb1 + vec2(-side * X * 0.18, top * 0.24);
        float dL1 = min(segD(p, lb1, lm1, X * 0.032, X * 0.022), segD(p, lm1, lt1, X * 0.022, X * 0.004));
        float dLeaf = min(dL0, dL1);
        vec2 hd = vec2(bx + bend, top * 0.855);
        vec2 rel = p - hd;
        float tilt = -bend / max(top, 0.001) * 0.9;
        float ca = cos(tilt);
        float sa = sin(tilt);
        vec2 rp = vec2(ca * rel.x + sa * rel.y, -sa * rel.x + ca * rel.y);
        vec2 er = vec2(X * 0.078, top * 0.140);
        float dEar = (length(rp / max(er, vec2(1e-4))) - 1.0) * min(er.x, er.y);
        vec2 tip = vec2(bx + bend, top * 0.95);
        float dAwn = min(segD(p, tip, tip + vec2(-X * 0.07, top * 0.045), 0.007, 0.001),
          min(segD(p, tip, tip + vec2(0.0, top * 0.055), 0.007, 0.001),
              segD(p, tip, tip + vec2(X * 0.08, top * 0.03), 0.007, 0.001)));
        float s = clamp(p.y / max(top, 0.001), 0.0, 1.0);
        float cx = bx + bend * s * s;
        vec3 cStem = mix(c1, c0, 0.38 + 0.62 * clamp(1.0 - abs(p.x - cx) / max(X * 0.055, 0.001), 0.0, 1.0));
        vec3 cLeaf = mix(c0, c1, 0.42);
        float chev = step(0.0, sin(p.y * 54.0 - abs(p.x - hd.x) * 46.0 + fi * 1.7));
        vec3 cEar = mix(c2, c1, 0.55 * (1.0 - chev));
        float dAll = dStem;
        vec3 cAll = cStem;
        float m = step(dLeaf, dAll);
        dAll = min(dAll, dLeaf);
        cAll = mix(cAll, cLeaf, m);
        m = step(dEar, dAll);
        dAll = min(dAll, dEar);
        cAll = mix(cAll, cEar, m);
        m = step(dAwn, dAll);
        dAll = min(dAll, dAwn);
        cAll = mix(cAll, c2, m);
        m = step(dAll, best);
        best = min(best, dAll);
        col = mix(col, cAll, m);
      }
    }
  }
  return vec4(inked(col, best), fillw(best, 0.08));
}`,
});

/**
 * One or a few loose stalks tied at their base and fanning upward: the picked stalk in the woman's hand and the
 * gathered stalks standing in the basket. Base sits on the bottom edge of the card, stalks rise to the top.
 * c0 = stalk body, c1 = leaf and ear shade, c2 = seed ear and awns.
 */
export const stalkBundle = defineShape({
  name: 'bending-woman-stalk-bundle',
  about: 'A small bundle of seed stalks fanning from a tied base, with ears and awns.',
  params: { count: 1, fan: 0.5, sway: 0.03, salt: 1 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  vec2 p = vec2(q.x, q.y + SIZE.y);
  float X = max(SIZE.x, 0.001);
  float H = max(2.0 * SIZE.y, 0.001);
  vec3 col = vec3(0.0);
  float best = 1e4;
  float cnt = max(p_count, 1.0);
  float mid = (cnt - 1.0) * 0.5;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    if (fi < cnt) {
      float hx = mod(fi * 19.0 + p_salt * 7.0, 5.0) / 4.0;
      float bx = X * 0.04 * (fi - mid);
      float top = H * (0.82 + 0.12 * hx);
      float tx = bx + X * p_fan * (fi - mid) * 0.55 + X * p_sway * sin(T * 2.1 + fi * 1.4 + p_salt * 1.9);
      vec2 p1 = vec2(bx + (tx - bx) * 0.35, top * 0.52);
      float dStem = min(segD(p, vec2(bx, 0.048), p1, 0.028, 0.020), segD(p, p1, vec2(tx, top * 0.84), 0.020, 0.013));
      float side = 1.0 - 2.0 * step(0.5, mod(fi, 2.0));
      float ly = top * (0.30 + 0.10 * hx);
      vec2 lb = vec2(bx + (tx - bx) * 0.18, ly);
      vec2 lm = lb + vec2(side * X * 0.24, top * 0.14);
      vec2 lt = lb + vec2(side * X * 0.36, top * 0.24);
      float dLeaf = min(segD(p, lb, lm, X * 0.070, X * 0.052), segD(p, lm, lt, X * 0.052, X * 0.010));
      vec2 hd = vec2(tx, top * 0.86);
      vec2 rel = p - hd;
      float tilt = -(tx - bx) / max(top, 0.001) * 0.9;
      float ca = cos(tilt);
      float sa = sin(tilt);
      vec2 rp = vec2(ca * rel.x + sa * rel.y, -sa * rel.x + ca * rel.y);
      vec2 er = vec2(X * 0.13, top * 0.135);
      float dEar = (length(rp / max(er, vec2(1e-4))) - 1.0) * min(er.x, er.y);
      vec2 tip = vec2(tx, top * 0.95);
      float dAwn = min(segD(p, tip, tip + vec2(-X * 0.12, top * 0.045), 0.008, 0.001),
        min(segD(p, tip, tip + vec2(0.0, top * 0.055), 0.008, 0.001),
            segD(p, tip, tip + vec2(X * 0.14, top * 0.03), 0.008, 0.001)));
      vec3 cStem = mix(c1, c0, 0.45);
      vec3 cLeaf = mix(c0, c1, 0.40);
      float chev = step(0.0, sin(p.y * 52.0 - abs(p.x - hd.x) * 40.0 + fi * 1.5));
      vec3 cEar = mix(c2, c1, 0.50 * (1.0 - chev));
      float dAll = dStem;
      vec3 cAll = cStem;
      float m = step(dLeaf, dAll);
      dAll = min(dAll, dLeaf);
      cAll = mix(cAll, cLeaf, m);
      m = step(dEar, dAll);
      dAll = min(dAll, dEar);
      cAll = mix(cAll, cEar, m);
      m = step(dAwn, dAll);
      dAll = min(dAll, dAwn);
      cAll = mix(cAll, c2, m);
      m = step(dAll, best);
      best = min(best, dAll);
      col = mix(col, cAll, m);
    }
  }
  return vec4(inked(col, best), fillw(best, 0.10));
}`,
});

/**
 * Ground contact patch: the soft shadow under the woman and her basket, two boot prints and the parted tuft mark
 * at the stalk root with a ring that widens as the stalk is pulled free. Laid flat on the floor.
 * c0 = shadow, c1 = outer tuft ring, c2 = boot and root marks.
 */
export const contactPatch = defineShape({
  name: 'bending-woman-contact-patch',
  about: 'A soft ground shadow with two boot marks and a parted ring under the pulled stalk root.',
  params: { root: 0, pulled: 0, reach: 1 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float r = max(p_reach, 0.2);
  float dBody = ellD(q, vec2(0.28 * r, -0.02), vec2(0.60 * r, 0.24));
  float dBask = ellD(q, vec2(0.93, 0.24), vec2(0.28, 0.17));
  float dFoot0 = ellD(q, vec2(0.27, 0.00), vec2(0.135, 0.075));
  float dFoot1 = ellD(q, vec2(0.44, 0.09), vec2(0.125, 0.070));
  vec2 rc = vec2(p_root, -0.04);
  float rr = 1.0 + 0.55 * clamp(p_pulled, 0.0, 1.0);
  float dRoot = ellD(q, rc, vec2(0.105 * rr, 0.072 * rr));
  float dRim = abs(ellD(q, rc, vec2((0.105 + 0.09 * p_pulled) * rr, (0.072 + 0.06 * p_pulled) * rr))) - 0.016;
  float d = dBody;
  vec3 col = c0;
  float m = step(dBask, d);
  d = min(d, dBask);
  col = mix(col, c0, m);
  m = step(dFoot0, d);
  d = min(d, dFoot0);
  col = mix(col, c2, m);
  m = step(dFoot1, d);
  d = min(d, dFoot1);
  col = mix(col, c2, m);
  m = step(dRoot, d);
  d = min(d, dRoot);
  col = mix(col, c2, m);
  m = step(dRim, d);
  d = min(d, dRim);
  col = mix(col, c1, m);
  return vec4(col, fillw(d, 0.25));
}`,
});

/**
 * Profile of a bending woman's body: a flared skirt and apron hanging from the hip, boots at the ground and a
 * torso curving forward from the hip by p_bend radians, ending in a short neck. Origin is the hip joint.
 * c0 = dress, c1 = dress shade and folds, c2 = apron, sash, neck and boots.
 */
export const womanBody = defineShape({
  name: 'bending-woman-body',
  about: 'A side profile of a bending woman: long dress with apron and boots, torso curved forward at the hip.',
  params: { bend: 0.16, sway: 0 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float b = clamp(p_bend, 0.05, 1.5);
  vec2 hip = vec2(0.0, 0.02);
  vec2 S = vec2(-0.92 * sin(b), 0.92 * cos(b));
  vec2 dir = vec2(-sin(b), cos(b));
  float dTorso = segD(q, hip, S, 0.168, 0.140);
  float dNeck = segD(q, S, S + dir * 0.10, 0.072, 0.064);
  float t = clamp((0.10 - q.y) / 1.10, 0.0, 1.0);
  float cxs = p_sway * t * t;
  float w = mix(0.155, 0.300, t * t * 0.6 + t * 0.4);
  float dSkirt = max(abs(q.x - cxs) - w, max(q.y - 0.10, -0.92 - q.y));
  float dBoot0 = ellD(q, vec2(cxs - 0.125, -0.958), vec2(0.095, 0.044));
  float dBoot1 = ellD(q, vec2(cxs + 0.105, -0.958), vec2(0.085, 0.044));
  float dBoots = min(dBoot0, dBoot1);
  float dCloth = min(dTorso, dSkirt);
  float dSkin = min(dNeck, dBoots);
  float d = min(dCloth, dSkin);
  float side = dot(q - hip, vec2(cos(b), sin(b)));
  vec3 torsoCol = mix(c1, c0, smoothstep(-0.04, 0.06, side));
  float lit = clamp(0.55 - (q.x - cxs) / max(w * 2.4, 0.01), 0.0, 1.0);
  vec3 skirtCol = mix(c1, c0, lit);
  float torsoM = step(dTorso, dSkirt);
  vec3 cloth = mix(skirtCol, torsoCol, torsoM);
  float folds = 0.5 + 0.5 * sin(q.x * 46.0 + cxs * 20.0 + q.y * 5.0);
  cloth = mix(cloth, c1, 0.16 * folds * (1.0 - torsoM) * step(dSkirt, 0.0));
  float apronM = step(abs(q.x - cxs + 0.050) - w * 0.30, 0.0) * step(q.y - 0.02, 0.0) * step(dSkirt, 0.0);
  cloth = mix(cloth, c2, apronM);
  float trimM = step(abs(q.y + 0.865) - 0.018, 0.0) * apronM;
  cloth = mix(cloth, c1, trimM);
  float sashM = step(abs(q.y - 0.035) - 0.048, 0.0) * step(abs(q.x - cxs) - 0.185, 0.0) * step(dCloth, 0.0);
  cloth = mix(cloth, c2, sashM);
  vec3 col = mix(cloth, c2, step(dSkin, dCloth));
  return vec4(inked(col, d), fillw(d, 0.22));
}`,
});

/**
 * Profile of the woman's head looking down toward the stalks: face and nose, hair cap, bun and a hanging braid,
 * with a tied band and a closed eye line. c0 = hair, c1 = hair shade and eye, c2 = face.
 */
export const womanHead = defineShape({
  name: 'bending-woman-head',
  about: 'A side profile head with a hair bun, hanging braid and lowered eye looking down.',
  params: {},
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float dFace = ellD(q, vec2(-0.020, -0.005), vec2(0.110, 0.130));
  float dNose = ellD(q, vec2(-0.130, -0.030), vec2(0.036, 0.030));
  float dHair = ellD(q, vec2(0.020, 0.050), vec2(0.132, 0.140));
  float dBun = ellD(q, vec2(0.135, 0.120), vec2(0.072, 0.072));
  float dBraid = min(segD(q, vec2(0.105, -0.040), vec2(0.130, -0.175), 0.042, 0.030),
                     segD(q, vec2(0.130, -0.175), vec2(0.118, -0.262), 0.030, 0.010));
  float dSkin = min(dFace, dNose);
  float dHairU = min(dHair, min(dBun, dBraid));
  float d = min(dSkin, dHairU);
  vec3 col = c2;
  float cap = step(dHair, 0.0) * step(-0.020, q.y + 0.55 * q.x);
  col = mix(col, c0, cap);
  col = mix(col, c1, step(dBun, 0.0));
  col = mix(col, c1, step(dBraid, 0.0));
  float tie = step(abs(length(q - vec2(0.135, 0.120)) - 0.052), 0.010);
  col = mix(col, c2, tie * step(dBun, 0.0));
  float eye = segD(q, vec2(-0.102, 0.018), vec2(-0.060, 0.006), 0.007, 0.007);
  col = mix(col, c1, step(eye, 0.0) * step(dFace, 0.0));
  return vec4(inked(col, d), fillw(d, 0.4));
}`,
});

/**
 * A cloth sleeve link between two joints, drawn left to right in its own frame. A is at -p_span * SIZE.x and B at
 * +p_span * SIZE.x. Optional hand and cuff sit at the B end. c0 = sleeve, c1 = shade and folds, c2 = cuff and hand.
 */
export const sleeveLink = defineShape({
  name: 'bending-woman-sleeve-link',
  about: 'A tapered cloth sleeve between two joints with a cuff and an optional hand at the far end.',
  params: { span: 0.7, r0: 0.76, r1: 0.62, hand: 0, cuff: 1 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float X = max(SIZE.x, 0.001);
  float Y = max(SIZE.y, 0.001);
  vec2 A = vec2(-p_span * X, 0.0);
  vec2 B = vec2(p_span * X, 0.0);
  float ra = Y * p_r0;
  float rb = Y * p_r1;
  float dSleeve = segD(q, A, B, ra, rb);
  vec2 ab = B - A;
  float L = max(length(ab), 1e-4);
  vec2 dir = ab / L;
  vec2 perp = vec2(-dir.y, dir.x);
  float along = dot(q - A, dir);
  float across = dot(q - A, perp);
  float wAt = mix(ra, rb, clamp(along / L, 0.0, 1.0));
  float dCuff = max(abs(along - (L - 0.075)) - 0.070, abs(across) - wAt * 1.08);
  float dHand = 1e3;
  if (p_hand > 0.5) {
    vec2 hc = B + dir * 0.010;
    vec2 rel = q - hc;
    vec2 local = vec2(dot(rel, dir), dot(rel, perp));
    vec2 hr = vec2(Y * 0.72, Y * 0.60);
    float dH0 = (length(local / max(hr, vec2(1e-4))) - 1.0) * min(hr.x, hr.y);
    vec2 tb = B + perp * (Y * 0.30);
    float dH1 = segD(q, tb, tb + dir * (Y * 0.38), Y * 0.22, Y * 0.14);
    dHand = min(dH0, dH1);
  }
  float d = min(dSleeve, dHand);
  float shade = smoothstep(-0.25, 0.55, across / max(wAt, 0.001));
  vec3 col = mix(c1, c0, shade);
  float folds = 0.5 + 0.5 * sin(along * 44.0 + across * 9.0);
  col = mix(col, c1, 0.20 * folds * step(dSleeve, 0.0));
  float cuffM = step(dCuff, 0.0) * step(dSleeve, 0.0) * step(0.5, p_cuff);
  col = mix(col, c2, cuffM);
  float handM = step(dHand, min(dSleeve, 1e3));
  col = mix(col, c2, handM);
  return vec4(inked(col, d), fillw(d, 0.32));
}`,
});
