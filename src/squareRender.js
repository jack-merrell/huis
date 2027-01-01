import {Matrix4,Vector2} from 'three'

const side=8192,tile=2048,pad=128,extent=tile+2*pad,ratio=4
const stride=1+side*3
const crcTable=Uint32Array.from({length:256},(_,n)=>{
 for(let i=0;i<8;i++)n=(n>>>1)^((n&1)?0xedb88320:0)
 return n
})
function chunk(name,data){
 const bytes=new Uint8Array(data.length+12)
 const view=new DataView(bytes.buffer)
 view.setUint32(0,data.length)
 bytes.set(new TextEncoder().encode(name),4)
 bytes.set(data,8)
 let crc=-1
 for(let i=4;i<bytes.length-4;i++)crc=crcTable[(crc^bytes[i])&255]^(crc>>>8)
 view.setUint32(bytes.length-4,~crc)
 return bytes
}

// Stream RGB scanlines to keep the full 8K bitmap out of canvas memory.
async function encode(render){
 const header=new Uint8Array(13)
 const view=new DataView(header.buffer)
 view.setUint32(0,side)
 view.setUint32(4,side)
 header.set([8,2],8)
 const parts=[new Uint8Array([137,80,78,71,13,10,26,10]),chunk('IHDR',header)]
 const stream=new CompressionStream('deflate')
 const writer=stream.writable.getWriter()
 const done=stream.readable.pipeTo(new WritableStream({
  write(bytes){parts.push(chunk('IDAT',bytes))}
 }))
 const pixels=new Uint8Array(tile*tile*4)
 const strip=new Uint8Array(stride*tile)
 for(let y=0;y<side;y+=tile){
  for(let x=0;x<side;x+=tile){
   await render(x,y,pixels)
   // WebGL reads bottom up. The first byte of each PNG row is filter 0.
   for(let row=0;row<tile;row++){
    let dst=(tile-1-row)*stride+1+x*3
    for(let i=row*tile*4,end=i+tile*4;i<end;i+=4){
     strip[dst++]=pixels[i]
     strip[dst++]=pixels[i+1]
     strip[dst++]=pixels[i+2]
    }
   }
  }
  await writer.write(strip)
 }
 await writer.close()
 await done
 parts.push(chunk('IEND',new Uint8Array()))
 return new Blob(parts,{type:'image/png'})
}

export async function squareRender(renderer,camera,draw,annotations,progress){
 const gl=renderer.getContext()
 const size=renderer.getSize(new Vector2())
 const originalRatio=renderer.getPixelRatio()
 const original=camera.projectionMatrix.clone()
 const square=original.clone()
 // Remove the mobile control sheet offset while retaining lens shift.
 const panel=(camera.isOrthographicCamera||camera.userData.orbit)&&camera.view?.enabled?camera.view:null
 const width=size.x-2*(panel?.offsetX||0),height=size.y-2*(panel?.offsetY||0)
 if(panel&&camera.isPerspectiveCamera){
  square.elements[8]-=2*panel.offsetX/size.x
  square.elements[9]+=2*panel.offsetY/size.y
 }
 else if(panel)square.elements[12]=square.elements[13]=0
 const span=Math.max(width,height)
 square.premultiply(new Matrix4().makeScale(size.x/span,size.y/span,1))
 const crop=new Matrix4()
 try{
  camera.updateMatrixWorld()
  camera.projectionMatrix.copy(square)
  camera.projectionMatrixInverse.copy(square).invert()
  const overlay=await annotations(side/ratio,side/ratio)
  const ctx=overlay&&document.createElement('canvas').getContext('2d',{willReadFrequently:true})
  if(ctx){
   ctx.canvas.width=ctx.canvas.height=tile
   // Match the bottom-up scanline order of readPixels.
   ctx.setTransform(1,0,0,-1,0,tile)
  }
  renderer.setDrawingBufferSize(extent/ratio,extent/ratio,ratio)
  return await encode(async(x,y,pixels)=>{
   progress(1+(y/tile)*(side/tile)+x/tile,(side/tile)**2)
   await new Promise(resolve=>requestAnimationFrame(resolve))
   crop.makeScale(side/extent,side/extent,1)
   crop.setPosition((side-2*x-tile)/extent,(2*y+tile-side)/extent,0)
   camera.projectionMatrix.multiplyMatrices(crop,square)
   camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
   draw(new Vector2(x-pad,side-y-tile-pad))
   if(ctx){
    ctx.drawImage(renderer.domElement,pad,pad,tile,tile,0,0,tile,tile)
    ctx.drawImage(overlay,-x,-y,side,side)
    pixels.set(ctx.getImageData(0,0,tile,tile).data)
   }else gl.readPixels(pad,pad,tile,tile,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
   if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('Tile capture failed')
  })
 }finally{
  camera.projectionMatrix.copy(original)
  camera.projectionMatrixInverse.copy(original).invert()
  renderer.setDrawingBufferSize(size.x,size.y,originalRatio)
 }
}
