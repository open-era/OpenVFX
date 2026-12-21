import { defineShape } from '../core/index.ts';

/** A sheet of note paper: rounded cut edges, a scalloped header band with an accent trim and a footer band. */
export const letterSheet = defineShape({
  name: 'letter-sheet',
  about: 'A sheet of note paper with a scalloped header band and accent trim over a matching footer band.',
  params: { header: 0.455, footer: 0.455, grain: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 s = vec2(uv.x * ASPECT, uv.y);
  float fibre = vnoise(s * 24.0 + PLAY * 7.0);
  float fine = vnoise(s * 68.0 - PLAY * 4.0);
  vec2 q = abs(uv) - vec2(0.88, 0.85);
  float rough = 0.010 * (fibre - 0.5) + 0.004 * (fine - 0.5);
  float d = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - 0.05 + rough * p_grain;
  vec3 paper = c0 * (0.945 + 0.055 * fibre);
  float edgeShade = 1.0 - smoothstep(0.0, 0.10, -d);
  paper = mix(paper, mix(c0, c1, 0.62), 0.24 * edgeShade);
  float wave = 0.016 * cos(uv.x * 26.0 + PLAY * 2.5);
  float headerBottom = 0.90 - p_header + wave;
  float hb = max(max(headerBottom - uv.y, uv.y - 0.95), abs(uv.x) - 0.96);
  paper = mix(paper, mix(c1, c0, 0.06 * fibre), fillw(hb, 0.09));
  float trim = max(max(headerBottom - uv.y, uv.y - headerBottom - 0.052), abs(uv.x) - 0.94);
  paper = mix(paper, c2, fillw(trim, 0.05));
  float fwave = 0.012 * cos(uv.x * 21.0 - PLAY * 2.0);
  float footerTop = -0.90 + p_footer + fwave;
  float fb = max(max(uv.y - footerTop, -0.96 - uv.y), abs(uv.x) - 0.96);
  paper = mix(paper, mix(c2, c0, 0.05 * (1.0 - fibre)), fillw(fb, 0.09));
  float fret = max(abs(uv.y + 0.81) - 0.014, abs(uv.x) - 0.88);
  paper = mix(paper, mix(c1, c0, 0.20), fillw(fret, 0.05));
  return vec4(inked(paper, d), fillw(d, 0.22));
}`,
});

/** A dip-pen nib and short grip, its point at the bottom edge of the quad, with a bead of ink at the tip. */
export const penNib = defineShape({
  name: 'pen-nib',
  about: 'A teardrop metal pen nib with a slit and breather hole, a short grip above and a wet bead at the point.',
  params: { bead: 0.5, grain: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  uv *= 1.10;
  float v = uv.y;
  float rise = smoothstep(-0.99, 0.04, v);
  float w = 0.66 * pow(rise, 0.58) * (1.0 - 0.46 * smoothstep(0.04, 0.38, v));
  float dn = max(abs(uv.x) - w, v - 0.38);
  dn = min(dn, length(uv - vec2(0.0, -0.90)) - 0.075);
  vec2 gq = abs(uv - vec2(0.0, 0.60)) - vec2(0.43, 0.30);
  float dg = length(max(gq, vec2(0.0))) + min(max(gq.x, gq.y), 0.0) - 0.06;
  float d = min(dn, dg);
  float glint = smoothstep(0.0, 1.0, 1.0 - abs(uv.x + 0.16) / 0.42);
  vec3 metal = mix(c0, c1, 0.78 * glint * glint);
  float flank = smoothstep(0.55, 0.95, abs(uv.x) / max(w, 0.06));
  metal = mix(metal, c2, 0.55 * flank);
  float arc = abs(v - 0.225 - 0.18 * uv.x * uv.x) - 0.028;
  metal = mix(metal, c2, fillw(max(arc, dn + 0.02), 0.05));
  float slit = max(abs(uv.x) - 0.032, max(-0.97 - v, v + 0.19));
  float hole = length(uv - vec2(0.0, -0.13)) - 0.10;
  float cut = min(slit, hole);
  metal = mix(metal, c2, fillw(cut, 0.05));
  vec3 grip = mix(mix(c2, c0, 0.22), c1, 0.55 * glint * glint);
  float collar = max(abs(v - 0.40) - 0.055, abs(uv.x) - 0.49);
  grip = mix(grip, mix(c1, c0, 0.45), fillw(collar, 0.07));
  grip = mix(grip, c2, 0.35 * smoothstep(0.45, 0.98, v));
  vec3 col = mix(grip, metal, fillw(dn, 0.08));
  float bead = length(uv - vec2(0.0, -0.84)) - (0.06 + 0.075 * p_bead);
  col = mix(col, c2, fillw(bead, 0.08));
  float shade = vnoise(uv * 9.0 + p_grain * 6.0);
  col *= 0.94 + 0.10 * shade;
  return vec4(inked(col, d), fillw(d, 0.16));
}`,
});

/** A hand-dabbed ink dot: a small uneven oval that sits over the crossed stem of a letter. */
export const inkDot = defineShape({
  name: 'ink-dot',
  about: 'A small hand-dabbed ink dot with an uneven rounded edge and a darker rim.',
  params: { wobble: 0.8, grain: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float a = atan(uv.y, uv.x + 0.00001);
  float r = length(uv);
  float edge = 0.76 + p_wobble * (0.09 * sin(a * 3.0 + PLAY * 7.0) + 0.05 * sin(a * 5.0 - PLAY * 4.0));
  float d = r - edge;
  float shade = vnoise(uv * 5.0 + PLAY * 3.0 + p_grain * 2.0);
  vec3 col = mix(c0, c1, 0.32 * smoothstep(0.30, 0.88, r) + 0.14 * p_grain * (shade - 0.5));
  return vec4(inked(col, d), fillw(d, 0.35));
}`,
});
