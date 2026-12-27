import bpy,bmesh
from mathutils import Matrix
c=bpy.data.collections['02  Walls & openings']
objs=[o for o in c.all_objects if o.type=='MESH' and o.active_material.name.startswith('01')]
def report(o):
 b=bmesh.new();b.from_mesh(o.data)
 print(o.name,len(b.verts),sum(not e.is_manifold for e in b.edges),round(b.calc_volume(signed=True),5))
 b.free()
for o in objs:
 o.data=o.data.copy()
 o.data.transform(o.matrix_world)
 o.matrix_world=Matrix.Identity(4)
 for v in o.data.vertices:
  v.co=[round(x,5) for x in v.co]
  # Close tracing gaps between the risers and service spine.
  if o.name.startswith("Bath riser") and v.co.x>4.84: v.co.x=4.85
  if o.name.startswith("CV riser") and v.co.x<5.16: v.co.x=5.15
 o.data.update()
bpy.context.view_layer.update()
base=objs[0]
bpy.context.view_layer.objects.active=base
for o in objs[1:]:
 m=base.modifiers.new('Union','BOOLEAN')
 m.operation='UNION';m.solver='EXACT';m.object=o
 bpy.ops.object.modifier_apply(modifier=m.name)
 print(o.name,end=' ')
 report(base)
 bpy.data.objects.remove(o,do_unlink=True)
b=bmesh.new();b.from_mesh(base.data)
bmesh.ops.remove_doubles(b,verts=list(b.verts),dist=.00002)
bmesh.ops.dissolve_limit(b,angle_limit=.0001,verts=list(b.verts),edges=list(b.edges))
b.to_mesh(base.data);b.free()
base.data.update()
report(base)
b=bmesh.new();b.from_mesh(base.data)
assert all(e.is_manifold for e in b.edges)
assert 34.66<b.calc_volume(signed=True)<34.70
b.free()
base.name='Walls | unified shell'
c.objects.link(base)
for group in list(base.users_collection):
 if group!=c:group.objects.unlink(base)
bpy.ops.wm.save_as_mainfile(filepath='./Apartment - Unified walls.blend',compress=True)
