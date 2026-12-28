"""Build the optional hall design in the open master scene, dimensions in mm."""
import bpy
import math
from mathutils import Vector, Matrix

name = 'DESIGNS | 01 Hall cupboard'
assert name not in bpy.data.collections
collection = bpy.data.collections.new(name)
for scene in bpy.data.scenes:
    if scene.name.startswith(('01 ', '06 ')):
        scene.collection.children.link(collection)
ply = bpy.data.materials['08 / Bar and shelves · birch ply']
# Local coordinates increase to the right as seen from the hall, up and forward.
def point(x, height, depth):
    return Vector(((5550-x)/1000, (2268.22+depth)/1000, height/1000))

def part(label, verts, faces, origin):
    data = bpy.data.meshes.new(label)
    data.from_pydata([p-origin for p in verts], [], faces)
    data.update()
    obj = bpy.data.objects.new('Hall ply | '+label, data)
    collection.objects.link(obj)
    obj.location = origin
    data.materials.append(ply)
    return obj

def board(label,x,h,d,w,height,depth):
    center = point(x,h,d)
    v = [point(x+i*w/2,h+j*height/2,d+k*depth/2)
         for k in (-1,1) for j in (-1,1) for i in (-1,1)]
    return part(label,v,[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),
                         (0,4,6,2),(1,3,7,5)],center)

# No base, centre stile or rear panel around the floor-standing washer.
board('Worktop',0,888,395,800,24,790)
board('Upper base',0,1469,395,800,18,790)
board('Top',0,2403,395,800,18,790)
board('Ceiling scribe',0,2421,770,800,18,36)
for side,x in [('Left',-391),('Right',391)]:
    board(side+' lower',x,438,395,18,876,790)
    board(side+' upper',x,1936,395,18,916,790)
# The right lining ends at the wall x=5.150. The exposed left edge stays open.
board('Right lining',391,1180,395,18,560,790)
board('Peg back',-9,1180,9,782,560,18)
board('Upper back',0,1936,291,764,916,18)
for i,h in enumerate((1775,2085)):
    board('Shelf '+str(i+1),0,h,525,764,18,450)
for i,x in enumerate((-240,-80,80,240)):
    n=24
    v=[point(x+12*math.cos(a*math.tau/n),1290+12*math.sin(a*math.tau/n),d)
       for d in (18,80) for a in range(n)]
    faces=[list(reversed(range(n))),list(range(n,2*n))]
    faces.extend((a,(a+1)%n,(a+1)%n+n,a+n) for a in range(n))
    part('Key peg '+str(i+1),v,faces,point(x,1290,18))

for tier,y,h in [('Lower',16,857),('Upper',1481,910)]:
    for side,sign in [('Left',-1),('Right',1)]:
        obj=board(tier+' door '+side,sign*190.5,y+h/2,779,377,h,18)
        cutter=board('Slot tool',sign*45.5,y+(h-136 if tier=='Lower' else 134),779,11,140,40)
        mod=obj.modifiers.new('Finger pull','BOOLEAN')
        mod.object=cutter
        mod.operation='DIFFERENCE'
        bpy.context.view_layer.objects.active=obj
        bpy.ops.object.modifier_apply(modifier=mod.name)
        bpy.data.objects.remove(cutter,do_unlink=True)
        hinge=point(sign*379,y,788)
        obj.data.transform(Matrix.Translation(obj.location-hinge))
        obj.location=hinge
        obj['hinge_sign']=sign
        obj['tier']=tier.lower()

bpy.context.view_layer.update()
for scene in bpy.data.scenes:
    for layer in scene.view_layers:
        child=layer.layer_collection.children.get(name)
        if child:
            child.exclude=True
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath,compress=True)
