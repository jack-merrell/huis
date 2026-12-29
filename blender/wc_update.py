"""One-time photo-based WC and PAX finish update. Dimensions in metres."""
from math import tau, cos, sin
import bpy
import bmesh
from mathutils import Vector, Matrix

D = bpy.data
wc = D.collections['Services | WC']
floor = D.objects['WC & services | floor'].users_collection[0]

def finish(name, rgb, roughness):
    m = D.materials.new(name)
    m.diffuse_color = (*rgb,1)
    m.use_nodes = True
    bs = m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value = m.diffuse_color
    bs.inputs['Roughness'].default_value = roughness
    return m

front = finish('FORSAND | Grey-beige',(.524,.451,.368),.66)
tile = finish('08 / WC warm ivory',(.715,.649,.532),.24)
for o in D.objects:
    if o.name.startswith('FORSAND | plain front'):
        o.data = o.data.copy()
        o.active_material = front
    if o.name.startswith('WC tile'):
        o.active_material = tile

ceramic = finish('WC | White glaze',(.91,.90,.87),.19)
seat = finish('WC | White seat',(.95,.94,.91),.32)
chrome = D.objects['Seat hinge'].active_material
dark = finish('04 / WC charcoal',(.034,.032,.03),.34)
grout = finish('04 / WC grout',(.405,.385,.345),.82)
shadow = finish('WC | Recess',(.16,.15,.14),.54)
for o in list(D.objects):
    if o.name.split('.')[0] in {'WC bowl','WC seat','Seat hinge','Trap','WC  Cistern','WC  Flush'}:
        D.objects.remove(o,do_unlink=True)

def put(name, mesh, mat, pos, group=wc):
    o = D.objects.new(name, mesh)
    group.objects.link(o)
    o.location = pos
    mesh.materials.append(mat)
    return o

def block(name, pos, size, mat, radius=0, group=wc):
    bm=bmesh.new()
    bmesh.ops.create_cube(bm,size=1,matrix=Matrix.Diagonal((*size,1)))
    if radius:
        bmesh.ops.bevel(bm,geom=list(bm.verts)+list(bm.edges),offset=radius,segments=5,profile=.5)
    mesh=D.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    return put(name,mesh,mat,pos,group)

# Limit the finish to the WC side of the shared WC/boiler-room slab.
block('WC & services | floor grout',(5.643,.775,.0005),(.97,1.19,.001),grout,group=floor)
for i in range(10):
    for j in range(12):
        x,y=5.193+.1*i,.225+.1*j
        a,b=max(5.158,x-.0485),min(6.128,x+.0485)
        c,d=max(.181,y-.0485),min(1.370,y+.0485)
        block('WC & services | floor tile',((a+b)/2,(c+d)/2,.002),(b-a,d-c,.002),dark,group=floor)

# Cross sections run up the pedestal and down inside the bowl to the trap.
x=5.688
def profile(name, rows, mat, closed=False):
    n=48
    verts=[]
    for z,y,w,d in rows:
        for i in range(n):
            a=tau*i/n
            verts.append((w*cos(a)*(1-.07*sin(a)),y+d*sin(a),z))
    faces=[]
    for j in range(len(rows) if closed else len(rows)-1):
        p,q=j*n,(j+1)%len(rows)*n
        faces.extend((p+i,p+(i+1)%n,q+(i+1)%n,q+i) for i in range(n))
    if not closed:
        faces += [tuple(reversed(range(n))),tuple(range(len(verts)-n,len(verts)))]
    mesh=D.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    for f in mesh.polygons:
        f.use_smooth=True
    return put(name,mesh,mat,(x,0,0))

profile('WC bowl',[
 (.003,.971,.102,.172),(.014,.971,.107,.176),(.047,.972,.105,.17),
 (.147,.988,.087,.148),(.193,.974,.10,.164),(.238,.94,.134,.197),
 (.298,.925,.161,.221),(.355,.923,.177,.234),(.378,.923,.178,.236),
 (.387,.923,.173,.232),(.388,.923,.148,.207),(.378,.923,.143,.202),
 (.35,.923,.145,.2),(.308,.926,.136,.186),(.261,.92,.105,.145),
 (.228,.89,.074,.095),(.192,.856,.047,.058),(.16,.856,.043,.05)],ceramic)
profile('Trap',[(.174,.856,.044,.052),(.178,.856,.044,.052)],shadow)
profile('WC seat',[
 (.398,.909,.171,.22),(.405,.909,.176,.226),(.422,.909,.174,.224),
 (.429,.909,.166,.218),(.43,.909,.136,.184),(.426,.909,.127,.176),
 (.403,.909,.126,.176),(.398,.909,.133,.184)],seat,True)

def rod(name,a,b,r,mat):
    a,b=Vector(a),Vector(b)
    bm=bmesh.new()
    bmesh.ops.create_cone(bm,cap_ends=True,segments=32,radius1=r,radius2=r,
        depth=(b-a).length,matrix=(b-a).to_track_quat('Z','Y').to_matrix().to_4x4())
    mesh=D.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    return put(name,mesh,mat,(a+b)/2)

# Hinge the lid up, leaving a clear gap in front of the cistern.
lid=profile('WC lid',[(-.01,0,.171,.217),(-.006,0,.179,.223),
                       (.006,0,.179,.223),(.01,0,.173,.217)],seat)
lid.location=(x,1.134,.64)
lid.rotation_euler.x=1.51
for s in (-1,1):
    u=x+s*.088
    rod('Seat hinge',(u-.026,1.105,.411),(u+.026,1.105,.411),.012,chrome)
    block('Hinge tab',(u,1.112,.432),(.018,.012,.057),chrome,.004)
    rod('Lid buffer',(x+s*.116,1.12,.724),(x+s*.116,1.132,.724),.01,seat)
    block('Seat pad',(x+s*.148,.865,.393),(.018,.04,.01),seat,.004)
block('WC  Cistern',(x,1.264,.723),(.426,.196,.508),ceramic,.045)
block('Cistern cap',(x,1.263,.989),(.436,.207,.058),seat,.023)
rod('Flush surround',(x,1.16,.914),(x,1.174,.914),.045,shadow)
rod('WC  Flush',(x,1.157,.914),(x,1.16,.914),.042,seat)
rod('Flush pipe',(x,1.254,.222),(x,1.254,.48),.026,ceramic)
rod('Waste outlet',(x,1.05,.159),(x,1.256,.159),.056,ceramic)
rod('Waste elbow',(x,1.25,.16),(x,1.25,.255),.057,ceramic)
rod('Side waste',(5.155,1.25,.16),(x,1.25,.16),.056,ceramic)
for u in (5.237,5.52):
    rod('Waste collar',(u,1.25,.16),(u+.027,1.25,.16),.064,seat)
rod('Water supply',(5.43,1.252,.734),(5.49,1.252,.734),.009,seat)
rod('Water riser',(5.43,1.252,.734),(5.43,1.252,.865),.009,seat)
rod('Stop valve',(5.43,1.252,.865),(5.43,1.371,.865),.016,chrome)
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath,compress=True)
