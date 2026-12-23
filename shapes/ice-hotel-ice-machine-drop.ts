// Custom shapes for ice.hotel-ice-machine-drop: an angled stainless-steel hotel ice dispenser chute with an
// articulated swinging gate flap and backlit cold mouth, plus a foreshortened brushed-steel drip tray.
import { defineShape } from '../core/define.ts';

/**
 * An angled stainless-steel ice machine chute nozzle whose hinged flap lifts outward and upward as `open` goes
 * from 0 to 1, revealing cool corridor alcove light inside the mouth. Oriented so ice pours out along +x.
 * c0 is the brushed steel hood, c1 the accent trim & cool recess, and c2 the bright alcove backlight & steel gleam.
 */
export const iceChute = defineShape({
  name: 'ice-chute-mouth',
  about: 'An angled stainless-steel ice dispenser chute with hinged flap gate and cool backlit opening.',
  thin: '',
  params: {
    open: 0,
    bloom: 0.6,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Back wall dispenser bezel collar behind the angled chute hood.
  vec2 wq = abs(uv - vec2(-0.56, 0.02)) - vec2(0.10, 0.40);
  float dBezel = length(max(wq, 0.0)) + min(max(wq.x, wq.y), 0.0) - 0.03;

  // Main angled metal chute housing extending from bezel (-x) to open mouth (+x).
  vec2 hq = abs(uv - vec2(-0.14, 0.02)) - vec2(0.38, 0.28);
  float dHood = length(max(hq, 0.0)) + min(max(hq.x, hq.y), 0.0) - 0.04;

  // Hinged steel flap gate pivoted at the top-front lip (0.24, 0.28), swinging outward & upward as p_open rises.
  // Core rot2(a) rotates clockwise by +a, so rot2(-swing) rotates coordinates CCW (meaning the flap swings CW/outward-up).
  float openAmt = clamp(p_open, 0.0, 1.0);
  float swing = openAmt * 1.35;
  vec2 pivot = vec2(0.24, 0.28);
  vec2 fp = rot2(swing) * (uv - pivot) - vec2(0.05, -0.25);
  vec2 fb = abs(fp) - vec2(0.06, 0.26);
  float dFlap = length(max(fb, 0.0)) + min(max(fb.x, fb.y), 0.0) - 0.02;

  float dBody = min(dBezel, dHood);
  float d = min(dBody, dFlap);
  float onFlap = (1.0 - smoothstep(-0.02, 0.02, dFlap - dBody));
  float onBezel = (1.0 - smoothstep(-0.02, 0.02, dBezel - dHood));

  // Brushed metallic gradient across the chute hood with a crisp top highlight ridge.
  float sheen = smoothstep(-0.28, 0.30, uv.y);
  vec3 hoodCol = mix(c0 * 0.72, c0, 0.35 + 0.65 * sheen);
  hoodCol = mix(hoodCol, c2, 0.44 * smoothstep(0.16, 0.30, uv.y));
  // Cool backlit mouth recess along the +x opening edge when the flap lifts open.
  float mouth = smoothstep(0.04, 0.24, uv.x) * (1.0 - smoothstep(0.08, 0.25, abs(uv.y - 0.02)));
  hoodCol = mix(hoodCol, mix(c1, c2, 0.55 + 0.40 * openAmt), mouth * (0.45 + 0.55 * openAmt));

  vec3 bezelCol = mix(c0 * 0.65, c1, 0.32);
  vec3 bodyCol = mix(hoodCol, bezelCol, onBezel);

  // Hinged flap gate catches a bright alcove reflection glint as it swings up.
  vec3 flapCol = mix(c0, c1, 0.42);
  flapCol = mix(flapCol, c2, 0.60 * smoothstep(-0.04, 0.05, fp.x));

  vec3 col = mix(bodyCol, flapCol, onFlap);
  float bodyA = fillw(d, 0.42);
  float rimGlow = EDGE * p_bloom * (0.25 + 0.58 * openAmt) * halo(max(d, 0.0), 0.16)
    * (1.0 - smoothstep(0.84, 0.99, length(uv)));
  float a = max(bodyA, rimGlow);
  vec3 rgb = mix(mix(c1, c2, 0.45 * openAmt), inked(col, d), clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

/**
 * A sleek foreshortened stainless-steel hotel drip tray with raised rim lip, recessed drain-grate slots,
 * and glistening wet meltwater sheen that brightens as cubes land and skid across it.
 * c0 is the brushed steel tray, c1 the wet alcove reflection & grate tint, and c2 the bright steel lip gleam.
 */
export const steelTray = defineShape({
  name: 'ice-steel-tray',
  about: 'A foreshortened brushed stainless-steel hotel drip tray with drain grate slots and wet sheen.',
  thin: '',
  params: {
    wet: 0,
    bloom: 0.55,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Slight trapezoidal perspective widening slightly toward the front (-y) of the alcove tray.
  float halfW = mix(0.86, 0.74, smoothstep(-0.24, 0.24, uv.y));
  vec2 bq = abs(uv) - vec2(halfW, 0.22);
  float d = length(max(bq, 0.0)) + min(max(bq.x, bq.y), 0.0) - 0.05;

  // Inner recessed steel drip deck and drain grate slots.
  float inner = (1.0 - smoothstep(-0.08, 0.02, max(abs(uv.x) - (halfW - 0.08), abs(uv.y - 0.02) - 0.13)));
  float slots = smoothstep(0.45, 0.78, sin(uv.x * 26.0)) * inner * (1.0 - smoothstep(0.04, 0.11, abs(uv.y - 0.03)));

  float wet = clamp(p_wet, 0.0, 1.0);
  vec3 col = mix(c0 * 0.76, c0, 0.45 + 0.55 * (1.0 - smoothstep(-0.22, 0.22, uv.y)));
  col = mix(col, c1, inner * (0.28 + 0.44 * wet));
  col *= 1.0 - 0.28 * slots;

  // Wet alcove specular shimmer sliding across the tray deck and crisp specular gleam along the front lip.
  float wetGlint = (1.0 - smoothstep(0.0, 0.22, abs(uv.x - 0.22 * (wet - 0.35)))) * inner * wet;
  float frontLip = (1.0 - smoothstep(0.0, 0.06, abs(uv.y + 0.19))) * smoothstep(halfW + 0.02, halfW - 0.1, abs(uv.x));
  col = mix(col, c2, clamp(frontLip * 0.65 + wetGlint * 0.55, 0.0, 1.0));

  float bodyA = fillw(d, 0.36);
  float rimGlow = EDGE * p_bloom * (0.22 + 0.48 * wet) * halo(max(d, 0.0), 0.15)
    * (1.0 - smoothstep(0.84, 0.99, length(uv)));
  float a = max(bodyA, rimGlow);
  vec3 rgb = mix(mix(c0, c1, 0.5 * wet), inked(col, d), clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});
