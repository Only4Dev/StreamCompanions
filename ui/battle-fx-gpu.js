import {
  BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Easing, Mesh,
  OrthographicCamera, Scene, ShaderMaterial, TextureLoader, Vector2, WebGLRenderer
} from './battle-render-r187.js'

const atlas = '/battle-vfx-atlas.webp'
const verticesPerQuad = 6
const corners = [[-1, -1], [1, -1], [-1, 1], [-1, 1], [1, -1], [1, 1]]
const maxParticles = 360
const maxVolumes = 80

function createVolumes(viewport) {
  const columns = 28, rows = 10
  const geometry = new BufferGeometry()
  // The bundled Three renderer supports instancing even though it exports only BufferGeometry.
  geometry.isInstancedBufferGeometry = true
  geometry.instanceCount = 0
  const points = [], uvs = [], triangles = []
  for (let row = 0; row <= rows; row++) for (let column = 0; column <= columns; column++) {
    const u = column / columns, v = row / rows
    points.push(u - .5, v - .5, 0)
    uvs.push(u, v)
    if (row < rows && column < columns) {
      const a = row * (columns + 1) + column, b = a + columns + 1
      triangles.push(a, a + 1, b, b, a + 1, b + 1)
    }
  }
  geometry.setIndex(triangles)
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(points), 3))
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
  const attributes = Object.fromEntries(['placement', 'details', 'energy'].map(name => {
    const attribute = new BufferAttribute(new Float32Array(maxVolumes * 4), 4).setUsage(DynamicDrawUsage)
    attribute.isInstancedBufferAttribute = true
    attribute.meshPerAttribute = 1
    return [name, attribute]
  }))
  for (const [name, attribute] of Object.entries(attributes)) geometry.setAttribute(name, attribute)
  const material = new ShaderMaterial({
    uniforms: { viewport }, transparent: true, side: DoubleSide, depthTest: false, depthWrite: false,
    vertexShader: `
      uniform vec2 viewport;
      attribute vec4 placement, details, energy;
      varying vec2 surface;
      varying vec4 ink;
      varying vec3 normal3;
      varying float form, phase;
      void main() {
        const float PI = 3.14159265;
        surface = uv;
        ink = energy;
        form = details.x;
        phase = details.y;
        float u = uv.x * 2. * PI;
        float v = uv.y * 2. * PI;
        vec3 p;
        if (form < .5 || (form >= 1.5 && form < 2.5)) {
          float tube = form < .5 ? .10 : .19;
          float radius = .82 + cos(v) * tube;
          p = vec3(cos(u) * radius, sin(v) * tube, sin(u) * radius);
          normal3 = vec3(cos(u) * cos(v), sin(v), sin(u) * cos(v));
          if (form > 1.5) { p = p.xzy; normal3 = normal3.xzy; }
        } else if (form > 4.5) {
          vec2 rounded = normalize(vec2(cos(u),sin(u)));
          vec2 block = .74 * rounded / max(abs(rounded.x), abs(rounded.y));
          p = vec3(block.x, uv.y * 2. - 1., block.y * .65);
          normal3 = vec3(rounded.x, .15, rounded.y);
        } else if (form < 1.5 || form > 3.5) {
          float latitude = uv.y * PI;
          normal3 = vec3(cos(u) * sin(latitude), cos(latitude), sin(u) * sin(latitude));
          p = normal3;
          if (form > 3.5) p.x *= 1. + .1 * sin(v + phase * 5.);
        } else {
          float angle = (uv.x - .5) * 2.9;
          float taper = max(.08, sin(uv.x * PI));
          float radius = .84 + (uv.y - .5) * taper * .64;
          p = vec3(sin(angle) * radius, cos(angle) * radius - .49, (uv.y - .5) * .64);
          normal3 = normalize(vec3(sin(angle) * .46, cos(angle) * .46, 1.));
        }
        float angle = details.z;
        mat2 rotation = mat2(cos(angle), sin(angle), -sin(angle), cos(angle));
        p.xy = rotation * p.xy;
        normal3.xy = rotation * normal3.xy;
        p.x *= details.w;
        normal3.x *= details.w;
        float perspective = 1. / (1. + p.z * .20);
        vec2 point = placement.xy + vec2(p.x * placement.z, -(p.y + p.z * .23) * placement.w) * perspective;
        gl_Position = vec4(point.x / viewport.x * 2. - 1., 1. - point.y / viewport.y * 2., 0., 1.);
      }`,
    fragmentShader: `
      varying vec2 surface;
      varying vec4 ink;
      varying vec3 normal3;
      varying float form, phase;
      void main() {
        vec3 normal = normalize(normal3);
        float rim = pow(1. - abs(normal.z), 2.25);
        float light = max(0., dot(normal, normalize(vec3(-.52,.74,.63))));
        float bands = pow(.5 + .5 * cos(surface.x * 38. - surface.y * 18. - phase * 8.), 5.);
        float sparks = pow(.5 + .5 * sin(surface.x * 95. + surface.y * 31. - phase * 5.), 12.);
        float seam = .65 + .35 * cos(surface.x * 6.283 - phase * 3.);
        float intensity = form < .5 ? (.40 + bands * .57 + light * .15) * seam :
          form < 1.5 ? rim * .52 + bands * .14 + .04 :
          form < 2.5 ? .26 + .42 * light + .27 * bands :
          form < 3.5 ? sin(surface.x * 3.14159) * (.63 + .35 * bands) :
          form < 4.5 ? rim * .35 + light * .40 + sparks * .35 :
          .32 + light * .48 + .32 * pow(abs(cos(surface.y * 15.7)), 14.);
        float emission = min(1., rim * .25 + bands * .55 + sparks * .23 + light * .22);
        float minimum = min(ink.r, min(ink.g, ink.b));
        vec3 chroma = clamp((ink.rgb - minimum * .47) * 1.65, 0., 1.);
        vec3 luminous = mix(chroma * (.60 + light * .39), vec3(1., .99, .97), pow(emission, 3.));
        gl_FragColor = vec4(luminous, clamp(ink.a * intensity, 0., .94));
      }`
  })
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 1
  return {
    mesh,
    update(items) {
      const count = Math.min(items.length, maxVolumes)
      mesh.visible = count > 0
      geometry.instanceCount = count
      if (!count) return
      for (let i = 0; i < count; i++) {
        const { x, y, radius, height, shape, phase, rotation, direction, rgb, opacity } = items[i]
        attributes.placement.setXYZW(i, x, y, radius, height)
        attributes.details.setXYZW(i, shape, phase, rotation, direction)
        attributes.energy.setXYZW(i, ...rgb, opacity)
      }
      for (const attribute of Object.values(attributes)) {
        attribute.clearUpdateRanges()
        attribute.addUpdateRange(0, count * 4)
        attribute.needsUpdate = true
      }
    },
    dispose() { geometry.dispose(); material.dispose() }
  }
}

