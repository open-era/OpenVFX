import { defineShape } from '../core/define.ts';

/** A low pass between two broken ridges, seen along the valley rather than from above. */
export const valleyPulse = defineShape({
  name: 'valley-pulse',
  about: 'Faceted valley walls, a luminous cross-valley front and points of reflected light.',
  params: { layer: 0, relief: 1, front: 0, breadth: 0.08, beat: 1, count: 12, phase: 0, grain: 0.02, side: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  if (abs(p_side) > 0.5 && (x >= 0.0 ? 1.0 : -1.0) * p_side < 0.0) return vec4(0.0);
  float y = uv.y;
  float ax = abs(x);
  float side = step(0.0, x);
  float edge = 0.945 - ax;
  float plain = -0.42 + 0.25 * ax * ax + 0.017 * sin(14.0*x+p_phase);
  float tilt = 0.052 * x*x;
  float fleck = sin(31.0*x+p_phase) * 0.45 + sin(69.0*x) * 0.23;
  float line = p_front + tilt + p_grain * fleck;
  float reach = 0.74 - 0.54 * p_front;
  float taper = 1.0 - smoothstep(0.72, 1.0, ax / reach);
  float w = p_breadth * (0.48 + 0.52*p_beat) * (0.08 + 0.92*taper);
  float dy = y-line;
  if (p_layer < 0.5) {
    // Offset the summits on opposite banks and keep a low saddle in the middle.
    float summit = 0.68 + 0.07*side + 0.029*sin(p_phase);
    float crest = 0.67 - abs(ax-summit)*1.45 - 0.09*side;
    float spur = 0.41 - abs(ax-0.39+0.08*side)*1.18;
    float saddle = 0.19 + 0.045*cos(14.0*x+p_phase);
    float top = max(saddle, max(crest, spur)) + 0.024*fleck;
    top = 0.115 + (top-0.115)*p_relief;
    float rim = min(top, 0.025 + 4.0*edge);
    float base = max(plain, -0.05 - 2.35*edge);
    float d = max(-edge, max(y-rim,base-y));
    float bank = 0.16 + 0.37*ax - 0.47*ax*ax + 0.018*fleck;
    float ridge = -0.24 + 0.54*ax + 0.022*sin(19.0*x+p_phase);
    float face = smoothstep(-0.01,0.01,ax-summit + (top-y)*0.53 + 0.018*fleck);
    vec3 rock = mix(c0,c1,0.16 + 0.36*face);
    rock = mix(rock,c2,0.58*step(top-0.095+0.046*fleck,y)*smoothstep(0.28,0.5,top));
    rock = mix(rock, c0*0.68, 1.0-smoothstep(ridge-0.01,ridge,y));
    float floorLine = min(bank, 0.16 - 0.43*ax + 0.02*fleck);
    float channel = abs(x + 0.12*sin(11.0*y + p_phase)) - (0.044-0.21*y);
    vec3 soil = mix(c0,c1,0.08 + 0.52*(1.0-smoothstep(0.0,0.012,channel)));
    soil *= 0.69 + 0.2 * smoothstep(plain, floorLine,y);
    rock = mix(rock,soil,1.0-smoothstep(floorLine-0.01,floorLine,y));
    rock *= 0.70 + 0.26*p_beat*exp(-7.0*abs(dy));
    return vec4(inked(rock,d*2.4),fillw(d,0.1));
  }
  float alive = smoothstep(0.0,0.043,p_breadth);
  if (p_layer < 1.5) {
    float d = max(ax-reach-0.038, abs(dy)-w*1.48);
    float bankFade = smoothstep(plain-0.045,plain+0.07,y);
    float light = alive*bankFade*halo(max(d,0.0), 0.085 + w*0.65);
    float a = EDGE > 0.2 ? light*(0.29+0.43*p_beat) : fillw(d,0.025);
    return vec4(mix(c0,c1,0.28+0.38*taper),a);
  }
  if (p_layer < 2.5) {
    float d = max(ax-reach,abs(dy)-w);
    float z = dy / max(0.001,w);
    float heat = 1.0 - smoothstep(0.15,1.0,abs(z+0.12));
    vec3 paint = mix(c0,c1,0.25 + 0.65*heat);
    paint = mix(paint,c2,(0.32+0.68*p_beat)*(1.0-smoothstep(0.2,0.7,abs(z+0.25))));
    return vec4(paint*(0.93+0.27*heat*p_beat),fillw(d,0.036));
  }
  // Each interval owns one fixed reflection. Only its brightness and reach oscillate.
  float cell = (x/reach+1.0)*0.5*p_count;
  float n = floor(cell);
  float h = hash21(vec2(n+2.0,p_phase));
  float dx = (fract(cell)-0.5 + 0.35*(h-0.5))*2.0*reach/p_count;
  float sy = dy - w*(1.0+1.6*h) + 0.028*sin(11.0*n);
  float r = alive*(0.035+0.048*h)*(0.52+0.48*p_beat);
  float star = min(abs(dx)+abs(sy)*0.21, abs(sy)+abs(dx)*0.34)-r*0.29;
  float d = max(ax-reach,star);
  return vec4(mix(c0,c1,h),fillw(d,0.014));
}`,
});
