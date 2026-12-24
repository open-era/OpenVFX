import { defineShape } from '../core/index.ts';

// The face plane in quad units: x runs across the face in +-ASPECT (about 0.78), y from chin to crown in -1..1.
// Light comes from the left, so the left plane is highlighted and the right plane turns to shade.
const FACE_COMMON = `
float ovalS(vec2 p, vec2 r) { return (length(p / r) - 1.0) * min(r.x, r.y); }
float capsuleS(vec2 p, vec2 a, vec2 b, float r) {
  vec2 v = b - a;
  return length(p - a - v * clamp(dot(p - a, v) / max(dot(v, v), 1e-5), 0.0, 1.0)) - r;
}
float hairSd(vec2 p) {
  vec2 h = p - vec2(0.0, 0.05);
  float crown = ovalS(h, vec2(0.705, 0.885));
  float lock = ovalS(vec2(abs(p.x) - 0.545, p.y + 0.15), vec2(0.175, 0.40));
  return min(crown, lock);
}
float faceSd(vec2 p) {
  vec2 q = p - vec2(0.0, -0.045);
  float jaw = mix(1.0, 0.84, smoothstep(-0.18, -0.72, q.y));
  return ovalS(vec2(q.x / jaw, q.y), vec2(0.548, 0.775)) * jaw;
}
float outerSd(vec2 p) { return min(hairSd(p), faceSd(p)); }
float browSd(vec2 p) {
  float bx = abs(p.x);
  float by = 0.252 + 0.125 * bx;
  return max(abs(p.y - by) - 0.040 * (1.0 - 0.35 * smoothstep(0.36, 0.46, bx)), abs(bx - 0.292) - 0.160);
}
float noseSd(vec2 p) {
  float ny = clamp((p.y + 0.15) / 0.40, 0.0, 1.0);
  float nw = mix(0.070, 0.030, ny);
  return max(abs(p.x - 0.010) - nw, max(-p.y - 0.158, p.y - 0.252));
}
float wingSd(vec2 p) { return ovalS(vec2(abs(p.x) - 0.070, p.y + 0.138), vec2(0.052, 0.034)); }
float lipSd(vec2 p) { return ovalS(p - vec2(0.0, -0.438), vec2(0.190, 0.082)); }
float cheekSd(vec2 p) { return ovalS(vec2(abs(p.x) - 0.345, p.y + 0.115), vec2(0.150, 0.070)); }
float chinSd(vec2 p) { return ovalS(p - vec2(0.0, -0.672), vec2(0.120, 0.056)); }
void crackSd(vec2 p, out float c1d, out float c2d) {
  c1d = min(capsuleS(p, vec2(-0.31, 0.73), vec2(-0.20, 0.42), 0.010),
            capsuleS(p, vec2(-0.20, 0.42), vec2(-0.245, 0.21), 0.008));
  c2d = capsuleS(p, vec2(0.40, -0.34), vec2(0.30, -0.56), 0.008);
}
`;

