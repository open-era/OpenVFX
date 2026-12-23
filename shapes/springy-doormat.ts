import { defineShape } from '../core/index.ts';

// A woven doormat lying on the ground: pinches in, creases and lifts a rebound ring while it is pressed.
export const doorMat = defineShape({
  name: 'door-mat',
  about: 'A woven rectangular doormat with a stitched border, a pressed sag and a rebound ring.',
  params: { aspect: 0.66, press: 0, spring: 0, weave: 4.2, border: 0.11 },
  glsl: `vec4 shape(vec2 uv) {
  float asp = max(p_aspect, 0.2);
  vec2 p = vec2(uv.x, uv.y * asp);
  float press = clamp(p_press, 0.0, 1.0);
  float r = 0.16;
  vec2 e = abs(p) / vec2(1.0, asp);
  float pinch = press * (0.095 * smoothstep(0.10, 1.0, e.x) + 0.075 * smoothstep(0.10, 1.0, e.y));
  vec2 q = abs(p) - vec2(1.0 - r, asp - r);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r + pinch;
  float body = fill(d);
  if (body <= 0.001) return vec4(0.0);
  float inner = fillw(d + p_border, 0.25);
  // The weave pulls toward the pressed centre.
  float sag = exp(-dot(p, p) * 1.7);
  vec2 wp = p * (1.0 - 0.19 * press * sag);
  float rib = sin((wp.x * 0.74 + wp.y) * p_weave * 3.0) * sin((wp.x * 0.74 - wp.y) * p_weave * 3.0);
  float tone = smoothstep(-0.45, 0.55, rib);
  vec3 col = mix(c0, c1, 0.46 * tone);
  col = mix(c1, col, inner);
  // Stitched dashes around the border band.
  float along = fract((p.x + p.y) * p_weave * 1.55);
  float stitch = smoothstep(0.30, 0.42, along) * (1.0 - smoothstep(0.72, 0.84, along));
  col = mix(col, c2, 0.85 * (1.0 - inner) * stitch);
  // Pressed creases and the ring that rides out as the mat springs back.
  float rr = length(p / vec2(1.0, asp));
  float fall = exp(-rr * rr * 1.9);
  float crease = sin(rr * 8.0 - press * 3.6) * 0.5 + 0.5;
  col = mix(col, c1, 0.55 * press * fall * crease);
  float reb = clamp(p_spring, 0.0, 1.0);
  float dr = rr - 0.22 - reb * 0.66;
  float ring = exp(-dr * dr * 10.24);
  col = mix(col, c2, 0.70 * reb * ring);
  return vec4(inked(col, d), body);
}`,
});

