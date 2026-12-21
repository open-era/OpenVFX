import { defineShape } from '../core/define.ts';

// In each bay x spans one brick pitch. The inner arch is inset on three sides;
// its floor runs forward to a projecting sill rather than a continuous rail.
export const alcoveWall = defineShape({
  name: 'alcove-wall',
  about: 'Coursed stone with wedge-cut arches and a deep reveal lit independently in each bay.',
  params: { bays: 3, opening: 0.32, sweep: 1.5, time: 0, heat: 1, grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float span = 0.5*p_bays+0.19;
  float x = uv.x*span*1.25 + 0.5*p_bays;
  float bay = clamp(floor(x), 0.0, p_bays-1.0);
  float dx = x-bay-0.5;
  float y = uv.y*1.25;
  float course = (y+0.91)/0.26;
  float row = floor(course);
  vec2 grid = vec2(1.55*x+0.5*mod(row,2.0), course);
  vec2 tile = fract(grid);
  float joint = min(min(tile.x,1.0-tile.x)*1.9,min(tile.y,1.0-tile.y));
  float tone = hash21(floor(grid)+p_grain);
  float edge = abs(x-0.5*p_bays)-0.5*p_bays-0.04-0.10*mod(row,2.0);
  float wall = max(edge, abs(y)-0.91);
  float bevel = 1.0-smoothstep(0.04,0.12,joint);
  vec3 stone = c0*(0.56+0.28*tone);
  stone *= 1.0+bevel*(tile.y-0.51);
  stone *= 0.36+0.64*smoothstep(0.018,0.058,joint);
  vec2 arch = vec2(abs(dx),max(0.0,(y-0.16)*0.68));
  float d = max(length(arch)-p_opening, (-0.53-y)*0.68);
  float angle = atan(arch.x,arch.y+0.0001);
  float cut = y>0.16 ? abs(fract(3.5*angle/1.5708)-0.5) : abs(fract((0.16-y)*4.35)-0.5);
  float keystone = 1.0-smoothstep(0.16,0.24,angle);
  float surround = max(d-0.097-0.032*keystone,-0.58-y);
  vec3 trim = mix(c1,c2,0.88+0.12*keystone)*(0.69+0.26*smoothstep(0.0,0.10,d));
  trim *= 0.42+0.58*smoothstep(0.015,0.065,cut);
  trim *= 1.0-0.56*stroke(surround+0.006,0.017);
  stone = mix(stone,trim,fillw(surround,0.08));
  float burn = smoothstep(0.0,0.22,p_time-0.26-p_sweep*bay/(p_bays-1.0))*p_heat;
  float back = max(length(vec2(dx-0.022,max((y-0.115)*0.68,0.0)))-p_opening+0.068,(-0.4-y)*0.68);
  float lightFalloff = max(0.0,1.0-length(vec2(dx*2.2,(y+0.25)*0.92)));
  vec3 well = c0*(0.085+0.08*lightFalloff)+mix(c1,c2,0.33*lightFalloff)*burn*lightFalloff*0.71;
  vec3 reveal = mix(c0,c1,0.23)*(0.24-0.12*sign(dx)+0.2*step(y,-0.39));
  reveal += c1*lightFalloff*burn*(0.48+0.4*step(y,-0.39));
  stone = mix(stone,mix(reveal,well,fillw(back,0.1)),fillw(d,0.13));
  float sill = max(abs(dx)-p_opening-0.11,abs(y+0.568)-0.068);
  vec3 lip = mix(c0,c2,0.24+0.53*step(-0.547,y))*(0.46+0.54*step(-0.547,y));
  stone = mix(stone,lip+c1*burn*lightFalloff*0.36,fillw(sill,0.09));
  return vec4(inked(stone,wall),fillw(wall,0.12));
}`,
});

export const alcoveFlame = defineShape({
  name: 'alcove-flame',
  about: 'A forked tongue of fire curling around a bright, anchored heart.',
  params: { phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float h = clamp((uv.y+0.9)/1.8,0.0,1.0);
  float x = uv.x + h*(0.19*sin(7.5*h+p_phase)+0.12*sin(12.0*h-p_phase));
  float foot = sqrt(max(0.0,1.0-pow(max(0.0,1.0-h*3.6),2.0)));
  float d = max(abs(x)-0.72*foot*(1.0-h)*(1.0+0.22*sin(10.0*h+p_phase)),abs(uv.y)-0.9);
  float fork = length(vec2((uv.x+0.36+0.15*sin(4.0*h+p_phase))*2.7,(uv.y+0.32)*1.18))-0.57;
  d = min(d,fork);
  float heart = length(vec2((x-0.05)*1.32,uv.y+0.57))-0.305;
  vec3 fire = mix(c2,c1,1.0-smoothstep(-0.24,0.02,d));
  return vec4(mix(fire,c0,fillw(heart,0.22)),fillw(d,0.29));
}`,
});

export const alcoveSpill = defineShape({
  name: 'alcove-spill',
  about: 'Light pooling on the stone shelf under a newly lit fire.',
  params: { reach: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float d = length(uv)/p_reach;
  vec3 light = mix(c0,c1,smoothstep(0.0,0.9,d));
  return vec4(light, mix(fillw(d-0.7,0.23),halo(d,0.75),EDGE));
}`,
});
