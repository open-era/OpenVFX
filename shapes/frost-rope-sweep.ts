import { defineShape } from '../core/index.ts';

// An Archimedean coil in a tilted plane. The closest winding also gives a
// continuous distance down the rope, so the twist meets across the angle seam.
export const rimeHawser = defineShape({
  name: 'rime-hawser',
  about: 'Coiled three-strand hawser with a loose end and frost catching a passing light.',
  params: { source: -0.32, shade: 1, turns: 3, pitch: 0.18, gauge: 0.07, twist: 8, flatten: 0.7, scan: 0, spread: 0.15, rime: 1 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = vec2(uv.x + 0.055, (uv.y + 0.215) / p_flatten);
    float tau = 6.2831853;
    float radius = length(q);
    float phase = (atan(q.y, q.x + 0.00001) + 1.26) / tau;
    float outer = 0.15 + p_pitch * p_turns;
    float n = phase + floor((radius - outer) / p_pitch - phase + 0.5);
    float turn = clamp(n, -p_turns, 0.0);
    float theta = turn * tau - 1.26;
    vec2 radial = vec2(cos(theta), sin(theta));
    float r = outer + turn * p_pitch;
    vec2 gap = q - r * radial;
    float across = dot(gap, radial);
    float dist = length(gap);
    float along = (outer + r) * 0.5 * turn * tau;
    // The last handspan leaves the spiral, bending back toward the floor.
    vec2 endAxis = vec2(cos(-1.26), sin(-1.26));
    vec2 endDir = vec2(-endAxis.y, endAxis.x);
    vec2 tip = q - outer * endAxis;
    float s = clamp(dot(tip, endDir), 0.0, 0.57);
    vec2 loose = tip - s * endDir - endAxis * (0.11 * s - 0.065 * sin(s * 8.0));
    if (length(loose) < dist) {
      dist = length(loose);
      across = dot(loose, endAxis);
      along = s;
    }
    float side = clamp(across / max(0.001, p_gauge), -1.0, 1.0);
    float lay = along * p_twist + 0.34 * side + PLAY;
    float strand = sin(tau * lay);
    float ridge = 0.5 + 0.5 * strand;
    float fibre = sin(tau * lay * 3.0 + 1.3 * side);
    float ice = hash21(vec2(floor(along * 28.0), floor(side * 3.0)) + PLAY);
    float dust = smoothstep(0.52, 0.94, ice) * p_rime;
    float edge = dist - p_gauge * (0.89 + 0.11 * ridge + 0.14 * dust);
    float lit = 1.0 - smoothstep(0.0, p_spread, abs(uv.x - p_scan - (uv.y + 0.215) * (p_source - p_scan) / 1.025));
    float roundness = sqrt(max(0.0, 1.0 - side * side));
    float crest = roundness * (0.22 + 0.64 * ridge + 0.07 * fibre);
    vec3 rope = mix(c1, c0, clamp(crest + 0.28 * lit, 0.0, 1.0));
    float frost = smoothstep(0.58, 0.94, crest + 0.26 * dust + 0.28 * lit);
    rope = mix(rope, c2, clamp(frost * (0.36 + 0.4 * p_rime) + 0.12 * lit, 0.0, 1.0));
    return vec4(inked(rope * p_shade, edge * 3.4), fillw(edge, 0.055));
  }`,
});

export const rimeSearchlight = defineShape({
  name: 'rime-searchlight',
  about: 'A widening fan of light split into a bright central ray and finer shafts.',
  params: { source: -0.32, scan: 0, spread: 0.15, power: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float depth = (0.81 - uv.y) / 1.025;
    float center = mix(p_source, p_scan, depth);
    float w = p_spread * (0.07 + max(0.0, depth)) * p_power;
    float dx = uv.x - center;
    float x = dx / max(0.001, w);
    float reach = clamp(1.38 - 0.21 * abs(p_scan), 1.0, 1.38);
    float end = depth - reach + 0.055 * x * x;
    float d = max(max(abs(dx) - w, -depth), end);
    float shaft = 1.0 - smoothstep(0.035, 0.32, abs(x + 0.13));
    float split = 1.0 - smoothstep(0.01, 0.07, abs(x - 0.64));
    vec3 tint = mix(c0, c1, smoothstep(0.12, 1.4, depth));
    tint = mix(tint, c2, 0.93 * shaft + 0.54 * split);
    float soft = (0.23 + 0.65 * shaft + 0.28 * split) * (1.0 - smoothstep(0.65, 1.4, depth));
    if (EDGE < 0.2) {
      d = max(max(min(abs(dx + 0.13 * w) - 0.33 * w, abs(dx - 0.64 * w) - 0.06 * w), -depth), end);
      soft = 1.0;
    }
    return vec4(tint, fillw(d, 0.06) * soft * smoothstep(0.0, 0.04, p_power));
  }`,
});

export const rimeFlakes = defineShape({
  name: 'rime-flakes',
  about: 'Scattered six-point ice crystals that light in sequence under the beam.',
  params: { source: -0.32, scan: 0, spread: 0.15, scale: 1, pitch: 0.18, flatten: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
    float d = 2.0;
    float gleam = 0.0;
    for (int i = 0; i < 8; ++i) {
      float f = float(i);
      float turn = (f + 0.18 + PLAY * 0.62) * 0.218;
      float a = -1.26 - turn * 6.2831853;
      float r = 0.69 - p_pitch * turn;
      vec2 pos = vec2(cos(a), p_flatten * sin(a)) * r - vec2(0.055, 0.215);
      float target = p_scan + (pos.y + 0.215) * (p_source - p_scan) / 1.025;
      float shine = 1.0 - smoothstep(0.0, p_spread + 0.22, abs(pos.x - target));
      float len = p_scale * (0.045 + 0.078 * shine) * (0.8 + 0.35 * fract(f * 0.31 + PLAY));
      vec2 z = uv - pos;
      float angle = mod(atan(z.y, z.x + 0.00001) + a, 1.047198) - 0.523599;
      vec2 arm = vec2(cos(angle), abs(sin(angle))) * length(z);
      float branch = abs(arm.y - (arm.x - len * 0.47)) - len * 0.09;
      float crystal = min(max(arm.x - len, arm.y - len * 0.105), max(branch, arm.x - len * 0.76));
      if (crystal < d) { d = crystal; gleam = shine; }
    }
    vec3 ice = mix(c0, c1, 0.62 + 0.38 * gleam);
    return vec4(inked(ice, (d - 0.006) * 11.0), fillw(d - 0.006, 0.025) * smoothstep(0.0, 0.08, p_scale));
  }`,
});
