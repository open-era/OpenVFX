import { defineShape } from '../core/define.ts';

// Project the top sheet and the cut edges into one continuous paper wrap.
export const strappedNotes = defineShape({
  name: 'cash-tray-notes',
  about: 'A foreshortened bundle with engraved note faces, cut paper edges and a folded currency strap.',
  params: { depth: 0.34, band: 0.14, offset: 0.12, wrap: 0, sweep: 0, skew: 0.12 },
  glsl: `vec4 shape(vec2 uv) {
  float v = clamp((uv.y + 0.44) / 0.88, 0.0, 1.0);
  float x = uv.x - p_skew * (v - 0.5);
  float d = max(abs(x) - 0.817, max(uv.y - 0.44, -0.44 - p_depth - uv.y));
  float fold = fillw(uv.y + 0.44, 0.055);
  float side = clamp((-0.44 - uv.y) / p_depth, 0.0, 1.0);
  float shine = fillw(abs(x + 0.27*v - p_sweep) - 0.064, 0.18);
  if (p_wrap > 0.5) {
    float h = abs(x - p_offset);
    float cut = max(d, h - p_band);
    float edge = PIXEL > 0.035 ? 0.0 : stroke(h - p_band*0.74, 0.017);
    vec3 paper = mix(c0, c1, edge * 0.86);
    paper = mix(paper, c2, 0.32 * shine + 0.15 * v);
    paper *= 1.0 - fold * (0.17 + 0.26 * side + 0.25 * smoothstep(0.74,0.96,side));
    return vec4(inked(paper, cut*2.4), fillw(cut, 0.08));
  }
  vec2 q = vec2(x, uv.y * 1.45);
  vec2 b = abs(q) - vec2(0.692, 0.483);
  float border = stroke(length(max(b, vec2(0.0))) + min(max(b.x,b.y),0.0) - 0.053, 0.035);
  float seal = length((q - vec2(-0.277, 0.0)) * vec2(1.16, 0.85));
  float stamp = length((abs(q) - vec2(0.62,0.375)) * vec2(1.0,0.84));
  vec3 printInk = c1 * 0.47;
  vec3 face = mix(c0, c2, 0.26 + v*0.21);
  face = mix(face, printInk, max(max(border, stroke(stamp - 0.058, 0.046)), stroke(seal - 0.312, 0.029)));
  face = mix(face, printInk, fillw(seal - 0.265, 0.1));
  // Two opposed arcs and a through-stroke make the currency mark in the oval.
  vec2 a = q - vec2(-0.277, 0.0);
  vec2 z = a.y < 0.0 ? -a : a;
  float arc = max(abs(length((z-vec2(0.0,0.092))*vec2(0.81,1.0))-0.092)-0.027, min(z.x, 0.109-z.y));
  float bar = max(abs(a.x)-0.018, abs(a.y)-0.236);
  face = mix(face, c2, fillw(min(arc,bar), 0.05));
  float panel = max(abs(q.x-0.535)-0.139, abs(q.y)-0.172);
  float rules = stroke(abs(q.y)-0.111, 0.035);
  face = mix(face, printInk, fillw(panel,0.08) * max(rules,stroke(q.y,0.04)));
  if (PIXEL > 0.035) {
    // At icon scale the engraved border and the corner rosettes merge. Keep the seal and one rule.
    face = mix(c0, c2, 0.39);
    face = mix(face, printInk, max(fillw(seal - 0.32,0.1),fillw(panel,0.06)));
    face = mix(face, c2, fillw(max(abs(a.x)-0.044,abs(a.y)-0.21),0.08));
  }
  float fibers = PIXEL > 0.035 ? 0.0 : stroke(abs(side-0.5) - 0.194, 0.092);
  vec3 pages = mix(c0, c2, 0.63) * (0.83 - side*0.24);
  pages = mix(pages, printInk, 0.7*fibers);
  pages = mix(pages, printInk, stroke(side,0.15));
  vec3 paper = mix(face, pages, fold);
  paper = mix(paper, c2, shine*0.22);
  return vec4(inked(paper,d*1.75),fillw(d,0.1));
}`,
});

export const cashReceiver = defineShape({
  name: 'cash-tray-receiver',
  about: 'A shallow teller tray with raised side rails and a scooped thumb recess in the near lip.',
  params: { front: 0, notch: 0.34, shade: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp((uv.y + 0.46) / 1.22, 0.0, 1.0);
  float x = abs(uv.x) + 0.112*t;
  vec2 b = vec2(x - 0.827, abs(uv.y-0.15) - 0.496);
  float tray = length(max(b,vec2(0.0))) + min(max(b.x,b.y),0.0) - 0.114;
  float well = max(x - 0.841, abs(uv.y-0.12)-0.488);
  vec3 shell = mix(c0,c1,0.16 + 0.28*t);
  shell = mix(shell,c2,stroke(tray+0.046,0.033));
  shell = mix(shell,c0 * (0.36 + 0.31*(1.0-t)),fillw(well,0.1));
  shell = mix(shell,c1,stroke(well + 0.08,0.022)*0.49);
  if (p_front < 0.5) {
    return vec4(inked(shell * p_shade, tray * 1.5), fillw(tray, 0.1));
  }
  float scoop = smoothstep(p_notch*0.64,p_notch,x);
  float lip = -0.38 + 0.215*scoop;
  float lower = max(x-0.94, -0.819-uv.y);
  float wall = max(max(lower, x-0.88-0.44*(uv.y+0.819)), uv.y-lip);
  vec3 finish = mix(c0*0.52,c0,0.6+uv.y*0.61);
  finish = mix(finish,c1,fillw(lip-uv.y-0.123,0.09));
  finish = mix(finish,c2,stroke(uv.y-lip+0.038,0.042));
  finish = mix(finish,c1,stroke(uv.y+0.716,0.029)*0.6);
  float grip = max(abs(uv.y+0.578)-0.037, x-0.196);
  finish = mix(finish,c2,fillw(grip,0.065));
  return vec4(inked(finish * p_shade, wall * 1.6), fillw(wall, 0.12));
}`,
});
