import { defineShape } from '../core/index.ts';

// A passing foam crest on the seabed, drawn in normalized quad units (q = uv * vec2(ASPECT, 1)) so the whole
// band scales with the quad and with its envelope. The oval band bows forward along the quad's x axis of travel,
// with a bright leading lip and lacy gaps trailing behind it.
export const seabed = defineShape({
  name: 'urchin-seabed',
  about: 'A ragged crescent of sea foam sweeping forward over the seabed.',
  params: { env: 1, len: 0.808, wid: 0.323, bow: 0.323, roll: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float e = clamp(p_env, 0.0, 1.0);
  float len = max(p_len * e, 0.001);
  float wid = max(p_wid * e, 0.001);
  float qy = q.y / len;
  float cx = p_bow * (clamp(1.0 - qy * qy, 0.0, 1.0) - 0.5) * e;
  float nx = (q.x - cx) / wid;
  float d = (length(vec2(nx, qy)) - 1.0) * min(wid, len);
  float grain = vnoise(q * 5.0 + vec2(PLAY * 17.0));
  float fine = vnoise(q * 12.0 + vec2(PLAY * 31.0));
  d += (grain * 0.65 + fine * 0.35 - 0.5) * 0.2 * min(wid, len) * p_roll;
  float a = fillw(d, 0.6) * smoothstep(0.01, 0.07, e);
  // A few lacy gaps trailing behind the crest lip.
  float spot = vnoise(q * 8.0 + vec2(PLAY * 23.0)) - 0.68;
  float behind = fillw(nx + 0.05, 0.5);
  a *= mix(1.0, fillw(-spot * 0.3, 0.35), behind * p_roll);
  float lip = smoothstep(0.3, 0.98, nx);
  float tail = (1.0 - smoothstep(-0.4, 0.35, nx));
  vec3 foam = mix(c0, c1, tail);
  foam = mix(foam, c1, 0.45 * smoothstep(0.52, 0.78, grain) * (1.0 - smoothstep(0.0, 0.55, nx)));
  foam = mix(foam, c2, lip * 0.85);
  return vec4(foam, a);
}`,
});

// A dark contact shadow under the urchin: the role colour, darkened, in a soft oval on the seabed.
export const urchinShadow = defineShape({
  name: 'urchin-shadow',
  about: 'A dark contact shadow under an urchin on the seabed.',
  params: { radius: 0.84 },
  glsl: `vec4 shape(vec2 uv) {
  float d = length(uv) - p_radius;
  return vec4(c0 * 0.6, fillw(d, 0.9));
}`,
});
