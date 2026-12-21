import { defineShape } from '../core/define.ts';

/** An upright brick wall with beveled courses, mortar grooves and a glowing seam where a figure slips through it. */
export const brickWall = defineShape({
  name: 'brick-wall',
  about: 'An intact brick wall face: staggered courses, dark mortar grooves, a lit bevel and a spectral passage glow.',
  params: { rows: 6, bond: 2.15, mortar: 0.075, salt: 0, px: 0, py: 0, pass: 0, wave: 0, aura: 0.85, chip: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float asp = ASPECT;
  vec2 q = vec2(uv.x * asp, uv.y);
  float grain = vnoise(q * 5.5 + vec2(p_salt * 7.1, p_salt * 3.7));
  float grit = hash21(floor(q * 26.0) + vec2(p_salt));
  float nick = (0.030 * grain + 0.016 * grit) * p_chip;
  float dRect = max(abs(q.x) - asp * 0.905, abs(q.y) - 0.905) + nick;
  // Staggered brick courses.
  float rowH = 2.0 / max(p_rows, 3.0);
  float ry = (q.y + 1.0) / rowH;
  float row = floor(ry);
  float fy = fract(ry);
  float shift = mod(row, 2.0) * 0.5 + 0.16 * (hash21(vec2(row, p_salt * 13.0)) - 0.5);
  float brickW = rowH * p_bond;
  float cx = q.x / brickW + shift;
  float col = floor(cx);
  float fx = fract(cx);
  float dx = min(fx, 1.0 - fx) * brickW;
  float dy = min(fy, 1.0 - fy) * rowH;
  float mH = p_mortar * rowH;
  float brickD = mH - min(dx, dy);
  float face = fillw(brickD, 0.07);
  float bh = hash21(vec2(row, col) + vec2(p_salt * 4.3, 2.6));
  vec3 brick = mix(c0, c1, 0.20 + 0.60 * bh);
  brick *= 0.84 + 0.30 * vnoise(q * 9.0 + vec2(bh * 20.0));
  // Bevel: lit top and left edges of each brick, shaded bottom edge.
  float top = smoothstep(0.70, 0.96, fy);
  float left = smoothstep(0.78, 0.97, fx);
  float low = 1.0 - smoothstep(0.04, 0.30, fy);
  brick = mix(brick, c1, 0.42 * (top * 0.8 + left * 0.6));
  brick *= 1.0 - 0.24 * low * (1.0 - 0.5 * bh);
  vec3 mortar = mix(c0 * 0.38, c1 * 0.45, 0.35) * (0.78 + 0.38 * grain);
  vec3 rgb = mix(mortar, brick, face);
  // Pits and chips on brick faces.
  float pit = fillw(0.78 - vnoise(q * 22.0 + vec2(3.1)), 0.06) * face;
  rgb *= 1.0 - 0.18 * pit;
  // Passage glow: seam around the crossing figure, a vertical band and an expanding ripple.
  vec2 ppos = vec2(p_px * asp, p_py);
  vec2 dv = q - ppos;
  float dist = length(dv);
  float near = exp(-dist * dist * 1.6);
  float seam = exp(-dist * dist * 7.0);
  float band = exp(-dv.x * dv.x * 24.0);
  float waveR = 0.10 + p_wave * 2.35;
  float wr = (dist - waveR) * 3.6;
  float ring = exp(-wr * wr) * smoothstep(0.0, 0.10, p_wave) * (1.0 - 0.72 * p_wave);
  float heat = clamp((p_pass * (0.55 * near + 0.55 * seam + 0.55 * band) + 0.9 * ring) * p_aura, 0.0, 1.5);
  rgb = mix(rgb, c2, clamp(heat * (0.28 + 0.42 * face) * (0.7 + 0.3 * bh), 0.0, 0.78));
  rgb = mix(rgb, mix(c2, c1, 0.35), clamp((heat - 0.15) * (1.0 - face) * 1.3, 0.0, 1.0));
  float cover = fillw(dRect, 0.16);
  float soft = smoothstep(0.2, 0.45, EDGE);
  float borderFade = 1.0 - smoothstep(0.86, 0.95, max(abs(uv.x), abs(uv.y)));
  float glow = soft * 0.42 * p_aura * (0.35 * p_pass + 0.9 * ring) * halo(max(dRect, 0.0), 0.08) * borderFade;
  cover = max(cover, glow);
  return vec4(inked(rgb, dRect), cover);
}`,
});

/** A running hero silhouette with a streaming cape that hollows into glowing brick shapes inside masonry. */
export const strider = defineShape({
  name: 'strider',
  about: 'A side-view running figure with a flowing cape; ghost hollows its body into glowing brick-shaped cutouts.',
  params: { stride: 0, ghost: 0, cape: 1, lean: 0.16 },
  glsl: `float seg(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
vec2 aim(float a) { return vec2(sin(a), -cos(a)); }
vec4 shape(vec2 uv) {
  float sp = p_stride;
  float s = sin(sp);
  float c = cos(sp);
  vec2 p = vec2(uv.x, uv.y + 0.03 * (1.0 - abs(c)));
  // Torso, neck, head and a small streaming crest.
  vec2 hip = vec2(0.02, -0.03);
  vec2 chest = vec2(0.13 + 0.04 * p_lean, 0.44);
  float d = seg(p, hip, chest, 0.17);
  d = min(d, seg(p, vec2(0.19, 0.52), vec2(0.24, 0.62), 0.075));
  vec2 head = vec2(0.26, 0.72);
  d = min(d, length(p - head) - 0.15);
  d = min(d, seg(p, head + vec2(-0.03, 0.09), head + vec2(-0.17, 0.11 + 0.02 * s), 0.04));
  // Legs in a running stride.
  float angA = 0.78 * s;
  float flexA = 0.16 + 0.95 * max(0.0, -s);
  vec2 kneeA = hip + aim(angA) * 0.44;
  vec2 footA = kneeA + aim(angA - flexA) * 0.40;
  d = min(d, seg(p, hip, kneeA, 0.115));
  d = min(d, seg(p, kneeA, footA, 0.082));
  d = min(d, seg(p, footA, footA + vec2(0.14, 0.015), 0.066));
  float angB = -0.78 * s;
  float flexB = 0.16 + 0.95 * max(0.0, s);
  vec2 hipB = hip + vec2(0.035, 0.005);
  vec2 kneeB = hipB + aim(angB) * 0.44;
  vec2 footB = kneeB + aim(angB - flexB) * 0.40;
  d = min(d, seg(p, hipB, kneeB, 0.108));
  d = min(d, seg(p, kneeB, footB, 0.078));
  d = min(d, seg(p, footB, footB + vec2(0.14, 0.015), 0.062));
  // Pumping arms.
  vec2 sh = vec2(0.15, 0.46);
  float armA = -0.72 * s + 0.10;
  float bendA = 1.05 + 0.40 * max(0.0, s);
  vec2 elA = sh + aim(armA) * 0.27;
  vec2 haA = elA + aim(armA + bendA) * 0.25;
  d = min(d, seg(p, sh, elA, 0.078));
  d = min(d, seg(p, elA, haA, 0.062));
  float armB = 0.72 * s + 0.10;
  float bendB = 1.05 + 0.40 * max(0.0, -s);
  vec2 shB = sh + vec2(0.01, -0.01);
  vec2 elB = shB + aim(armB) * 0.27;
  vec2 haB = elB + aim(armB + bendB) * 0.25;
  d = min(d, seg(p, shB, elB, 0.075));
  d = min(d, seg(p, elB, haB, 0.058));
  // Streaming cape behind the shoulders.
  vec2 k0 = vec2(0.02, 0.46);
  vec2 k1 = vec2(-0.30, 0.52 + 0.065 * sin(sp + 0.4) * p_cape);
  vec2 k2 = vec2(-0.56, 0.46 + 0.10 * sin(sp - 0.8) * p_cape);
  vec2 k3 = vec2(-0.72, 0.38 + 0.13 * sin(sp - 1.7) * p_cape);
  vec2 k4 = vec2(-0.82, 0.31 + 0.14 * sin(sp - 2.5) * p_cape);
  d = min(d, seg(p, k0, k1, 0.125));
  d = min(d, seg(p, k1, k2, 0.115));
  d = min(d, seg(p, k2, k3, 0.095));
  d = min(d, seg(p, k3, k4, 0.065));
  // Colour: primary body shading to the core highlight, accent rim.
  float lit = clamp(0.55 - 0.55 * d + 0.35 * p.x - 0.30 * p.y, 0.0, 1.0);
  vec3 rgb = mix(c0, c1, 0.18 + 0.62 * lit);
  float rimBand = fillw(abs(d) - 0.045, 0.05);
  rgb = mix(rgb, c2, 0.70 * rimBand);
  // Hollowing: staggered brick-shaped holes with a protected silhouette edge, glowing struts.
  float gh = clamp(p_ghost, 0.0, 1.0);
  float rowH = 0.30;
  float brickW = 0.46;
  float ry = (uv.y + 1.05) / rowH;
  float row = floor(ry);
  float fy = fract(ry) - 0.5;
  float cx = (uv.x + 1.15) / brickW + mod(row, 2.0) * 0.5;
  float fx = fract(cx) - 0.5;
  vec2 cellP = vec2(fx * brickW, fy * rowH);
  float holeD = max(abs(cellP.x) - brickW * 0.30, abs(cellP.y) - rowH * 0.25);
  float notHead = 1.0 - fillw(0.58 - p.y, 0.08);
  float hole = fillw(holeD, 0.035) * notHead;
  float edgeKeep = fillw(abs(d) - 0.095, 0.05);
  float keep = 1.0 - gh * hole * (1.0 - edgeKeep);
  rgb = mix(rgb, mix(c2, c1, 0.35), gh * 0.52);
  float holeRim = stroke(holeD, 0.024) * gh;
  rgb = mix(rgb, c2, 0.65 * holeRim);
  float cover = fillw(d, 0.14) * keep;
  float soft = smoothstep(0.2, 0.45, EDGE);
  float borderFade = 1.0 - smoothstep(0.80, 0.93, max(abs(uv.x), abs(uv.y)));
  float aura = soft * 0.55 * gh * halo(max(d, 0.0), 0.09) * borderFade;
  cover = max(cover, aura);
  return vec4(inked(rgb, d), cover);
}`,
});
