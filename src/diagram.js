// Use the same directional shadow map and lamp positions as Shaded.
// Distances to lamps are in metres. Marks are sized in CSS pixels.
export function diagramShader(uniforms){
 return shader=>{
  Object.assign(shader.uniforms,uniforms)
  shader.fragmentShader=shader.fragmentShader
   .replace('#include <shadowmap_pars_fragment>',`
    #include <shadowmap_pars_fragment>
    #include <shadowmask_pars_fragment>
    uniform vec3 diagramInk;
    uniform float pixelRatioDiagram;
    uniform bool diagramMode;
   `)
   .replace('#include <color_fragment>',`
    #if !defined(USE_MAP) || defined(STREET)
     #include <color_fragment>
    #endif
   `)
   .replace('#include <opaque_fragment>',`
    if(diagramMode){
     float exposed=0.0;
     #if NUM_DIR_LIGHTS > 0
      exposed=step(0.001,dot(normal,directionalLights[0].direction))*step(0.5,getShadowMask());
     #endif

     // Contours mark three levels of the strongest nearby lamp.
     float field=0.0;
     #if NUM_POINT_LIGHTS > 0
      for(int j=0;j<NUM_POINT_LIGHTS;++j){
       vec3 delta=pointLights[j].position-geometryPosition;
       float strength=pointLights[j].color.r;
       field=max(field,strength*step(0.0,dot(normal,delta))/(0.04+dot(delta,delta)));
      }
     #endif
     float level=log2(max(field,0.001)/0.6);
     float edge=min(abs(level),min(abs(level-1.0),abs(level-2.0)));
     float width=clamp(fwidth(level),0.0001,0.45);
     float contour=1.0-smoothstep(0.15,0.95,edge/width);

     float pitch=round(3.5*pixelRatioDiagram);
     vec2 cell=mod(gl_FragCoord.xy,pitch)-pitch*0.5;
     float radius=0.56*pixelRatioDiagram;
     float mark=1.0-smoothstep(radius-0.5,radius+0.5,length(cell));
     float shade=(1.0-exposed)*(1.0-step(0.6,field));
     float coverage=max(mark*shade,contour);
     #if defined(USE_MAP) && defined(USE_COLOR) && !defined(STREET)
      coverage=max(coverage,1.0-vColor.r);
     #endif
     outgoingLight=mix(diffuse,diagramInk,coverage);
    }
    #include <opaque_fragment>
   `)
 }
}
