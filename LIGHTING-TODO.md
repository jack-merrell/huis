# Shaded lighting roadmap

Goal: bring Shaded closer to scene 06 in Cycles while keeping the mobile viewer responsive. Preserve Default and Diagram, Amsterdam daylight controls and individual lamp switches.

## 1. Establish a reference

- [ ] Capture matched views in Cycles and Three.js with the same camera, time, furniture and lamps. Include the living room in daylight, the hall at dusk and a bedroom lit only by lamps.
- [ ] Record frame time, GPU memory and load time on a phone and desktop. Keep the current renderer as the Standard baseline.

## 2. High quality

- [ ] Match the Cycles AgX Medium High Contrast look and −1 EV exposure. Start with Three.js AgX and calibrate highlights, whites and shadow detail against the reference images.
- [ ] Export roughness and metalness for physically based materials. Start with wood, fabric, ceramic and metal. Retain the existing procedural grain and bump detail.
- [ ] Improve sunlight shadows with tighter bounds, adjustable resolution, bias and softer edges. Check window frames, cabinet feet and low winter sun.
- [ ] Enable shadows independently of the sun. Prioritise nearby lamps and cache static shadow maps. Check for light leaking between rooms and update shadows as doors move.
- [ ] Refine ambient occlusion and contact shadows. Check for halos and excessive darkening beneath furniture.
- [ ] Add room reflection probes alongside existing mirrors and window reflections. Test subtle bloom on bright fixtures.

## 3. Ultra quality

- [ ] Prototype indirect-only Cycles lightmaps or probes for the static shell. Scene 06 allows seven diffuse bounces. Preserve warm colour spill and the falloff of daylight away from windows.
- [ ] Keep direct sunlight dynamic. Avoid baking shadows from movable furnishings or switched lamps. Test doors, designs, room isolation, sections and exploded views for stale shadows and double lighting.
- [ ] Budget extra lamp shadows and higher resolution maps against measured GPU costs. Compare Standard, High and Ultra on the same cameras before choosing defaults.
