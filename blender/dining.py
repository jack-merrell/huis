exec(open('audio_shelf.py').read().split("col=group('Audio")[0].replace('root.parent','root.parent'))
wood=mat('23 / Birch',(224,190,143))
gold=mat('24 / Ochre',(239,183,32))
pad=mat('25 / Felt',(149,137,123))
col=group('Dining | opposite sofa',furniture)
base=pivot('Dining | move together',(6.29,5.99,0))
base.rotation_euler.z=math.pi/2
def piece(name,x,y,a=0):
    global root
    root=pivot(name,(x/1000,y/1000,0),base)
    root.rotation_euler.z=a
def rounded(w,d,r):
    return [(i*(w/2-r)+r*math.cos(t),j*(d/2-r)+r*math.sin(t)) for k,(i,j) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]) for t in [(k+l/8)*math.pi/2 for l in range(9)]]
def loft(name,m,rings):
    n=len(rings[0]); end=(len(rings)-1)*n
    return solid(name,m,sum(rings,[]),[tuple(range(n)),tuple(range(end,end+n))]+[(a+i,a+(i+1)%n,a+(i+1)%n+n,a+i+n) for a in range(0,end,n) for i in range(n)],(0,0,0))
for name,w,d,h,y in [('Table',1800,900,750,0),('Bench',1050,360,450,-559)]:
    piece(name,0,y)
    t=24 if y==0 else 20
    b=54 if y==0 else 35
    u,v=w/2-b*2,d/2-b*1.6
    loft(name+' | eased edge',wood,[[(x,k,z) for x,k in rounded(w-a,d-a,27)] for a,z in [(15,h-t),(0,h-7),(0,h)]])
    for i in [-1,1]:
        box('Long apron',wood,0,i*v,h-t-b,2*u-b,20,b)
        box('End apron',wood,i*u,0,h-t-b,20,2*v-b,b)
        for j in [-1,1]:
            loft('Tapered leg',wood,[[(i*(u+off)+x,j*(v+off*.65)+k,z) for x,k in rounded(size,size,3)] for z,size,off in [(0,b*.66,b*1.45),(h-t,b,0)]])
    if y:
        for i in [-1,1]:
            loft('Felt pad',pad,[[(i*296+x,k,z) for x,k in rounded(w1,d1,100)] for z,w1,d1 in [(450,343,294),(462,350,300),(475,323,277)]])
def arc(y,z,r,a,b):
    return [(y+r*math.cos(t),z+r*math.sin(t)) for t in [math.radians(a+(b-a)*i/10) for i in range(11)]]
for name,x,y,a,m in [('Window side',370,565,0,gold),('Wall side',-225,565,0,wood),('End',-990,0,math.pi/2,wood)]:
    piece('LYCKAN | '+name,x,y,a)
    def strip(label,c,w,path):
        loft(label,m,[[(s,k,z) for k,z in path] for s in (c-w/2,c+w/2)])
    strip('Waterfall seat',0,450,[(165,460)]+arc(-195,400,60,90,180)+[(-255,364),(-239,364)]+arc(-195,400,44,180,90)+[(165,444)])
    for i in [-1,1]:
        strip('Bentwood runner',i*193,52,[(201,444)]+arc(-173,384,60,90,180)+arc(-173,66,60,180,270)+[(220,6),(220,28)]+arc(-173,66,38,270,180)+arc(-173,384,38,180,90)+[(201,422)])
        for k in (-164,180):disc('Glide',cloth,i*193,k,0,13,6)
        strip('Back support',i*131,48,[(32,422)]+arc(158,477,55,-90,0)+[(255,745),(234,745)]+arc(158,477,34,0,-90)+[(32,443)])
    box('Cross rail',m,0,88,7,334,47,20)
    loft('Rounded back',m,[[(x,221+offset+.15*z,z+730) for x,z in rounded(450,200,78)] for offset in (-16,0)])
bpy.context.view_layer.update()
for p in base.children:
    coords=[o.matrix_world@v.co for o in p.children for v in o.data.vertices]
    print(p.name,[(round(min(c),4),round(max(c),4)) for c in zip(*coords)])
bpy.ops.wm.save_as_mainfile(filepath='./Apartment - Dining.blend',compress=True)
