"""Run on the PAX apartment. All part dimensions in mm, except root position."""
exec(open('audio_shelf.py').read().split("col=group('Audio")[0])
col=group('Balcony bedroom | Hasena Forti',furniture)
root=pivot('Forti | move bed',(0,6.885,0))
root['Sizing']='1800 × 2000 mattress. Frame and linens estimated from photograph.'
oak=mat('Forti | Oak Bianco',(208,172,130))
linen=mat('Forti | linen',(232,226,210))
stone=mat('Forti | stone',(126,120,115))
for side in [-1,1]:
    box('Forti | side rail',oak,1100,side*921,230,2010,32,185)
    for x in (125,2075):
        box('Forti | square leg',oak,x,side*891,0,82,82,230)
    box('Forti | headboard bracket',oak,78,side*715,415,24,55,104)
for x in (79,2121):
    box('Forti | end rail',oak,x,0,230,32,1874,185)
# Raked slab, 3 mm clear of the plaster at the top
def loft(name,m,rings):
    n=len(rings[0]);last=n*(len(rings)-1)
    faces=[tuple(range(n)),tuple(range(last,last+n))]
    faces.extend((a+i,a+(i+1)%n,a+(i+1)%n+n,a+i+n) for a in range(0,last,n) for i in range(n))
    return solid('Forti | '+name,m,sum(rings,[]),faces,(0,0,0))
loft('sloping headboard',oak,[[(x,y,z) for x,z in [(63,494),(95,494),(35,858),(3,858)]] for y in (-937,937)])
def soft(name,m,x,y,w,d,r,levels):
    rings=[]
    for z,inset in levels:
        ring=[]
        for k,(i,j) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]):
            for step in range(9):
                t=(k+step/8)*math.pi/2
                ring.append((x+i*(w/2-inset-r)+r*math.cos(t),y+j*(d/2-inset-r)+r*math.sin(t),z))
        rings.append(ring)
    loft(name,m,rings)
soft('180 × 200 mattress',linen,1100,0,2000,1800,48,[(307,16),(323,0),(481,0),(497,5),(505,22)])
for s in (-1,1):
    soft('pillow',linen,378,s*432,500,774,82,[(505,98),(518,44),(554,6),(563,0),(572,6),(612,41),(652,108),(665,155)])
soft('duvet',stone,1370,0,1470,1800,56,[(505,24),(519,3),(533,0),(551,13),(565,54)])
bpy.context.view_layer.update()
pts=[o.matrix_world@v.co for o in root.children for v in o.data.vertices]
bounds=[(round(min(a),4),round(max(a),4)) for a in zip(*pts)]
print('Bed bounds',bounds)
assert bounds==[(.003,2.137),(5.948,7.822),(0.,.858)]
assert 4.302-bounds[0][1]>2.16
bpy.ops.wm.save_as_mainfile(filepath='./Apartment - Forti.blend',compress=True)
