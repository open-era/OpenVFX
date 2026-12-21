import { defineShape } from '../core/define.ts';

// A striped canvas shop awning seen from the front: a sloped canopy narrowing to its back rail, a sagging front lip
// with a scalloped valance, and wet rivulets running down the cloth toward the hem.
export const canvasAwning = defineShape({
  name: 'canvas-awning-rain',
  about: 'A pleated striped fabric awning in perspective with a scalloped valance and rain rivulets running down to its hem.',
  params: {
    stripes: 7, scallops: 7, top: 0.85, lip: 0.02, back: 0.727, front: 0.957,
    sag: 0.04, valance: 0.32, wet: 0.75, phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float frontW = max(p_front, 0.05);
  float xc = clamp(x, -frontW, frontW);
  float nx = xc / frontW;
  // The front lip sags between its two corners.
  float lipY = p_lip - p_sag * (1.0 - nx * nx);
  float depth = max(p_top - p_lip, 0.05);
  float up = clamp((uv.y - p_lip) / depth, 0.0, 1.0);
  // The canopy narrows from the wide front lip to the narrower back rail.
  float hw = mix(frontW, p_back, up);

  // Scalloped valance: rounded lobes hang between the cusps.
  float sc = clamp(floor(p_scallops + 0.5), 1.0, 15.0);
  float sn = (xc / frontW * 0.5 + 0.5) * sc;
  float cell = fract(sn);
  float lobe = sin(cell * 3.14159265);
  float hem = lipY - p_valance * (0.42 + 0.58 * lobe);

  // Signed distance to the whole silhouette: canopy plus hanging valance.
  float d = max(abs(x) - hw, max(uv.y - p_top, hem - uv.y));

  // Vertical stripes fan toward the back rail.
  float stripes = clamp(floor(p_stripes + 0.5), 1.0, 24.0);
  float ss = (x / max(hw, 0.05) * 0.5 + 0.5) * stripes;
  float idx = floor(ss);
  float f = fract(ss);
  float even = 1.0 - mod(idx, 2.0);
  float seam = min(f, 1.0 - f);
  float stitch = 1.0 - smoothstep(0.0, 0.055, seam);
  vec3 rgb = mix(c1, c0, even);
  rgb *= 1.0 - 0.32 * stitch;
  // Gentle fabric pleats and the curve of the stretched cloth.
  float pleat = 0.5 + 0.5 * cos(ss * 6.2831853);
  rgb *= 0.90 + 0.14 * pleat;
  rgb *= 1.05 - 0.13 * nx * nx - 0.07 * up;

  // The hanging valance is cut from the accent cloth, still in its panel stripes.
  float isValance = 1.0 - smoothstep(lipY - 0.012, lipY + 0.012, uv.y);
  vec3 valCol = c2 * (0.80 + 0.24 * even);
  valCol *= 0.80 + 0.22 * lobe;
  rgb = mix(rgb, valCol, isValance);
  // Dark stitched seam where the valance joins the canopy.
  float join = 1.0 - smoothstep(0.0, 0.022, abs(uv.y - lipY));
  rgb *= 1.0 - 0.42 * join;

  // Wet rivulets slide down the canopy toward the lip, with a damp sheen gathering low on the cloth.
  float wetAmt = clamp(p_wet, 0.0, 1.0) * (1.0 - isValance);
  float runX = x * 14.0 / max(frontW, 0.2) + sin(x * 17.0 + p_phase) * 1.4;
  float wv = sin(runX - T * 2.6 + 1.6 * sin(x * 9.0 + p_phase));
  float riv = pow(max(0.0, wv), 7.0) * smoothstep(0.0, 0.22, up) * (1.0 - smoothstep(0.70, 0.96, up));
  rgb *= 1.0 - 0.09 * wetAmt * (1.0 - up);
  rgb = mix(rgb, min(mix(rgb, c2, 0.55) * 1.12, vec3(1.0)), 0.52 * riv * wetAmt);

  // Shaded top rail along the back edge.
  float rail = smoothstep(p_top - 0.055, p_top - 0.022, uv.y);
  rgb *= 1.0 - 0.26 * rail;

  rgb = min(rgb, vec3(1.0));
  return vec4(inked(rgb, d * 1.5), fillw(d, 0.03));
}`,
});
