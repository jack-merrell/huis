"""Matching recessed fixtures, centred in the wet rooms and around the hall bend."""
import bpy

data = bpy.data
positions = {
    'WC': (5.64347, .775215),
    'Bathroom': (3.855, 2.005),
    'Hall 1': (6.86, 1.175),
    'Hall 2': (6.56, 3.435),
    'Hall 3': (4.3, 3.735),
}

def instance(template, name):
    source = data.objects[template]
    obj = source.copy()
    obj.name = name
    source.users_collection[0].objects.link(obj)
    return obj

for room, (x,y) in positions.items():
    for piece in ('trim','lens'):
        suffix = ' downlight | '+piece
        fixture = instance('Kitchen'+suffix, room+suffix)
        fixture.location.xy = x,y
    light = instance('Kitchen warm downlight', room+' warm downlight')
    light.parent = fixture
    light.data = light.data.copy()
    light.data.energy = 5 if room=='WC' else 7

bpy.ops.wm.save_as_mainfile(filepath=data.filepath, compress=True)
