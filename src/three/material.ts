import { type IUniform, ShaderMaterial, type Texture } from "three";

/** Unlit bake: base + lamp in linear light, then the renderer's tone map and output transform. */
export function bakedMaterial(
  base: Texture,
  lamp: Texture,
  scale: { base: number; lamp: number },
  uLamp: IUniform<number>,
): ShaderMaterial {
  return new ShaderMaterial({
    dithering: true,
    uniforms: {
      base: { value: base },
      lampMap: { value: lamp },
      uBaseS: { value: scale.base },
      uLampS: { value: scale.lamp },
      uLamp, // shared by every atlas
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D base;
      uniform sampler2D lampMap;
      uniform float uBaseS;
      uniform float uLampS;
      uniform float uLamp;
      varying vec2 vUv;
      #include <common>
      #include <dithering_pars_fragment>
      void main() {
        vec3 c = texture2D(base, vUv).rgb * uBaseS + texture2D(lampMap, vUv).rgb * (uLampS * uLamp);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  });
}
