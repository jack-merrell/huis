"""Build the TESAMMANS flatweave and its shared web swatch from the repo root."""
from pathlib import Path
import struct
import zlib
import bpy

def chunk(tag,data):
    return struct.pack('>I',len(data))+tag+data+struct.pack('>I',zlib.crc32(tag+data))

def weave(path):
    # Approximate the coloured bands and crossing yarns in the product photo.
    yellow, lilac, green, pink, blue, ochre = map(bytes.fromhex,
        ('F6DF8B','BBACCD','146341','D6AAA5','3157A0','B97636'))
    rows=[]
    for y in range(1360):
        row=bytearray([0])
        left,right,thread=(green,pink,yellow) if y<680 else (blue,ochre,lilac)
        for x in range(960):
            c=left if x<720 else right
            if 240<=x<720 and x%12<5:
                c=right
            if y<80 or y>=1280 or ((y<380 or y>=980) and y%20<5):
                c=thread
            row.extend(c)
        rows.append(row)
    path.write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',960,1360,8,2,0,0,0))
                     +chunk(b'IDAT',zlib.compress(b''.join(rows)))+chunk(b'IEND',b''))

path=Path(__file__).resolve().parents[1]/'public'/'tesammans.png'
weave(path)
name='TESAMMANS | 155 × 220'
rug=bpy.data.objects.get(name)
if not rug:
    bpy.ops.mesh.primitive_cube_add(size=1,location=(1.365,2.155,.003))
    rug=bpy.context.object
    rug.name=name
    for col in list(rug.users_collection):
        col.objects.unlink(rug)
    bpy.data.collections['09  Furniture | your designs'].objects.link(rug)
    rug.dimensions=(1.55,2.20,.006)
    rug['Thickness']='Estimated 6 mm'
    rug.data.materials.append(bpy.data.materials.new('TESAMMANS / Multicolour wool'))
uv=rug.data.uv_layers.active
for loop in rug.data.loops:
    x,y,z=rug.data.vertices[loop.vertex_index].co
    uv.data[loop.index].uv=(x+.5,.5-y)
mat=rug.active_material
mat.use_nodes=True
mat.diffuse_color=(.39,.23,.18,1)
tree=mat.node_tree
tex=tree.nodes.get('Image Texture') or tree.nodes.new('ShaderNodeTexImage')
tex.location=(-400,200)
tex.image=bpy.data.images.load(str(path))
tex.image.pack()
tex.image.filepath='//../public/tesammans.png'
bsdf=tree.nodes.get('Principled BSDF')
bsdf.inputs['Roughness'].default_value=.95
tree.links.new(tex.outputs[0],bsdf.inputs['Base Color'])
