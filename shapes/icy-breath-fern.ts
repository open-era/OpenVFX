// Shape for ice.frost-fern: a single frost fern frond that unfurls from its root to its tip, with paired
// feathery leaflets along a gently bending spine. Small and contained so several fronds can fan out from one breath.
import { defineShape } from '../core/define.ts';

export const frostFern = defineShape({
  name: 'frost-fern-frond',
  about: 'A curving frost fern frond with paired feathery leaflets taking c0, c1 and c2 in turn, growing from root to tip.',
  params: { grow: 1, bend: 0.2, pairs: 6, feather: 1, girth: 1, phase: 0, solid: 0 },
  glsl: `float leafDist(vec2 q, vec2 dir, float len, float halfW, float phase) {
  float along = dot(q, dir);
  float across = dot(q, vec2(-dir.y, dir.x));
  float t = clamp(along / max(len, 0.0001), 0.0, 1.0);
  float seg = length(vec2(across, max(max(-along, along - len), 0.0)));
  float prof = sin(3.14159265 * pow(max(t, 0.0), 0.62));
  float serr = 0.70 + 0.30 * cos(t * 12.0 + phase);
  return seg - halfW * prof * serr;
}

vec4 shape(vec2 uv) {
  float BX = -0.86;
  float SPAN = 1.72;
  float g = clamp(p_grow, 0.0, 1.0);
  float env = smoothstep(0.03, 0.22, g);
  if (env <= 0.0) return vec4(c0, 0.0);

  float girth = p_girth * env;
  float bend = p_bend;
  float x = uv.x;
  float sRaw = (x - BX) / SPAN;
  float sCl = clamp(sRaw, 0.0, g);
  float spineY = bend * 0.46 * sCl * sCl;
  float slope = bend * 0.92 * sCl;
  float tipX = BX + g * SPAN;
  float qx = max(max(BX - x, x - tipX), 0.0);
  float qy = uv.y - spineY;
  float wSpine = girth * (0.040 - 0.026 * sCl);
  float dMin = length(vec2(qx, qy / sqrt(1.0 + slope * slope))) - max(wSpine, 0.0015);
  float nearId = -1.0;

  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    if (fi < p_pairs - 0.5) {
      float node = 0.10 + (fi + 0.55) / max(p_pairs, 1.0) * 0.80;
      float open = smoothstep(0.0, 0.17, g - node);
      if (open > 0.001) {
        float ny = bend * 0.46 * node * node;
        vec2 rel = uv - vec2(BX + node * SPAN, ny);
        float taper = 0.22 + 0.78 * pow(max(sin(3.14159265 * pow(node, 0.82)), 0.0), 0.75);
        taper *= 1.0 - 0.30 * node;
        float len = 0.60 * p_feather * taper * open * max(env, 0.25);
        float halfW = 0.037 * p_girth * open * (0.65 + 0.35 * env);
        float ang = 0.98 + 0.10 * sin(fi * 2.3 + p_phase * 6.2831853);
        vec2 du = vec2(cos(ang), sin(ang));
        vec2 dd = vec2(cos(ang), -sin(ang));
        float dU = leafDist(rel, du, len, halfW, fi * 1.9 + p_phase * 9.0);
        if (dU < dMin) { dMin = dU; nearId = fi; }
        float dD = leafDist(rel, dd, len, halfW, fi * 2.7 + p_phase * 7.0);
        if (dD < dMin) { dMin = dD; nearId = fi; }
      }
    }
  }

  float body = fillw(dMin, 0.2);
  float pos = clamp(sRaw / max(g, 0.001), 0.0, 1.0);
  // Leaflet pairs and the spine take the three roles in turn, so each colour owns whole areas of every frond.
  float slot = nearId < 0.0 ? 0.0 : mod(nearId, 3.0);
  vec3 rgb = slot < 0.5 ? c0 : (slot < 1.5 ? c1 : c2);

  float mid = (1.0 - smoothstep(0.0, max(wSpine * 0.55, 0.004), abs(qy))) * step(0.0, sRaw) * step(sRaw, g);
  float tipD = length(vec2(x - tipX, uv.y - bend * 0.46 * g * g));
  float tip = halo(tipD, 0.085) * env;
  // Hue-preserving shading: darker at the root, brighter along the spine and at the growing tip.
  float shade = mix(0.64, 1.0, smoothstep(0.0, 0.55, pos));
  shade = mix(shade, pos < 0.34 ? 0.82 : 1.0, p_solid);
  shade += mid * 0.22 + tip * 0.35;
  rgb = clamp(rgb * shade, 0.0, 1.0);

  vec3 inkedRgb = inked(rgb, dMin * 2.0);
  float border = (1.0 - smoothstep(0.84, 0.97, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.97, abs(uv.y)));
  return vec4(inkedRgb, body * mix(border, 1.0, p_solid));
}`,
});
