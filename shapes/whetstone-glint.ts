// A whetstone slab, a honing blade and a travelling glint star for the whetstone sharpening effect.
import { defineShape } from '../core/define.ts';

/**
 * A long rounded whetstone seen from a low angle: a gritty dark front face and a glossy wet top face.
 * `wet` (0..1) sets how bright and glossy the wet top looks. `c0` is the stone body, `c1` its wet highlight and
 * grit specks, `c2` the wet top face.
 */
export const whetstone = defineShape({
  name: 'whetstone-slab',
  about: 'A low rounded sharpening stone with a gritty front face and a glossy wet top.',
  params: { wet: 0.65 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  // Rounded slab silhouette inside the quad.
  vec2 r = abs(q) - vec2(0.93, 0.86) + 0.07;
  float d = length(max(r, 0.0)) + min(max(r.x, r.y), 0.0) - 0.07;
  float topMask = smoothstep(0.07, 0.1, q.y);
  float grit = vnoise(q * vec2(58.0, 42.0) + vec2(3.7, PLAY * 29.0));
  float fine = vnoise(q * vec2(118.0, 84.0) + vec2(11.0, PLAY * 7.0));
  // Front face: dark stone with soft bands and grit, a little lighter below the top edge.
  float band = 0.5 + 0.5 * sin(q.x * 8.6 + 2.0 * sin(q.y * 22.0 + PLAY * 6.0));
  vec3 front = mix(c0 * 0.48, c0 * 0.86, smoothstep(-0.86, 0.08, q.y));
  front *= 0.88 + 0.17 * grit + 0.07 * band;
  front = mix(front, c1 * 0.68, 0.16 * (1.0 - smoothstep(-0.7, -0.2, q.y)));
  // Wet top face: glossy wave bands plus bright grit specks.
  float w = clamp(p_wet, 0.0, 1.0);
  float wave = 0.5 + 0.5 * sin(q.x * 7.4 + q.y * 15.0 + 1.5 * sin(q.x * 3.1 + PLAY * 5.0) + PLAY * 9.0);
  vec3 wetTop = mix(c2 * 0.64, c2 * 1.0, wave);
  wetTop = mix(wetTop, c1, w * (0.12 + 0.26 * smoothstep(0.52, 1.0, wave)));
  wetTop *= 0.92 + 0.16 * grit;
  float glitter = smoothstep(0.84, 0.95, fine) * w;
  wetTop = mix(wetTop, c1, 0.72 * glitter);
  // The chamfer seam between the wet top face and the front.
  float seam = (1.0 - smoothstep(0.0, 0.036, abs(q.y - 0.085))) * (1.0 - smoothstep(0.84, 0.92, abs(q.x)));
  vec3 col = mix(front, wetTop, topMask);
  col = mix(col, c1, 0.62 * seam * (0.35 + 0.65 * w));
  col *= 1.0 - 0.22 * smoothstep(-0.06, 0.0, d);
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * A honing blade in side view with a handle, bolster, bright cutting bevel and a reflection band sliding along the
 * steel. `sheen` is where the bright band is along the blade in the quad's own uv x (-1 left to 1 right).
 * `c0` is the steel, `c1` the bevel and sliding sheen, `c2` the handle.
 */
export const honeBlade = defineShape({
  name: 'whetstone-blade',
  about: 'A honing blade in side view with a cutting bevel, handle and sliding reflection band.',
  params: { sheen: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Drawn inset from the quad's border so the outline and handle never touch the edge of the quad.
  vec2 q = uv * 1.15;
  // The blade: heel at x -0.50, sharp point at x 0.95, flat cutting edge along the lower side.
  float t = clamp((q.x + 0.50) / 1.45, 0.0, 1.0);
  float spine = 0.60 - 0.16 * t - 0.10 * t * t;
  float belly = -0.86 + 1.20 * pow(smoothstep(0.35, 1.0, t), 1.7);
  float dBlade = max(max(belly - q.y, q.y - spine), max(-0.50 - q.x, q.x - 0.95));
  // Rounded handle behind the heel.
  vec2 hp = q - vec2(-0.735, 0.18);
  vec2 hr = abs(hp) - (vec2(0.25, 0.30) - 0.07);
  float dHandle = length(max(hr, 0.0)) + min(max(hr.x, hr.y), 0.0) - 0.07;
  // Bolster joining the handle to the heel.
  vec2 br = abs(q - vec2(-0.50, 0.17));
  float dBolster = max(max(br.x - 0.045, br.y - 0.34), 0.0) - 0.02;
  float d = min(dBlade, min(dHandle, dBolster));
  float onBlade = fillw(dBlade, 0.22);
  float onHandle = fillw(dHandle, 0.22);
  float onBolster = fillw(dBolster, 0.1);
  // Position across the blade: 0 at the cutting edge, 1 at the spine.
  float h = clamp((q.y - belly) / max(spine - belly, 0.01), 0.0, 1.0);
  float band = 1.0 - smoothstep(0.0, 0.30, abs(q.x - p_sheen));
  vec3 steel = mix(c0 * 0.98, c0 * 0.52, 0.65 * h);
  steel = mix(steel, c1, 0.7 * band * (1.0 - smoothstep(0.7, 0.98, h)));
  steel = mix(steel, c1, smoothstep(0.17, 0.02, h));
  steel *= 1.0 - 0.25 * smoothstep(0.84, 1.0, h);
  steel *= 0.93 + 0.12 * vnoise(q * vec2(30.0, 12.0) + PLAY * 17.0);
  // Handle in the accent colour with a little grain and two rivet pins.
  vec3 wood = mix(c2 * 0.55, c2 * 1.05, smoothstep(-0.25, 0.5, hp.y));
  wood *= 0.86 + 0.24 * vnoise(q * vec2(22.0, 78.0) + PLAY * 9.0);
  float pin = length(vec2(abs(hp.x) - 0.11, hp.y)) - 0.03;
  wood = mix(wood, c0 * 0.86, 0.8 * fillw(pin, 0.08));
  vec3 bolster = mix(c0 * 0.72, c1, 0.35 + 0.3 * smoothstep(-0.35, 0.55, q.y));
  vec3 col = steel;
  col = mix(col, wood, onHandle);
  col = mix(col, bolster, onBolster);
  return vec4(inked(col, d), fillw(d, 0.16));
}`,
});

/**
 * A four-point concave sparkle with a thin horizontal lens streak: the travelling glint on the steel.
 * `stretch` lengthens the horizontal rays, `sharp` under 1 pinches the rays concave, `streak` sets the lens width.
 * `c0` is the hot centre, `c1` the rays, `c2` a cool edge tint on the vertical tips.
 */
export const glintStar = defineShape({
  name: 'whetstone-glint-star',
  about: 'A four-point concave sparkle with a long horizontal lens streak for a travelling glint.',
  params: { stretch: 1.35, sharp: 0.55, streak: 0.9, bloom: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  // Keep every ray and the lens streak inside the quad so the quad's border stays empty.
  vec2 reach = vec2(0.92, 0.92 / max(p_stretch, 0.5));
  vec2 q = uv / reach;
  float n = max(p_sharp, 0.2);
  float val = pow(pow(abs(q.x), n) + pow(abs(q.y), n), 1.0 / n);
  float dStar = (val - 1.0) * 0.26;
  float lensHalf = max(0.045 * p_streak * (1.0 - smoothstep(0.3, 1.05, abs(q.x))) + 0.012, 0.5 * PIXEL);
  float dLens = max(abs(uv.y) - lensHalf, abs(uv.x) - 0.93);
  float d = min(dStar, dLens);
  float cov = max(fillw(d, 0.35), EDGE * 0.65 * p_bloom * halo(length(uv), 1.0));
  vec3 col = mix(c0, c1, smoothstep(0.06, 0.95, val));
  col = mix(col, c2, 0.55 * smoothstep(0.5, 1.0, abs(q.y)) * (1.0 - smoothstep(0.12, 0.5, abs(q.x))));
  return vec4(col, cov);
}`,
});
