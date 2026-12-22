// Shape for ambient.flashing-mote-near-bar: a bright dust mote with a flash star and soft halo.
import { defineShape } from '../core/define.ts';

/**
 * A glowing mote: a bright heart, four long axis rays, four short diagonal spark rays and a soft halo.
 * Flat themes draw hard-edged rays and an inked core with no halo, so it stays crisp in toon and pixel art.
 */
export const flashMote = defineShape({
  name: 'flash-mote',
  about: 'A flashing dust mote: a bright core with a four-point star and a soft halo in soft themes.',
  params: { core: 0.24, ray: 0.76, thick: 0.13, diag: 0.42, halo: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_core <= 0.004 && p_ray <= 0.004) return vec4(0.0);
  float soft = step(0.2, EDGE);
  vec2 a = abs(uv);
  float d = length(uv);
  float minFlat = soft < 0.5 ? max(PIXEL * 0.85, 0.012) : 0.0;
  float coreR = max(p_core, minFlat);
  float rayLen = max(p_ray, minFlat * 2.0);
  float thick = max(p_thick, minFlat * 1.15);
  // Long tapered axis rays: broad at the heart, narrowing to a point at rayLen.
  float wH = max(0.0, thick * (1.0 - a.x / rayLen));
  float dH = max(a.x - rayLen, a.y - wH);
  float wV = max(0.0, thick * (1.0 - a.y / rayLen));
  float dV = max(a.y - rayLen, a.x - wV);
  float axis = max(fillw(dH, 0.12), fillw(dV, 0.12));
  // Short diagonal spark rays at 45 degrees.
  vec2 q = abs(rot2(0.7853981634) * uv);
  float dLen = max(rayLen * p_diag, minFlat * 1.5);
  float dThick = thick * 0.72;
  float dwH = max(0.0, dThick * (1.0 - q.x / dLen));
  float ddH = max(q.x - dLen, q.y - dwH);
  float dwV = max(0.0, dThick * (1.0 - q.y / dLen));
  float ddV = max(q.y - dLen, q.x - dwV);
  float diag = (p_diag > 0.02 ? max(fillw(ddH, 0.12), fillw(ddV, 0.12)) : 0.0) * 0.86;
  float ray = max(axis, diag);
  // Hot core disc, inked in flat themes.
  float dCore = d - coreR;
  float coreCov = fillw(dCore, 0.16);
  vec3 coreCol = inked(c0, dCore);
  vec3 rayCol = mix(c1, c2, clamp((a.x + a.y) / max(rayLen, 0.001), 0.0, 1.0) * 0.55);
  vec3 col = mix(rayCol, coreCol, clamp(coreCov * 1.6, 0.0, 1.0));
  float body = max(coreCov, ray * 0.92);
  // A soft halo only in soft themes; flat themes keep only the crisp body.
  float glow = soft * EDGE * p_halo * halo(d, 0.68);
  float alpha = max(body, glow * (1.0 - body * 0.65));
  return vec4(col, clamp(alpha, 0.0, 1.0));
}`,
});