function createWave(viewport) {
  const vertices = []
  for (let x = 0; x < 40; x++) for (let y = 0; y < 8; y++) {
    for (const [u, v] of corners) vertices.push((x + (u + 1) / 2) / 40, (y + (v + 1) / 2) / 8, 0)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(vertices), 3))
  const uniforms = { viewport, progress: { value: 0 }, clock: { value: 0 }, floorY: { value: 0 }, pulse: { value: 0 } }
  const material = new ShaderMaterial({
    uniforms, transparent: true, side: DoubleSide, depthTest: false, depthWrite: false,
    vertexShader: `
      uniform vec2 viewport;
      uniform float progress,clock,floorY,pulse;
      varying vec2 local;
      void main(){
        local=position.xy;
        float u=local.x,v=local.y;
        float curl=sin(v*3.14159);
        float z=2.95-progress*2.26+curl*.29;
        float p=1./z;
        float surface=floorY-80.+progress*140.;
        float h=min(floorY*.66,145.*p+pulse*17.);
        float crest=.67+.19*sin(u*11.+clock*3.)+.14*sin(u*23.-progress*6.);
        float x=viewport.x*u+sin(u*17.)*16.*p+curl*sin(u*35.+clock*11.)*12.*p;
        float y=surface-h*crest*v+curl*8.*sin(u*27.+clock*10.);
        gl_Position=vec4(x/viewport.x*2.-1.,1.-y/viewport.y*2.,0.,1.);
      }
    `,
    fragmentShader: `
      uniform float progress,clock;
      varying vec2 local;
      void main(){
        float v=local.y;
        float streak=pow(.5+.5*sin(local.x*290.+sin(v*12.+clock*9.)*3.+v*7.),7.);
        float scallop=sin(local.x*137.+clock*11.)*.035+sin(local.x*53.-clock*7.)*.027;
        float foam=smoothstep(.88+scallop,.99+scallop,v);
        vec3 water=mix(vec3(.045,.29,.77),vec3(.16,.8,1.),v);
        water=mix(water,vec3(.89,1.,1.),max(foam,streak*.36*v));
        gl_FragColor=vec4(water,(.13+.32*foam+.15*streak)*(1.-pow(progress,4.))*smoothstep(.04,.28,v));
      }
    `
  })
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = -1
  return { geometry, material, mesh, uniforms }
}

