// A dashboard cowl with a gauge, and a spring-necked bobblehead figurine that leans on its neck.
// Colours come only from c0, c1 and c2 (the layer's color, color2 and color3 roles).
import { defineShape } from '../core/define.ts';

const sdf = `float bevel(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}`;

/**
 * A dashboard top cowl: curved top lip, gauge dial with a moving needle, vent slats and a lamp that lights on a
 * bump. needle is the dial swing (-1..1) and bump lights the lamp (0..1).
 */
export const dashCowl = defineShape({
  name: 'dash-cowl',
  about: 'A dashboard panel with an arched top, gauge, vents and a bump lamp.',
  params: { needle: 0, bump: 0, aspect: 1.25 },
  glsl: `${sdf}
vec4 shape(vec2 uv) {
  float aw = max(p_aspect, 0.5);
  vec2 p = vec2(uv.x * aw, uv.y);
  float tx = uv.x;
  float body = bevel(vec2(p.x, p.y + 0.04), vec2(0.90 * aw, 0.80), 0.12);
  float arch = abs(p.y - (0.80 - 0.10 * tx * tx)) - 0.06;
  arch = max(arch, abs(p.x) - 0.86 * aw);
  float panel = min(body, arch);
  vec3 col = mix(c0, c1, 0.16 + 0.62 * smoothstep(-0.85, 0.55, -p.y));
  // accent trim following the arch
  float trim = abs(p.y - (0.56 - 0.08 * tx * tx)) - 0.034;
  trim = max(trim, abs(p.x) - 0.84 * aw);
  col = mix(col, mix(c2, c1, 0.18), fillw(trim, 0.08));
  // gauge on the left
  vec2 g = p - vec2(-0.50 * aw, 0.13);
  float rg = length(g);
  float face = rg - 0.265;
  col = mix(col, c1 * 0.58, fillw(face, 0.22));
  float bezel = abs(rg - 0.300) - 0.042;
  col = mix(col, c2, fillw(bezel, 0.1));
  float ang = atan(g.x, g.y);
  float cell = abs(fract((ang + 1.05) / 2.10 * 5.0) - 0.5);
  float ticks = max(abs(rg - 0.205) - 0.028, max(cell - 0.10, abs(ang) - 1.05));
  col = mix(col, c0, fillw(ticks, 0.07));
  float na = clamp(p_needle, -1.0, 1.0) * 1.08;
  vec2 nd = vec2(sin(na), cos(na));
  float ndl = sdSeg(g, vec2(0.0), nd * 0.215) - 0.026;
  col = mix(col, c0, fillw(ndl, 0.08));
  col = mix(col, c2, fillw(rg - 0.045, 0.08));
  // vent slats on the right
  vec2 vq = p - vec2(0.47 * aw, 0.26);
  float vent = min(bevel(vq, vec2(0.21, 0.032), 0.022),
    min(bevel(vq + vec2(0.0, 0.13), vec2(0.21, 0.032), 0.022),
      bevel(vq + vec2(0.0, 0.26), vec2(0.21, 0.032), 0.022)));
  col = mix(col, mix(c1, c0, 0.12), fillw(vent, 0.08));
  // bump lamp
  float lamp = bevel(p - vec2(0.47 * aw, 0.45), vec2(0.085, 0.045), 0.034);
  col = mix(col, mix(c1, c2, clamp(p_bump, 0.0, 1.0)), fillw(lamp, 0.08));
  // lower seam
  float seam = max(abs(p.y + 0.58) - 0.016, abs(p.x) - 0.84 * aw);
  col = mix(col, mix(c1, c0, 0.1), 0.55 * fillw(seam, 0.08));
  vec3 rgb = inked(col, panel);
  float gl = EDGE * 0.55 * clamp(p_bump, 0.0, 1.0) * halo(max(lamp, 0.0), 0.11);
  rgb = mix(rgb, c2, gl);
  return vec4(rgb, max(fill(panel), gl));
}`,
});

/**
 * A dashboard bobblehead: pedestal, tapered torso with collar and buttons, a wavy spring neck and a big round head
 * with ears, cap, eyes, blush and a smile. tilt leans the head and bends the spring; coils sets the spring turns;
 * head sets the head radius in the quad's own units.
 */
