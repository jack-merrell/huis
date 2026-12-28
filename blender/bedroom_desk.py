"""Add Design 02 once to the master. Dimensions in mm from the left rear corner."""
import bpy
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

name = 'DESIGNS | 02 Bedroom desk'
assert name not in bpy.data.collections
desk = bpy.data.collections.new(name)
shelves = bpy.data.collections.new('Accessories | Bedroom desk')
desk.children.link(shelves)
ply = bpy.data.materials['08 / Bar and shelves · birch ply']

def finish(label, rgb):
    mat = bpy.data.materials.new(label)
    mat.diffuse_color = (*rgb, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = mat.diffuse_color
    shader.inputs['Roughness'].default_value = .56
    return mat

ochre = finish('Desk | ochre laminate', (.78, .395, .073))
pink = finish('PLI | powder pink', (.89, .46, .52))
steel = finish('PLI | mounting screws', (.12, .058, .065))
width = 2733.9

def slab(label, outline, z, height, mat=ply, collection=desk):
    # Reverse the depth axis to face the street window.
    ring = [Vector((x/1000, 9.36-d/1000, z/1000)) for x,d in reversed(outline)]
    n = len(ring)
    triangles = tessellate_polygon([ring])
    faces = [tuple(reversed(t)) for t in triangles]
    faces += [tuple(i+n for i in t) for t in triangles]
    faces += [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    mesh = bpy.data.meshes.new(label)
    origin = sum(ring, Vector())/n
    mesh.from_pydata([v-origin+Vector((0,0,h)) for h in (0,height/1000) for v in ring], [], faces)
    mesh.update()
    obj = bpy.data.objects.new('Desk | '+label, mesh)
    obj.location = origin
    collection.objects.link(obj)
    mesh.materials.append(mat)
    return obj

def box(label,x,d,z,w,depth,h,mat=ply,collection=desk):
    return slab(label,[(x,d),(x+w,d),(x+w,d+depth),(x,d+depth)],z,h,mat,collection)

# Rest directly on the sill until 12 mm before the bottom rail.
top = slab('Worktop',[(0,0),(51,0),(51,-67),(1344,-67),(1344,0),
                       (width/2,0),(width/2,700),(0,700)],862,24)
bpy.context.scene.collection.children.link(desk)
# Ventilation slots cut through the top above the radiator.
for d in (32,60,88,116):
    tool = box('Slot tool',308,d,850,780,14,48)
    mod = top.modifiers.new('Vent', 'BOOLEAN')
    mod.operation = 'DIFFERENCE'
    mod.object = tool
    bpy.context.view_layer.objects.active = top
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.data.objects.remove(tool, do_unlink=True)
bpy.context.scene.collection.children.unlink(desk)
# The right half has a small eased edge at the seam to catch the light.
end = box('Worktop extension',width/2,0,862,width/2,700,24)
edge = end.modifiers.new('Edge relief', 'BEVEL')
edge.width = .0008
edge.segments = 1
# The fixed drawer deck supports both halves from 240 to 680 mm.
box('Joint batten',width/2-60,36,838,120,204,24)
for x in (0,width-36):
    box('Side cleat',x,0,802,36,645,60)
box('Rear cleat',1344,0,802,width-1380,36,60)

# Recess the plinth and leave a service void behind the pedestal.
left = width/2-400
box('Plinth',left+35,294,0,730,340,60)
pitch = (862-60-18)/3
for z in (60,60+pitch,60+2*pitch,844):
    box('Drawer deck',left,240,z,800,440,18)
for x in (left,left+391,left+782):
    for z in (78,78+pitch,78+2*pitch):
        box('Divider',x,240,z,18,440,pitch-18)
for col in range(2):
    for row in range(3):
        x,z = left+21+391*col,81+pitch*row
        label = f'Drawer {1+row*2+col} '
        box(label+'front',x,660,z,370,18,pitch-24,ochre)
        box(label+'bottom',x+6,286,z+6,358,374,12)
        for offset in (6,352):
            box(label+'side',x+offset,286,z+18,12,374,136)
        box(label+'back',x+18,286,z+18,334,12,136)

# TIPTOE PLI KPL060K03ST674. Three folded trays, each 600 x 150 x 200.
for i in range(3):
    z = 1660+i*200
    def fold(label,x,d,y,w,depth,h,mat=pink):
        box(f'PLI {i+1} '+label,width-x-w,d,z+y,w,depth,h,mat,shelves)
    fold('tray',0,96,36,150,600,2)
    fold('back',0,98,38,2,596,117)
    for d in (96,694):
        fold('return',0,d,0,150,2,200)
    for d in (152,632):
        fold('fixing',2,d,90,3,9,9,steel)

# Apple Studio Display, standard tilt stand. Screen off, facing the room.
silver = finish('Studio | aluminium', (.58,.6,.62))
black = finish('Studio | bezel', (.006,.007,.009))
glass = finish('Studio | screen', (.023,.03,.044))
glass.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value = .23
cx = 2110
def display(label,x,d,z,w,depth,h,material):
    return box('Studio '+label,cx+x-w/2,d,886+z,w,depth,h,material,shelves)

display('foot',0,95,0,148,168,5,silver)
display('stand',0,95,5,148,9,277,silver)
display('hinge',0,104,257,132,44,25,silver)
display('housing',0,148,116,623,27,362,silver)
display('bezel',0,175,117,621,2,360,black)
display('screen',0,177,129,597,1,336,glass)
display('camera',0,177,469,5,1,5,glass)

for scene in bpy.data.scenes:
    if scene.name.startswith(('01 ', '06 ')):
        scene.collection.children.link(desk)
        for layer in scene.view_layers:
            child = layer.layer_collection.children[name]
            child.children[shelves.name].exclude = True
            child.exclude = True
bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath, compress=True)