const FACE_PAINT = `
vec3 faceColor(vec2 p, out float dOut, out float dRelief) {
  dOut = outerSd(p);
  float dFace = faceSd(p);
  // Carved stone hair: darker than the face, combed into strands with a few bright chips.
  vec2 hc = p - vec2(0.0, 0.05);
  float ang = atan(hc.x, hc.y + 0.42);
  float rad = length(hc - vec2(0.0, -0.06));
  float strandA = vnoise(vec2(ang * 4.2, rad * 3.6 + 1.4));
  float strandB = vnoise(vec2(ang * 9.0 + 2.1, rad * 5.2));
  float strands = smoothstep(0.44, 0.74, strandA) * 0.65 + smoothstep(0.55, 0.82, strandB) * 0.35;
  vec3 hair = mix(c1, c0, 0.12 + 0.16 * smoothstep(-0.9, 0.9, p.y));
  hair = mix(hair, c1 * 0.58, 0.55 * strands);
  hair = mix(hair, c2, 0.20 * smoothstep(0.66, 0.88, strandA) * smoothstep(-0.2, 0.7, hc.y));
  // Carved face: lit from the left, shading toward the right jaw.
  float lit = clamp(0.80 - 0.48 * smoothstep(-0.42, 0.62, p.x) + 0.10 * p.y, 0.0, 1.0);
  vec3 skin = mix(c1, c0, lit);
  float sock = ovalS(vec2(abs(p.x) - 0.268, p.y - 0.165), vec2(0.170, 0.096));
  skin = mix(skin, c1, 0.46 * fillw(sock, 0.12));
  skin = mix(skin, c2, (0.20 + 0.16 * smoothstep(-0.15, 0.45, -p.x)) * fillw(cheekSd(p), 0.12));
  skin = mix(skin, c2, 0.34 * fillw(chinSd(p), 0.12));
  // Brows, eyes, nose and mouth.
  skin = mix(skin, mix(c1, c0, 0.12) * 0.58, 0.86 * fillw(browSd(p), 0.07));
  float ex = abs(p.x) - 0.268;
  float ey = p.y - 0.118;
  float eyeLid = ovalS(vec2(ex, ey), vec2(0.138, 0.058));
  skin = mix(skin, c1 * 0.42, fillw(eyeLid, 0.07));
  float irisD = length(vec2(ex - 0.012, ey + 0.004)) - 0.048;
  skin = mix(skin, c2, 0.88 * fillw(irisD, 0.06));
  float pupilD = length(vec2(ex - 0.012, ey + 0.004)) - 0.024;
  skin = mix(skin, c1 * 0.30, fillw(pupilD, 0.05));
  float glintD = length(vec2(ex - 0.032, ey - 0.020)) - 0.010;
  skin = mix(skin, c0, 0.90 * fillw(glintD, 0.04));
  float lashD = max(abs(p.y - 0.118 - 0.062 * cos(clamp(ex / 0.138, -1.0, 1.0) * 1.35)) - 0.016, abs(ex) - 0.142);
  skin = mix(skin, c1 * 0.40, 0.80 * fillw(lashD, 0.05));
  // Nose: ridge highlight on the lit side, shadow on the right, wings and nostrils.
  float noseEdge = fillw(noseSd(p), 0.09);
  skin = mix(skin, c1, 0.40 * noseEdge * smoothstep(-0.01, 0.06, p.x));
  float ridge = max(abs(p.x + 0.010) - 0.013, max(-p.y - 0.135, p.y - 0.235));
  skin = mix(skin, c2, 0.46 * fillw(ridge, 0.08));
  skin = mix(skin, c1 * 0.74, 0.55 * fillw(wingSd(p), 0.07));
  float nostril = length(vec2(abs(p.x) - 0.048, p.y + 0.152)) - 0.021;
  skin = mix(skin, c1 * 0.28, fillw(nostril, 0.05));
  // Fold creases from the wings toward the mouth corners.
  float crease = min(capsuleS(p, vec2(0.095, -0.165), vec2(0.175, -0.395), 0.008),
                     capsuleS(p, vec2(-0.095, -0.165), vec2(-0.175, -0.395), 0.008));
  skin = mix(skin, c1 * 0.66, 0.50 * fillw(crease, 0.06));
  // Lips and chin.
  skin = mix(skin, c2, 0.62 * fillw(lipSd(p), 0.08));
  float lowerLip = ovalS(p - vec2(0.0, -0.486), vec2(0.100, 0.028));
  skin = mix(skin, c0, 0.34 * fillw(lowerLip, 0.05));
  float mouth = max(abs(p.y + 0.432) - 0.016, abs(p.x) - 0.182);
  skin = mix(skin, c1 * 0.40, 0.85 * fillw(mouth, 0.05));
  float chinCrease = max(abs(p.y + 0.588) - 0.014, abs(p.x) - 0.112);
  skin = mix(skin, c1 * 0.70, 0.50 * fillw(chinCrease, 0.06));
  // Hairline shadow and a few stone cracks.
  float dC1, dC2;
  crackSd(p, dC1, dC2);
  float cracks = min(dC1, dC2);
  vec3 rgb = mix(hair, skin, fillw(dFace, 0.26));
  rgb = mix(rgb, c1 * 0.52, 0.60 * fillw(cracks, 0.07) * fillw(dOut, 0.20));
  // Stone grain across the carving.
  float grain = vnoise(p * 21.0 + 3.1) * 0.55 + vnoise(p * 7.0 + 8.4) * 0.45;
  rgb *= 0.93 + 0.14 * grain;
  dRelief = min(min(browSd(p), min(noseSd(p), wingSd(p))), min(lipSd(p), min(cheekSd(p), chinSd(p))));
  return rgb;
}
`;