// A folded broadsheet lying flat: masthead, headline bars, three columns of copy and a turned corner.
export const newsprint = defineShape({
  name: 'newsprint',
  about: 'A folded newspaper page with a masthead, headline bars, columns of print, a picture box and a turned corner.',
  params: { aspect: 1.39, crease: 1, curl: 0.2, flutter: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float asp = max(p_aspect, 0.4);
  // Draw inside 94% of the quad so the fluttering sheet never touches its own border.
  vec2 uq = uv * 1.06383;
  vec2 p = vec2(uq.x * asp, uq.y);
  float fl = clamp(p_flutter, 0.0, 1.0);
  float wy = max(0.0, 1.0 - abs(uq.y));
  float wx = max(0.0, 1.0 - abs(uq.x));
  p.y += sin(p.x * 2.4 + PLAY * 6.2831853) * fl * 0.085 * (0.35 + 0.65 * abs(p.x) / asp) * wy;
  p.x += sin(p.y * 3.1 + PLAY * 4.0) * fl * 0.05 * wx;
  float cur = clamp(p_curl, 0.0, 1.0);
  float corner = 0.13 + 0.25 * cur;
  float r = 0.10;
  vec2 q = abs(p) - vec2(asp - r, 1.0 - r);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  float diag = ((asp - p.x) + (1.0 - p.y) - corner) * 0.70710678;
  d = max(d, -diag);
  float body = fill(d);
  if (body <= 0.001) return vec4(0.0);
  float inner = fillw(d + 0.10, 0.25);
  vec3 col = c0;
  // Paper grain and the centre fold of the broadsheet.
  float grain = sin((p.y * 1.7 + p.x * 0.55) * 44.0 + PLAY * 30.0);
  col = mix(col, c1, 0.07 * smoothstep(0.1, 0.9, grain) * inner);
  float fold = exp(-abs(p.x) * 20.0);
  col = mix(col, c1, 0.28 * fold * clamp(p_crease, 0.0, 1.0) * inner);
  float innerX = asp - 0.16;
  // Masthead band with blocky lettering cut out of it.
  float md = max(abs(p.y - 0.73) - 0.105, abs(p.x) - innerX);
  float mast = fillw(md, 0.25) * inner;
  col = mix(col, c2, mast);
  float mdIn = max(abs(p.y - 0.73) - 0.058, abs(p.x) - (innerX - 0.09));
  float bar = step(0.36, fract((p.x + asp) * 5.6 + 0.12 * sin(floor((p.y - 0.73) * 26.0))));
  float letters = fillw(mdIn, 0.16) * bar * inner;
  col = mix(col, c0, letters * 0.95);
  // Rule and two headline bars.
  float rule = fillw(abs(p.y - 0.55) - 0.020, 0.08) * inner;
  col = mix(col, c1, rule);
  float hl1 = fillw(max(abs(p.y - 0.42) - 0.058, abs(p.x) - innerX), 0.2);
  float hw = innerX * 0.62;
  float hl2 = fillw(max(abs(p.y - 0.29) - 0.050, abs(p.x - (-innerX + hw)) - hw), 0.16);
  float hl = max(hl1, hl2) * inner;
  col = mix(col, c1, hl * 0.92);
  // Three columns of ragged copy.
  float ucol = (p.x + innerX) / (2.0 * innerX);
  float cc = ucol * 3.0;
  float ci = floor(cc);
  float lx = fract(cc);
  float colMask = smoothstep(0.04, 0.09, lx) * (1.0 - smoothstep(0.90, 0.95, lx));
  float rowH = 0.10;
  float ry = (0.12 - p.y) / rowH;
  float ri = floor(ry);
  float lineY = abs(p.y - (0.12 - (ri + 0.45) * rowH)) - 0.020;
  float ragged = 0.58 + 0.37 * hash21(vec2(ci + 7.0, ri + 3.0));
  float lineMask = step(lx, ragged);
  float zone = step(-0.84, p.y) * step(p.y, 0.12) * step(0.0, ci) * step(ci, 2.0);
  float text = fillw(lineY, 0.06) * colMask * lineMask * zone * inner;
  col = mix(col, c1, text * 0.88);
  // Picture box over the right half of the copy.
  float pw = (innerX - 0.03) * 0.5;
  float pcx = 0.03 + pw;
  float pd = max(abs(p.x - pcx) - pw, abs(p.y + 0.10) - 0.26);
  float photo = fillw(pd, 0.35) * inner;
  float hatch = step(0.45, fract((p.x * 0.9 + p.y) * 8.0 + PLAY));
  col = mix(col, c2, 0.75 * photo);
  col = mix(col, c0, 0.40 * photo * hatch);
  float frame = fillw(abs(pd + 0.02) - 0.018, 0.07) * inner;
  col = mix(col, c1, frame);
  // The turned corner flap and its crease.
  float flapD = max(max((asp - corner) - p.x, (1.0 - corner) - p.y), -diag);
  float flap = fillw(flapD, 0.22);
  col = mix(col, mix(c0, c2, 0.42), flap);
  col = mix(col, c1, 0.35 * fillw(abs(diag) - 0.014, 0.05));
  return vec4(inked(col, d), body);
}`,
});

// A wavy ring of cloth bounce rolling out along the floor.
export const matRipple = defineShape({
  name: 'mat-ripple',
  about: 'A wobbly ring of springy cloth spreading outward along the ground.',
  params: { radius: 0.6, width: 0.12, waves: 5, wobble: 0.06, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x);
  float wob = 1.0 + p_wobble * sin(ang * p_waves + PLAY * 6.2831853 + U * 5.0);
  float r = length(uv) / wob;
  float d = abs(r - p_radius) - p_width * 0.5;
  float a = max(fill(d), EDGE * 0.5 * p_bloom * halo(max(d, 0.0), p_width * 1.2 + 0.02));
  float inkD = d * max(1.0, 0.12 / max(p_width, 1e-4));
  vec3 col = mix(c0, c1, clamp((r - p_radius) / max(p_width, 0.001) + 0.5, 0.0, 1.0));
  float centre = 1.0 - clamp(abs(r - p_radius) / max(p_width * 0.5, 0.001), 0.0, 1.0);
  col = mix(col, c2, 0.6 * centre);
  return vec4(inked(col, inkD), a);
}`,
});
