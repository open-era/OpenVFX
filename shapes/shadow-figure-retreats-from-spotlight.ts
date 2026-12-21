// Shapes for a figure backing out of a stage spotlight: the upright figure silhouette and its near arm
// (two sheets at different depths), the figure's cast shadow on the lit floor, and a small dust scuff ring
// left on the floor by each footfall.
import { defineShape } from '../core/define.ts';

/**
 * Body silhouette in figure-height units: x across, y up from the feet (y = 0) to the crown (y = 1).
 * `stride` swings the legs and the free arm a little with each backward step.
 */
const FIGURE_BODY = `
float limb(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float sdEll(vec2 p, vec2 r) {
  vec2 q = p / max(r, vec2(1e-4));
  return (length(q) - 1.0) * min(r.x, r.y);
}
float armNear(vec2 p, float stride) {
  float swing = clamp(stride, -1.0, 1.0) * 0.016;
  float upper = limb(p, vec2(0.104, 0.795), vec2(0.146, 0.62), 0.040, 0.034);
  float lower = limb(p, vec2(0.146, 0.62), vec2(0.132 + swing, 0.425), 0.034, 0.026);
  return min(upper, lower);
}
float figureSdf(vec2 p, float stride) {
  float st = clamp(stride, -1.0, 1.0);
  float liftL = max(st, 0.0);
  float liftR = max(-st, 0.0);
  vec2 ankL = vec2(-0.060 - 0.030 * liftL + 0.012 * liftR, 0.048 + 0.030 * liftL);
  vec2 ankR = vec2(0.060 + 0.030 * liftR - 0.012 * liftL, 0.048 + 0.030 * liftR);
  float legL = min(limb(p, vec2(-0.058, 0.50), ankL, 0.050, 0.034), sdEll(p - (ankL + vec2(-0.014, -0.014)), vec2(0.034, 0.020)));
  float legR = min(limb(p, vec2(0.058, 0.50), ankR, 0.050, 0.034), sdEll(p - (ankR + vec2(0.014, -0.014)), vec2(0.034, 0.020)));
  // long coat: shoulder line, waist, flared hem
  float torso = max(limb(p, vec2(0.0, 0.79), vec2(0.0, 0.57), 0.116, 0.090), p.y - 0.842);
  float coat = max(limb(p, vec2(0.0, 0.57), vec2(0.0, 0.405), 0.090, 0.128), 0.392 - p.y);
  float shoulder = max(limb(p, vec2(-0.072, 0.812), vec2(0.072, 0.812), 0.040, 0.040), p.y - 0.845);
  float swing = st * 0.016;
  float armL = min(limb(p, vec2(-0.104, 0.795), vec2(-0.146, 0.62), 0.040, 0.034), limb(p, vec2(-0.146, 0.62), vec2(-0.132 - swing, 0.425), 0.034, 0.026));
  float armR = armNear(p, stride);
  float neck = limb(p, vec2(0.0, 0.815), vec2(0.0, 0.882), 0.034, 0.031);
  float head = sdEll(p - vec2(0.0, 0.918), vec2(0.070, 0.078));
  float hair = max(sdEll(p - vec2(0.0, 0.928), vec2(0.076, 0.074)), 0.888 - p.y);
  float body = min(min(legL, legR), min(min(torso, coat), shoulder));
  return min(body, min(min(min(armL, armR), neck), min(head, hair)));
}
`;

/** Rounded shoulders, hair and a long coat, lit from above by the spotlight; rim light fades as the figure leaves the pool. */
export const retreatFigure = defineShape({
  name: 'retreating-figure',
  about: 'A full-length figure in a long coat seen from behind, stepping backward, with a spotlight rim that cools to dark when it leaves the light.',
  params: { lit: 1, stride: 0, vanish: 0 },
  glsl: `${FIGURE_BODY}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x, uv.y + 1.0) * 0.52 - vec2(0.0, 0.02);
  float light = clamp(p_lit, 0.0, 1.0);
  float d = figureSdf(p, p_stride);
  float dArm = armNear(p, p_stride);
  float dHair = max(sdEll(p - vec2(0.0, 0.928), vec2(0.076, 0.074)), 0.888 - p.y);

  vec3 col = mix(c0, c1, clamp(0.06 + 0.22 * smoothstep(0.10, 0.86, p.y), 0.0, 1.0)) * 0.58;
  col = mix(col, c1 * 0.68, 0.55 * step(dArm, 0.0));
  col = mix(col, c0 * 0.60, 0.38 * (1.0 - smoothstep(0.38, 0.58, p.y)));
  col = mix(col, c0 * 0.52, 0.40 * step(dHair, 0.0));

  // A hard rim of spotlight from above and the outer edges, gone once the figure leaves the pool.
  float band = smoothstep(-0.056, -0.008, d);
  float up = smoothstep(0.28, 0.95, p.y);
  float side = smoothstep(0.035, 0.140, abs(p.x));
  float rimK = band * clamp(0.32 + 0.62 * up + 0.60 * side, 0.0, 1.0) * light;
  col = mix(col, c2, clamp(rimK, 0.0, 1.0) * 0.95);
  // Outside the pool the same silhouette sinks a little into the dark stage, still readable.
  col = mix(col, col * 0.72, 1.0 - light);

  // Dissolve into the dark stage on the last beat.
  float n = 0.5 + 0.5 * vnoise(p * 9.0 + vec2(PLAY * 17.0, PLAY * 5.0));
  float dv = d + p_vanish * (0.15 + 0.20 * n);
  col = mix(col, c0 * 0.55, clamp(p_vanish, 0.0, 1.0) * 0.55);
  float duv = dv / 0.52;
  return vec4(inked(col, duv * 2.0), fillw(duv, 0.55));
}`,
});

