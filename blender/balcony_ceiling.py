"""One-time repair of the shared ceiling and surrounding block meshes."""
import bpy
import bmesh

objects = bpy.data.objects
slab = objects['Structural slab | inferred 160 mm']
roof = objects['Ceiling | underside 2430 mm']
assert (slab.location.xy - roof.location.xy).length < 1e-5
# Keep the original origin, material and object links across all scenes.
mesh = roof.data
mesh.clear_geometry()
mesh.from_pydata([(v.co.x, v.co.y, .06 if v.co.z > 0 else -.06)
                  for v in slab.data.vertices], [], [list(p.vertices) for p in slab.data.polygons])
mesh.update()

for material in ('Concrete', 'Zinc', 'Brick'):
    mesh = objects['Street | ' + material].data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    # The detailed shell already provides the centre bay's masonry, slab
    # and ceiling. Keep the simplified copies only in neighbouring bays.
    remove = set()
    for f in bm.faces:
        if abs(f.normal.z) < .99:
            continue
        x, y, z = f.calc_center_median()
        if material == 'Brick':
            if f.calc_area() > 90:
                # Terminate storeys 2 mm behind the slab and ceiling.
                if abs(z) < .001 or abs(z-2.43) < .001:
                    for v in f.verts:
                        v.co.z = -.182 if z < 1 else 2.552
            elif -.25 < x < 10.44 and y > 9.5 and -.2 < z < 2.6:
                remove.update(f.verts)
        elif 2 < x < 6.4 and y > 9.5 and len(f.verts) == 22:
            remove.update(f.verts)
    assert len(remove) == (224 if material == 'Brick' else 44), (material, len(remove))
    bmesh.ops.delete(bm, geom=list(remove), context='VERTS')
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath, compress=True)