export const stoneFace = defineShape({
  name: 'carved-face',
  about: 'A carved stone face in relief with combed hair, stern brows and a shadowed jaw.',
  params: { seed: 0 },
  glsl: `${FACE_COMMON}${FACE_PAINT}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  float dOut, dRel;
  vec3 rgb = faceColor(p, dOut, dRel);
  rgb *= 0.97 + 0.06 * vnoise(p * 13.0 + PLAY * 31.0 + p_seed);
  return vec4(inked(rgb, dOut), fillw(dOut, 0.30));
}`,
});

export const faceRelief = defineShape({
  name: 'face-relief',
  about: 'The raised stone features of the face: brows, nose, lips, cheeks and chin.',
  params: { seed: 0 },
  glsl: `${FACE_COMMON}${FACE_PAINT}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  float dOut, dRel;
  vec3 rgb = faceColor(p, dOut, dRel);
  rgb *= 0.97 + 0.06 * vnoise(p * 13.0 + PLAY * 31.0 + p_seed);
  float cover = fillw(dRel, 0.14) * fillw(dOut, 0.24);
  return vec4(rgb, cover);
}`,
});

export const faceShade = defineShape({
  name: 'face-shade',
  about: 'A dark cast shade band with a rounded finial tip lengthening across the carved face.',
  params: { tip: -0.85, width: 0.23, slant: -0.14, soft: 0.55, depth: 0.86, flat: 0, seed: 0.3 },
  glsl: `${FACE_COMMON}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  vec2 dir = vec2(cos(p_slant), sin(p_slant));
  vec2 perp = vec2(-dir.y, dir.x);
  vec2 q = p - vec2(0.0, 0.07);
  float a = dot(q, dir);
  float b = dot(q, perp);
  float a0 = -1.15;
  float tip = max(p_tip, a0 + 0.22);
  float h = clamp((a - a0) / max(tip - a0, 0.20), 0.0, 1.0);
  // The post's silhouette flung long across the face: flared foot, shaft, ring, rounded finial head.
  float w = p_width * (0.80 + 0.14 * exp(-h * 11.0) + 0.16 * smoothstep(0.68, 0.86, h) * (1.0 - smoothstep(0.88, 0.96, h)));
  float headR = p_width * 1.46;
  float aHead = tip - headR;
  float dCap = length(vec2(max(a - aHead, 0.0), b)) - headR;
  float dShaft = max(abs(b) - w, a - aHead);
  float d = max(min(dShaft, dCap), a0 - a);
  // A slightly ragged outline so the shadow reads as cast, not drawn.
  d += (vnoise(p * 9.0 + p_seed * 7.0) - 0.5) * 0.028;
  float dHead = outerSd(p);
  float clip = fillw(dHead, 0.32);
  float pen = mix(0.018, 0.26, p_soft);
  float cover = 1.0 - smoothstep(-pen, pen, d);
  float inner = clamp(-d / max(pen * 2.2, 1e-3), 0.0, 1.0);
  float fringe = 1.0 - smoothstep(0.0, 1.0, inner);
  float grain = (vnoise(p * 17.0 + p_seed * 9.0) - 0.5) * 0.10;
  vec3 umbra = mix(c0, c1, (1.0 - p_depth) * 0.85);
  vec3 col = mix(umbra, c1, clamp(fringe * (0.32 + 0.28 * p_soft) + grain * 0.25, 0.0, 0.8));
  float alpha;
  if (p_flat > 0.5) {
    float penSoft = max(0.03, pen * 0.55);
    alpha = fillw(d, 0.70);
    col = mix(umbra, c1, clamp((1.0 - smoothstep(-penSoft * 1.3, -0.005, d)) * 0.55 + grain * 0.30, 0.0, 0.85));
  } else {
    alpha = cover * mix(0.55, 1.0, p_depth);
  }
  return vec4(col, alpha * clip);
}`,
});

