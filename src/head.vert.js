// Use the very same shader from a file:// page and the offline bundle.
const headVertex = String.raw`#version 300 es
precision highp float;
// QX small-angle projection, authored for this pose. All stage units are master pixels.
layout(location=0) in vec2 grid;
uniform vec4 view,rect,pose,dynamics,mood,lip;
uniform vec4 sway; // long locks, fringe, whale tail, fountain
uniform int part;
out vec2 uv,rest;
float gauss(vec2 v){return exp(-dot(v,v));}
vec2 arc(vec2 v,float r){ float c=cos(r),s=sin(r);return mat2(c,s,-s,c)*v-v; }
float relief(vec2 p){
 vec2 q=(p-vec2(1022.,526.))/vec2(347.,398.);
 return -18.+187.*exp(-dot(q,q))+61.*gauss((p-vec2(1021.,631.))/vec2(61.,76.))
       +45.*gauss((p-vec2(1056.,758.))/vec2(105.,68.));
}
vec2 project(vec2 p,float z){
 vec2 v=p-vec2(1053.,689.);
 vec3 s=sin(pose.xyz),c=cos(pose.xyz);
 float x=c.x*v.x+s.x*z,z1=c.x*z-s.x*v.x;
 float y=c.y*v.y-s.y*z1,z2=s.y*v.y+c.y*z1;
 vec2 xy=mat2(c.z,s.z,-s.z,c.z)*vec2(x,y);
 return xy*(1.+clamp((z2-z)/3800.,-.015,.015))-v;
}
void main(){
 uv=grid;rest=rect.xy+rect.zw*grid;
 vec2 p=rest;float x=p.x,y=p.y;
 float bd=1.-smoothstep(1010.,1680.,y), lean=dynamics.x, lift=dynamics.y;
 float hand=(1.-smoothstep(215.,344.,abs(x-819.)))*smoothstep(828.,958.,y)*(1.-smoothstep(1226.,1429.,y));
 float b=pose.w;
 vec2 chest=vec2(lean-1.6*b,.83*lift-7.5*b);
 vec2 body=bd*chest;
 body+=gauss((p-vec2(1032.,1020.))/vec2(416.,263.))*vec2((x-1032.)*.008*b,-2.2*b);
 body=mix(body,chest+vec2(0.,dynamics.z+1.7*b),hand);
 vec2 root=vec2(lean,lift-6.2*b);
 vec2 head=project(p,relief(p))+root;
 float jaw=gauss((p-vec2(1056.,766.))/vec2(124.,65.));
 head.y+=jaw*(lip.x*4.8+lip.w*2.);
 float cheek=gauss((p-vec2(934.,665.))/vec2(68.,65.))+gauss((p-vec2(1155.,621.))/vec2(62.,70.));
 head.x+=(x<1024.?-1.:1.)*cheek*(mood.x*4.3+lip.w*3.3);
 vec2 d=body;
 if(part==0){
   float g=smoothstep(1610.,1940.,x)*.6+.4*(1.-smoothstep(1460.,1830.,y));
   d=body+arc(p-vec2(1565.,2035.),sway.z)*g;
 }else if(part==1||part==2){
   float follow=1.-smoothstep(610.,807.,y);
   float border=x<1010.?700.-.45*max(0.,y-1380.):1476.+.26*max(0.,y-1570.);
   float loose=smoothstep(712.,1420.,y)*smoothstep(5.,155.,x<1010.?border-x:x-border);
   d=mix(body,head,follow);
   d.x+=loose*(sway.x*(part==1?1.0:.83)+sway.y*(part==1?-.45:.61));
   d.y+=loose*(part==1?-.21:.23)*sway.x;
 }else if(part==3){
   float w=1.-smoothstep(711.,827.,y);
   d=mix(body,root+project(p,26.),w);
 }else if(part!=4&&part!=13){
   d=head;
   if(part==5||part==6){
    float side=part==5?-1.:1.;
    vec2 at=part==5?vec2(718.,462.):vec2(1289.,392.);
    d+=arc(p-at,side*dynamics.w)*smoothstep(16.,185.,side*(x-at.x));
   }
   if(part==8){
    float f=smoothstep(299.,560.,y)*(1.-smoothstep(568.,682.,y))*gauss(vec2((x-1016.)/204.,0.));
    d.x+=sway.y*.075*f;
   }
   if(part==8||part==9||part==10){
    float side=smoothstep(38.,127.,abs(x-1053.));
    float fall=smoothstep(673.,808.,y);
    d=mix(d,body,fall);
    d.x+=side*smoothstep(645.,711.,y)*(1.-smoothstep(711.,792.,y))*(.37*sway.y+.066*sway.x);
   }
   if(part==12)d+=arc(p-vec2(982.,182.),sway.w)*(1.-smoothstep(76.,171.,y));
 }
 gl_Position=vec4((p+d-view.xy)*view.zw,0.,1.);
}`;
if (typeof module !== 'undefined') module.exports = headVertex;
