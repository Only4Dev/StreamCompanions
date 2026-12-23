import { BufferGeometry, BufferAttribute, DoubleSide, DynamicDrawUsage, Mesh, OrthographicCamera,
  Scene, ShaderMaterial, Texture, WebGLRenderer } from './battle-render-r187.js'

// The local r187 subset includes the instanced draw path, but not its convenience constructors.
const capacity = 8192, size = 4096
function perInstance() {
  const attr = new BufferAttribute(new Float32Array(capacity * 4), 4).setUsage(DynamicDrawUsage)
  attr.isInstancedBufferAttribute = true
  attr.meshPerAttribute = 1
  return attr
}

export function createSpriteInstances(context, usePages = false) {
  const renderer = new WebGLRenderer({ alpha: true, antialias: false, depth: false, stencil: false })
  if (renderer.capabilities.maxTextureSize < size) {
    renderer.dispose()
    renderer.forceContextLoss()
    throw Error('Texture size unavailable')
  }
  const atlas = document.createElement('canvas')
  atlas.width = atlas.height = size
  const ink = atlas.getContext('2d')
  const texture = new Texture(atlas)
  texture.magFilter = texture.minFilter = 1003 // THREE.NearestFilter
  texture.generateMipmaps = texture.flipY = false
  const geometry = new BufferGeometry()
  geometry.isInstancedBufferGeometry = true
  const rect = perInstance(), tile = perInstance()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([
    0,0,0, 1,0,0, 0,1,0, 0,1,0, 1,0,0, 1,1,0
  ]), 3))
  geometry.setAttribute('box', rect)
  geometry.setAttribute('tile', tile)
  const material = new ShaderMaterial({
    uniforms: { atlas: { value: texture }, viewport: { value: [1920, 550] } },
    transparent: true, depthWrite: false, depthTest: false, side: DoubleSide, forceSinglePass: true,
    vertexShader: `
      attribute vec4 box, tile;
      uniform vec2 viewport;
      varying vec2 sampleUV;
      void main(){
        sampleUV=(tile.xy+position.xy*tile.zw)/4096.0;
        vec2 pixel=box.xy+position.xy*box.zw;
        gl_Position=vec4(pixel/viewport*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
      }`,
    fragmentShader: `
      uniform sampler2D atlas;
      varying vec2 sampleUV;
      void main(){
        vec4 texel=texture2D(atlas,sampleUV);
        if(texel.a==0.)discard;
        gl_FragColor=texel;
      }`
  })
  const pages=[], baked=[], pageIndex=new Map()
  const style=perInstance()
  let opacity=1,flash=0,direct=false
  function present(enabled){
    if(enabled===direct)return
    const surface=renderer.domElement
    if(enabled){
      surface.className='battle-sprite-surface'
      Object.assign(surface.style,{position:'fixed',inset:'0',width:'100vw',height:'100vh',objectFit:'contain',pointerEvents:'none',zIndex:'0'})
      context.canvas.after(surface)
    }else surface.remove()
    direct=enabled
  }
  if(usePages){
    geometry.setAttribute('paint',style)
    // WebGL2 guarantees 16 fragment samplers. Slot 0 holds the dynamic HUD.
    let uniforms='', lookup=''
    for(let i=0;i<15;i++){
      material.uniforms['page'+i]={value:texture}
      uniforms+='uniform sampler2D page'+i+';\n'
      lookup+='if(p.x<'+(i+1.5).toFixed(1)+') return texture2D(page'+i+',sampleUV);\n'
    }
    material.vertexShader='attribute vec4 paint; varying vec4 p;\n'+
      material.vertexShader.replace('gl_Position=',`
        p=paint;
        if(p.x>0.)sampleUV=(tile.xy+position.xy*tile.zw)*vec2(1./2048.,p.y);
        gl_Position=`)
    material.fragmentShader=uniforms+'varying vec4 p;\n'+material.fragmentShader
      .replace('void main(){',`vec4 readTile(){
        if(p.x<.5)return texture2D(atlas,sampleUV);
        ${lookup}
        return vec4(0.);
      }
      void main(){`)
      .replace('vec4 texel=texture2D(atlas,sampleUV);',`vec4 texel=readTile();
        texel.a*=p.z;
        if(p.w>2.5)texel.rgb=vec3(.3,.85,1.);
        else if(p.w>1.5)texel.rgb=mix(vec3(dot(texel.rgb,vec3(.213,.715,.072))),texel.rgb,.65)*1.85;
        else if(p.w>0.)texel.rgb*=1.3;`)
  }
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  const scene = new Scene(), camera = new OrthographicCamera(-1,1,1,-1,.1,10)
  scene.add(mesh)
  let images = new WeakMap()
  const colors = new Map()
  const rows=new Map()
  let top=0, dirty=false, count=0, lost=false
  renderer.domElement.addEventListener('webglcontextlost', () => { lost=true })
  function allocate(w,h) {
    const height=Math.ceil(h/8)*8
    let row=rows.get(height)
    if (!row || row.left+w>size) {
      if (top+height>size || w>size) return null
      row={left:0,top}
      rows.set(height,row)
      top+=height
    }
    const entry = [row.left,row.top]
    row.left+=w
    dirty=true
    return entry
  }
  function add(u,v,w,h,x,y,width,height,id=0) {
    if (count>=capacity) throw Error('Sprite batch capacity exceeded')
    if(usePages)style.setXYZW(count,id,id?1/pages[id-1].height:0,opacity,flash)
    rect.setXYZW(count,x,y,width,height)
    tile.setXYZW(count,u,v,w,h)
    count++
  }
  function fallback() {
    // Replay this frame from the CPU atlas on overflow or context loss.
    present(false)
    lost=true
    const uv=tile.array, dst=rect.array
    for(let i=0;i<count*4;i+=4)context.drawImage(pages[style.array[i]-1]||atlas,uv[i],uv[i+1],uv[i+2],uv[i+3],
      dst[i],dst[i+1],dst[i+2],dst[i+3])
    count=0
  }
  return {
    present,
    setPose(alpha,brightness){opacity=alpha;flash=brightness},
    get packed(){return pages.length>0 && !lost},
    preparePage(input) {
      const list=Array.isArray(input)?input:[input]
      if(!usePages||list.length>15||list.some(img=>img.width!==2048))throw Error('Unsupported atlas layout')
      if(list.length===pages.length&&list.every((img,i)=>img===pages[i]))return false
      // Different workloads use different labels and FX. Reclaim the transient
      // atlas at the page boundary, never while a batch is pending.
      if(count)throw Error('Pending sprite batch')
      if(pages.length){
        images=new WeakMap()
        colors.clear()
        rows.clear()
        top=0
        ink.clearRect(0,0,size,size)
        dirty=true
      }
      for(const t of baked)t.dispose()
      pages.length=baked.length=0
      pageIndex.clear()
      for(let i=0;i<15;i++)material.uniforms['page'+i].value=texture
      for(const image of list){
        const t=new Texture(image)
        t.magFilter=t.minFilter=1003
        t.generateMipmaps=t.flipY=false
        t.needsUpdate=true
        material.uniforms['page'+pages.length].value=t
        pageIndex.set(image,pages.push(image))
        baked.push(t)
        renderer.initTexture(t)
      }
      renderer.compile(scene,camera)
      return true
    },
    get failed() { return lost },
    drawImage(image,sx,sy,w,h,x,y,width,height) {
      if(lost || count===capacity){fallback();return context.drawImage(image,sx,sy,w,h,x,y,width,height)}
      const id=pageIndex.get(image)
      if(id)return add(sx,sy,w,h,x,y,width,height,id)
      let slots=images.get(image)
      if (!slots) images.set(image,slots=new Map())
      const key=sy*image.width+sx
      let entry=slots.get(key)
      if (!entry) {
        entry=allocate(w,h)
        if(!entry){fallback();return context.drawImage(image,sx,sy,w,h,x,y,width,height)}
        ink.drawImage(image,sx,sy,w,h,entry[0],entry[1],w,h)
        slots.set(key,entry)
      }
      add(entry[0],entry[1],w,h,x,y,width,height)
    },
    fillRect(x,y,w,h) {
      let entry=colors.get(this.fillStyle)
      if (!entry) {
        entry=lost ? null : allocate(1,1)
        if(!entry){fallback();context.fillStyle=this.fillStyle;return context.fillRect(x,y,w,h)}
        ink.fillStyle=this.fillStyle
        ink.fillRect(entry[0],entry[1],1,1)
        colors.set(this.fillStyle,entry)
      }
      if(lost || count===capacity){fallback();context.fillStyle=this.fillStyle;return context.fillRect(x,y,w,h)}
      add(entry[0],entry[1],1,1,x,y,w,h)
    },
    flush() {
      if (!count) return
      if (lost) return fallback()
      const {width,height}=context.canvas
      if (renderer.domElement.width!==width || renderer.domElement.height!==height) {
        renderer.setSize(width,height,false)
        material.uniforms.viewport.value=[width,height]
      }
      if (dirty) { texture.needsUpdate=true; dirty=false }
      for (const attr of usePages?[rect,tile,style]:[rect,tile]) {
        attr.clearUpdateRanges()
        attr.addUpdateRange(0,count*4)
        attr.needsUpdate=true
      }
      geometry.instanceCount=count
      try { renderer.render(scene,camera) } catch { return fallback() }
      if(!direct)context.drawImage(renderer.domElement,0,0)
      count=0
    },
    dispose() {
      present(false)
      for(const t of baked)t.dispose()
      geometry.dispose()
      texture.dispose()
      material.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    }
  }
}