export const bobbleFigure = defineShape({
  name: 'bobble-figure',
  about: 'A spring-necked bobblehead figurine whose head and spring lean and bobble.',
  params: { tilt: 0, coils: 4, head: 0.36 },
  glsl: `${sdf}
vec4 shape(vec2 uv) {
  float R = clamp(p_head, 0.22, 0.46);
  float a = p_tilt;
  vec2 B = vec2(0.0, -0.28);
  float L = 0.38;
  float d = L + R * 0.95;
  vec2 C = B + vec2(sin(a), cos(a)) * d;
  // pedestal and torso
  float baseD = bevel(vec2(uv.x, uv.y + 0.835), vec2(0.36, 0.065), 0.035);
  float rimD = bevel(vec2(uv.x, uv.y + 0.795), vec2(0.31, 0.022), 0.018);
  float hw = mix(0.31, 0.21, clamp((uv.y + 0.80) / 0.52, 0.0, 1.0));
  float torsoD = bevel(vec2(uv.x, uv.y + 0.54), vec2(hw, 0.26), 0.075);
  float collarD = bevel(vec2(uv.x, uv.y + 0.335), vec2(0.185, 0.048), 0.028);
  float btnD = min(length(uv - vec2(0.0, -0.46)) - 0.03, length(uv - vec2(0.0, -0.575)) - 0.03);
  // spring in the tilted frame
  vec2 q = rot2(-a) * (uv - B);
  float wave = 0.088 * sin(q.y * (6.2831853 * max(p_coils, 1.0) / L));
  float sw = abs(q.x - wave) - 0.040;
  float springD = max(sw, max(-q.y, q.y - L));
  // head in the tilted frame
  vec2 hl = rot2(-a) * (uv - C);
  float hd = (length(hl / vec2(1.0, 0.94)) - R) * 0.94;
  float earD = length(vec2(abs(hl.x) - R * 0.98, hl.y + 0.02 * R)) - 0.13 * R;
  float headD = min(hd, earD);
  float capY = 0.30 * R + 0.05 * R * sin(hl.x / R * 5.0);
  float capD = max(hd, capY - hl.y);
  float blush = length(vec2(abs(hl.x) - 0.55 * R, hl.y + 0.18 * R)) - 0.10 * R;
  float eye = length(vec2(abs(hl.x) - 0.36 * R, hl.y - 0.02 * R)) - 0.115 * R;
  float glint = length(vec2(abs(hl.x) - 0.40 * R, hl.y - 0.06 * R)) - 0.036 * R;
  float smileD = max(abs(length(hl - vec2(0.0, 0.34 * R)) - 0.24 * R) - 0.026 * R, hl.y - 0.24 * R);
  // colours from roles
  vec3 baseCol = mix(c1, c0, 0.18);
  vec3 torsoCol = mix(c0, c1, 0.15 + 0.55 * (1.0 - smoothstep(-0.80, -0.28, uv.y)));
  vec3 accent = mix(c2, c1, 0.12);
  vec3 springCol = mix(c1, c0, 0.45);
  float skinShade = 0.30 * (1.0 - smoothstep(-0.95 * R, 0.35 * R, hl.y));
  vec3 skin = mix(c0, c1, skinShade);
  vec3 earCol = mix(c0, c1, 0.35 + skinShade);
  vec3 capCol = mix(c2, c1, 0.30 * (1.0 - smoothstep(0.22 * R, 0.88 * R, hl.y)));
  vec3 dark = c1 * 0.30;
  vec3 col = baseCol;
  col = mix(col, mix(c1, c0, 0.22), fillw(rimD, 0.1));
  col = mix(col, torsoCol, fillw(torsoD, 0.24));
  col = mix(col, accent, fillw(collarD, 0.10));
  col = mix(col, accent, fillw(btnD, 0.07));
  col = mix(col, springCol, fillw(springD, 0.09));
  col = mix(col, earCol, fillw(earD, 0.09));
  col = mix(col, skin, fillw(hd, 0.28));
  col = mix(col, capCol, fillw(capD, 0.28));
  col = mix(col, c2, 0.55 * fillw(blush, 0.10));
  col = mix(col, dark, fillw(eye, 0.09));
  col = mix(col, c0, fillw(glint, 0.045));
  col = mix(col, dark, fillw(smileD, 0.06));
  float overall = min(min(baseD, torsoD), min(springD, headD));
  return vec4(inked(col, overall), fillw(overall, 0.34));
}`,
});

/**
 * Curved whip arcs that flash beside the head on a jerk. side flips them left or right, open spreads them out,
 * width sets the line thickness.
 */
export const joltArcs = defineShape({
  name: 'jolt-arcs',
  about: 'A fan of curved motion arcs on one side of the bobblehead.',
  params: { side: 1, open: 1, width: 0.05 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_side, uv.y);
  float w = max(p_width, 0.9 * PIXEL);
  vec2 org = vec2(-0.22, 0.0);
  float r = length(q - org);
  float ang = atan(q.y, q.x + 0.22);
  float grow = mix(0.86, 1.14, clamp(p_open, 0.0, 1.0));
  float d = max(abs(r - 0.44 * grow) - w, abs(ang) - 0.58);
  d = min(d, max(abs(r - 0.62 * grow) - w, abs(ang) - 0.52));
  d = min(d, max(abs(r - 0.80 * grow) - w, abs(ang) - 0.46));
  vec3 col = mix(c0, c1, smoothstep(0.55, 0.85, r / grow));
  return vec4(col, fillw(d, 0.10));
}`,
});
