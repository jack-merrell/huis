# Huis

An interactive Three.js apartment model with orthographic, plan and first-person views, adjustable sections and measurement tools.

Use **Camera → Isolate room** in 3D, Plan or elevation views. Select **Whole flat** or reset Camera to leave isolation. FPS, Photo and Outside return to the full model. Saved views include the selected room. Room boundaries are defined in `src/rooms.js` in metres.

**Camera → Photo** keeps verticals parallel. Switch from FPS to keep your location and heading. Walk with WASD, the arrow keys or the touch pad. Drag horizontally to turn and vertically to shift the frame. Adjust lens and height under Camera. **Save photo · PNG** exports the current canvas without controls. Photo starts in Shaded and restores your previous lighting on exit unless you edit Lighting.

**Layers → Furnished** fades loose furniture, artwork and portable lamps together. Fitted equipment and optional designs have separate controls. Reduced motion switches instantly.

**Lighting → Shaded** shows plywood grain and layered edges. For performance, 3D, FPS and Photo render reflections on up to two nearby visible window banks. Other panes use angle-dependent tint, as do windows during camera flights, room isolation, section slices and exploded views.

## Local development

Use Node.js 22.12+ and npm.

```sh
npm ci
npm run dev
```

Run `npm test` to check the model and `npm run build` to create the static site in `dist/`. Use `npm run preview` to serve that build locally.

## Deployment

Push source changes to `main`. GitHub Actions runs `npm test` and Vercel automatically builds and deploys the site from that same commit. No separate publishing step is needed.

## Project layout

- [src/main.js](src/main.js) sets up the Three.js scene, camera, controls and rendering loop.
- [src/linework.js](src/linework.js) draws outlines. [src/twin.js](src/twin.js) handles model batches, collisions and preferences.
- [src/style.css](src/style.css) styles the controls defined in [index.html](index.html).
- [public/model.json](public/model.json) contains the geometry loaded by the viewer.
- [blender/](blender/) contains the editable scene, exporter and modelling scripts.
- [scripts/](scripts/) contains Node.js checks and diagnostics. Run them from the repository root.

## Updating the model

Open [blender/apartment.blend](blender/apartment.blend) in Blender 5.3. After saving edits, run these commands from the repository root.

```sh
blender -b blender/apartment.blend -P blender/export_model.py
npm test
npm run build
```

Commit the scene, updated export and generated `blender/model-lock.json` together. The tests and Vite check all three files against the exporter. Keep permanent geometry in the Blender scene. Use the Blender export workflow to regenerate from a saved scene when a local Blender installation is unavailable. Blender is optional for web development.

## Finishes

