exec(open('audio_shelf.py').read().split("col=group('Audio")[0])
col=group('Balcony bedroom | PAX',furniture)
root=pivot('PAX | shared wall',(4.9,4.469,0))
root['IKEA']='804.582.07 × 3, 904.582.21 × 1, FORSAND 603.910.91 × 7'
root['Placement']='Centred on shared wall. Narrow frame at window end.'
white=mat('PAX | White',(244,243,238))
start=0
for i,w in enumerate([998,998,998,498]):
    box('PAX | frame '+str(i+1),white,-290,start+w/2,0,580,w,2364)
    count=2 if w==998 else 1
    for j in range(count):
        box('FORSAND | plain front '+str(2*i+j+1),white,-589,start+(j+.5)*w/count,68,18,495,2294)
    start+=w
bpy.context.view_layer.update()
from mathutils.bvhtree import BVHTree
def tree(o):
    return BVHTree.FromPolygons([o.matrix_world@v.co for v in o.data.vertices],[p.vertices[:] for p in o.data.polygons])
for o in bpy.data.collections['02  Walls & openings'].all_objects:
    if o.type=='MESH' and o.name!='Study to living spine':
        t=tree(o)
        for p in root.children:assert not t.overlap(tree(p)),(o.name,p.name)
assert len(root.children)==11
bpy.ops.wm.save_as_mainfile(filepath='./Apartment - PAX.blend',compress=True)
