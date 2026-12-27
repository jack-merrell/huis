"""Split the rug surface into woven bands and instance the smaller globe."""
import bpy
D=bpy.data
rug=D.objects['TESAMMANS | 155 × 220']
mat=rug.active_material
# Coarser repeat than the texture so individual stripes resolve in plan.
xs=sorted({0,240,720,960}|{240+24*i+d for i in range(20) for d in (0,10)})
ys=sorted({0,80,380,680,980,1280,1360}|{y+30*i+d for y in (80,980) for i in range(10) for d in (0,8)})
n=len(xs)
verts=[(x/960-.5,y/1360-.5,.5) for y in ys for x in xs]
faces=[]
weights=[]
for j,y in enumerate(ys[:-1]):
    for i,x in enumerate(xs[:-1]):
        k=j*n+i
        faces.append((k,k+1,k+n+1,k+n))
        striped=240<=x<720 and (x-240)%24<10
        tone=(.57 if y<680 else .49) if x<720 and not striped else .14
        if y<80 or y>=1280 or (y<380 or y>=980) and (y-80)%30<8:
            tone=.035
        weights.append(tone)
# Close the perimeter without adding top-face diagonal strokes.
last=n*(len(ys)-1)
rim=list(range(n-1))+list(range(n-1,last+n-1,n))+list(range(last+n-1,last,-1))+list(range(last,0,-n))
base=len(verts)
verts.extend((*verts[i][:2],-.5) for i in rim)
for i,a in enumerate(rim):
    j=(i+1)%len(rim)
    faces.append((a,base+i,base+j,rim[j]))
faces.append(tuple(reversed(range(base,len(verts)))))
mesh=D.meshes.new('TESAMMANS | woven bands')
mesh.from_pydata(verts,[],faces)
mesh.materials.append(mat)
uv=mesh.uv_layers.new()
for loop in mesh.loops:
    x,y,z=verts[loop.vertex_index]
    uv.data[loop.index].uv=(x+.5,.5-y)
attr=mesh.attributes.new('ink','FLOAT','FACE')
for p in mesh.polygons:
    attr.data[p.index].value=weights[p.index] if p.index<len(weights) else .3
assert not mesh.validate()
rug.data=mesh
original=D.objects['GULLSUDARE | bed centre']
col=original.users_collection[0]
root=original.copy()
col.objects.link(root)
root.name='GULLSUDARE | small room'
root.location=(1.365,2.155,2.06)
for src in original.children:
    o=src.copy()
    col.objects.link(o)
    o.parent=root
    o.name=src.name+' small'
    if 'canopy' in src.name:
        o.location.z=.37-.484
    elif 'cord' in src.name:
        o.location.z=.15
        o.scale.z=(.37-.042-.15)/.234
    elif 'socket' in src.name:
        o.location.z=.10
    else:
        o.scale=(5/7,)*3
