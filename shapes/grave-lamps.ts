import { defineShape } from '../core/define.ts';

// Two neighbours share a quad. Convert its coordinates back to the local
// frame of each object, preserving independent ignition and stone height.
const pair = {
  dx: 0, dy: 0, w: 1, h: 1, ax: 1, ay: 1, bx: 0, by: 0,
  heatA: 0, heatB: 0, detailA: 0, detailB: 0,
};
const drawPair = `
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(p_w, p_h);
  vec2 delta = vec2(p_dx, p_dy);
  vec4 a = vec4(0.0);
  vec4 b = vec4(0.0);
  if (p_ax > 0.001 && p_ay > 0.001) {
    a = singleVotive((q+delta)/vec2(p_ax,p_ay), p_heatA, p_detailA);
  }
  if (p_bx > 0.001 && p_by > 0.001) {
    b = singleVotive((q-delta)/vec2(p_bx,p_by), p_heatB, p_detailB);
  }
  return a.a >= b.a ? a : b;
}`;

export const graveMarker = defineShape({
  name: 'grave-lamps-marker',
  about: 'Arched, bevelled grave tablet with a cut cross and a stepped plinth lit from below.',
  params: pair,
  glsl: `vec4 singleVotive(vec2 uv, float heat, float bevel) {
  vec2 q = vec2(uv.x * 0.69, uv.y);
  float arch = length(vec2(q.x, max(q.y - 0.38, 0.0))) - 0.48;
  float stone = max(arch, -q.y - 0.64);
  float stepD = max(abs(q.x) - 0.56, abs(q.y + 0.66) - 0.095);
  float foot = max(abs(q.x) - 0.63, abs(q.y + 0.81) - 0.085);
  float d = min(stone, min(stepD, foot));
  float face = fillw(stone + bevel, 0.18);
  float edge = smoothstep(-0.46, 0.46, q.y - q.x);
  vec3 rock = mix(c0, c1, 0.38) * (0.36 + 0.32 * edge);
  vec3 rim = mix(c0 * 0.39, c1, edge);
  vec3 paint = mix(rim, rock, face);
  vec2 z = q - vec2(0.0, 0.35);
  float crossD = min(max(abs(z.x)-0.078, abs(z.y+0.058)-0.29), max(abs(z.x)-0.247, abs(z.y)-0.076));
  float inscription = min(max(abs(q.x)-0.239, abs(q.y+0.155)-0.026), max(abs(q.x)-0.147, abs(q.y+0.275)-0.022));
  float cut = min(crossD, inscription);
  paint = mix(paint, c1, fillw(cut - 0.017, 0.07));
  paint = mix(paint, c0 * 0.18, fillw(cut, 0.06));
  float base = min(stepD, foot);
  paint = mix(paint, mix(c0*0.38, c1, smoothstep(-0.065, 0.084, q.y < -0.75 ? q.y+0.81 : q.y+0.66)), fillw(base, 0.125));
  float reflected = max(0.0, 1.0 - length((q - vec2(0.39,-0.56))*vec2(1.12,0.93)));
  paint = mix(paint, c2, heat * reflected * reflected);
  return vec4(inked(paint, d * 1.45), fillw(d, 0.32));
}${drawPair}`,
});

export const vigilLamp = defineShape({
  name: 'grave-lamps-votive',
  about: 'Faceted glass votive with a domed cap, finial and metal foot.',
  params: pair,
  glsl: `vec4 singleVotive(vec2 uv, float heat, float detail) {
  vec2 q = vec2(uv.x * 0.78, uv.y);
  float x = abs(q.x);
  float jar = max(x - 0.49 - q.y*0.075, abs(q.y+0.07)-0.57);
  float base = max(x-0.57,abs(q.y+0.72)-0.107);
  float brim = max(x-0.62, abs(q.y-0.46)-0.077);
  float lid = max(x+0.99*(q.y-0.5)-0.5, abs(q.y-0.625)-0.14);
  float knob = length(q-vec2(0.0,0.79))-0.114;
  float metal = min(min(base, brim), min(lid,knob));
  float d = min(jar, metal);
  float bars = smoothstep(0.345,0.39,x-q.y*0.075);
  float shine = fillw(abs(q.x+0.292+q.y*0.065)-0.033,0.08);
  vec3 glass = mix(c0*0.19, mix(c2,c1,0.28), heat*(1.0-0.55*x));
  glass = mix(glass,c1,shine*0.67);
  vec3 frame = mix(c0*0.44, c1,0.22+0.61*smoothstep(-0.4,0.4,-q.x));
  vec3 paint = mix(glass,frame,max(bars,fillw(metal,0.15)));
  return vec4(inked(paint, d),fillw(d,0.31));
}${drawPair}`,
});

export const vigilFire = defineShape({
  name: 'grave-lamps-fire',
  about: 'A tapering flame curled above a bright seed of light.',
  params: pair,
  glsl: `vec4 singleVotive(vec2 uv, float heat, float lean) {
  float h = clamp((uv.y+0.83)*0.57,0.0,1.0);
  vec2 q = vec2(uv.x - lean*h*h, uv.y);
  q.x *= 0.89 + 1.5*h*h;
  float d = length(q * vec2(1.5,1.16))-0.91;
  float heart = length((q+vec2(0.0,0.3))*vec2(2.3,1.65))-0.64;
  vec3 hot = mix(c2,c1,smoothstep(0.0,0.38,-d));
  return vec4(inked(mix(hot,c0,fillw(heart,0.32)),d*2.0),fillw(d,0.42));
}${drawPair}`,
});

export const vigilShine = defineShape({
  name: 'grave-lamps-shine',
  about: 'Reflected light on the ground and a glint which opens as the wick catches.',
  params: { ...pair, brightness: 1 },
  glsl: `vec4 singleVotive(vec2 uv, float spread, float flare) {
  vec2 q = uv / spread;
  float pool = length(vec2(q.x*1.28, (uv.y+0.44)*7.5)) - 0.88;
  float beam = abs(q.x)*0.99 + abs(uv.y)*0.98 + sqrt(abs(q.x*uv.y))*2.55;
  float flash = beam - 0.81*flare;
  float d = min(pool,flash);
  float soft = max(halo(max(pool,0.0),0.22)*0.65,halo(length(q),0.53));
  float a = EDGE > 0.2 ? max(soft,fillw(flash,0.15)) : fillw(d,0.17);
  vec3 light = mix(c0,c1,clamp(1.0-length(q),0.0,1.0));
  return vec4(mix(light,c2,fillw(flash,0.12))*p_brightness,a);
}${drawPair}`,
});
