"""Street elevation around the real apartment. Metres, estimated from street photos."""
import bpy, math, random, json
from pathlib import Path
from mathutils import Vector
from collections import defaultdict

# Finished apartment floor is local Z=0. Street level means top of pavement.
levels = json.loads((Path(__file__).resolve().parents[1] / 'site-levels.json').read_text())
pavement = -levels['floorAbovePavementM']
road = pavement - .13
D = bpy.data
if D.scenes.get('07  Outside'):
    D.scenes.remove(D.scenes['07  Outside'])
    previous=D.collections['Street elevation']
    for obj in list(previous.objects):
        D.objects.remove(obj,do_unlink=True)
    D.collections.remove(previous)
scene = D.scenes.new('07  Outside')
for c in D.scenes['01  Apartment | full height'].collection.children:
    if c.name[:2] in {'00','01','02','03','08','09'}:
        scene.collection.children.link(c)
context = D.collections.new('Street elevation')
scene.collection.children.link(context)
palette = dict(Leaves='54765e', Tips='78916a', Brick='ac6049', Graphite='46454a', Zinc='a7acac', Frame='dad7cb',
               Glass='536976', Sky='85989e', Petrol='397981', Aqua='62abae',
               Rail='a34a44', Bark='58463b', Road='676769', Paving='b7a89b',
               Concrete='b3b0a6', Mark='eee6d3', Iron='383942', Tile='878f92')
groups = defaultdict(lambda: ([],[]))
def solid(mat, bottom, top):
    points, faces = groups[mat]
    n, k = len(bottom), len(points)
    points.extend(bottom+top)
    faces.extend([tuple(range(k+n-1,k-1,-1)),tuple(range(k+n,k+n*2))])
    for i in range(n):
        a,b=k+i,k+(i+1)%n
        faces.append((a,b,b+n,a+n))

def slab(mat,loop,z,h):
    solid(mat,[(x,y,z) for x,y in loop],[(x,y,z+h) for x,y in loop])

def box(mat,x,y,z,w,d,h):
    slab(mat,[(x,y),(x+w,y),(x+w,y+d),(x,y+d)],z,h)

def beam(mat,a,b,r,t=None,n=8):
    a,b=Vector(a),Vector(b)
    axis=(b-a).normalized()
    u=axis.orthogonal().normalized()
    v=axis.cross(u)
    ring=[u*math.cos(i*math.tau/n)+v*math.sin(i*math.tau/n) for i in range(n)]
    solid(mat,[tuple(a+r*p) for p in ring],[tuple(b+(t or r)*p) for p in ring])

rng=random.Random(59)
def window(x,z,w,h,split=True,y=9.61):
    box('Graphite',x,y,z,w,.032,h)
    box('Frame',x+.02,y+.032,z+.025,w-.04,.055,h-.05)
    box(rng.choice(['Glass','Glass','Sky']),x+.076,y+.087,z+.083,w-.152,.009,h-.16)
    if split: box('Frame',x+w/2-.023,y+.096,z+.08,.046,.028,h-.16)
    box('Petrol',x-.02,y,z-.028,w+.04,.165,.032)

