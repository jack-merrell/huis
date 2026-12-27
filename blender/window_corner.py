"""One-time photo-based furnishings. Dimensions in millimetres."""
import bpy
from math import sin,cos,pi,tau
from mathutils import Vector
D=bpy.data
col=D.collections.new('Dining | balcony corner')
D.collections['09  Furniture | your designs'].children.link(col)
def anchor(name,pos):
    o=D.objects.new(name,None)
    col.objects.link(o)
    o.location=pos
    return o

def material(name,rgb):
    m=D.materials.new(name)
    m.diffuse_color=(*rgb,1)
    return m

def loft(name,m,rings,open_surface=False):
    n=len(rings[0])
    verts=[Vector(p)*.001 for row in rings for p in row]
    faces=[]
    for j in range(0,len(verts)-n,n):
        for i in range(n-int(open_surface)):
            a=j+i
            b=j+(i+1)%n
            faces.append((a,b,b+n,a+n))
    if not open_surface:
        faces.extend([tuple(reversed(range(n))),tuple(range(len(verts)-n,len(verts)))])
    mesh=D.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    mesh.materials.append(m)
    o=D.objects.new(name,mesh)
    col.objects.link(o)
    o.parent=root
    return o

def lathe(name,m,profile):
    loft(name,m,[[(r*cos(i*tau/40),r*sin(i*tau/40),z) for i in range(40)] for z,r in profile])

def plank(name,m,x,y,z,w,d,h,r=4):
    loft(name,m,[[(x+sx*(w/2-r)+r*cos(t),y+sy*(d/2-r)+r*sin(t),level)
        for k,(sx,sy) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)])
        for t in [(k+i/5)*pi/2 for i in range(6)]] for level in [z,z+h]])

root=anchor('IKEA | bentwood stool',(6.55,9.015,0))
birch=D.materials['23 / Birch']
lathe('Stool | birch seat',birch,[(428,154),(430,158),(448,158),(450,155)])
for angle in [pi/8+i*pi/2 for i in range(4)]:
    path=[(198,0,0)]+[(118+63*cos(t),365+63*sin(t),t) for t in [i*pi/20 for i in range(11)]]+[(56,428,pi/2)]
    loft('Stool | bent ply',birch,[[(u*cos(angle)-v*sin(angle),u*sin(angle)+v*cos(angle),z+a*sin(t))
        for a,v in [(-10,-19),(10,-19),(10,19),(-10,19)] for u in [x+a*cos(t)]] for x,z,t in path])

root=anchor('Plant | balcony window',(6.55,9.015,.45))
lathe('Planter | stepped ceramic',D.materials['11 / Ceramic · white'],[(0,96),(8,106),(112,110),(118,121),(230,127),(230,117),(203,115)])
lathe('Planter | soil',D.materials['16 / KALLAX black-brown'],[(201,115),(206,115)])
greens=[material('Leaf | deep',(.017,.077,.034)),material('Leaf | jade',(.034,.143,.055))]
for i,(angle,length,height,rise,width) in enumerate([
    (.15,575,930,540,119),(2.2,270,901,475,88),(-.49,580,570,54,93),
    (-2.72,420,536,15,85),(-1.5,405,404,-40,72),(.59,430,420,-60,74),
    (2.65,284,360,-64,58),(-.8,380,358,-32,66),(-2.1,325,455,63,71),(1.2,236,520,122,70)]):
    u=Vector((cos(angle),sin(angle),0))
    v=Vector((-sin(angle),cos(angle),0))
    up=Vector((0,0,1))
    m=greens[i%2]
    def stem(t):
        return u*(26+(.42*length-26)*t*t)+up*(200+(height-200)*t)
    loft('Plant | stem',greens[0],[[stem(j/10)+7*(u*cos(k*pi/5)+v*sin(k*pi/5)) for k in range(10)] for j in range(11)])
    rows=[]
    for j in range(17):
        t=j/16
        mid=stem(1)+u*(length*.58*t)+up*(rise*t+sin(pi*t)*68)
        across=v*cos(.48+t*.54)+up*sin(.48+t*.54)
        span=width*(.012+sin(pi*t)**.66)
        rows.append([mid+across*(s*span)+up*(abs(s)*span*.18) for s in [-1,0,1]])
    loft('Plant | arching blade',m,rows,True)

root=anchor('High chair | balcony end',(6.455,7.805,0))
oak=material('High chair | stained beech',(.32,.107,.038))
black=D.materials['18 / Graphite']
for side in [-1,1]:
    x=side*212
    plank('High chair | runner',oak,x,12,0,42,486,34)
    loft('High chair | sloping rail',oak,[[(x+a,y+b,z) for a,b in [(-17,-34),(17,-34),(17,34),(-17,34)]] for y,z in [(-178,32),(157,786)]])
    plank('High chair | guard post',black,x,-46,550,22,32,119)
plank('High chair | brace',oak,0,-131,105,398,28,64)
plank('High chair | footboard',oak,0,-103,352,410,266,16,24)
plank('High chair | seat',oak,0,12,534,410,257,17,26)
for z in [606,709]:
    plank('High chair | back slat',oak,0,107+(z-606)*.43,z,402,26,72)
plank('High chair | tray',black,0,-91,656,458,258,17,50)
plank('High chair | crotch strap',black,0,-100,550,34,22,107)
bpy.ops.wm.save_as_mainfile(filepath=D.filepath,compress=True)
