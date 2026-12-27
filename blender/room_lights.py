"""Fit Cogumelo glass lamp and two matching recessed lights in the master."""
import bpy
from math import sin, cos, tau
from mathutils import Vector
D = bpy.data
cab = D.objects['HAY | Perforated cabinet floor M']
cab.location.x = (5.25+6.80608)/2
bpy.context.view_layer.update()
col = D.collections.new('Room lights | Cogumelo and downlights')
D.collections['09  Furniture | your designs'].children.link(col)
rig = D.collections['06 | Practical lights']

def finish(name, color, glow=0):
    m = D.materials.new(name)
    m.diffuse_color = (*color,1)
    m.use_nodes = True
    bs = m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value = (*color,1)
    bs.inputs['Roughness'].default_value = .19
    bs.inputs['Emission Color'].default_value = (*color,1)
    bs.inputs['Emission Strength'].default_value = glow
    return m

def lathe(name, origin, profile, mat, parent=None):
    n = 48
    verts = [(r*cos(i*tau/n), r*sin(i*tau/n), z) for r,z in profile for i in range(n)]
    faces = [(j+i,j+(i+1)%n,j+n+(i+1)%n,j+n+i)
             for j in range(0,len(verts)-n,n) for i in range(n)]
    faces += [tuple(reversed(range(n))),tuple(range(len(verts)-n,len(verts)))]
    mesh = D.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    mesh.materials.append(mat)
    for face in mesh.polygons[:-2]:
        face.use_smooth = True
    o = D.objects.new(name,mesh)
    col.objects.link(o)
    o.parent = parent
    o.location = origin
    return o

def light(name, parent, z, power, radius, rgb):
    data = D.lights.new(name,'POINT')
    data.energy, data.shadow_soft_size, data.color = power,radius,rgb
    o = D.objects.new(name,data)
    rig.objects.link(o)
    o.parent = parent
    o.location.z = z

# Product dimensions 240 x 245 mm. Recessed top lip and opaque glossy glass.
pink = finish('Cogumelo rose glass',(1,.21,.51),.55)
yellow = finish('Cogumelo yellow glass',(1,.52,.018),.24)
origin = (0,0,1.07)
lathe('Cogumelo | base',origin,[(.045,0),(.05,.003),(.05,.131)],yellow,cab)
shade = lathe('Cogumelo | dome',origin,[(.116,.121),(.12,.125),(.119,.14),
    (.115,.158),(.107,.178),(.095,.197),(.08,.214),(.062,.228),(.045,.237),
    (.045,.243),(.043,.245),(.04,.245),(.039,.235)],pink,cab)
light('Cogumelo glow',shade,.16,4,.105,(1,.46,.28))
trim = finish('Downlight porcelain',(.89,.86,.79))
opal = finish('Downlight opal',(1,.88,.7),2)
for room,x,y in [('Kitchen',8.895,1.8519),('Wardrobe',3.65,6.535)]:
    p = (x,y,2.43)
    lathe(room+' downlight | trim',p,[(.048,-.005),(.054,-.003),(.054,0)],trim)
    lens = lathe(room+' downlight | lens',p,[(.04,-.006),(.041,-.005)],opal)
    light(room+' warm downlight',lens,-.065,10,.045,(1,.72,.47))

bar = D.objects['Corner | gradient diffuser']
m = finish('Signe amber to warm white',(1,.82,.59),3)
bar.data.materials[0] = m
nodes, links = m.node_tree.nodes, m.node_tree.links
coord = nodes.new('ShaderNodeTexCoord')
axis = nodes.new('ShaderNodeSeparateXYZ')
ramp = nodes.new('ShaderNodeValToRGB')
ramp.color_ramp.elements[0].color = (1,.42,.14,1)
ramp.color_ramp.elements[1].color = (1,.82,.55,1)
links.new(coord.outputs['Generated'],axis.inputs[0])
links.new(axis.outputs['Z'],ramp.inputs[0])
links.new(ramp.outputs[0],nodes['Principled BSDF'].inputs['Emission Color'])
old = D.objects['Signe | warm white']
D.objects.remove(old,do_unlink=True)
for i, color in enumerate([(1,.42,.14),(1,.62,.32),(1,.82,.55)]):
    light('Signe | glow '+str(i),bar,.202+.403*i,1.33,.09,color)
    D.objects['Signe | glow '+str(i)].location.y = .045
bpy.ops.wm.save_as_mainfile(filepath=D.filepath,compress=True)