export function createParticleSurface(anchor) {
  const canvas = document.createElement('canvas')
  canvas.className = 'battle-particle-surface'
  canvas.setAttribute('aria-hidden', 'true')
  Object.assign(canvas.style, { position: 'fixed', margin: '0', padding: '0', border: '0', pointerEvents: 'none', zIndex: '1' })
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'low-power' })
  const scene = new Scene()
  const camera = new OrthographicCamera(-1, 1, 1, -1, .1, 10)
  const geometry = new BufferGeometry()
  const attributes = {
    position: new BufferAttribute(new Float32Array(maxParticles * verticesPerQuad * 3), 3),
    uv: new BufferAttribute(new Float32Array(maxParticles * verticesPerQuad * 2), 2),
    tint: new BufferAttribute(new Float32Array(maxParticles * verticesPerQuad * 4), 4),
    tile: new BufferAttribute(new Float32Array(maxParticles * verticesPerQuad), 1)
  }
  for (const [name, attribute] of Object.entries(attributes)) geometry.setAttribute(name, attribute.setUsage(DynamicDrawUsage))
  const uniforms = {
    viewport: { value: new Vector2() }, textureAtlas: { value: null }, atlasReady: { value: false },
    elementsAtlas: { value: null }, elementsReady: { value: false },
    signaturesAtlas: { value: null }, signaturesReady: { value: false }, clock: { value: 0 }
  }
  const material = new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, depthTest: false, side: DoubleSide,
    vertexShader: `
      uniform vec2 viewport;
      attribute vec4 tint;
      attribute float tile;
      varying vec4 vTint;
      varying vec2 vUv;
      varying float vTile;
      void main(){
        vTint=tint;vUv=uv;vTile=tile;
        gl_Position=vec4(position.x/viewport.x*2.-1.,1.-position.y/viewport.y*2.,0.,1.);
      }
    `,
    fragmentShader: `
      uniform sampler2D textureAtlas;
      uniform bool atlasReady;
      uniform sampler2D elementsAtlas;
      uniform bool elementsReady;
      uniform sampler2D signaturesAtlas;
      uniform bool signaturesReady;
      uniform float clock;
      varying vec4 vTint;
      varying vec2 vUv;
      varying float vTile;
      void main(){
        vec2 p=vUv*2.-1.;
        float r=length(p);
        float glow=exp(-r*r*5.5)*(1.-smoothstep(.70,1.,r));
        float sharp=pow(max(0.,1.-abs(p.x)*abs(p.y)*18.-r*.55),6.);
        float core=vTile==2.?glow:sharp;
        if(vTile>=20. && signaturesReady){
          float index=vTile-20.;
          vec2 cell=vec2(mod(index,4.),3.-floor(index/4.));
          vec4 art=texture2D(signaturesAtlas,(cell+mix(vec2(.024),vec2(.976),vUv))*.25);
          gl_FragColor=vec4(mix(art.rgb,vTint.rgb,.14),min(1.,art.a*vTint.a*1.2));
          return;
        }
        if(vTile>=4. && vTile<20. && elementsReady){
          float index=vTile-4.;
          vec2 cell=vec2(mod(index,4.),3.-floor(index/4.));
          vec2 sampleUV=vUv;
          if(vTile==6.) sampleUV.x+=sin(vUv.y*17.-clock*13.)*.045;
          vec4 art=texture2D(elementsAtlas,(cell+mix(vec2(.015),vec2(.985),clamp(sampleUV,0.,1.)))*.25);
          core=max(core*.16,art.a*max(art.r,max(art.g,art.b)));
        } else if(vTile<4. && atlasReady){
          vec2 cell=vec2(mod(vTile,2.),1.-floor(vTile/2.));
          vec4 art=texture2D(textureAtlas,(cell+vUv)*.5);
          core=max(core*.30,art.a*max(art.r,max(art.g,art.b)));
        }
        vec3 color=mix(vTint.rgb,vec3(1.,.99,.95),min(.9,core*.83));
        gl_FragColor=vec4(color, min(1.,(core*.94+glow*.30)*vTint.a));
      }
    `
  })
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  scene.add(mesh)
  const wave = createWave(uniforms.viewport)
  scene.add(wave.mesh)
  const volumes = createVolumes(uniforms.viewport)
  scene.add(volumes.mesh)
  const texture = new TextureLoader().load(atlas, loaded => {
    uniforms.textureAtlas.value = loaded
    uniforms.atlasReady.value = true
  }, undefined, () => {})
  const elements = new TextureLoader().load('/battle-elements.webp', loaded => {
    uniforms.elementsAtlas.value = loaded
    uniforms.elementsReady.value = true
  }, undefined, () => {})
  const signatures = new TextureLoader().load('/battle-signatures.webp', loaded => {
    uniforms.signaturesAtlas.value = loaded
    uniforms.signaturesReady.value = true
  }, undefined, () => {})
  let width = 0, height = 0, lost = false
  let placement = ''
  const contain = getComputedStyle(anchor).objectFit === 'contain'
  canvas.hidden = true
  anchor.after(canvas)
  canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); lost = true })
  canvas.addEventListener('webglcontextrestored', () => { lost = false })

  return {
    ease: Easing.Cubic.Out,
    get available() { return !lost },
    hide() { canvas.hidden = true },
    draw(particles, frameWidth, frameHeight, water, volumesInFrame, clock) {
      if (lost) { canvas.hidden = true; return false }
      const count = Math.min(maxParticles, particles.length)
      if (!count && !water && !volumesInFrame.length) return true
      const rect = anchor.getBoundingClientRect()
      let placedWidth = rect.width, placedHeight = rect.height, left = rect.left, top = rect.top
      if (contain) {
        const scale = Math.min(rect.width / frameWidth, rect.height / frameHeight)
        placedWidth = frameWidth * scale
        placedHeight = frameHeight * scale
        left += (rect.width - placedWidth) / 2
        top += (rect.height - placedHeight) / 2
      }
      if(anchor.dataset?.replaySurface){
        canvas.style.position='absolute'
        left-=rect.left
        top-=rect.top
      }
      const nextPlacement = [left, top, placedWidth, placedHeight].join(':')
      if (placement !== nextPlacement) {
        Object.assign(canvas.style, { left: left + 'px', top: top + 'px', width: placedWidth + 'px', height: placedHeight + 'px' })
        placement = nextPlacement
      }
      canvas.hidden = false
      uniforms.clock.value = clock ?? performance.now() / 1000
      wave.mesh.visible = Boolean(water)
      if (water) {
        wave.uniforms.progress.value = water.t
        wave.uniforms.floorY.value = water.floor
        wave.uniforms.clock.value = water.time
        wave.uniforms.pulse.value = water.pulse
      }
      if (frameWidth !== width || frameHeight !== height) {
        const scale = Math.min(1, (anchor.dataset?.replaySurface ? 800 : 1280) / frameWidth, 740 / frameHeight)
        renderer.setSize(Math.round(frameWidth * scale), Math.round(frameHeight * scale), false)
        uniforms.viewport.value.set(frameWidth, frameHeight)
        width = frameWidth
        height = frameHeight
      }
      let cursor = 0
      for (let i = 0; i < count; i++) {
        const { x, y, radius, rotation, rgb, opacity, cell } = particles[i]
        const c = Math.cos(rotation), s = Math.sin(rotation)
        for (const [u, v] of corners) {
          attributes.position.setXYZ(cursor, x + (u * c - v * s) * radius, y + (u * s + v * c) * radius, 0)
          attributes.uv.setXY(cursor, (u + 1) * .5, (1 - v) * .5)
          attributes.tint.setXYZW(cursor, ...rgb, opacity)
          attributes.tile.setX(cursor, cell)
          cursor++
        }
      }
      for (const attribute of Object.values(attributes)) {
        attribute.clearUpdateRanges()
        attribute.addUpdateRange(0, cursor * attribute.itemSize)
        attribute.needsUpdate = true
      }
      geometry.setDrawRange(0, cursor)
      volumes.update(volumesInFrame)
      renderer.render(scene, camera)
      return true
    },
    dispose() {
      texture.dispose()
      elements.dispose()
      signatures.dispose()
      material.dispose()
      geometry.dispose()
      wave.material.dispose()
      wave.geometry.dispose()
      volumes.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    }
  }
}
