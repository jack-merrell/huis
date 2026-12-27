"""One-time washroom update. Dimensions in millimetres."""
import bpy
from math import sin,cos,pi,tau
from mathutils import Vector
D=bpy.data
col=D.collections.new('Washroom | fittings')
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

def plank(name,m,x,y,z,w,d,h,r=4):
    loft(name,m,[[(x+sx*(w/2-r)+r*cos(t),y+sy*(d/2-r)+r*sin(t),level)
        for k,(sx,sy) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)])
        for t in [(k+i/5)*pi/2 for i in range(6)]] for level in [z,z+h]])


for name in ['B01  Washstand | footprint','B01  Basin','B01  Basin | drain',
             'B01  Basin mixer','B02  NE fixture | unidentified footprint','B02  Fixture inset']:
    D.objects.remove(D.objects[name],do_unlink=True)

wood=D.materials['23 / Birch']
linen=material('Sorter | natural canvas',(.85,.775,.58))
dark=material('Vanity | espresso',(.035,.023,.018))
steel=D.materials['10 / Fittings · stainless']
white=D.materials['11 / Ceramic · white']

def ring(x,y,z,w,d,r):
    return [(x+sx*(w/2-r)+r*cos(a),y+sy*(d/2-r)+r*sin(a),z)
            for k,(sx,sy) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)])
            for a in [(k+i/6)*pi/2 for i in range(7)]]

def tube(name,m,path,r):
    rings=[]
    for i,p in enumerate(path):
        tangent=(Vector(path[min(i+1,len(path)-1)])-Vector(path[max(0,i-1)])).normalized()
        u=Vector((0,0,1)) if abs(tangent.x)>.001 or name.endswith('pull') else Vector((1,0,0))
        v=tangent.cross(u).normalized()
        rings.append([Vector(p)+r*(cos(j*tau/16)*u+sin(j*tau/16)*v) for j in range(16)])
    return loft(name,m,rings)

root=anchor('AdelDream | 140 L · estimated',(4.84,2.665,0))
root.rotation_euler.z=-pi/2
root['Source']='https://www.amazon.nl/dp/B0FCY8XM9Q'
for x in [-363,363]:
    for y in [-348,-12]:
        plank('Sorter | bamboo post',wood,x,y,0,22,22,944)
    for z in [40,585,755,920]:
        plank('Sorter | side rail',wood,x,-180,z,20,314,24)
for x in [-116,117]:
    for y in [-340,-20]:
        plank('Sorter | divider',wood,x,y,50,15,20,545)
for z in [32,596,866]:
    for y in [-346,-14]:
        plank('Sorter | bearer',wood,0,y,z,704,20,24)
    for i in range(9):
        plank('Sorter | bamboo slat',wood,0,-340+40*i,z+24,704,35,10)
plank('Sorter | box shelf',wood,238,-180,312,226,326,14)
for x,z,h in [(-234,66,520),(0,66,520),(238,66,234),(238,326,234)]:
    loft('Sorter | canvas bag' if h>300 else 'Sorter | fabric box',linen,[
        ring(x,-180,level,w,d,13) for level,w,d in [
        (z,201,306),(z+10,211,316),(z+h-22,214,320),(z+h-22,218,324),
        (z+h,218,324),(z+h,201,307),(z+14,197,302)]])
    if h>300:
        for y in [-32,-328]:
            plank('Sorter | hanging rail',wood,x,y,z+h,230,16,12)
        path=[(x-40*cos(t),-345,z+h-6-29*sin(t)) for t in [pi*i/14 for i in range(15)]]
    else:
        path=[(x-44,-340,z+h-60),(x-40,-366,z+h-65),(x+40,-366,z+h-65),(x+44,-340,z+h-60)]
    tube('Sorter | pull',linen,path,6)

root=anchor('Washroom | floating vanity',(2.86,2.24,0))
root.rotation_euler.z=pi/2
plank('Vanity | carcass',dark,0,-206,268,684,408,526)
plank('Vanity | tall unit',dark,570,-155,220,300,306,1800)
for x,depth,w,levels in [(0,410,680,[(270,258),(532,260)]),(570,308,296,[(222,894),(1120,898)])]:
    for z,h in levels:
        plank('Vanity | front',dark,x,-depth-9,z,w,18,h)
        level=z+(h-55 if z<1100 else 55)
        length=90 if x else 130
        tube('Vanity | pull',steel,[(x-length,-depth-17,level),(x-length,-depth-49,level),
             (x+length,-depth-49,level),(x+length,-depth-17,level)],6)
plank('Vanity | mirror backing',dark,0,-12,1110,694,20,910)
plank('Vanity | mirror',D.materials['HOVET | silver'],0,-25,1114,686,6,902)
plank('Vanity | glass ledge',D.materials['12 / Clear glazing'],228,-80,1130,206,106,7,3)
loft('Vanity | inset ceramic basin',white,[ring(0,y,z,w,d,r) for y,z,w,d,r in [
    (-225,794,694,440,12),(-225,839,700,446,12),(-225,846,696,442,12),
    (-260,846,588,302,52),(-260,835,574,288,53),(-260,805,458,196,76)]])
for name,y,z,r,h in [('drain',-245,805,20,3),('tap collar',-65,846,26,9)]:
    loft('Vanity | '+name,steel,[[(r*cos(tau*i/24),y+r*sin(tau*i/24),a) for i in range(24)] for a in [z,z+h]])
tube('Vanity | arched mixer',steel,[(0,-65,855)]+[(0,-150+85*cos(t),1010+85*sin(t)) for t in [pi*i/24 for i in range(25)]]+[(0,-235,975)],13)
plank('Vanity | mixer lever',steel,-38,-65,912,72,14,13)
bpy.ops.wm.save_as_mainfile(filepath=D.filepath,compress=True)
