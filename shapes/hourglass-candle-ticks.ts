import { defineShape } from '../core/define.ts';

export const clockGlass = defineShape({
  name: 'candle-clock-glass', about: 'Twin glass bowls in a turned frame with stepped caps and corner finials.',
  params: { breadth: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) / vec2(p_breadth, 1.0);
  float wall = 0.056 + 0.307 * smoothstep(0.0, 0.54, q.y) - 0.039 * smoothstep(0.52, 0.68, q.y);
  float glass = max(abs(q.x - wall) - max(0.031, PIXEL*0.64), q.y - 0.68);
  float rail = max(abs(q.x - 0.448) - max(0.033, PIXEL*0.62), q.y - 0.69);
  float cap = max(q.x - 0.52, abs(q.y - 0.712) - 0.045) - 0.012;
  float lip = max(q.x - 0.43, abs(q.y - 0.79) - 0.022) - 0.009;
  float bead = length(q - vec2(0.448, 0.56)) - 0.052;
  float pin = length(q - vec2(0.448, 0.0)) - 0.059;
  float frame = min(min(rail, min(bead, pin)), min(cap, lip));
  float d = min(frame, glass);
  float shine = max(1.0 - smoothstep(0.0, 0.036, abs(q.y - 0.731)), 1.0 - smoothstep(0.0, 0.033, abs(q.x - 0.436)));
  vec3 metal = mix(c1, c0, 0.36 + 0.64 * shine);
  vec3 rim = mix(c0, c2, 0.35 + 0.6 * smoothstep(-0.25, 0.22, -uv.x));
  vec3 col = mix(metal, rim, step(glass, frame));
  float glint = max(abs(q.x-wall+0.069)-0.014, abs(q.y-0.47)-0.086);
  float reflection = fillw(glint, 0.05) * step(uv.x, 0.0);
  return vec4(mix(inked(col, d*4.2), c2, reflection), max(fillw(d, 0.14), reflection));
}`,
});

export const clockSand = defineShape({
  name: 'candle-clock-sand', about: 'A caught mound tips into the throat and feeds a cone in the opposite bulb.',
  params: { breadth: 1, tipped: 0, drain: 0, flow: 0, grain: 0, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x) / p_breadth;
  float y = uv.y * (1.0 - 2.0 * p_calm);
  float wall = 0.056 + 0.307 * smoothstep(0.0, 0.54, abs(y)) - 0.039 * smoothstep(0.52, 0.68, abs(y));
  float bowl = max(x - wall + 0.031, abs(y)-0.656);
  // Slide the two boundaries independently so the pile stays intact through the turn.
  float floorY = mix(-0.67, -0.48, p_tipped) + p_drain * 0.49;
  float tipY = mix(-0.307 - x * 0.41, 0.0, p_tipped);
  float source = max(floorY-y, y-tipY);
  float pile = max(0.686 - p_drain * 0.41 + x*0.49 - y, -y);
  float thread = max(x - max(0.015, PIXEL*0.53), abs(y-0.31)-0.35) + (1.0-p_flow)*0.08;
  float d = max(bowl, min(min(source, pile), thread));
  float grit = hash21(floor(uv * 49.0) + p_grain);
  float crest = min(abs(source), abs(pile));
  vec3 sand = mix(c1, c0, 0.37 + 0.51*grit);
  sand = mix(sand, c2, max(1.0-smoothstep(0.01,0.064,crest), step(thread,0.0)*0.8));
  return vec4(sand, fillw(d, 0.13));
}`,
});

export const timeWax = defineShape({
  name: 'candle-clock-wax', about: 'Fluted pillar candle with a pool of melted wax, a wick and a foot.',
  params: { breadth: 0.29, drip: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x / p_breadth;
  float y = uv.y;
  float body = max((abs(x)-0.91)*p_breadth, abs(y+0.055)-0.703)-0.023;
  float foot = max((abs(x)-1.13)*p_breadth, abs(y+0.82)-0.051)-0.014;
  float wick = max(abs(uv.x-0.028*(y-0.65))-0.018, abs(y-0.73)-0.097);
  float d = min(body, min(foot, wick));
  float lip = length(vec2(x, (y-0.639)*14.0))-0.98;
  float drop = min(max(abs(x+0.61)*p_breadth-0.039, abs(y-0.55)-p_drip), max(abs(x-0.45)*p_breadth-0.032,abs(y-0.59)-0.082));
  float pool = max(min(lip*0.08, drop), y-0.703);
  vec3 wax = mix(c1, c0, 0.16+0.67*(1.0-smoothstep(0.0,1.1,abs(x+0.29))));
  wax = mix(wax, c1, step(min(foot,wick),body));
  wax = mix(wax, c2, 0.82*fillw(pool,0.075));
  d = min(d,pool);
  return vec4(inked(wax,d*2.7), fillw(d,0.2));
}`,
});

export const candleScale = defineShape({
  name: 'candle-clock-scale', about: 'Recessed graduation lines with alternating lengths and a travelling ignition front.',
  params: { count: 5, breadth: 0.29, front: -1, heat: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float stepY = 0.99 / (p_count - 1.0);
  float n = clamp(floor((uv.y+0.61)/stepY + 0.5), 0.0, p_count-1.0);
  float y = uv.y + 0.61 - n*stepY;
  float activeTick = smoothstep(-0.46,0.36,p_front-n);
  float spark = 1.0-smoothstep(0.0,1.15,abs(p_front-n));
  float span = p_breadth * (0.63-0.22*mod(n,2.0)+0.16*spark);
  float d = max(abs(uv.x)-span,abs(y)-max(0.017+0.016*activeTick,PIXEL*0.48))-0.006;
  float bright = max(abs(uv.x)-span*0.89,abs(y)-max(0.018, PIXEL*0.49));
  float aura = halo(max(d,0.0),0.078+0.053*spark)*p_heat*activeTick;
  vec3 lit = mix(c0,c2,fillw(bright,0.05));
  vec3 col = mix(c1*0.55,lit,activeTick);
  return vec4(col, max(fillw(d,0.07), min(0.88,EDGE*aura)));
}`,
});

export const candleTongue = defineShape({
  name: 'candle-clock-tongue', about: 'Bent flame with a narrow bright centre and a soft mantle.',
  params: { bend: 0, burn: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 local = uv * 1.52;
  float y = (local.y+0.72)*0.68;
  float x = local.x - p_bend*y*y;
  float axis = 2.0*clamp(y,0.0,1.0)-1.0;
  float w = 0.44 * sqrt(max(0.0,1.0-axis*axis)) * (1.19-clamp(y,0.0,1.0));
  float d = max(abs(x)-w, max(-y,y-1.0));
  float heart = length(vec2(x*1.37,(y-0.25)*1.25))-0.22;
  vec3 col = mix(c1,c0,smoothstep(0.0,0.19,-d));
  col = mix(col,c2,fillw(heart,0.22));
  return vec4(inked(col,d),max(fillw(d,0.44), EDGE*0.65*p_burn*halo(max(d,0.0),0.28)));
}`,
});
