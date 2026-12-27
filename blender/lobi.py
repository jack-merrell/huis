"""Simplify the original Lobi import while preserving each module's envelope."""
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

data = bpy.data
fabric = data.objects['Lobi | Left arm'].active_material
graph = bpy.context.evaluated_depsgraph_get()
for obj in list(data.objects):
    if not obj.name.startswith('Lobi | ') or obj.type != 'MESH':
        continue
    original = obj.data
    if len(original.polygons) < 10000:
        continue
    low, high = Vector(obj.bound_box[0]), Vector(obj.bound_box[6])
    dec = obj.modifiers.new('Upholstery reduction', 'DECIMATE')
    dec.ratio = 8192 / len(original.polygons)
    graph.update()
    mesh = data.meshes.new_from_object(obj.evaluated_get(graph))
    obj.modifiers.remove(dec)
    obj.data = mesh
    graph.update()
    a, b = Vector(obj.bound_box[0]), Vector(obj.bound_box[6])
    for v in mesh.vertices:
        v.co = [low[i]+(v.co[i]-a[i])*(high[i]-low[i])/(b[i]-a[i]) for i in range(3)]
    mesh.update()
    tree = BVHTree.FromPolygons([v.co for v in mesh.vertices],
                               [p.vertices[:] for p in mesh.polygons], all_triangles=True)
    error = max(tree.find_nearest(v.co)[3] for v in list(original.vertices)[::20])
    print(obj.name, len(mesh.polygons), 'sample max error mm', error*1000)
    assert error < .005
    if not original.users:
        data.meshes.remove(original)

# Warm clay-grey yarn with darker flecks and ivory fibres.
fabric.diffuse_color = (.565, .515, .465, 1)
nodes = fabric.node_tree.nodes
mix = nodes['Mix (Legacy)']
mix.inputs[1].default_value = (.285, .245, .215, 1)
mix.inputs[2].default_value = (.845, .785, .715, 1)
nodes['Material Output.001'].is_active_output = True
nodes['Principled BSDF.001'].inputs['Roughness'].default_value = .88
nodes['Principled BSDF.001'].inputs['Sheen Weight'].default_value = .16
bpy.ops.wm.save_as_mainfile(filepath=data.filepath, compress=True)
