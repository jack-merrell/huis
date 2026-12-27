import bpy,bmesh
o=bpy.data.objects['Walls | unified shell']
b=bmesh.new();b.from_mesh(o.data)
vol=b.calc_volume(signed=True)
cap,=[f for f in b.faces if all(v.co.z>2.429 for v in f.verts) and any(abs(v.co.y-4.17276)<1e-5 for v in f.verts)]
edges=[e for e in cap.edges if e.calc_face_angle()<.0001]
assert len(edges)==3
cap.material_index=1
bmesh.ops.dissolve_edges(b,edges=edges,use_verts=False)
assert all(e.is_manifold and e.is_contiguous for e in b.edges)
assert abs(b.calc_volume(signed=True)-vol)<1e-6
b.to_mesh(o.data);o.data.update();b.free()
bpy.ops.wm.save_as_mainfile(filepath='./Apartment - Continuous walls.blend',compress=True)
