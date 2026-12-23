import { defineShape } from '../core/define.ts';

/** A cut chili pepper ring: glossy outer rim, fleshy ring, pale inner membrane and seeds, catching light on its edge. */
export const chiliSlice = defineShape({
  name: 'chili-slice',
  about: 'A sliced chili ring with a glossy rim, firmer flesh, pale inner membrane and seeds.',
  params: { sheen: 0, gloss: 1, seeds: 1, open: 0.54, thick: 0.13, wobble: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float rad = length(uv);
  float ang = atan(uv.y, uv.x + 1e-5);
  float lobes = 1.0 + 0.045 * p_wobble * (0.6 * sin(ang * 3.0 + 1.4) + 0.4 * sin(ang * 5.0 - 0.7));
  float rOuter = 0.74 * lobes;
  float dOuter = rad - rOuter;
  float rInner = rOuter * p_open;
  float rimW = max(0.035, p_thick * rOuter);
  // Fleshy ring with faint radial fibres.
  float fibre = 0.5 + 0.5 * cos(ang * 7.0 + rad * 5.0 + 1.1);
  vec3 flesh = mix(c0, c1, 0.14 + 0.18 * fibre * smoothstep(0.0, 0.34, rad - rInner));
  // Pale inner membrane with radiating ribs and a soft shade under the wall.
  float innerMask = smoothstep(rInner + 0.02, rInner - 0.02, rad);
  float ribs = 0.5 + 0.5 * cos(ang * 11.0 + 0.7 * sin(rad * 14.0));
  vec3 membrane = mix(mix(c0, c2, 0.5), c1, 0.1 + 0.2 * ribs);
  membrane = mix(membrane, c0, 0.32 * smoothstep(rInner * 0.6, rInner, rad));
  // Seeds scattered over the membrane.
  float seedEdge = 9.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float h1 = hash21(vec2(fi * 1.73 + 0.4, PLAY * 19.1 + 3.2));
    float h2 = hash21(vec2(fi * 2.11 + 5.6, PLAY * 7.7 + 1.3));
    float sa = fi * 1.2566 + (h1 - 0.5) * 0.6 + 0.3;
    float sr = rInner * (0.26 + 0.48 * h2);
    vec2 sc = vec2(cos(sa), sin(sa)) * sr;
    vec2 dv = uv - sc;
    vec2 tl = vec2(-sin(sa), cos(sa));
    vec2 q = vec2(dot(dv, tl), dot(dv, vec2(cos(sa), sin(sa))));
    float ds = length(q * vec2(1.0, 1.5)) - 0.066 * (0.78 + 0.44 * h1);
    seedEdge = min(seedEdge, ds);
  }
  float seedOn = (1.0 - smoothstep(-0.02, 0.02, rad - rInner)) * clamp(p_seeds, 0.0, 1.0);
  vec3 col = flesh;
  col = mix(col, c0, smoothstep(rInner + 0.06, rInner, rad) * 0.32);
  col = mix(col, membrane, innerMask);
  col *= 1.0 - 0.32 * (1.0 - smoothstep(0.02, 0.08, seedEdge)) * seedOn;
  float seedFill = fillw(seedEdge, 0.1) * seedOn;
  col = mix(col, mix(c2, c1, 0.16), seedFill);
  // Glossy rim around the cut edge, catching a bright streak at the sheen angle.
  float rim = smoothstep(rimW * 1.15, rimW * 0.55, rOuter - rad);
  float streak = pow(max(0.0, cos(ang - p_sheen)), 5.0);
  float spark = pow(max(0.0, cos(ang - p_sheen)), 24.0);
  vec3 rimCol = mix(c1, c2, clamp(0.2 + p_gloss * (0.58 * streak + 0.42 * spark), 0.0, 1.0));
  col = mix(col, rimCol, rim);
  float alpha = fillw(dOuter, 0.4);
  return vec4(inked(col, dOuter * 1.5), alpha);
}`,
});
