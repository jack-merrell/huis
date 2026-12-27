"""Add to the KALLAX version. Dimensions below are millimetres."""
import bpy, math, random, bmesh
from mathutils import Vector
def group(name,parent):
    c=bpy.data.collections.new(name)
    bpy.data.collections[parent].children.link(c)
    return c
def mat(name,color,metal=0):
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*[(v/255)**2.2 for v in color],1)
    m.metallic=metal
    m.roughness=.4
    return m
black=mat('18 / Graphite',(39,39,42),.3)
cloth=mat('19 / Grille',(23,23,25))
alu=mat('20 / Aluminium',(190,190,185),.8)
cream=mat('21 / Paper',(213,201,176))
rust=mat('22 / Sleeves',(147,74,53))
furniture='09  Furniture | your designs'
rack=bpy.data.objects['KALLAX | move unit']
def pivot(name,location,parent=None):
    p=bpy.data.objects.new(name,None)
    col.objects.link(p)
    p.empty_display_size=.045
    p.parent=parent
    p.location=location
    return p
def solid(name,m,verts,faces,loc):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(x*.001 for x in v) for v in verts],[],faces)
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(m)
    obj=bpy.data.objects.new(name,mesh)
    col.objects.link(obj)
    obj.parent=root
    obj.location=Vector(loc)*.001
    return obj
def prism(name,m,loop,h,loc):
    n=len(loop)
    return solid(name,m,[(x,y,z) for z in (0,h) for x,y in loop],[tuple(range(n)),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],loc)
def box(name,m,x,y,z,w,d,h):
    return prism(name,m,[(i*w/2,j*d/2) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]],h,(x,y,z))
def disc(name,m,x,y,z,r,h,n=24):
    return prism(name,m,[(r*math.cos(i*math.tau/n),r*math.sin(i*math.tau/n)) for i in range(n)],h,(x,y,z))
col=group('Audio | Technics SL-1210MK7',furniture)
root=pivot('Technics | deck without dust cover',(0,0,.945),rack)
for x in (-186,186):
    for y in (-140,140):disc('Isolation foot',cloth,x,y,0,26,24)
box('Plinth',cloth,0,0,24,444,344,38)
box('Chassis',black,0,0,62,453,353,33)
for label,m,r,z,h in [('Strobe rim',alu,166,95,14),('Mat',cloth,155,109,5),('LP',black,151,114,2),('Label',cream,50,116,1),('Spindle',alu,3.6,117,10)]:
    disc(label,m,-46,0,z,r,h,64)
disc('Power',black,-200,-93,95,16,18)
disc('Start stop',alu,-198,-144,95,17,5)
for x in (-165,-146):box('RPM',black,x,-151,95,16,10,4)
box('Pitch strip',alu,199,-65,95,23,155,1)
box('Fader slot',cloth,199,-65,96,3,135,1)
box('Pitch slider',black,199,-65,97,25,9,9)
disc('Arm base',black,163,104,95,48,24)
disc('Gimbal',alu,163,104,119,22,26)
arm=[(163,150),(163,104),(163,5),(153,-35),(153,-64),(168,-103)]
for i,((x,y),(u,v)) in enumerate(zip(arm,arm[1:])):
    o=disc('Counterweight' if not i else 'Tonearm',black if not i else alu,x,y,137,15 if not i else 4,math.hypot(u-x,v-y),14)
    o.rotation_euler=Vector((u-x,v-y,0)).to_track_quat('Z','Y').to_euler()
box('Headshell',black,168,-117,124,16,34,15)
box('Arm rest',black,163,9,95,14,12,39)
for side,s in [('Left',-1),('Right',1)]:
    col=group('Audio | '+side+' monitor and stand',furniture)
    root=pivot(side+' | floor stand',rack.location+Vector((0,-s*.523,0)))
    root.rotation_euler.z=-math.pi/2
    box('Weighted base',black,0,0,0,248,290,14)
    disc('Column',black,0,0,14,18,671)
    disc('Lock collar',cloth,0,0,685,22,38)
    disc('Riser',black,0,0,723,14,286)
    box('Platform',black,0,0,1009,213,240,11)
    box('Speaker cabinet',black,0,0,1020,165,209,312)
    box('Fabric grille',cloth,0,-109,1024,159,9,304)
    box('Badge',alu,0,-114,1034,37,1,5)
col=group('Audio | LP sleeves',furniture)
root=pivot('Records | cubbies',(0,0,0),rack)
rng=random.Random(12)
for x,z,num,angle in [(8,570.5,29,.20),(-344.5,218,34,.087),(8,218,30,.125)]:
    widths=[rng.uniform(5,11) for i in range(num)]
    a=x+333-sum(widths)-316*math.sin(angle)
    assert a>x
    for w in widths:
        o=box('LP sleeve',rng.choice([black,cloth,cream,cream,rust]),a+w/2,rng.uniform(-20,-8),z+w/2*math.sin(angle),w-.35,314,rng.uniform(311,316))
        o.rotation_euler.y=angle
        a+=w
col=group('Kitchen | Aluminium angle','Kitchen | Keuken')
root=pivot('Shelf | surface at 1550 mm estimated',(7.6,1.1,1.544))
loop=[(0,0),(100,0),(100,6),(6,6),(6,100),(0,100)]
shelf=solid('L 100 × 100 × 6 | 2000 mm',alu,[(x,y,z) for y in (0,2000) for x,z in loop],[tuple(range(6)),tuple(range(6,12))]+[(i,(i+1)%6,(i+1)%6+6,i+6) for i in range(6)],(0,0,0))
bpy.context.view_layer.update()
assert (shelf.dimensions-Vector((.1,2,.1))).length<1e-5
bpy.ops.wm.save_as_mainfile(filepath='./Apartment - HiFi and shelf.blend',compress=True)
