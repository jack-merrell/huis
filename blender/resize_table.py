import bpy
from mathutils.bvhtree import BVHTree
table=bpy.data.objects['Table | eased edge'].parent
for o in table.children:
    for v in o.data.vertices:
        for i,inc in enumerate((.05,.025)):
            coord=v.co[i]+o.location[i]
            v.co[i]+=inc if coord>0 else -inc
    o.data.update()
bpy.context.view_layer.update()
def tree(p):
 v=[];f=[]
 for o in p.children:
    f.extend([[i+len(v) for i in t.vertices] for t in o.data.polygons])
    v.extend(o.matrix_world@x.co for x in o.data.vertices)
 return BVHTree.FromPolygons(v,f)
t=tree(table)
for p in table.parent.children:
 if p!=table:assert not t.overlap(tree(p)),p.name
assert [round(x,4) for x in bpy.data.objects['Table | eased edge'].dimensions]==[1.8,.9,.024]
bpy.ops.wm.save_as_mainfile(filepath='./Apartment - Table 180.blend',compress=True)
