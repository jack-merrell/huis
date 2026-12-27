import bpy,bmesh
o=bpy.data.objects['Walls | unified shell']
b=bmesh.new();b.from_mesh(o.data)
vol=b.calc_volume(signed=True)
edges=[e for e in b.edges if abs(e.calc_length()-2.3133)<1e-5 and all(abs(v.co.y-4.31)<1e-5 for v in e.verts)]
assert len(edges)==2 and all(e.calc_face_angle()<.0001 for e in edges)
bmesh.ops.dissolve_edges(b,edges=edges,use_verts=False)
assert all(e.is_manifold and e.is_contiguous for e in b.edges)
assert abs(b.calc_volume(signed=True)-vol)<1e-6
b.to_mesh(o.data);o.data.update();b.free()
bpy.ops.wm.save_as_mainfile(filepath='./Apartment - Hall join.blend',compress=True)
