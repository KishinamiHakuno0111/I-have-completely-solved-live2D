#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D sheet,original,details;
uniform vec4 eye,mood,lip;
uniform highp int part;
in vec2 uv,rest;
out vec4 color;
vec2 dx,dy;
float fade(float x,float a,float b,float f){
 return smoothstep(a-f,a,x)*(1.-smoothstep(b,b+f,x));
}
vec3 source(vec2 p){
 vec2 dim=vec2(512.,400.);
 return textureGrad(original,(p-vec2(800.,450.))/dim,dx/dim,dy/dim).rgb;
}
vec3 alt(vec2 p){
 vec2 dim=vec2(512.,400.);
 return textureGrad(details,(p-vec2(800.,450.))/dim,dx/dim,dy/dim).rgb;
}
vec3 lids(vec2 p,vec3 base){
 bool l=p.x<1018.;
 vec2 c=l?vec2(911.,598.):vec2(1137.,554.);
 vec2 a=p-c;
 float slope=l?-.226:-.135;
 float u=a.x/(l?66.:68.);
 float h=a.y-a.x*slope;
 float blink=clamp((l?eye.x:eye.y)+mood.y*(l?.25:.16),0.,1.);
 float rimX=l?max(p.x-930.,0.):max(1108.-p.x,0.);
 float lineStart=(l?543.:494.)+.013*rimX*rimX;
 float zone=smoothstep(lineStart-7.,lineStart+1.,p.y)*(1.-smoothstep(42.,53.,h))*fade(u,-.97,.97,.11);
 // Keep the eyebrow-to-bang contact shadows and feather the upper skin margin.
 float upperSkin=smoothstep(lineStart-4.,lineStart+18.,p.y);
 float ink=1.-smoothstep(.36,.72,base.g);
 zone*=max(ink,upperSkin);
 // Original lash rim in the eye's tilted local frame.
 float top=(l?-40.:-43.)+u*u*(l?41.:36.)+(l?6.:-2.)*u;
 float low=(l?34.:31.)-u*u*14.;
 float press=smoothstep(0.,1.,blink);
 float rim=mix(top,7.+u*u*13.,press);
 float lo=mix(low,8.+u*u*13.,press);
 vec2 ir=l?vec2(933.,599.):vec2(1128.,552.);
 float g=length((p-ir)/vec2(41.,38.));
 float track=(1.-smoothstep(.64,1.28,g))*fade(h,top+19.,low-6.,12.)*(1.-press);
 vec3 pupil=source(p-eye.zw*track);
 // Motion from upper lash down across the iris, with no rectangular swap.
 float push=rim-top;
 vec2 q=p-vec2(0.,push);
 float lidmix=1.-smoothstep(rim+10.,rim+22.,h);
 vec3 lid=source(q);
 vec2 target;
 if(l)target=vec2(901.+a.x*1.035,607.+h+a.x*(-.245));
 else target=vec2(1162.+a.x*1.12,557.+h+a.x*(-.13));
 vec3 shut=alt(target);
 // Restore the local complexion rather than letting the pale API patch tint the cheek.
 float edge=smoothstep(20.,49.,h);
 shut=mix(shut,shut*vec3(1.0,.977,.974),edge);
 vec3 clearSkin=alt(vec2(clamp(target.x,l?862.:1080.,l?956.:1207.),(l?562.:507.)+h*.08));
 float cover=smoothstep(.0,.12,press)*(1.-smoothstep(rim-10.,rim-1.,h));
 vec3 b=mix(pupil,lid,lidmix);
 b=mix(b,clearSkin,cover);
 b=mix(b,shut,smoothstep(.46,.69,press)*smoothstep(lo-1.,lo+8.,h));
 b=mix(b,shut,smoothstep(.47,.70,press));
 float change=max(smoothstep(0.,.15,blink),smoothstep(0.,1.,length(eye.zw))*track);
 return mix(base,b,zone*change);
}
vec3 mouth(vec2 p,vec3 base){
 float jaw=clamp(lip.x,.0,1.),rounding=lip.y,spread=lip.z;
 float width=75.*(1.+.10*spread-.14*rounding);
 float t=(p.x-(1084.-width))/width;
 float k=clamp(t,0.,1.),bell=4.*k*(1.-k);
 float v=700.-14.*k+12.*bell;
 float h=p.y-v;
 float amount=smoothstep(0.,.16,jaw);
 // Map the original smile to a registered oral cavity. Its right corner is anchored at the grain.
 float ox=1002.+91.5*t;
 float line=706.-20.*k-7.2*bell;
 float upper=-jaw*bell*10.;
 float height=jaw*(40.+6.*rounding)*bell;
 float bot=upper+height;
 float sx=clamp((h-upper)/max(.7,height),0.,1.);
 float oy=line+min(h-upper,0.)+sx*52.*bell+max(h-bot,0.);
 vec3 fill=alt(vec2(ox,oy));
 float mask=fade(t,-.025,1.015,.065)*fade(h,upper-2.,bot+4.,6.);
 vec3 clean=vec3(.999,.889,.839);
 float oldLine=fade(p.x,1008.,1084.,3.)*fade(p.y-(700.-14.*clamp((p.x-1009.)/75.,0.,1.)+12.*4.*clamp((p.x-1009.)/75.,0.,1.)*(1.-clamp((p.x-1009.)/75.,0.,1.))),-2.,4.,3.);
 base=mix(base,clean,oldLine*amount);
 return mix(base,fill,amount*mask);
}
void main(){
 dx=dFdx(rest);dy=dFdy(rest);
 vec4 a=texture(sheet,uv);
 if(part==7&&a.a>.5){
  vec2 p=rest;vec3 rgb=a.rgb/a.a;
  if(p.y>480.&&p.y<666.)rgb=lids(p,rgb);
  if(p.y>659.&&p.y<760.&&p.x>975.&&p.x<1100.&&lip.x>.001)rgb=mouth(p,rgb);
  float blush=length((p-vec2(932.,661.))/vec2(67.,36.));
  blush=min(blush,length((p-vec2(1151.,620.))/vec2(64.,34.)));
  rgb=mix(rgb,vec3(1.,.45,.40),(.17*mood.x+.22*mood.z+.09*mood.y)*(1.-smoothstep(.08,1.2,blush)));
  a.rgb=rgb*a.a;
 }
 color=a;
}
