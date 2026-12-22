import { defineShape } from '../core/define.ts';

// A winding lead of open polar water seen from above: its centreline (amp, waves, phase)
// matches the foam ribbons' path, and its swath narrows to rounded ends.
export const floeWater = defineShape({
  name: 'floe-water',
  about: 'A winding lead of dark polar water with a brighter racing current, ring eddies and drifting foam flecks.',
  params: { amp: 0.2, chan: 0.7, half: 0.45, waves: 0.62, phase: 0, drift: 0, foam: 1, ripple: 0, seed: 0, tone: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float ux = uv.x / max(0.05, p_chan);
    float cx = max(-1.0, min(1.0, ux));
    float cy = p_amp * sin(6.2831853 * p_waves * cx + p_phase);
    float across = uv.y - cy;
    float endT = sqrt(max(0.0, 1.0 - ux * ux));
    float swath = p_half * pow(max(0.0, endT), 0.32) * (0.92 + 0.08 * sin(ux * 6.3 + p_seed * 6.2831853));
    float ex = max(abs(ux) - 1.0, 0.0) * p_chan;
    float d = length(vec2(ex, across)) - swath;
    float mask = fillw(d, 0.035);

    float flow = 6.2831853 * (cx * 1.55 - p_drift) + p_ripple;
    float wave = sin(flow + 10.5 * across) + 0.5 * sin(2.0 * flow - 15.0 * across + 0.7);
    float laneF = across / max(0.05, swath);

    // Dark water body: deeper shade with slow swell and ripple bands rolling through.
    float ripple = sin(across * 24.0 - flow + 1.6 * sin(cx * 6.0 + p_seed * 6.2831853));
    float swell = 0.5 + 0.5 * sin(across * 9.0 + flow + cx * 3.0);
    vec3 deep = mix(c1, c0, 0.12 + 0.16 * swell + 0.06 * wave);
    deep = mix(deep, c0, 0.16 * smoothstep(0.35, 0.95, ripple));

    // Brighter racing water down the winding channel (same palette as the water, not foam).
    float halfW = 0.34 + 0.10 * p_foam;
    float stream = fillw(abs(laneF) - halfW * (0.85 + 0.15 * sin(flow + cx * 5.0)), 0.06);
    float race = 0.5 + 0.5 * sin(flow + 13.0 * across) + 0.34 * sin(2.0 * flow - 21.0 * across + cx * 6.0);
    vec3 bright = mix(c0, c1, 0.28 + 0.34 * smoothstep(0.30, 0.90, race));
    bright = mix(bright, c2, 0.16 * (1.0 - smoothstep(0.0, 0.55, abs(laneF))));

    // Foamy lane under the ribbon, whitecaps and tumbling flecks.
    float laneFoam = fillw(abs(laneF) - (0.24 + 0.06 * sin(flow + cx * 7.0)), 0.07);
    float fleck = smoothstep(0.72, 0.97, 0.5 + 0.5 * sin(2.0 * flow + cx * 26.0 + across * 52.0));
    vec3 water = mix(deep, bright, stream * 0.88);
    water = mix(water, mix(c2, c0, 0.32 + 0.28 * sin(flow + across * 38.0)), 0.60 * laneFoam * p_foam);
    water = mix(water, c2, 0.50 * fleck * stream * p_foam);

    // Slow eddies riding the bends of the channel.
    vec2 ec = vec2((cx - 0.26 * sin(cx * 4.1 + p_seed * 6.2831853)) * 0.45, across);
    float eddy = fillw(abs(length(ec) - 0.11) - 0.010, 0.012) * p_foam;
    water = mix(water, c2, 0.28 * eddy);

    return vec4(inked(water * p_tone, d), mask);
  }`,
});

// Flat-host fallback for a floating ice plate: an angular hexagonal slab with a
// bevelled rim, a crack and a pale glint, seen from above.
export const floePlate = defineShape({
  name: 'floe-plate',
  about: 'A flat angular ice plate seen from above with a bevelled rim, a crack and pale glints.',
  params: { seed: 0, glint: 0.6, facet: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float s = p_seed * 6.2831853;
    float a = atan(uv.y, uv.x);
    vec2 q = uv * vec2(1.0 + 0.10 * sin(s), 1.0 - 0.08 * cos(s * 1.3));
    float seg = 1.0471976;
    float aj = mod(a + s * 0.7 + seg * 0.5, seg) - seg * 0.5;
    float apothem = 0.74 * cos(seg * 0.5);
    float poly = apothem / max(0.35, cos(aj));
    float edge = length(q) - poly - 0.015 * sin(5.0 * a + s);
    float rim = fillw(edge + 0.10, 0.04);
    float shade = 0.5 + 0.5 * sin(a * 2.0 + s * 1.4 + p_facet);
    vec3 ice = mix(c1, c0, 0.55 + 0.35 * shade);
    ice = mix(ice, c2, 0.52 * rim * (0.5 + 0.5 * sin(a * 3.0 + s * 2.1)));
    float crack = fillw(abs(q.y * 0.8 - q.x * 0.4 - 0.06 * sin(q.x * 9.0 + s)) - 0.018, 0.016);
    ice = mix(ice, c2, 0.42 * crack * p_glint);
    float glint = fillw(length(q - vec2(0.18 * cos(s), -0.14 * sin(s))) - 0.17, 0.07);
    ice = mix(ice, c2, 0.26 * glint * p_glint);
    return vec4(inked(ice, edge), fillw(edge, 0.02));
  }`,
});
