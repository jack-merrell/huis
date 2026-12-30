import * as T from 'three'

// Shared by all surface batches. Lighting changes ink coverage, never hue.
export function createTonal(){
 const uniforms={
  sheet:{value:new T.Color()},pigment:{value:new T.Color()},
  depthInk:{value:.55},toneContrast:{value:1},shade:{value:.35},
  stepsInk:{value:0},prints:{value:true},lampFill:{value:false}
 }
 function update(paper,ink,settings){
  uniforms.sheet.value.copy(paper)
  uniforms.pigment.value.copy(ink)
  for(const [key,value] of Object.entries(settings))uniforms[key].value=value
 }
 function compile(shader){
  Object.assign(shader.uniforms,uniforms)
  shader.fragmentShader=shader.fragmentShader
   .replace('#include <shadowmap_pars_fragment>',`
    #include <shadowmap_pars_fragment>
    #include <shadowmask_pars_fragment>
    uniform vec3 sheet,pigment;
    uniform float depthInk,toneContrast,shade,stepsInk;
    uniform bool prints,lampFill;
   `)
   .replace(/#include <lights_lambert_fragment>[\s\S]*?#include <opaque_fragment>/,`
    vec3 n=inverseTransformDirection(normal,viewMatrix);
    float tone=.38-.16*n.y;
    #if NUM_DIR_LIGHTS > 0
     float facing=dot(normal,directionalLights[0].direction);
     tone-=.16*facing;
     tone+=shade*(1.-getShadowMask())*smoothstep(0.,.32,facing);
    #endif
    #if NUM_POINT_LIGHTS > 0
     if(lampFill){
      float glow=0.;
      for(int i=0;i<NUM_POINT_LIGHTS;i++){
       IncidentLight light;
       getPointLightInfo(pointLights[i],-vViewPosition,light);
       glow+=dot(light.color,vec3(.2126,.7152,.0722))*max(0.,dot(normal,light.direction));
      }
      tone*=1./(1.+.65*glow);
     }
    #endif
    #ifdef USE_MAP
     if(prints && all(lessThanEqual(abs(vMapUv-.5),vec2(.5)))){
      float density=1.-sqrt(dot(diffuseColor.rgb,vec3(.2126,.7152,.0722)));
      tone=mix(tone,.94,density);
     }
    #endif
    tone=clamp((tone-.32)*toneContrast+.32,0.,1.);
    if(stepsInk==3.){
     // Separate opposing wall normals even without linework.
     tone=.07+.30*step(.32,tone)+.34*step(.51,tone);
    }else if(stepsInk>1.){
     float bands=stepsInk-1.;
     tone=.07+.85*floor(clamp((tone-.07)/.85,0.,1.)*bands+.5)/bands;
    }
    tone=clamp(tone*depthInk/.55,0.,1.);
    vec3 colour=mix(sqrt(sheet),sqrt(pigment),tone);
    vec3 outgoingLight=colour*colour;
    #include <opaque_fragment>
   `)
 }
 function material(lit){
  const mat=new T.MeshLambertMaterial({
   side:T.DoubleSide,clippingPlanes:lit.clippingPlanes,shadowSide:T.DoubleSide,
   polygonOffset:true,polygonOffsetFactor:lit.polygonOffsetFactor,polygonOffsetUnits:lit.polygonOffsetUnits,
   map:lit.defines?.PRINT?lit.map:null,alphaMap:lit.alphaMap,alphaTest:lit.alphaTest
  })
  mat.onBeforeCompile=compile
  return mat
 }
 return {material,update}
}
