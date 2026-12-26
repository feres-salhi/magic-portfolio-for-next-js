import { type IUniform, type MeshBasicMaterial, ShaderMaterial, type Texture } from "three";

/** Unlit bake: base + lamp in linear light, then the renderer's tone map and output transform. */
export function bakedMaterial(
  base: Texture,
  lamp: Texture,
  scale: { base: number; lamp: number },
  uLamp: IUniform<number>,
  uDim: IUniform<number>,
): ShaderMaterial {
  return new ShaderMaterial({
    dithering: true,
    uniforms: {
      base: { value: base },
      lampMap: { value: lamp },
      uBaseS: { value: scale.base },
      uLampS: { value: scale.lamp },
      uLamp, // shared by every atlas
      uDim,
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
      uniform float uDim;
      varying vec2 vUv;
      #include <common>
      #include <dithering_pars_fragment>
      void main() {
        vec3 c = texture2D(base, vUv).rgb * uBaseS + texture2D(lampMap, vUv).rgb * (uLampS * uLamp);
        gl_FragColor = vec4(c * uDim, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  });
}

/** Lets an unlit material follow the room when it darkens for a hologram. */
export function dimmable<M extends MeshBasicMaterial>(material: M, uDim: IUniform<number>): M {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uDim = uDim;
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", "uniform float uDim;\nvoid main() {")
      // a see-through surface also has to vanish, or it would cover the hologram's background with black
      .replace("#include <opaque_fragment>", `#include <opaque_fragment>\ngl_FragColor${material.transparent ? "" : ".rgb"} *= uDim;`);
  };
  return material;
}
