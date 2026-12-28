"""IKEA PS 2026 806.210.67 and 806.085.32. Metres, profiles estimated from product views."""
import bpy
from math import pi, sin, cos, tau
from mathutils import Vector
D=bpy.data
col=D.collections.new('Lounge | PS balcony table')
D.collections['09  Furniture | your designs'].children.link(col)
rig=D.collections['06 | Practical lights']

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

def pivot(name,xyz):
    o=D.objects.new(name,None)
    col.objects.link(o)
    o.empty_display_size=.06
    o.location=xyz
    return o

def tube(name,pts,r,mat,parent,bend=0):
    path=D.curves.new(name,'CURVE')
    path.dimensions='3D'
    path.bevel_depth=r
    path.bevel_resolution=2
    path.use_fill_caps=True
    points=list(map(Vector,pts))
    line=[points[0]]
    for a,b,c in zip(points,points[1:],points[2:]):
        d=min(bend,(a-b).length*.4,(c-b).length*.4)
        start=b+(a-b).normalized()*d
        end=b+(c-b).normalized()*d
        for i in range(7):
            t=i/6
            line.append((1-t)**2*start+2*t*(1-t)*b+t*t*end)
    line.append(points[-1])
    spline=path.splines.new('POLY')
    spline.points.add(len(line)-1)
    for p,v in zip(spline.points,line):p.co=(*v,1)
    temp=D.objects.new(name,path)
    col.objects.link(temp)
    bpy.context.view_layer.update()
    mesh=D.meshes.new_from_object(temp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    D.objects.remove(temp,do_unlink=True)
    mesh.materials.append(mat)
    o=D.objects.new(name,mesh)
    col.objects.link(o)
    o.parent=parent

red=finish('PS | dark red',(.17,.018,.032))
table=pivot('PS 806.210.67',(4.22,9.25,0))
table.rotation_euler.z=pi/2
for side in (-1,1):
    # Two folded halves either side of the handle.
    points=[]
    for x,y,start in [(.23,-.18,-pi/2),(.23,.18,0),(.02,.18,pi/2),(.02,-.18,pi)]:
        for i in range(7):
            a=start+i*pi/12
            points.append((side*(x+.02*cos(a)),side*(y+.02*sin(a))))
    n=len(points)
    mesh=D.meshes.new('PS tabletop')
    mesh.from_pydata([(x,y,z) for z in (.49,.51) for x,y in points],[],
        [tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)])
    mesh.materials.append(red)
    top=D.objects.new('PS table | tray',mesh)
    col.objects.link(top)
    top.parent=table
    tube('PS table | runner',[(side*x,y,z) for x,y,z in
        [(.093,-.108,.5),(.24,-.174,.008),(.24,.174,.008),(.093,.108,.5)]],.008,red,table,.05)
    tube('PS table | brace',[(side*.129,y,.38) for y in (-.124,.124)],.006,red,table)
tube('PS table | handle',[(0,-.132,.5),(0,-.055,.702),(0,.055,.702),(0,.132,.5)],.008,red,table,.043)

col=D.collections.new('Room lights | PS yellow')
D.collections['09  Furniture | your designs'].children.link(col)
lamp=pivot('PS 806.085.32',(.2,4.66,0))
yellow=finish('PS | soft yellow',(.88,.752,.212))
lathe('PS lamp | base',(0,0,0),[(.14,0),(.14,.009),(.026,.108),(.016,.126),(.015,.14)],yellow,lamp)
lathe('PS lamp | stem',(0,0,0),[(.015,.14),(.015,1.82)],yellow,lamp)
tube('PS lamp | arm',[(0,0,1.805),(0,.38,1.805)],.015,yellow,lamp)
lathe('PS lamp | cone',(0,.38,0),[(.08,1.645),(.078,1.651),(.018,1.759),(.015,1.77),(.015,1.82)],yellow,lamp)
lens=lathe('PS lamp | diffuser',(0,.38,1.645),[(.073,-.002),(.073,0)],finish('PS | opal',(1,.88,.65),2),lamp)
light('PS | bedside glow',lens,-.045,5,.055,(1,.65,.35))
bpy.ops.wm.save_as_mainfile(filepath=D.filepath,compress=True)
