// Only the projection screen in the hall receives a texture overlay.
// All other pixels retain the original panorama.
import { EquirectangularAdapter } from '@photo-sphere-viewer/core'
import { Texture, TextureLoader } from 'three'

const shader = `
uniform float projecting;
uniform sampler2D slides;

vec3 projectPhoto(vec3 col,vec2 uv) {
  vec2 slideUV=(uv-vec2(.464,.424))/vec2(.066,.088);
  if(projecting>.0 && all(greaterThan(slideUV,vec2(0.))) && all(lessThan(slideUV,vec2(1.)))) {
    return texture2D(slides,vec2(slideUV.x,1.-slideUV.y)).rgb;
  }
  return col;
}`

export function projector() {
  const projecting = { value: 0 },
    slides = { value: null as Texture | null }
  const cache = new Map<string, Texture>()
  class VenueAdapter extends EquirectangularAdapter {
    override setTexture(...args: Parameters<EquirectangularAdapter['setTexture']>) {
      super.setTexture(...args)
      const [mesh, data] = args
      if (!String(data.panorama).includes('pano-main-hall')) return
      mesh.material.onBeforeCompile = (program) => {
        Object.assign(program.uniforms, { projecting, slides })
        program.fragmentShader =
          shader +
          '\n' +
          program.fragmentShader.replace(
            '#include <map_fragment>',
            '#include <map_fragment>\n diffuseColor.rgb=projectPhoto(diffuseColor.rgb,vec2(vMapUv.x,1.-vMapUv.y));',
          )
      }
      mesh.material.needsUpdate = true
    }
  }
  let generation = 0
  return {
    adapter: VenueAdapter,
    async project(path: string | null) {
      const seq = ++generation
      if (!path) {
        projecting.value = 0
        return
      }
      let photo = cache.get(path)
      if (!photo) {
        photo = await new TextureLoader().loadAsync(path)
        if (seq !== generation) {
          photo.dispose()
          return
        }
        cache.set(path, photo)
      }
      slides.value = photo
      projecting.value = 1
    },
    dispose() {
      generation++
      cache.forEach((t) => t.dispose())
    },
  }
}
