import bpy,math
from mathutils import Matrix,Vector
objects=bpy.data.objects
prefix='CV access | operation unconfirmed | '
panel=objects[prefix+'panel']
collection=panel.users_collection[0]
bpy.data.objects.remove(objects[prefix+'meeting stile'],do_unlink=True)
panel.dimensions.x=.037
panel.name='CV access | closed leaf'
for o in list(collection.objects):
    if o.name.startswith(prefix):o.name=o.name.replace(prefix,'CV access | ')
pivot=objects['D01  Entrance | closed leaf'].location.copy()
dest=panel.location.copy()
dest.y+=panel.dimensions.y/2-.075
dest.z=pivot.z
pivot.x=objects['D01  Entrance | handle stem'].location.x
transform=Matrix.Translation(dest)@Matrix.Rotation(math.pi/2,4,'Z')@Matrix.Translation(-pivot)
for o in list(objects):
    if o.name.startswith(('D01  Entrance | handle stem','D01  Entrance | lever')):
        copy=o.copy()
        collection.objects.link(copy)
        copy.name=o.name.replace('D01  Entrance','CV access')
        copy.matrix_world=transform@o.matrix_world
bpy.context.view_layer.update()
assert len([o for o in collection.objects if o.name.startswith('CV access | lever')])==2
assert abs(panel.dimensions.x-.037)<.0001
bpy.ops.wm.save_as_mainfile(filepath='./Apartment - Single door.blend',compress=True)
