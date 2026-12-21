import { defineShape } from '../core/define.ts';

// Coordinates are in spring-line radii. Undo the local deflection before projecting
// the ribs and courses so the masonry bends with the silhouette, not behind it.
export const tremblingVault = defineShape({
  name: 'trembling-vault',
  about: 'A ribbed cupola and arched drum with a travelling flexure above the spring line.',
  params: { front: 0, lift: 0.11, span: 0.39, rise: 0.95, ribs: 9, bevel: 0.032, key: -0.32 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 pt = uv / 0.76 + vec2(0.0, 0.36);
  float x = pt.x;
  float x2 = x*x;
  float h = sqrt(max(0.0, 1.0-x2));
  float z = (x-p_front)/p_span;
  float wake = exp(-1.65*z*z);
  float rebound = exp(-2.8*(z+1.08)*(z+1.08));
  float push = p_lift*(wake-0.68*rebound);
  float y = pt.y - push*(0.32+0.68*smoothstep(-0.12, max(0.08,h*p_rise),pt.y));
  float rim = -0.105*(1.0-x2);
  float bowl = y/p_rise;
  float shell = max(length(vec2(x,max(0.0,bowl)))-1.0,rim-y);
  float t = clamp((y-rim)/(p_rise-rim),0.0,1.0);
  float crossSection = sqrt(max(0.004,1.0-t*t));
  float longitude = asin(clamp(x / crossSection,-1.0,1.0))/3.141593;
  float sector = (longitude+0.5)*p_ribs;
  float across = fract(sector);
  float rib = min(across,1.0-across)*crossSection*3.141593/p_ribs;
  float course = 4.0*asin(t)/1.570796;
  float seam = abs(fract(course+0.04)-0.5);
  float keyLight = clamp(1.0-abs(x-p_key)*0.93,0.0,1.0);
  float light = clamp(0.06+keyLight*0.56+t*0.2+0.23*(1.0-across)-0.13*fract(course),0.0,1.0);
  vec3 stone = mix(c1,c0,light) * (0.64+0.36*light);
  stone = mix(stone,c1*0.57,0.72*fillw(seam-0.035,0.07));
  stone = mix(stone,c1*0.46,fillw(rib-p_bevel*1.15,0.06));
  stone = mix(stone,c2,fillw(rib-p_bevel*0.68,0.035));
  stone = mix(stone,c2,0.82*fillw(abs(shell+0.026)-0.019,0.05));
  stone = mix(stone,c2,0.32*wake);
  // The overhanging moulding transmits less of the wave to the supporting arcade.
  float level = pt.y-rim-0.32*push;
  float drum = max(abs(x)-0.955,abs(level+0.18)-0.17);
  float ledge = max(abs(x)-1.075,abs(level+0.021)-0.065);
  float sill = max(abs(x)-1.01,abs(level+0.338)-0.036);
  float bay = fract((x+0.94)*5.0/0.94)-0.5;
  float opening = max(length(vec2(bay*0.188,max(0.0,level+0.207)))-0.052,-0.30-level);
  vec3 base = mix(c1,c0,0.21+keyLight*0.34) * (0.63+0.28*keyLight);
  base = mix(base,c2,fillw(opening-0.021,0.05));
  base = mix(base,c1*0.34,fillw(opening,0.05));
  stone = mix(stone,base,fillw(drum,0.06));
  stone = mix(stone,mix(c1,c2,0.8),fillw(sill,0.05));
  vec3 lip = mix(c1,c2,smoothstep(-0.067,0.0,level));
  stone = mix(stone,lip,fillw(ledge,0.08));
  float d = min(min(shell,ledge),min(drum,sill));
  return vec4(inked(stone,d*1.95),fillw(d,0.16));
}`,
});
