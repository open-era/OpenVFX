// Screen shapes for transition.marble-curtain: a sparkling glass marble that rolls in and strikes a trigger, the
// two pleated curtain panels it sets sweeping shut and parting again, and the sparkle trail and impact burst. uv is
// -1..1 across the whole screen; round coordinates (uv - ANCHOR) * vec2(ASPECT, 1.0) make a circle stay round, with
// the screen 2 high.
import { defineShape } from '../core/define.ts';

// A soft four-point sparkle: short cross arms and a bright diamond core. `r` is the arm reach in round units.
const GLINT = `
float glint(vec2 g, float r) {
  vec2 a = abs(g);
  float diamond = fillw((a.x + a.y) - r, 0.10);
  float hArm = fillw(max(a.y - r * 0.11, a.x - r * 0.95), 0.07);
  float vArm = fillw(max(a.x - r * 0.11, a.y - r * 0.95), 0.07);
  return max(diamond, max(hArm, vArm));
}
`;

/**
 * The two sliding curtain halves. `gap` 1 leaves the screen clear, 0 covers it completely. `folds` blends sleek flat
 * panels (0) to deep gathered pleats (1); `sway` billows the lower hem as they rush; `tilt` slants the parting line;
 * `trim` is the accent border riding each panel's inner edge; `seam` flares the bright meeting line from 0 to 1 and
 * `seamW` sets its width. Paint with color 'primary' (c0 lit body and ridges), color2 'secondary' (c1 deep valleys
 * and outer shadow) and color3 'accent' (c2 trim, top pelmet, hem sheen and seam).
 */
