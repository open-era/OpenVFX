// The corroded iron ledge at the top of ambient.rust-chip-dust-puff: a bowed slab with chipped ends, rivets,
// rust crust with lifted scale lips, exposed metal patches and a ragged underside torn open where the big flake left.
// The slab is drawn well inside its quad (uv +-0.72 by -0.60..0.60) so the soft edge never clips at the quad border.
import { defineShape } from '../core/define.ts';

export const rustLedge = defineShape({
  name: 'rust-ledge',
  about: 'A weathered riveted iron ledge with rust crust patches, exposed metal and a ragged underside torn open at a notch.',
  params: { notch: 0, tear: 1, phase: 0.25, fat: 4.6 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float ph = p_phase * 6.2831853;

  // Bowed top edge and chipped, broken ends, kept well inside the quad so the soft edge never clips.
  float topY = 0.58 - 0.045 * x * x + 0.015 * sin(x * 11.0 + ph);
  float endX = 0.70 - 0.03 * sin(y * 11.0 + ph * 0.5) - 0.012 * sin(y * 29.0 + 1.0);

  // Ragged flaking underside: broad lobes, torn teeth and a jagged bite left by the big scale.
  float teeth = 0.11 * sin(x * 7.6 + ph) + 0.075 * abs(sin(x * 12.6 + 1.3)) + 0.035 * sin(x * 36.0 - 0.8)
              + 0.017 * sin(x * 70.0 + 0.6);
  float nx = (x - p_notch) / (0.065 + 0.032 * p_tear);
  float ragged = 0.72 + 0.28 * sin(x * 54.0 + ph * 2.0);
  float bite = exp(-nx * nx) * (0.08 + 0.32 * p_tear) * ragged;
  float botY = -0.44 + teeth + bite;

  float dx = abs(x) - endX;
  float dy = max(y - topY, botY - y);
  float d = max(dx, dy);

  // Weathering: dark streaked steel, rust crust with creased scale lips, and patches of fresh exposed metal.
  float grain = fbm(vec2(x * 3.0 + ph, y * 6.8 + ph * 0.3));
  float blotch = fbm(vec2(x * 1.5 + 7.1, y * 3.8 + 3.3));
  float crust = smoothstep(0.36, 0.62, 0.52 * grain + 0.50 * blotch + 0.26 * (0.08 - y));
  float exposed = smoothstep(0.52, 0.66, fbm(vec2(x * 2.3 + 4.7, y * 4.4 + 1.2))) * (1.0 - 0.35 * crust);
  vec3 steel = mix(c0 * 0.42, c0, smoothstep(0.15, 0.75, grain * 0.75 + y * 0.25 + 0.2));
  vec3 body = mix(steel, c1, crust * 0.9);
  float crease = (1.0 - smoothstep(0.0, 0.07, abs(crust - 0.5)));
  body = mix(body, c0 * 0.34, crease * 0.55);
  float lip = (1.0 - smoothstep(0.02, 0.10, abs(crust - 0.63))) * (0.35 + 0.35 * grain);
  body = mix(body, mix(c1, c2, 0.45), lip * 0.5);
  body = mix(body, mix(c0, c2, 0.5 + 0.3 * grain), exposed * 0.85);

  // A riveted plate seam left of centre.
  float seamD = abs(x + 0.13 + 0.026 * sin(y * 7.0 + ph));
  float seam = (1.0 - smoothstep(0.006, 0.024, seamD));
  float seamLip = (1.0 - smoothstep(0.028, 0.046, abs(seamD - 0.056)));
  body = mix(body, c0 * 1.08, seamLip * 0.28);
  body = mix(body, c0 * 0.28, seam * 0.72);

  // Two rusted rivets set into the slab (p_fat is the quad's width over height, so they stay round).
  vec2 rv = vec2(abs(x) - 0.47, (y - 0.26) / p_fat);
  float boltRim = (1.0 - smoothstep(0.066, 0.095, length(rv)));
  float bolt = (1.0 - smoothstep(0.042, 0.066, length(rv)));
  body = mix(body, c0 * 0.42, boltRim * (1.0 - bolt) * 0.75);
  body = mix(body, mix(c0, c2, 0.42), bolt * 0.9);

  // Torn notch: bright fresh metal where the big scale broke off, plus a chipped rim along the underside.
  float nearTear = exp(-pow(abs((x - p_notch) / (0.08 + 0.045 * p_tear)), 2.0));
  float inward = (1.0 - smoothstep(0.0, 0.32, y - botY));
  float fresh = clamp(p_tear * nearTear * inward * (0.7 + 0.3 * grain), 0.0, 0.94);
  body = mix(body, c2, fresh);
  float rim = (1.0 - smoothstep(0.0, 0.045, y - botY)) * (0.3 + 0.32 * abs(sin(x * 20.0 + ph)));
  body = mix(body, mix(c2, c0, 0.2), rim * 0.55);

  // Dark underside shadow so the slab reads as thick metal rather than a flat stripe.
  float under = (1.0 - smoothstep(0.0, 0.12, y - botY));
  body = mix(body, c0 * 0.42, under * 0.5);

  // Worn light along the bowed top edge.
  float topLit = (1.0 - smoothstep(0.0, 0.07, topY - y)) * (0.35 + 0.35 * grain);
  body = mix(body, mix(c0, c2, 0.5), topLit * 0.42);

  return vec4(inked(body, d), fill(d));
}`,
});
