exec(open('audio_shelf.py').read().split("col=group('Audio")[0])
col=group('Lounge | Gallery wall',furniture)
root=pivot('Gallery | sofa and audio',(10.19,0,0))
# Wall centres and outer sizes in mm, from window towards bar.
layout=[
 ('Upper left',8680,1790,300,420),
 ('Lower left',8670,1280,340,280),
 ('Portrait',8210,1460,420,594),
 ('Landscape',7530,1800,700,500),
 ('Square',7710,1250,300,300),
 ('Small portrait',7250,1250,300,400),
 ('Beside mirror',6790,1610,500,700),
 ('Above deck',5070,1630,420,594)]
for i,(name,y,z,w,h) in enumerate(layout):
 assert 735<z-h/2<z+h/2<2430
 assert y+w/2<9360 and (y-w/2>6420 or y+w/2<5640)
 for _,a,b,c,d in layout[:i]:
    assert abs(y-a)>(w+c)/2 or abs(z-b)>(h+d)/2
 verts=[(x,s*(w/2-t),u*(h/2-t)) for x,t in [(0,0),(-20,0),(-20,13),(0,13)] for s,u in [(-1,-1),(1,-1),(1,1),(-1,1)]]
 def v(r,k):return (r%4)*4+k%4
 faces=[(v(r,k),v(r,k+1),v(r+1,k+1),v(r+1,k)) for r in range(4) for k in range(4)]
 solid('Frame | '+name,black,verts,faces,(0,y,z))
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath='./Apartment - Gallery.blend',compress=True)