export const marbleCurtain = defineShape({
  name: 'marble-curtain',
  about: 'Two pleated curtain panels that slide in from the screen edges, meet at the middle with a bright seam and part again, with accent inner trim and a top pelmet.',
  params: { gap: 1, folds: 0.7, trim: 0.085, sway: 0, tilt: 0, px: 0, seam: 0, seamW: 0.022 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 s = uv - ANCHOR;
  float billow = p_sway * p_folds * (1.0 - s.y) * 0.05 * sin(clamp(p_gap, 0.0, 1.0) * 3.14159265);
  float sx = s.x + s.y * p_tilt;
  float reach = 1.0 + abs(ANCHOR.x) + abs(p_tilt) + 0.08;
  float edge = p_gap * reach + billow;
  float d = edge - abs(sx);
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  float cov = fillw(d, 0.05 * min(1.0, p_gap * 8.0));
  cov = mix(cov, step(d, 0.0), hard);
  if (p_gap <= 0.001) cov = 1.0;

  float into = max(0.0, abs(sx) - edge);
  // Gathered pleats: narrower near the top rod and fanning wider toward the floor. They stay anchored to the
  // screen so the texture does not strobe as the panels slide across it.
  float phase = s.x * 13.0 * (1.0 - 0.12 * (1.0 - s.y)) + s.y * p_tilt * 2.0 + 0.35;
  float wv = 0.5 + 0.5 * sin(phase) + 0.14 * sin(phase * 2.0 + 0.9);
  float pleat = mix(smoothstep(0.12, 0.96, wv), step(0.44, wv), cel);
  float topShade = mix(smoothstep(0.45, 1.0, s.y), step(0.84, s.y), cel) * p_folds * 0.32;
  float far = mix(smoothstep(0.35, 0.98, abs(s.x)), step(0.7, abs(s.x)), cel);
  // 0 at a lit pleat ridge, 1 in a deep valley or toward the outer edge.
  float valley = mix(0.62 * far, clamp(0.08 + 0.92 * (1.0 - pleat * (1.0 - 0.42 * far)) + topShade, 0.0, 1.0), p_folds);
  vec3 col = mix(c0, c1, valley);

  // Accent inner trim riding the meeting edge, with a lit braid down its middle.
  float band = fillw(into - p_trim, 0.10);
  float braid = fillw(abs(into - p_trim * 0.42) - p_trim * 0.16, 0.06);
  col = mix(col, c2, band * 0.95);
  col = mix(col, c0, band * braid * 0.6);
  // Accent sheen along the hem inside the trim.
  col = mix(col, c2, 0.22 * (1.0 - smoothstep(0.0, 0.42, into)) * min(1.0, p_trim * 9.0));

  // Accent pelmet across the top of the panel, with a lit stripe.
  float valance = fillw(0.64 - s.y, 0.15);
  float valLine = fillw(abs(s.y - 0.80) - 0.018, 0.06);
  col = mix(col, c2, valance * 0.9);
  col = mix(col, c0, valance * valLine * 0.65);

  if (p_gap > 0.002) col = inked(col, d * 2.2);

  // Bright seam where the two panels meet, flaring as they seat shut and fading through the hold.
  if (p_seam > 0.001) {
    float sw = p_seamW * (0.25 + 0.75 * p_seam);
    float ax = abs(sx);
    float core = fillw(ax - sw, 0.06);
    float glow = halo(max(ax - sw, 0.0), sw * 7.5) * 0.7;
    float sm = clamp((core + glow * (1.0 - core)) * min(1.0, p_seam * 2.0), 0.0, 1.0);
    col = mix(col, c2, sm * 0.9);
    col = mix(col, c0, core * min(1.0, p_seam * 2.0) * 0.55);
  }
  return vec4(col, cov);
}`,
});

/**
 * The glossy glass marble, with its swirling inner ribbon, specular highlight, rim bounce and three sparkling
 * four-point glints orbiting it. `mx`, `my` place its centre in screen fractions (x and y across -1..1); `r` is its
 * radius in half-screen-heights; `spin` turns the inner ribbon; `glint` scales the sparkles; `tw` is the twinkle rate
 * (0 holds the glints still for reduced motion). Paint with color 'primary' (c0 lit body and highlight),
 * color2 'secondary' (c1 deep shadow and rim) and color3 'accent' (c2 inner swirl and glint bodies).
 */
export const marbleOrb = defineShape({
  name: 'marble-orb',
  about: 'A sparkling glass marble with a turning inner ribbon and orbiting four-point glints.',
  params: { mx: -2.8, my: -0.5, r: 0.24, spin: 0, glint: 1, tw: 1 },
  glsl: `${GLINT}
vec4 shape(vec2 uv) {
  vec2 s = uv - ANCHOR;
  vec2 q = s * vec2(ASPECT, 1.0);
  vec2 mc = vec2(p_mx, p_my) * vec2(ASPECT, 1.0);
  vec2 d = q - mc;
  float rr = length(d);
  float r = max(p_r, 0.02);
  float bodyD = rr - r;
  float body = fillw(bodyD, r * 1.1);
  vec2 n = d / max(rr, 1e-5);
  float ndl = clamp(dot(n, normalize(vec2(-0.55, 0.8))), -1.0, 1.0);
  float lit = smoothstep(-0.55, 0.85, ndl);

  // Inner ribbon swirl, turning with the marble's roll.
  float ca = cos(p_spin), sa = sin(p_spin);
  vec2 rd = vec2(d.x * ca + d.y * sa, -d.x * sa + d.y * ca) / r;
  float ribbon = sin(rd.x * 2.7 + rd.y * 1.4 + 0.55 * sin(rd.y * 3.1 + 0.4));
  float swirl = smoothstep(0.35, 0.78, ribbon) * (1.0 - smoothstep(0.72, 1.0, length(rd)));

  float spec = fillw(length(d - vec2(-0.36 * r, 0.4 * r)) - 0.17 * r, 0.06);
  float rim = smoothstep(0.62, 0.92, 1.0 - rr / r) * smoothstep(0.1, 0.7, -ndl);

  vec3 col = mix(c1, c0, lit * 0.85 + 0.15);
  col = mix(col, c2, swirl * 0.8);
  col = mix(col, c0, spec * 0.95);
  col = mix(col, c1, rim * 0.55);
  col = inked(col, bodyD * 2.0);

  // Sparkling glints on the marble's glassy surface, inside its outline so the orb sweeps the screen as one body.
  float ga = 0.0;
  float pg = clamp(p_glint, 0.25, 1.4);
  float tw = 0.5 + 0.5 * sin(T * 7.5 * p_tw + PLAY * 6.2831853);
  vec2 o0 = vec2(-0.36, 0.4) * r;
  o0 = vec2(o0.x * ca - o0.y * sa, o0.x * sa + o0.y * ca);
  float gr0 = r * (0.28 + 0.06 * tw) * pg;
  ga = max(ga, glint(d - o0, gr0) * (0.8 + 0.2 * tw));
  vec2 o1 = vec2(0.42, -0.32) * r;
  o1 = vec2(o1.x * ca - o1.y * sa, o1.x * sa + o1.y * ca);
  float gr1 = r * (0.2 + 0.05 * (1.0 - tw)) * pg;
  ga = max(ga, glint(d - o1, gr1) * (0.8 + 0.2 * (1.0 - tw)));
  vec2 o2 = vec2(0.14, 0.44) * r;
  o2 = vec2(o2.x * ca - o2.y * sa, o2.x * sa + o2.y * ca);
  float gr2 = r * 0.16 * pg;
  ga = max(ga, glint(d - o2, gr2));
  ga = clamp(ga, 0.0, 1.0);

  vec3 gcol = mix(c2, c0, 0.3);
  vec3 acc = gcol * ga + col * body * (1.0 - ga);
  float a = ga + body * (1.0 - ga);
  return vec4(acc / max(a, 1e-4), a);
}`,
});

/**
 * The marble's sparkling trail and the burst it leaves when it hits the trigger: a smooth comet tail behind the
 * rolling marble with three small glints riding it, and at the hit point a steady glow, an expanding shock ring and a
 * ring of eight glints. `trail` is the trail's strength, `burst` its expansion 0..1, `burstVis` the burst's glow;
 * `hx`, `hy` the hit point in screen fractions. Paint with color 'core' (c0 bright glint centres and glow), color2
 * 'accent' (c1 glint bodies) and color3 'primary' (c2 shock ring).
 */
export const marbleSparkles = defineShape({
  name: 'marble-sparkles',
  about: 'A sparkling comet trail behind the rolling marble and a soft star-shaped flash wave expanding from the point it strikes.',
  params: { mx: -2.8, my: -0.5, dx: 1, dy: 0, trail: 0, burst: 0, burstVis: 0, sparkle: 1, r: 0.24, tw: 1, hx: 0, hy: -0.12 },
  glsl: `${GLINT}
vec4 shape(vec2 uv) {
  vec2 s = uv - ANCHOR;
  vec2 q = s * vec2(ASPECT, 1.0);
  vec2 mc = vec2(p_mx, p_my) * vec2(ASPECT, 1.0);
  vec3 acc = vec3(0.0);
  float a = 0.0;

  // Smooth comet tail behind the rolling marble, so it sweeps the screen as one bright streak.
  if (p_trail > 0.01) {
    vec2 dir = vec2(p_dx, p_dy) * vec2(ASPECT, 1.0);
    float dl = length(dir);
    dir = dl > 1e-4 ? dir / dl : vec2(1.0, 0.0);
    vec2 d = q - mc;
    float back = -dot(d, dir);
    float side = abs(dot(d, vec2(-dir.y, dir.x)));
    float reach = max(p_r * 4.6, 0.05);
    float tt = clamp(1.0 - back / reach, 0.0, 1.0);
    float w = p_r * (0.3 + 0.7 * tt);
    float along = smoothstep(-p_r * 0.35, p_r * 0.55, back) * tt * tt;
    float across = 1.0 - smoothstep(0.0, 1.0, side / max(w, 1e-3));
    float tail = clamp(across * along * p_trail * 0.9, 0.0, 1.0);
    acc = mix(c1, c0, 0.55) * tail + acc * (1.0 - tail);
    a = tail + a * (1.0 - tail);
  }

  // Impact burst: a soft star-shaped flash wave expanding from the trigger point, its light staying behind the front.
  if (p_burstVis > 0.001) {
    vec2 hc = vec2(p_hx, p_hy) * vec2(ASPECT, 1.0);
    vec2 bd = q - hc;
    float bl = length(bd);
    float e = 1.0 - (1.0 - p_burst) * (1.0 - p_burst);
    float lobes = 1.0 + 0.08 * cos(atan(bd.y, bd.x) * 6.0 + PLAY * 6.2831853);
    float front = mix(p_r * 1.45, 2.3, e) * lobes;
    float wave = 1.0 - smoothstep(front - 0.34, front + 0.1, bl);
    float waveB = mix(0.95, 0.5, smoothstep(0.0, 1.3, bl));
    float body = clamp(wave * waveB * p_burstVis, 0.0, 1.0);
    vec3 wcol = mix(c0, c1, 0.82 * smoothstep(0.0, 1.0, bl));
    acc = wcol * body + acc * (1.0 - body);
    a = body + a * (1.0 - body);
  }

  if (a <= 0.001) return vec4(0.0);
  return vec4(acc / max(a, 1e-4), clamp(a, 0.0, 1.0));
}`,
});
