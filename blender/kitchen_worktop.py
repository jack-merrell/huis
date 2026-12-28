"""Apply Design 04 once. Millimetres from the kitchen wall and sink end."""
import bpy
import bmesh
from mathutils import Matrix

name = 'DESIGNS | 04 Kitchen worktop'
assert name not in bpy.data.collections
design = bpy.data.collections.new(name)
ply = bpy.data.materials['08 / Bar and shelves · birch ply']
steel = bpy.data.materials.new('TIPTOE | graphite black')
steel.diffuse_color = (.027,.029,.031,1)
steel.use_nodes = True
shader = steel.node_tree.nodes.get('Principled BSDF')
shader.inputs['Base Color'].default_value = steel.diffuse_color
shader.inputs['Roughness'].default_value = .4

def part(label,x,y,z,w,d,h,material=steel,round_post=False):
    mesh = bpy.data.meshes.new(label)
    bm = bmesh.new()
    scale = Matrix.Diagonal((w/1000,d/1000,h/1000,1))
    if round_post:
        bmesh.ops.create_cone(bm, cap_ends=True, segments=16, radius1=.5, radius2=.5, depth=1, matrix=scale)
    else:
        bmesh.ops.create_cube(bm,size=1,matrix=scale)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(material)
    obj = bpy.data.objects.new('Worktop | '+label,mesh)
    obj.location = ((7600+x+w/2)/1000,(1070+y+d/2)/1000,(z+h/2)/1000)
    design.objects.link(obj)
    return obj

# Leave 20 mm beyond the valve, keeping the bin free to pull forward.
bpy.data.objects['Kitchen bin | SONGMICS 50 L'].location.y = 2.2785
for scene in bpy.data.scenes:
    if scene.name.startswith(('01 ', '06 ')):
        scene.collection.children.link(design)
for i in range(2):
    board = part(['Lower ply','Upper ply'][i],5,0,865+15*i,395,1500,15,ply)
    for x in (32,60,88,116):
        cutter = part('Vent',x,110,850,14,760,60)
        mod = board.modifiers.new('Air slot','BOOLEAN')
        mod.operation = 'DIFFERENCE'
        mod.object = cutter
        bpy.context.view_layer.objects.active = board
        bpy.ops.object.modifier_apply(modifier=mod.name)
        bpy.data.objects.remove(cutter,do_unlink=True)
    bevel = board.modifiers.new('Edge relief','BEVEL')
    bevel.width = .0007
    bevel.segments = 2

# End clamps keep the rear edge flush. Approximate folded steel and screw pad.
for end in (0,1500):
    x = 348
    def leg(label,y,z,w,d,h,round_post=False):
        part(label,x-w/2,1500-y-d if end else y,z,w,d,h,steel,round_post)
    leg('Spine',-5,5,60,5,890)
    for side in (-30,25):
        part('Return',x+side,1464 if end else 0,5,5,36,790)
    leg('Foot',-5,0,60,41,5)
    leg('Top clamp',-5,895,60,70,5)
    leg('Jaw',0,815,60,62,5)
    leg('Screw',31,800,12,12,60,True)
    leg('Pad',19,860,36,36,5,True)
# 60 x 60 x 65 mm BRACKET pair. Five millimetres behind the ply.
for y in (25,1415):
    part('BRACKET back',0,y,835,5,60,65)
    part('BRACKET top',5,y,895,55,60,5)
    part('BRACKET base',5,y,835,55,60,5)
    part('BRACKET screw',26,y+24,822,12,12,38,round_post=True)
    part('BRACKET pad',14,y+12,860,36,36,5,round_post=True)
for scene in bpy.data.scenes:
    if design.name in scene.collection.children:
        for layer in scene.view_layers:
            layer.layer_collection.children[name].exclude = True
bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath,compress=True)
