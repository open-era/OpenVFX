// Shapes for an underwater sunlight patch falling on a fan-ribbed shell: the shell itself, and the
// slanted wash of sun rays drifting behind it. Colour comes only from c0/c1/c2, never fixed tones.
import { defineShape } from '../core/index.ts';

/**
 * A scallop-like fan shell seen from above: hinge knob at the bottom, radial ribs, growth rings, a
 * scalloped rim and a moving sheen band that sweeps from one side to the other (p_sheen -1..1).
 * c0 is the shell body, c1 the rib grooves and hinge shadow, c2 the ridge crests, rim and sheen.
 */
export const sunlitShell = defineShape({
  name: 'sunlit-shell',
  about: 'A ribbed fan shell with a scalloped rim, growth rings and a sweeping sheen.',
  params: { ribs: 7, sheen: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Pull the drawing inside the quad so the outer border stays transparent on every GPU.
  vec2 uv0 = uv * 1.16;
  // Hinge low in the quad; the fan spreads upward from it.
  vec2 p = vec2(uv0.x, uv0.y + 0.78) * 1.16;
  float a = atan(p.x, p.y + 0.0001);
  float r = length(p);
  float q = a / 1.05;
  float lobes = p_ribs * 3.0;
  float rimR = 1.42 - 0.16 * q * q + 0.045 * cos(q * lobes) * smoothstep(0.2, 1.0, abs(q));
  float dR = r - rimR;
  float dA = (abs(a) - 1.05) * r;
  // Small rounded hinge knob below the fan.
  vec2 hk = vec2(uv0.x / 0.27, (uv0.y + 0.79) / 0.13);
  float dH = (length(hk) - 1.0) * 0.13;
  float d = min(max(dR, dA), dH);

  float ribOsc = cos(a * p_ribs * 2.992);
  float ribCrest = smoothstep(0.42, 0.94, ribOsc);
  float groove = 1.0 - smoothstep(-0.88, -0.18, ribOsc);
  float rings = sin(r * 23.0 + 0.85 * ribOsc);
  float growth = smoothstep(0.72, 0.95, rings) * 0.55;

  vec3 col = mix(c0, c1, clamp(groove * 0.82 + growth, 0.0, 1.0));
  // Raised rib crests catch the light.
  col = mix(col, c2, ribCrest * 0.38 * smoothstep(0.16, 0.86, r));
  // Bright scalloped rim.
  float rim = smoothstep(rimR - 0.15, rimR - 0.035, r);
  col = mix(col, c2, rim * 0.72);
  // Shadowed hinge and bottom.
  float hinge = 1.0 - smoothstep(0.10, 0.36, r);
  col = mix(col, c1, hinge * 0.82);
  // Sheen band sliding across the fan over the loop.
  float sw = exp(-pow(abs((q - p_sheen) / 0.32), 2.0));
  col = mix(col, c2, sw * 0.46 * smoothstep(0.32, 0.96, r));

  if (EDGE < 0.2) {
    return vec4(inked(col, d), fill(d));
  }
  float body = fill(d);
  float glowA = EDGE * 0.28 * halo(max(d, 0.0), 0.15);
  return vec4(inked(col, d), max(body, glowA));
}`,
});

/**
 * Diagonal underwater sun shafts fanning down behind the shell. Soft themes get translucent luminous
 * bands; flat themes get crisp diagonal bars confined to a rounded patch (so no see-through paint).
 * c0 is the main light, c1 the deeper shade, c2 the hot centre band.
 */
export const sunWash = defineShape({
  name: 'sunlit-sun-wash',
  about: 'Slanted underwater sun shafts drifting slowly behind the shell.',
  params: { phase: 0, drift: 0.2, strength: 1 },
  glsl: `float rayDist(vec2 p, vec2 a, vec2 b) {
  vec2 ab = b - a;
  float h = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0);
  return length(p - a - ab * h);
}
vec4 shape(vec2 uv) {
  // Pull the drawing inside the quad so the outer border stays transparent on every GPU.
  vec2 uv0 = uv * 1.10;
  float t = p_phase + 6.283185 * PLAY;
  float sway = p_drift * 0.16 * sin(t);
  vec2 p = vec2(uv0.x - sway, uv0.y);
  float w = 0.044 + 0.046 * p_strength;
  float d1 = rayDist(p, vec2(0.34, 1.25), vec2(-0.86, -1.15)) - w * 1.25;
  float d2 = rayDist(p, vec2(0.78, 1.20), vec2(-0.30, -1.20)) - w * 0.9;
  float d3 = rayDist(p, vec2(-0.08, 1.25), vec2(-1.20, -1.05)) - w * 0.65;
  float d = min(d1, min(d2, d3));
  float flick = 0.76 + 0.24 * sin(2.0 * t + uv0.y * 3.0);
  vec2 q = vec2((uv0.x - 0.02) / 0.88, (uv0.y + 0.02) / 0.92);
  float dclip = max(d, length(q) - 1.0);
  vec3 col = mix(c1, c0, 1.0 - smoothstep(-w * 0.55, w * 0.15, d));
  col = mix(col, c2, (1.0 - smoothstep(-w * 0.8, -w * 0.35, d2)) * 0.55);
  if (EDGE < 0.2) {
    return vec4(col, fillw(dclip, 0.1));
  }
  float body = halo(max(dclip, 0.0), 0.11) * 0.75 + halo(max(dclip, 0.0), 0.035);
  float a = clamp(body * flick * 0.20 * p_strength, 0.0, 1.0);
  return vec4(col, a);
}`,
});
