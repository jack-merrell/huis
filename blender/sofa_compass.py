"""One-time addition to the shared apartment, with a Cycles-only practical."""
import bpy
D=bpy.data
col=D.collections.new('Lounge | HAY Compass 260')
D.collections['09  Furniture | your designs'].children.link(col)
root=D.objects.new('Compass 260 | sofa',None)
col.objects.link(root)
root.location=(9.504,6.553,1.35)
root['Source']='https://www.hay.nl/compass-pendant-260-pompeian-red'
red=D.materials['20 / Aluminium'].copy()
red.name='Compass | Pompeian red'
red.diffuse_color=(.38,.035,.018,1)
red.metallic=.08
red.roughness=.36
if red.use_nodes:
    bsdf=next(n for n in red.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    for key,value in [('Base Color',red.diffuse_color),('Metallic',.08),('Roughness',.36)]:
        bsdf.inputs[key].default_value=value

def part(source,name,scale=1,z=0):
    obj=D.objects[source].copy()
    obj.name='Compass 260 | '+name
    col.objects.link(obj)
    obj.parent=root
    obj.location=(0,0,z)
    obj.scale*=scale
    return obj

ratio=260/430
shade=part('Compass 430 | brushed aluminium','Pompeian red',ratio)
canopy=part('Compass | ceiling canopy','canopy',1,.1)
for obj in [shade,canopy]:
    obj.material_slots[0].link='OBJECT'
    obj.material_slots[0].material=red
cord=part('Pendant | textile cord','cord',1,.252*ratio)
cord.scale.z*=(1-.252*ratio)/.648
part('E27 socket','socket',ratio,.152*ratio)
bulb=part('Opal bulb','bulb',ratio)
lamp=D.objects['Compass | 2700 K'].copy()
lamp.data=lamp.data.copy()
lamp.name=lamp.data.name='Compass 260 | 2700 K'
D.collections['06 | Practical lights'].objects.link(lamp)
lamp.parent=bulb
lamp.matrix_parent_inverse.identity()
lamp.location=(0,0,.055)
lamp.data.energy=4
lamp.data.shadow_soft_size=.018
bpy.context.window.scene=next(s for s in D.scenes if s.name.startswith('06 '))
bpy.context.view_layer.update()
for o in [shade,cord,canopy,lamp,D.objects['Compass | 2700 K']]:
    print(o.name,o.matrix_world.translation,o.dimensions,flush=True)
assert abs(shade.dimensions.x-.26)<.0001 and abs(lamp.matrix_world.translation.z-1.383)<.002
bpy.context.window.scene=D.scenes['01  Apartment | full height']
bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath,compress=True)
