import { defineShape } from '../core/define.ts';

export const splitLedge = defineShape({
  name: 'split-ledge',
  about: 'An outcrop of fractured stone with a sloping broken edge and exposed cleavage planes.',
  params: { slope: 0.16, grain: 0.6, mute: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y + p_slope*x;
  vec2 q = vec2(x,y);
  float lip = 0.05 + 0.09*abs(x+0.24) - 0.14*abs(x-0.32);
  float noise = vnoise(q*18.0 + PLAY*6.0) - 0.5;
  float chips = (vnoise(q*32.0 + 11.0*PLAY)-0.5)*0.022 + noise*0.044;
  float crown = min(0.72-0.29*abs(x+0.28), min(1.55+1.32*x,1.32-1.14*x));
  float base = max(lip-y, max(-x-0.91+0.36*abs(y-0.25), x-0.92+0.65*abs(y-0.24)));
  float d = max(base,y-crown)+chips*p_grain;
  float brow = lip + 0.17 + 0.095*abs(x-0.25) - 0.22*abs(x+0.16);
  float ridge = max(0.12, brow) + 0.085*abs(x+0.57) + chips*p_grain;
  float a = x+0.39 - 0.42*y + chips;
  float b = x-0.24 + 0.58*y - 0.72*abs(y-0.36) + chips;
  float c = y-0.42+0.39*x-0.25*abs(x-0.1)+chips;
  vec3 face = mix(c1,c0,0.23+0.36*step(0.0,a));
  face = mix(face,c2,0.36*step(0.0,b));
  face *= 0.47+0.21*step(0.0,c)+0.22*step(0.0,min(c,-a));
  vec3 wall = mix(c1,c2,0.18+0.52*step(0.0,a)*step(b,0.0)) * (0.24+0.13*step(0.0,x));
  vec3 rock = mix(wall,face,step(ridge,y));
  float crack = min(abs(a), min(abs(b),max(abs(c),x-0.16)));
  rock *= 0.56 + 0.44*smoothstep(0.002,0.012,crack);
  rock += c0 * (0.22*step(ridge,y)*step(y,ridge+0.018) + 0.23*step(crown-0.025,y));
  rock *= 1.0 + p_grain * (noise*0.46 + 0.28*(vnoise(q*84.0)-0.5));
  float stoneValue = (rock.r + 2.0*rock.g + rock.b)*0.25;
  rock = mix(rock,vec3(stoneValue),p_mute);
  return vec4(inked(rock,d),fillw(d,0.14));
}`,
});

export const mirrorPearl = defineShape({
  name: 'mirror-pearl',
  about: 'Liquid metal with a curved reflected horizon, a travelling softbox reflection and a drawn-out neck.',
  params: { neck: 0, turn: 0, silver: 0.8, polish: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.x *= 1.0 + p_neck * smoothstep(-0.3,0.91,uv.y) * 1.65;
  q.y += p_neck*0.16*(1.0-uv.y*uv.y);
  float r = length(q);
  float d = r-0.86;
  float z = sqrt(max(0.0, 1.0 - 1.35*r*r));
  float h = q.y + 0.18*q.x + 0.37*q.x*q.x + 0.11*p_turn;
  vec3 low = mix(c1,c0,0.27)*0.22;
  vec3 sky = mix(c0,c2,0.38 + 0.44*z);
  vec3 col = mix(low,sky,smoothstep(0.025,0.075,h));
  col = mix(col,c0,0.74*smoothstep(0.09,0.48,-h));
  col = mix(col,c2,0.8*smoothstep(0.49,0.73,-h+q.x*0.18));
  float strip = abs(h-0.13-0.06*p_turn);
  float window = length((q-vec2(-0.29+0.16*p_turn,0.41))*vec2(0.8,1.42));
  float shine = max(1.0-smoothstep(0.02,0.09*p_polish,strip),1.0-smoothstep(0.13*p_polish,0.23*p_polish,window));
  col = mix(col,2.1*c2,shine);
  col += c2*0.55*(1.0-smoothstep(0.07,0.17,window));
  col = mix(col,c2,0.64*smoothstep(0.69,0.81,r));
  col *= 1.0-0.83*smoothstep(0.8,0.865,r);
  float reflected = (col.r + 2.0*col.g + col.b)*0.25;
  col = mix(col,vec3(reflected),p_silver);
  return vec4(inked(col,d),fillw(d,0.24));
}`,
});
