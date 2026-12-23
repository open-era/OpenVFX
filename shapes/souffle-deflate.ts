import { defineShape } from '../core/index.ts';

/** A puffed golden souffle in a fluted ceramic ramekin whose crown slowly sinks and creases as it deflates. */
export const souffleDome = defineShape({
  name: 'souffle-crown',
  about: 'A tall pleated souffle crown over a fluted ramekin that slumps, dips and wrinkles as sink rises.',
  params: { sink: 0, puff: 1, wrinkle: 0.6, bake: 0.8, flutes: 13 },
  glsl: `vec4 shape(vec2 uv) {
  float rim = -0.24;
  float base = -0.84;
  float lip = rim + 0.05;
  float flutes = max(3.0, p_flutes);
  float y = uv.y - rim;

  // Crown: a tall half-ellipse that slumps, widens slightly and dips in the middle as it sinks.
  float w = 0.68 + 0.06 * p_sink;
  float h = 1.02 * p_puff * mix(1.0, 0.42, p_sink);
  float sx = clamp(uv.x / w, -1.0, 1.0);
  float az = asin(sx);
  float rib = cos(az * flutes);
  float zz = sqrt(max(0.0, 1.0 - sx * sx));
  float dip = p_sink * (0.62 + 0.16 * p_wrinkle);
  float topY = h * zz * (1.0 - dip * exp(-(sx * sx) / 0.20));
  topY *= 1.0 + 0.026 * rib * (0.45 + 0.55 * p_sink);
  // The sagging skin turns uneven as it loses air.
  topY *= 1.0 + 0.09 * p_sink * (vnoise(vec2(sx * 3.7, PLAY * 13.0)) - 0.5);
  float dDome = max(max(abs(uv.x) - w, -y), y - max(topY, 0.001));

  // Ramekin: a fluted cup with a flared lip that stands in front of the crown base.
  float t = clamp((uv.y - base) / (lip - base), 0.0, 1.0);
  float rw = mix(0.57, 0.748, t) + 0.03 * smoothstep(0.80, 1.0, t);
  float dRame = max(abs(uv.x) - rw, max(base - uv.y, uv.y - lip)) - 0.025;

  float d = min(dDome, dRame);
  float isDome = smoothstep(0.015, 0.05, y);

  // ---- crown surface and shading
  float ny = clamp(y / max(topY, 0.02), 0.0, 1.0);
  float mott = vnoise(vec2(sx * 3.4, ny * 3.7) + PLAY * 23.0) * 0.65
             + vnoise(vec2(sx * 8.1, ny * 7.3) - PLAY * 11.0) * 0.35;
  float lit = 0.48 + 0.44 * ny + 0.30 * (0.5 - 0.5 * sx);
  float ribShade = 0.5 + 0.5 * rib;
  float ribAmp = 0.15 + 0.42 * p_sink;
  lit *= 1.0 - ribAmp * (1.0 - ribShade) * (0.25 + 0.75 * ny);

  // Folds gather and fan out from the sunken middle as the skin slackens.
  float wr = p_wrinkle * smoothstep(0.03, 0.5, p_sink);
  float creaseN = vnoise(vec2(sx * 2.6, ny * 2.0) + PLAY * 9.0) - 0.5;
  float fan = atan(sx * 1.5, 0.12 + (1.0 - ny) * 0.95);
  float folds = 0.5 + 0.5 * sin(fan * 5.0 + creaseN * 1.6 + 0.4);
  float crease = smoothstep(0.62, 0.96, folds) * wr * smoothstep(0.05, 0.28, ny);
  lit *= 1.0 - 0.50 * crease;

  // Torn crumb where the crust pulls away from the mold rim.
  float tearBand = (1.0 - smoothstep(0.06, 0.22, ny + 0.035 * (mott - 0.5)));
  float tear = clamp(p_sink * 1.15 * tearBand, 0.0, 1.0);
  // Top seams open as the crown sags.
  float seamN = vnoise(vec2(az * 3.6 + 2.0, ny * 1.3) + PLAY * 17.0);
  float seam = smoothstep(0.84, 0.96, seamN) * smoothstep(0.46, 0.86, ny) * smoothstep(0.25, 0.8, p_sink);

  float cooked = clamp(p_bake * (0.34 + 0.66 * smoothstep(0.05, 0.88, ny)) + 0.26 * (mott - 0.5), 0.0, 1.2);
  vec3 crust = mix(c0, c1, clamp(cooked, 0.0, 1.0));
  crust = mix(crust, c2, 0.45 * tear);
  crust *= lit;
  crust = mix(crust, c1 * 0.55, clamp(0.5 * seam + 0.55 * crease, 0.0, 1.0));
  // A soft sheen across the upper left of the baked skin.
  float sheen = pow(clamp(0.5 - 0.5 * sx, 0.0, 1.0) * (0.35 + 0.65 * ny), 3.0);
  crust = mix(crust, c0, 0.22 * sheen);

  // ---- ceramic ramekin shading
  float nx = clamp(uv.x / max(rw, 0.01), -1.0, 1.0);
  float azR = asin(nx);
  float ribR = 0.5 + 0.5 * cos(azR * flutes);
  float rlit = 0.66 + 0.26 * (0.5 - 0.5 * nx) + 0.14 * smoothstep(0.70, 1.0, t);
  rlit *= 0.80 + 0.20 * ribR;
  rlit *= 1.0 - 0.28 * smoothstep(0.52, 1.0, t);
  vec3 ceramic = mix(c2, c0, 0.22) * rlit;

  vec3 col = mix(ceramic, crust, isDome);
  return vec4(inked(col, d), fillw(d, 0.55));
}`,
});
