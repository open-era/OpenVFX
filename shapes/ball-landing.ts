import { defineShape } from '../core/index.ts';

// Both the broad penumbra and the contact patch are projected onto the floor.
export const ballFootprint = defineShape({
  name: 'ball-footprint',
  about: 'An elliptical cast shadow with a variable penumbra and reflected colour along its near edge.',
  params: { depth: 0.4, offset: 0, blur: 0.3, weight: 1, flat: 0, inset: 1, tint: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = vec2((uv.x - p_offset) / (0.94 - abs(p_offset)), uv.y / p_depth) / p_inset;
    float r = length(q);
    float d = r - 0.94;
    float feather = smoothstep(0.94 - p_blur, 0.95, r);
    float band = smoothstep(-0.55, 0.8, q.x - q.y);
    vec3 bounce = mix(c0, c1, band);
    vec3 hue = mix(bounce, c2, smoothstep(0.38, 0.94, r));
    float shade = 0.20 + 0.12 * feather * p_blur + 0.09 * band;
    float coverage = fillw(d, 0.24) * (1.0 - feather) * p_weight;
    if (p_flat > 0.5) {
      d += 0.15 * p_blur;
      coverage = fill(d);
      shade = 0.07 + 0.21 * (1.0 - p_weight) + 0.1 * p_blur * step(0.89 - 0.5 * p_blur, r);
      hue = mix(mix(c0, c1, 0.5), c2, 0.22 + 0.18 * band);
    }
    shade = mix(shade, 0.42 + 0.32 * shade, p_tint);
    return vec4(inked(hue * shade, d), coverage);
  }`,
});

export const paneledBall = defineShape({
  name: 'paneled-ball',
  about: 'A striped rubber sphere with curved panel seams and a compressed underside on landing.',
  params: { radius: 0.4, height: 0, press: 1, turn: 0, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv * SIZE;
    float press = max(p_press, 1e-4);
    float rad = max(p_radius, 1e-4);
    q.y -= p_height + rad * press;
    q /= rad * vec2(inversesqrt(press), press);
    float d = (length(q) - 1.0) * p_radius / SIZE.x;
    vec3 n = vec3(q, sqrt(max(0.0, 1.0 - dot(q,q))));
    float panel = dot(q, vec2(0.51, 0.77)) + 0.05 * n.z + p_turn;
    float seam = abs(panel) - 0.26;
    float w = max(0.012, fwidth(panel));
    vec3 rubber = mix(c0, c1, smoothstep(-w, w, panel));
    rubber = mix(rubber, c2, 1.0 - smoothstep(-w, w, seam));
    rubber *= 1.0 - 0.58 * (1.0 - smoothstep(0.016, 0.016 + w, abs(seam)));
    float sun = dot(n, vec3(-0.48, 0.68, 0.55));
    float gloss = length((q - vec2(-0.38, 0.52)) * vec2(0.76, 1.32));
    float shine = 1.0 - smoothstep(0.08, 0.19, gloss);
    float light = 0.40 + 0.60 * smoothstep(-0.6, 0.95, sun);
    if (p_flat > 0.5) {
      light = 0.48 + 0.24 * step(-0.14, sun) + 0.28 * step(0.34, sun);
      shine = 1.0 - step(0.15, gloss);
    }
    vec3 paint = rubber * light + c2 * shine * 0.63;
    return vec4(inked(paint, d), fillw(d, p_radius / SIZE.x));
  }`,
});