/** The near arm as its own sheet, set a little in front of the body in space and painted in the lighter role. */
export const retreatArm = defineShape({
  name: 'retreating-arm',
  about: 'The near arm of the retreating figure, a separate sheet that rides just in front of the body for depth.',
  params: { lit: 1, stride: 0, vanish: 0 },
  glsl: `${FIGURE_BODY}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x, uv.y + 1.0) * 0.52 - vec2(0.0, 0.02);
  float light = clamp(p_lit, 0.0, 1.0);
  float d = armNear(p, p_stride);
  vec3 col = mix(c0, c1, clamp(0.24 + 0.30 * smoothstep(0.42, 0.82, p.y), 0.0, 1.0)) * 0.72;
  float band = smoothstep(-0.038, -0.004, d);
  float rimK = band * clamp(0.38 + 0.62 * smoothstep(0.44, 0.84, p.y), 0.0, 1.0) * light;
  col = mix(col, c2, clamp(rimK, 0.0, 1.0) * 0.92);
  col = mix(col, col * 0.72, 1.0 - light);
  float n = 0.5 + 0.5 * vnoise(p * 9.0 + vec2(PLAY * 17.0, PLAY * 5.0));
  float dv = d + p_vanish * (0.15 + 0.20 * n);
  col = mix(col, c0 * 0.55, clamp(p_vanish, 0.0, 1.0) * 0.55);
  float duv = dv / 0.52;
  return vec4(inked(col, duv * 2.0), fillw(duv, 0.55));
}`,
});

/**
 * The figure's cast shadow on the lit floor, computed on the floor plane: from the feet it stretches away from the
 * spotlight pool centre, its length set by the figure height and lamp height, and it is visible only inside the
 * pool's ellipse. A soft contact shadow stays under the feet.
 */
export const castShadow = defineShape({
  name: 'cast-shadow',
  about: 'A long figure shadow cast across the lit floor from the feet, masked by the spotlight pool ellipse.',
  params: { feet: 0, length: 1, stride: 0, height: 1.9, poolR: 1.35, poolD: 0.52, dir: -1, show: 1 },
  glsl: `${FIGURE_BODY}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float H = max(p_height, 0.2);
  float R = max(p_poolR, 0.2);
  float s = (q.x - p_feet) * p_dir;
  float L = max(p_length, 1e-3);
  float f = s / L;
  float dFig = 1e4;
  if (s >= 0.0 && f <= 1.02) {
    float fc = clamp(f, 0.0, 1.0);
    dFig = figureSdf(vec2(q.y / H, fc), p_stride) * H;
  }
  float show = max(p_show, 0.002);
  float rx = 0.12 * H * show;
  float ry = 0.075 * H * show;
  float dCon = (length(vec2((q.x - p_feet) / rx, q.y / ry)) - 1.0) * min(rx, ry);
  float d = min(dFig, dCon);
  float e = length(vec2(q.x / R, q.y / (R * max(p_poolD, 0.12))));
  float mask = 1.0 - smoothstep(0.90, 1.0, e);
  float avg = max(0.5 * (SIZE.x + SIZE.y), 0.001);
  float duv = d / avg;
  vec3 col = mix(c0, c1, clamp(0.08 + 0.20 * smoothstep(0.50, 1.0, f), 0.0, 1.0));
  return vec4(inked(col, duv * 1.8), fillw(duv, 0.5) * mask);
}`,
});

/** A small dusty scuff ring left on the floor where a foot lands. */
export const footScuff = defineShape({
  name: 'foot-scuff',
  about: 'A soft uneven ring of floor dust kicked up where a foot lands.',
  params: { radius: 0.74, thick: 0.16 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float wob = 0.5 + 0.5 * sin(ang * 2.0 + PLAY * 6.2831853) * sin(ang * 3.0 + PLAY * 12.5663706);
  float rad = p_radius * (0.93 + 0.09 * wob);
  float thick = p_thick * (0.55 + 0.75 * wob);
  float d = abs(r - rad) - thick;
  vec3 col = mix(c0, c1, clamp((r - rad + thick) / max(thick * 2.0, 0.02), 0.0, 1.0));
  return vec4(inked(col, d * 1.1), fillw(d, 0.6));
}`,
});
