import { defineShape } from '../core/define.ts';

// Two periodic capsule fields, half a period apart. At a crossing the near rail
// of the turned link passes in front, and the far rail goes behind the broad one.
export const forgeLinks = defineShape({
  name: 'forge-links',
  about: 'Interlocked iron eyes with a hot lower bevel and a moving immersion line.',
  params: { pitch: 0.52, stock: 0.07, foot: 0.48, lean: 0.22, heat: 0, phase: 0 },
  glsl: `vec4 eye(vec2 q, float turn, float heat) {
    float w = mix(0.204, 0.082, turn);
    float cap = 0.347 - w;
    vec2 v = vec2(q.x, q.y - clamp(q.y, -cap, cap));
    float r = length(v);
    float h = (r - w) / p_stock;
    float d = abs(r - w) - p_stock;
    vec2 n = v / max(0.001, r);
    float bevel = clamp(0.68 - 0.6*h*h + 0.32*h*dot(n, vec2(-0.6, -0.8)), 0.0, 1.0);
    float shine = smoothstep(0.66, 0.98, dot(n, vec2(-0.8, 0.6))) * (1.0 - smoothstep(0.08, 0.45, abs(h - 0.3)));
    vec3 body = mix(c0 * 0.58, c1, clamp(bevel + heat*0.42 - turn*0.15, 0.0, 1.0));
    vec3 metal = mix(body, c2, clamp(shine + bevel * (0.21 + 0.73*heat), 0.0, 1.0));
    float rim = smoothstep(0.52, 0.97, abs(h));
    return vec4(mix(metal, c0*0.34, rim*0.78), d);
  }
  vec4 shape(vec2 uv) {
    vec2 q = uv * vec2(1.12, 1.8) + vec2(-0.32, 1.68);
    q.x += q.y * p_lean + 0.038 * sin(q.y*2.6 + p_phase);
    float y = q.y - p_foot;
    float a = clamp(floor(0.5 + y/(2.0*p_pitch)), 0.0, 2.0);
    float b = clamp(floor(y/(2.0*p_pitch)), 0.0, 1.0);
    float hot = 1.0 - smoothstep(0.05, 0.82 + 0.93*p_heat, q.y);
    vec4 wide = eye(vec2(q.x, y - 2.0*a*p_pitch), 0.0, hot);
    vec4 slim = eye(vec2(q.x, y - (2.0*b+1.0)*p_pitch), 1.0, hot);
    float d = min(wide.a, slim.a);
    float nearRail = smoothstep(-0.016, 0.016, q.x);
    float mask = mix(smoothstep(-0.003, 0.014, wide.a), 1.0 - smoothstep(-0.003, 0.014, slim.a), nearRail);
    vec3 metal = mix(wide.rgb, slim.rgb, mask);
    float cut = -q.y + 0.018 * sin(24.0*q.x + p_phase);
    float edge = max(d, cut);
    float body = fillw(edge, 0.11);
    float light = EDGE * (0.23 + hot*0.43) * halo(max(0.0, edge), 0.112);
    return vec4(mix(c1, inked(metal, edge*3.5), body), max(body,light));
  }`,
});

export const magmaBed = defineShape({
  name: 'magma-bed',
  about: 'Foreshortened pool of molten rock with a fractured crust and a rolling lip.',
  params: { phase: 0, agitation: 0, crust: 1 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv * vec2(1.12, 1.32);
    float t = p_phase;
    vec2 flow = vec2(sin(3.5*q.y + t), cos(4.0*q.x - t));
    float rock = vnoise(q*vec2(6.0, 3.4) + flow*0.37 + PLAY*7.0);
    float r = length(q) + (rock-0.5)*0.16;
    float d = r - 0.94;
    float vein = abs(rock - 0.5 + 0.075*sin(14.0*r-t*2.0));
    float fissure = 1.0 - smoothstep(0.022, 0.085, vein);
    float plate = smoothstep(0.08, 0.22, vein) * smoothstep(0.18, 0.76, r);
    float pool = 1.0 - smoothstep(0.04, 0.53 + 0.25*p_agitation, r);
    vec3 melt = mix(c0, c2*0.58, clamp(p_crust*plate + smoothstep(0.68, 0.93, r)*0.84, 0.0, 1.0));
    float lip = 1.0 - smoothstep(0.012, 0.046, abs(d+0.08));
    vec3 col = mix(melt, c1, clamp(0.76*fissure + 0.9*pool + lip*0.58, 0.0, 1.0));
    float coverage = fillw(d, 0.35);
    return vec4(inked(col, d*1.8), max(coverage, EDGE*0.46*halo(max(d, 0.0), 0.10)));
  }`,
});
