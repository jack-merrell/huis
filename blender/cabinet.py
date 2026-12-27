import bpy,math,glob
from mathutils import Vector
bpy.context.window.scene=bpy.data.scenes['01  Apartment | full height']
base=bpy.data.objects['Dining | move together']
base.location.y+=.65
col=bpy.data.collections.new('Dining | HAY Perforated Medium')
bpy.data.collections['09  Furniture | your designs'].children.link(col)
root=bpy.data.objects.new('HAY | Perforated cabinet floor M',None)
col.objects.link(root)
root.empty_display_size=.05
old=set(bpy.data.objects)
bpy.ops.import_scene.fbx(filepath=glob.glob('./Perforated*.fbx')[0])
obs=set(bpy.data.objects)-old
for o in obs:
 for c in list(o.users_collection):c.objects.unlink(o)
 col.objects.link(o)
 if not o.parent:o.parent=root
root.location=(5.76,4.635,0)
root.rotation_euler.z=math.pi
bpy.context.view_layer.update()
def bounds(objects):
 return [(min(a),max(a)) for a in zip(*(o.matrix_world@Vector(p) for o in objects if o.type=='MESH' for p in o.bound_box))]
cab=bounds(obs)
seats=bounds(base.children_recursive)
print('Cabinet',cab,'Dining',seats)
assert cab[0][0]>5.25 and cab[1][0]>4.41 and seats[1][0]-cab[1][1]>.55
assert bounds([o for o in obs if 'DOOR_L_F' in o.name])[1][0]>4.83
bpy.ops.wm.save_as_mainfile(filepath='./Apartment - HAY.blend',compress=True)