The Blender wall colour approximates RAL 9010 Pure white in sRGB (#F1F0EA). Use Blender Material Preview for the procedural pine grain, mottled tiles and wool weave. Solid mode uses matching base colours.

- [floors.py](blender/floors.py) rebuilds the three pine floors and tiled entrance from the stored room footprints. Boards run towards the windows. The 158–161 mm board widths, staggered joints and 300 mm tile grid are estimates from photos. Finished floor height remains zero.
- [tid.py](blender/tid.py) applies an opaque beige flatweave to the [IKEA TIDTABELL](https://www.ikea.com/nl/en/p/tidtabell-rug-flatwoven-beige-50561852/) at its existing 2000 × 3000 × 6 mm size.
- In the viewer, **Layers → Floor joints** toggles the seams. Enable sunlight or lamps and select **Lighting → Shaded** for Blender material colours throughout the apartment. Diagram uses the same geometry in ink and paper.

The remaining Python scripts are historical edits for specific scene revisions. Run them from inside the blender directory on copies of the corresponding scenes. Some require external assets or earlier revisions that are not included. Some measurements are estimates.

## Lighting

**Lighting → Show light fixtures** mirrors the Layers switch. Enable **Lamps** to restore hidden fixtures and control each of the 16 lights individually. Lighting reset shows the fixtures and returns to the unlit drawing.

Disable **Linework → Tint interior walls** to match the walls to the paper in Default and Diagram. Shaded keeps its material colours.

**Default** returns to the flat drawing. Choose **Diagram** or **Shaded** to resume the previous lights, or sunlight on first use. Fine ink dots mark shadows and contours show approximate lamp coverage. Choose **Shaded** for continuous lighting. The drawing stays flat while both light switches are off.

[Lighting controls](src/lighting.js) use Amsterdam local time, including daylight saving, and a 164° plan bearing. Now follows the clock. Editing the date or time pauses live updates and enables sunlight. Turn off sunlight and interior lamps to restore the drawing view. The ceiling continues casting shadows in section views. Fixture lights are approximate, with no photometric calibration or indirect light simulation.

## Cycles photography

Open `blender/apartment.blend` and choose **06 Photorealistic | Cycles** from the Scene menu. Press Numpad 0 for the living room camera. Select another camera under **Render only | Cycles → 06 | Architectural cameras** and press Ctrl + Numpad 0 to make it active. F12 renders a still. Use Image → Save As to save it.

- 3840 × 2160, AgX, 512 maximum samples, adaptive sampling and OpenImageDenoise. For a quick test, set resolution to 25%. CPU is the portable default. For local acceleration configure a compatible GPU in Preferences → System and choose GPU Compute in Render Properties.
- The sky and sun are set to 15 April 2026 at 11:00 Amsterdam time. Their directions are fixed. The six lamp powers, colour temperatures and exposure are starting estimates. Disable **06 | Practical lights** for daylight only. Adjust exposure in Color Management.
- The ceiling is included. Walls and ceiling share the same RAL 9010 finish. Window glass passes shadow rays to admit sunlight. There is no exterior neighbourhood model.
- The architecture and furniture collections are linked to scene 01. Edits to shared objects apply in both scenes. Keep photography-only additions inside **Render only | Cycles**. The browser exporter reads scene 01. The one-time setup in `blender/cycles_setup.py` is already applied.

## Designs

**Designs → 01 · Hall cupboard** enables the optional birch plywood study for the session. Focus cupboard sections the hall for inspection. The upper and washer doors operate independently. Named views remember the design state.

In Blender, enable the excluded collection **DESIGNS | 01 Hall cupboard** in the Outliner in scene 01 or 06. Each leaf pivots around its hinge. The exporter includes this collection without changing its saved visibility. The one-time modelling script is `blender/hall_cupboard.py`.

The fitted right side and back follow the digital model. Before fabrication, verify the actual walls, ceiling, skirting, hinge clearances, ventilation, appliance access and independent fixing for the upper unit on site.

## Birch sheet layout for Designs 02 and 03

The model assumes two full [15 mm birch B/BB panels](https://www.opmaatzagen.nl/en-nl/plywood-birch-b-bb?thickness=23693), each 2460 × 1220 mm. Request the shelf strips explicitly when ordering cut parts. Confirm usable sizes, grain direction, saw cuts and edge trimming before ordering.

| Sheet | Desktop blank (mm) | Long shelf strip (mm) |
| --- | --- | --- |
| A | 1367 × 767 including the sill tongue | 1778 × 220 |
| B | 1367 × 700 | 1778 × 220 |

Rip each strip parallel to the long sheet edge before crosscutting the desktop. The two shelf pieces finish at 1777.25 mm each along the wall. Scribe the balcony end to the angled return. The desktop halves meet over the pedestal. The left half has a 67 mm tongue and radiator vents. Allow separate stock for drawer parts and supports.

Model dimensions are estimates. The desk has front stiffeners and wall cleats. The shelf has nine conceptual concealed steel blades at 425 mm centres with recessed wall plates and one blade shared at the joint. The model omits machining pockets. Confirm a rated fixing for 15 mm ply and the expected book load before routing. Have a carpenter confirm actual spans, fixings, wall substrate, sill bearing, radiator clearance and intended loads before building.

### 04 · Kitchen worktop

Two bonded 1500 × 395 × 15 mm birch panels give a 30 mm top. Allow 5 mm at the wall for the clamp back, projecting 400 mm overall. Two [90 cm graphite TIPTOE legs](https://www.tiptoe.fr/nl-eu/products/poot-voor-werkblad?variant=52949095514454) clamp to the ends near the front edge. A [pair of BRACKET mounts](https://www.tiptoe.fr/nl-eu/products/set-van-2-bracket-wandbevestigingen?variant=53261035209046) supports the rear. The surface is 895 mm high under the 5 mm clamp lips. Both layers are solid.

Hardware profiles are approximate. Before cutting, verify wall substrate, concealed pipe routes, fixings, heat clearances and loaded span. Seal all exposed plywood edges. The bin has 20 mm to the valve and 208 mm above the lid. Check lid swing and allow for pulling it forward.