export const floorCast = defineShape({
  name: 'floor-cast',
  about: 'The lengthening cast shadow of the stele and the contact shade under its plinth and the post.',
  params: { grow: 0, reach: 0.96, soft: 0.55, depth: 0.86, flat: 0, seed: 0.3 },
  glsl: `float roundBox(vec2 p, vec2 h, float r) {
  vec2 q = abs(p) - h + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float ovalS(vec2 p, vec2 r) { return (length(p / r) - 1.0) * min(r.x, r.y); }
vec4 shape(vec2 uv) {
  vec2 q = vec2(0.40, 0.02) + vec2(uv.x * 1.90, uv.y * 0.75);
  // Contact shade under the plinth and the post.
  float dPlinth = roundBox(q - vec2(0.06, 0.15), vec2(0.92, 0.42), 0.10) + 0.05;
  float dPost = ovalS(vec2(q.x + 1.05, q.y + 0.35), vec2(0.30, 0.24));
  float dContact = min(dPlinth, dPost);
  // The long cast shadow of the stele and its plinth, growing to the right as the shade lengthens.
  float len = (0.70 + 0.80 * clamp(p_reach, 0.0, 1.0)) * clamp(p_grow, 0.0, 1.0);
  float tipX = 0.52 + len;
  float midX = 0.5 * (0.46 + tipX);
  float halfX = max(0.5 * (tipX - 0.46), 0.02);
  float dCast = roundBox(q - vec2(midX, 0.10), vec2(halfX, 0.40), 0.20);
  dCast += (vnoise(q * vec2(5.2, 7.0) + p_seed * 6.0) - 0.5) * 0.04;
  float pen = mix(0.018, 0.21, p_soft);
  float coverCast = 1.0 - smoothstep(-pen, pen, dCast);
  float coverContact = 1.0 - smoothstep(-pen * 0.55, pen * 0.55, dContact);
  vec3 col = mix(c1, c0, clamp(0.50 + 0.55 * coverCast, 0.0, 1.0));
  col = mix(col, c0 * 0.72, clamp(coverContact, 0.0, 1.0) * 0.55);
  col = mix(col, c1, (1.0 - p_depth) * 0.45);
  col *= 0.94 + 0.12 * vnoise(q * 14.0 + p_seed * 2.0);
  float alpha;
  if (p_flat > 0.5) {
    alpha = fillw(min(dContact, dCast), 0.70);
    col = mix(col, c0 * 0.80, fillw(dContact, 0.70) * 0.50);
  } else {
    alpha = max(coverCast * 0.97, coverContact) * mix(0.62, 1.0, p_depth);
  }
  return vec4(col, alpha);
}`,
});

export const rakingLight = defineShape({
  name: 'raking-light',
  about: 'A low raking patch of sunlight across the floor with long streaks.',
  params: { grow: 0, seed: 0.4, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(0.20, 0.02) + vec2(uv.x * 1.85, uv.y * 0.80);
  vec2 dq = (q - vec2(0.18, 0.05)) / vec2(1.55, 0.66);
  float n = vnoise(q * 2.4 + p_seed * 5.0) * 0.62 + vnoise(q * 6.2 + 1.9) * 0.38;
  float d = (length(dq) - 0.94) * 0.72 + (n - 0.5) * 0.18;
  float ang = atan(q.y - 0.06, q.x + 1.55);
  float ray = 0.5 + 0.5 * sin(ang * 12.0 + p_seed * 6.0 + n * 2.4);
  float streak = smoothstep(0.42, 0.86, ray);
  vec3 col = mix(c0, c1, clamp(0.22 + 0.56 * streak * (1.0 - 0.32 * smoothstep(-0.4, 1.6, q.x)), 0.0, 1.0));
  col = mix(col, c2, 0.42 * smoothstep(0.62, 0.92, n) * (1.0 - 0.30 * smoothstep(-0.6, 1.5, q.x)));
  col *= 1.0 - 0.12 * clamp(p_grow, 0.0, 1.0);
  float alpha;
  if (p_flat > 0.5) {
    alpha = fillw(d, 0.80);
  } else {
    alpha = (1.0 - smoothstep(-0.20, 0.10, d)) * 0.86;
  }
  return vec4(col, alpha);
}`,
});
