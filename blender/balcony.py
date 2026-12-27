"""Update the GULLSUDARE apartment with the enclosed loggia. Dimensions in metres."""
import bpy,bmesh,math
from mathutils import Vector
layer=bpy.context.view_layer
ceiling=layer.layer_collection.children['00  Ceiling | toggle']
was_off=ceiling.exclude
ceiling.exclude=False
layer.update()
walls=bpy.data.collections['02  Walls & openings']
for obj in list(bpy.data.collections['Balcony | rail'].objects):
    if obj.name.startswith('Balcony guard |'):bpy.data.objects.remove(obj,do_unlink=True)
def check(b):
    assert all(e.is_manifold and e.is_contiguous for e in b.edges)
    assert b.calc_volume(signed=True)>0
    assert all(f.calc_area()>1e-10 for f in b.faces)

def close(a,b):return abs(a-b)<.00002
# Round the outside reveal only. Keep the bedroom wall, inner reveal and
# balcony floor footprint fixed. Continue the same arc in the slab and soffit.
def reveal(name):
    o=bpy.data.objects[name]
    mat=o.matrix_world.copy()
    b=bmesh.new();b.from_mesh(o.data);b.transform(mat)
    if name.startswith('Walls'):
        # The former open railing had a short parapet at its end.
        for v in b.verts:
            x,y,z=v.co
            if close(x,3.25009) and close(y,10.0108):v.co.xy=(2.97288,10.04908)
            if close(x,3.25965) and close(y,10.09693):v.co.xy=(2.97288,10.14478)
        bmesh.ops.remove_doubles(b,verts=[v for v in b.verts if v.co.y>10],dist=.00003)
        check(b)
    face,=[f for f in b.faces if all(close(v.co.x,2.7339) and v.co.y>9.609 for v in f.verts) and any(v.co.y>10.18 for v in f.verts)]
    edges=[e for e in face.edges if abs(e.verts[0].co.y-e.verts[1].co.y)>.56]
    assert len(edges)==2
    start=sorted([v for v in face.verts if v.co.y<9.62],key=lambda v:v.co.z)
    end=sorted([v for v in face.verts if v.co.y>10.18],key=lambda v:v.co.z)
    radius=end[0].co.y-start[0].co.y
    cx=start[0].co.x-radius
    for v in start:v.co.x=cx
    b.faces.remove(face)
    pairs=[[start[0],start[-1]]]
    for edge in edges:
        a,c=sorted(edge.verts,key=lambda v:v.co.y)
        pts=[]
        for i in range(1,25):
            theta=math.pi*i/50
            edge,a=bmesh.utils.edge_split(edge,a,1/(26-i))
            a.co.xy=(cx+radius*math.sin(theta),c.co.y-radius*math.cos(theta))
            pts.append(a)
            edge=b.edges.get((a,c))
        if c==end[0]:lo=pts
        else:hi=pts
    pairs+=list(zip(lo,hi))+[end]
    for i,((a,t),(c,d)) in enumerate(zip(pairs,pairs[1:])):
        b.faces.new([a,c,d,t]+(start[-2:0:-1] if not i else []))
    bmesh.ops.recalc_face_normals(b,faces=list(b.faces))
    check(b)
    print(name,'radius',radius,'volume',b.calc_volume())
    b.transform(mat.inverted());b.to_mesh(o.data);o.data.update();b.free()

for name in ['Walls | unified shell','Structural slab | inferred 160 mm','Ceiling | underside 2430 mm']:reveal(name)

frame=bpy.data.collections.new('Balcony | four bay facade')
walls.children.link(frame)
glass=bpy.data.collections['08  Glass panes']
frame['Reference']='Exterior photographs. Sash, rail, panels and return radius are estimated.'
def finish(name,color,metal=0):
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*color,1);m.metallic=metal;m.roughness=.4
    return m
blue=finish('08 / Balcony | blue grey extrusion',(.089,.198,.235),.45)
sash=finish('10 / Balcony | inner sash',(.24,.34,.37),.4)
panel=finish('01 / Balcony | opaque infill',(.78,.78,.74))
rail=finish('13 / Balcony | handrail',(.42,.062,.046),.45)
pane=bpy.data.materials['12 / Glazing · sea glass']

# Local u runs across the four bays, inset is positive towards the apartment.
p=Vector((2.97288,10.14478,0))
q=Vector((6.02223,9.6854,0))
length=(q-p).length
u=(q-p).normalized()
inset=Vector((u.y,-u.x,0))
def point(x,d,h):
    if abs(x)<1e-6:x=-d*inset.x/u.x
    if abs(x-length)<1e-6:x=length-.015*d
    return p+x*u+inset*d+Vector((0,0,h))

def solid(name,coords,faces,material):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(coords,[],faces)
    bm=bmesh.new();bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    check(bm)
    bm.to_mesh(mesh);bm.free();mesh.update()
    mesh.materials.append(material)
    ob=bpy.data.objects.new('Loggia | '+name,mesh)
    (glass if material==pane else frame).objects.link(ob)
    return ob
def section(name,loop,h,top,material):
    verts=[point(x,d,z) for z in (h,top) for x,d in loop]
    n=len(loop)
    faces=[list(range(n)),list(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    return solid(name,verts,faces,material)
def beam(name,x,right,front,back,bottom,top,material=blue):
    return section(name,[(x,front),(right,front),(right,back),(x,back)],bottom,top,material)

# Set the mineral floor flush to the inside of the bottom track.
floor=bpy.data.objects['Balcony | Balkon']
for v in floor.data.vertices:
    w=floor.matrix_world@v.co
    if w.y>9.6:v.co=floor.matrix_world.inverted()@point(0 if w.x<4 else length,.094,w.z)
floor.data.update()

beam('bottom track',0,length,0,.094,-.02,.047)
beam('top track',0,length,-.008,.095,2.376,2.43)
bay=(length-.05)/4
for i in range(5):
    x=.025+bay*i
    beam('post %d'%(i+1),x-.025,x+.025,-.004,.094,.047,2.376)
    beam('post cap %d'%(i+1),x-.019,x+.019,-.014,-.004,.047,2.376)
for i in range(4):
    a=.05+i*bay;b=(i+1)*bay;tag='bay %d '%(i+1)
    beam(tag+'opaque panel',a,b,.018,.051,.047,.953,panel)
    beam(tag+'sill',a,b,.002,.096,.953,.989)
    beam(tag+'sash foot',a,b,.026,.078,.989,1.027,sash)
    beam(tag+'sash head',a,b,.026,.078,2.34,2.376,sash)
    beam(tag+'left stile',a,a+.028,.026,.078,1.027,2.34,sash)
    beam(tag+'right stile',b-.028,b,.026,.078,1.027,2.34,sash)
    beam(tag+'upper glass',a+.028,b-.028,.045,.055,1.027,2.34,pane)
    beam(tag+'guard rail',a,b,-.001,.029,1.111,1.141,rail)
    for x in (a+.009,b-.009):
        beam(tag+'bracket',x-.009,x+.009,.002,.026,1.074,1.111,sash)
ceiling.exclude=was_off
layer.update()
bpy.ops.wm.save_as_mainfile(filepath='./Apartment - Loggia.blend',compress=True)
