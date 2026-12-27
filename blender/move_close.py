import bpy,math
from mathutils import Matrix,Vector
for name in ['Forti | move bed','PS 2026 | 606.199.42']:
    bpy.data.objects[name].location.y-=.2
prefix='D01  Entrance | '
leaf=bpy.data.objects[prefix+'open leaf']
hinge=Vector((leaf.location.x,leaf.location.y-leaf.dimensions.y/2,0))
target=Vector((6.7487-leaf.dimensions.y/2,-.125,0))
transform=Matrix.Translation(target)@Matrix.Rotation(-math.pi/2,4,'Z')@Matrix.Translation(-hinge)
for o in bpy.data.objects:
    if o.name.startswith(prefix+('open leaf')) or o.name.startswith(prefix+'handle stem') or o.name.startswith(prefix+'lever'):
        o.matrix_world=transform@o.matrix_world
leaf.name=prefix+'closed leaf'
bpy.context.view_layer.update()
bounds=[(round(min(a),5),round(max(a),5)) for a in zip(*[leaf.matrix_world@v.co for v in leaf.data.vertices])]
print(bounds)
assert bounds[0][0]>6.3314 and bounds[0][1]<7.166 and bounds[1][1]<0
bpy.ops.wm.save_as_mainfile(filepath='./Apartment - Entrance closed.blend',compress=True)
