exec(open('audio_shelf.py').read().split("col=group('Audio")[0])
col=group('Balcony bedroom | radiators (estimated)',furniture)
paint=mat('Radiator | warm white',(235,233,222))
bedroom=col
living=group('Living room | heating estimates',furniture)
kitchen=group('Kitchen | heating estimate',furniture)
a,b=[bpy.data.objects['Living window '+key+' | sill'].matrix_world.translation.x for key in 'AB']
for label,x,y,angle,w,h,z in [
    ('Kitchen',7.6,1.56,math.pi/2,800,600,120),
    ('Living A',a,9.36,0,900,700,90),
    ('Living B',b,9.36,0,900,700,90),
    ('Rear',.6978,9.36,0,750,700,90),('Balcony',3.545,8.236,math.atan2(-.2916,1.8589),700,500,140)]:
    col=living if label.startswith('Living') else kitchen if label=='Kitchen' else bedroom
    side=-1 if col==living else 1
    root=pivot(label+' | radiator estimate',(x,y,0))
    root.rotation_euler.z=angle
    root['Estimated panel mm']=[w,h]
    for dx in (-w*.32,w*.32):
        box('Wall bracket',paint,dx,-17,z+45,30,32,h-90)
    box('Rear panel',paint,0,-44,z,w,22,h)
    box('Core',paint,0,-79,z+10,w-16,48,h-20)
    box('Front panel',paint,0,-114,z,w,22,h)
    for i in range(17):
        box('Pressed rib',paint,(i-8)*(w-56)/16,-128,z+24,23,6,h-48)
    if label=='Balcony':
        # Two banks, each 98 mm deep, linked across an open 16 mm gap.
        root['Estimated projection mm']=245
        for dx in (-w/2+14,w/2-14):
            for dz in (44,h-48):
                disc('Bank bridge',paint,dx,-125,z+dz,12,22,8).rotation_euler.x=math.pi/2
        box('Second bank back',paint,0,-158,z,w,22,h)
        for i in range(17):
            dx=(i-8)*(w-56)/16
            box('Convector fin',paint,dx,-193,z+12,4,48,h-24)
            box('Outer rib',paint,dx,-242,z+24,23,6,h-48)
        box('Second bank front',paint,0,-228,z,w,22,h)
    for i,level in enumerate((z+44,z+h-48)):
        dx=side*(w/2+35+i*32)
        disc('Pipe foot',alu,dx,-75,0,15,8,8)
        disc('Flow or return',alu,dx,-75,8,8,level-8,8)
        disc('Connection',alu,side*(w/2-10),-75,level,11,abs(dx)-w/2+10,8).rotation_euler.y=side*math.pi/2
        disc('Valve',paint if i else alu,dx,-56,level,19 if i else 13,73 if i else 38,8).rotation_euler.x=math.pi/2
    bpy.context.view_layer.update()
    pts=[o.matrix_world@v.co for o in root.children for v in o.data.vertices]
    assert max(p.z for p in pts)<.83 
    if col!=bedroom:
        assert min(v.co.y+o.location.y for o in root.children for v in o.data.vertices)>-.132
    if col==living: assert min(p.y for p in pts)>9.164
    if col==kitchen: assert min(p.y for p in pts)>1.1 and max(p.y for p in pts)<3.1
    print(label,[(round(min(a),4),round(max(a),4)) for a in zip(*pts)])
for col,cx in [(bedroom,1.593),(living,(a+b)/2)]:
    root=pivot('Wall box | photo estimate',(cx,9.36,0))
    box('Wall box case',paint,0,-58,128,238,116,398)
    box('Faceplate',paint,0,-121,134,236,10,386)
    box('Top lip',alu,0,-65,526,244,130,9)
    for sign in (-1,1):
        x=sign*66
        disc('Fitting rim',alu,x,-126,443,30,8,32).rotation_euler.x=math.pi/2
        disc('Round insert',black,x,-134,443,23,4,32).rotation_euler.x=math.pi/2
        disc('Lower coupling',paint,sign*38,-58,108,18,20,10)
        disc('Pipe stub',alu,sign*38,-58,0,9,108,8)
    bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath='./Apartment - Heating.blend',compress=True)