# Two storeys below the apartment and two above. The middle bay remains open.
pitch=10.69
west=-.25-pitch
width=3*pitch
box('Brick',west,-.25,pavement,width,9.86,-pavement)
box('Brick',west,-.25,2.43,width,9.86,5.73)
box('Zinc',west-.04,-.29,8.16,width+.08,9.97,.11)
for offset in [-pitch,0,pitch]:
    X=offset
    if X: box('Brick',X-.25,-.25,0,pitch,9.86,2.43)
    for a,b in [(.0478,1.34783),(6.75541,8.04309),(8.71533,10.00301)]:
        window(X+a,-2.04,b-a,1.47)
        if X: window(X+a,.83,b-a,1.33)
    # Thin brick facing around the real window openings.
    if not X:
        for a,b in [(-.25,2.161),(6.2648,10.44)]:
            box('Brick',a,9.606,-.19,b-a,.016,1.02)
            box('Brick',a,9.606,2.16,b-a,.016,.4)
        for a,b in [(-.25,.0478),(1.34783,2.161),(6.2648,6.75541),(8.04309,8.71533),(10.00301,10.44)]:
            box('Brick',a,9.61,.83,b-a,.012,1.33)
        box('Brick',2.161,9.61,2.43,4.1038,.012,.13)
    # Curved brick cheek and skewed balcony slab.
    arc=[(X+2.161+.573*math.sin(i*math.pi/32),10.183-.573*math.cos(i*math.pi/32)) for i in range(17)]
    loop=arc+[(X+2.973,10.145),(X+6.03,9.686),(X+6.265,9.61),(X+6.265,9.55),(X+2.161,9.55)]
    slab('Concrete',loop[::-1],-.18,.18)
    slab('Zinc',loop[::-1],2.43,.12)
    for a,b in zip(arc,arc[1:]):
        slab('Brick',[(a[0],a[1]-.015),(b[0]+.015,b[1]-.015),b,a],0,2.43)
    slab('Brick',[(X+2.734,9.58),(X+2.973,9.58),(X+2.973,10.157),(X+2.734,10.197)],0,2.43)
    box('Brick',X+6.03,9.61,0,.235,.084,2.43)
    if X:
        def strip(mat,a,b,z,h,d):
            def p(t):return (X+2.973+3.057*t,10.145-.459*t)
            l,r=p(a),p(b)
            slab(mat,[(l[0],l[1]-d),(r[0],r[1]-d),r,l],z,h)
        strip('Frame',0,1,0,1,.055)
        strip('Glass',0,1,1,1.43,.04)
        for j in range(5): strip('Petrol',j/4-.008,j/4+.008,0,2.43,.092)
        for z in [.01,.97,2.37]: strip('Petrol',0,1,z,.048,.085)
        beam('Rail',(X+2.97,10.17,1.16),(X+6.03,9.71,1.16),.023)
    # Paired tall metal bays, small openings and projecting roof caps.
    for x in [X+.55,X+5.895]:
        box('Zinc',x,9.61,3.35,1.78,.025,4.82)
        window(x,3.35,1.78,1.68,y=9.635)
        window(x,6.13,1.78,1.81,y=9.635)
        box('Graphite',x-.07,9.57,8.01,1.92,.37,.15)
        for dx in [2.28,3.76]:
            window(x+dx,3.35,.735,1.55,False)
            box('Brick',x+dx-.02,9.61,4.9,.775,.028,.16)
    # Entry pair and stepped ceramic mosaic beneath the balcony.
    for x in (X+3.12,X+4.8):
        box('Graphite',x,9.61,pavement,1.055,.065,6.04)
        window(x,-1.74,1.055,1.59,False,9.675)
        window(x,-4.23,1.055,1.46,False,9.675)
        box('Zinc',x,9.675,-2.76,1.055,.035,.99)
        box('Zinc',x+.34,9.68,-5.43,.38,.04,.055)
    for j in range(30):
        for i in range(3):
            box('Aqua' if (i-j//2)%5<2 else 'Tile',X+4.18+i*.205,9.61,pavement+j*.201,.203,.095,.199)
    for x,w in [(X+.02,2.87),(X+6.22,3.96)]:
        box('Graphite',x,9.61,pavement,w,.055,3.16)
        box('Aqua',x,9.61,-3,w,.13,.155)
        window(x+.04,-5.51,w-.08,2.47,True,9.665)
        box('Frame',x+w*.24,9.76,-5.51,.046,.05,2.47)
        box('Zinc',x+w*.25,9.768,-5.48,w*.245,.026,.57)

    # The wider shopfront incorporates a recessed dark entrance.
    box('Graphite',X+7.56,9.775,pavement,1.24,.04,3.15)
    box('Zinc',X+7.64,9.815,pavement,1.08,.032,2.44)
    box('Iron',X+7.69,9.847,pavement,.98,.034,2.38)
    box('Glass',X+7.87,9.881,-5.56,.62,.025,1.44)
    box('Zinc',X+7.74,9.882,-5.32,.06,.052,.18)

# Kerb, paving, drainage strip, tram rails and intermittent lane marks.
box('Road',west,9.61,road-.24,width,13,.24)
box('Paving',west,9.61,road,width,3.27,.13)
box('Concrete',west,12.88,road,width,.19,.13)
for j in range(32):
    box('Iron',west+j,12.88,pavement,.007,.19,.002)
for y in [16.9,18.335,20.19,21.625]:
    box('Iron',west,y,road,width,.088,.008)
    box('Zinc',west,y,road+.008,width,.034,.003)
for j in range(16):
    box('Mark',west+.22+j*2,19.24,road,1.48,.1,.003)
    box('Concrete',west+.12+j*2,15.44,road,1.94,.37,.075)

# Separate seed keeps the branch skeleton fixed when the canopy changes.
foliage=random.Random(85)
def crown(p):
    for _ in range(3):
        center=p+Vector([foliage.uniform(-.32,.32) for _ in range(3)])
        r=foliage.uniform(.29,.59)
        mat=foliage.choice(['Leaves','Tips'])
        points,faces=groups[mat]
        start=len(points)
        for z,size in [(-1,.38),(-.16,1),(.65,.82),(1.12,.29)]:
            for i in range(6):
                angle=i*math.tau/6+z*.42
                radius=r*size*foliage.uniform(.86,1.14)
                points.append(tuple(center+Vector((radius*math.cos(angle),radius*math.sin(angle),r*z))))
        faces.extend([tuple(range(start+5,start-1,-1)),tuple(range(start+18,start+24))])
        for j in range(3):
            for i in range(6):
                a=start+6*j+i
                b=start+6*j+(i+1)%6
                faces.append((a,b,b+6,a+6))

def twig(p,d,r,level):
    q=p+d
    beam('Bark',p,q,r,r*.62,6)
    if level==1: crown(q)
    if level:
        for side in [-1,1]:
            direction=d.normalized()+Vector((side*rng.uniform(.25,.83),rng.uniform(-.52,.52),.18))
            twig(q,direction.normalized()*d.length*rng.uniform(.56,.79),r*.61,level-1)

for x in (-3.04,16.38):
    box('Iron',x-.47,11.8,pavement,.94,.94,.01)
    trunk=Vector((x,12.27,pavement+.01))
    for j in range(6):
        p=trunk+Vector((rng.uniform(-.12,.12),rng.uniform(-.07,.07),1.35))
        beam('Bark',trunk,p,.153-j*.021,.132-j*.021)
        trunk=p
        if j>=1:
            for side in [-1,1]:
                twig(p,Vector((side*rng.uniform(.45,1.04),rng.uniform(-.82,.82),rng.uniform(.88,1.58))),.058-j*.006,4)

for name,(verts,faces) in groups.items():
    mesh=D.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    obj=D.objects.new('Street | '+name,mesh)
    context.objects.link(obj)
    mat=D.materials.new('Street | '+name)
    mat.diffuse_color=tuple((int(palette[name][i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
    if name=='Brick':
        mat.use_nodes=True
        nodes,links=mat.node_tree.nodes,mat.node_tree.links
        tex=nodes.new('ShaderNodeTexBrick')
        tex.inputs['Scale'].default_value=1
        tex.inputs['Brick Width'].default_value=.215
        tex.inputs['Row Height'].default_value=.065
        tex.inputs['Mortar Size'].default_value=.003
        tex.inputs['Color1'].default_value=mat.diffuse_color
        tex.inputs['Color2'].default_value=(.34,.09,.055,1)
        tex.inputs['Mortar'].default_value=(.21,.09,.06,1)
        coord=nodes.new('ShaderNodeTexCoord')
        rotate=nodes.new('ShaderNodeVectorRotate')
        rotate.inputs['Axis'].default_value=(1,0,0)
        rotate.inputs['Angle'].default_value=-math.pi/2
        links.new(coord.outputs['Object'],rotate.inputs['Vector'])
        links.new(rotate.outputs[0],tex.inputs[0])
        links.new(tex.outputs[0],nodes['Principled BSDF'].inputs[0])
        # Reuse the facing on the apartment shell without changing its topology.
        wall=D.objects['Walls | unified shell'].data
        slot=next((i for i,m in enumerate(wall.materials) if m.name.startswith('Street | Brick')),len(wall.materials))
        if slot==len(wall.materials): wall.materials.append(mat)
        else: wall.materials[slot]=mat
        for face in wall.polygons:
            if abs(face.normal.z)<.01 and min(wall.vertices[i].co.y for i in face.vertices)>9.609:
                face.material_index=slot
    mesh.materials.append(mat)
bpy.ops.wm.save_as_mainfile(filepath=D.filepath,compress=True)
