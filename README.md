# Huis

An interactive Three.js apartment model with orthographic, perspective, plan and first-person views, adjustable sections and measurement tools.

**View → Iso** is the default. **Perspective** orbits the same target with a 38 mm lens. Adjust Focal length from 8 mm for stronger perspective to 120 mm for a flatter view. The camera moves along the orbit radius to keep the subject framed. Drag to orbit and scroll or pinch to zoom. Saved views include the projection and lens.

**View → Align camera** keeps the orbit distance while snapping to top down, side on, the nearest square or diagonal heading, quarter turns or fixed elevation angles. Aim height moves the pivot and camera together. Snap 45° (S) aligns both heading and elevation.

Use **View → Room** in Iso, Perspective, Plan or elevation views. Select **Whole flat** or reset View to leave isolation. Walk and Outside return to the full model. Saved views include the selected room. Room boundaries are defined in `src/rooms.js` in metres.

**View → Walk** lets you walk with WASD, the arrow keys or the touch pad. Drag to look around. Enable **Correct verticals** to level the camera and adjust focal length. Drag vertically to shift the frame. **Save photo · PNG** captures either view with the current lighting and no controls.

**Rendering → Save 8K square · PNG** exports an 8192 × 8192 scene with the current style and camera. The square expands the shorter axis to keep the visible frame. Enabled drawing guides, dimensions and room names are included. Controls, compass, ruler and selection highlights are excluded.

**Layers → Floors** hides all apartment floors, including the slab, balcony, entrance gallery, thresholds and tile joints. Expand Floors to toggle Floor joints independently. Switching floors back on restores the chosen joint setting. Saved views include floor visibility. Floors start visible on reload.

**Cutaway** controls how much of the apartment is exposed. With **Follow camera** on, **Section** cuts through the walls as you orbit. For the whole flat in Iso or Perspective, choose **Dollhouse** to remove the nearest exterior walls and their fittings while keeping internal partitions and furniture intact. Cut from sets a fixed direction. Layer gap separates the building elements vertically.

**Layers → Door position** sits directly under Walls. Choose Open, Ajar or Closed. Enable Walls to use the selector.

**Layers → Walls** hides the apartment walls, door and window assemblies and section outlines together. Floors, furniture and the ceiling remain independently controlled. Walls start visible on reload. Saved views remember their visibility.

**Preferences → Remember settings on reload** is off by default. Enable it to retain settings across visits. Named views remain available independently.

**Preferences → Measurements & guides** controls labels, dimensions and the drawing grid. The grid, measurements and labels follow **Rendering → Linework → Line colour**. Choose lines, dots, crosses or dashes with spacing from 50 mm to 2 m. Major lines can mark every 2, 5 or 10 intervals. Dense subdivisions fade as you zoom out.

Room dimensions, manual distances and all five designs use the same end marks, type size and units. Auto shows apartment spans in metres and detailed dimensions in millimetres. Select millimetres or metres to use one unit throughout. Turn on individual design dimensions under **Layers → Designs**.

**Preferences → Saved views** lets you save, recall and delete views. New views capture the camera, design focus, cutaway, layers, hidden objects, designs, rendering controls, lamp switches, daylight instant, labels, guides and measurements. Recall freezes sunlight at the saved time. Choose **Now** to resume live daylight. Older views can only restore the settings they recorded. Resetting preferences keeps saved views.

Use **Copy link to view** for the current scene or **Copy link** next to a saved name. The URL includes the name and compressed settings. Anyone with the link can see them. Vercel serves social metadata and renders a 1200 × 630 JPEG from the same view, cached for a week. Older fragment links still open, but need copying again for individual social previews. Local Vite previews restore the view without running the Vercel functions.

**Layers** has expandable Furniture, Light fixtures, Fittings & appliances and Designs lists. Search by object name, or expand a group and select a name to highlight it. Select again to clear the highlight. Layer and object visibility changes fade over 220 ms unless reduced motion is enabled. Turning a parent off and on preserves the individual choices. Saved views include hidden items. Layers reset restores all objects and design defaults.

**Layers → Furniture** fades loose furniture, artwork and portable lamps together. Reduced motion switches instantly.

**Rendering → Shaded** shows plywood grain and layered edges. For performance, 3D and Walk render reflections on up to two nearby visible window banks. Other panes use angle-dependent tint, as do windows during camera flights, room isolation, section slices and exploded views.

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

The apartment starts in Blender. The exporter writes the geometry and an object catalogue to JSON. In the browser, [`twin.js`](src/twin.js) groups those objects for drawing and [`main.js`](src/main.js) turns the groups into an interactive Three.js scene.

### Model and exports

| File | What it does |
| --- | --- |
| [`blender/apartment.blend`](blender/apartment.blend) | The editable master. Scene 01 supplies the full-height apartment for the viewer. Scene 06 is set up for Cycles photography. |
| [`blender/export_model.py`](blender/export_model.py) | Converts Blender coordinates to Three.js coordinates and exports geometry, object names, layers, material colours and hinge data. |
| [`public/model.json`](public/model.json) | Contains the apartment and optional designs. Its catalogue links each named object to the triangles that make it up. |
| [`public/outside.json`](public/outside.json) | Holds the street geometry so the viewer can load it separately when you enter Walk or Outside. |
| [`site-levels.json`](site-levels.json) | Records the estimated height of the apartment floor above the pavement, shared by the viewer and [`blender/outside.py`](blender/outside.py). |
| [`blender/model-lock.json`](blender/model-lock.json) | Stores hashes of the master, exporter and both JSON exports so stale files can be detected. |

Most other [Blender scripts](blender/) record one-off edits. For example, [`hall_cupboard.py`](blender/hall_cupboard.py) created the existing cupboard and [`cycles_setup.py`](blender/cycles_setup.py) created Scene 06. Check what a script creates or replaces before running it on the current master.

### Viewer and controls

| File | What it does |
| --- | --- |
| [`src/main.js`](src/main.js) | Sets up the scene and render loop. Connects controls to camera modes, layer visibility, door movement, section cuts, exploded views and measurements. |
| [`src/twin.js`](src/twin.js) | Groups geometry that can be drawn together while keeping moving parts and switchable layers separate. Restores Blender colours, tests walking positions against walls and saves viewer preferences in local storage. |
| [`index.html`](index.html), [`src/style.css`](src/style.css) | Define the viewer controls and their layout on desktop and phones. |
| [`src/controls.js`](src/controls.js) | Handles navigation between control groups and distinguishes a slider drag from a vertical scroll on touchscreens. |
| [`src/cameraFlight.js`](src/cameraFlight.js) | Captures camera positions and framing, then interpolates between views during a flight. |
| [`src/photography.js`](src/photography.js) | Keeps verticals parallel in Walk, exports PNGs and handles the fade when furnishings change. |
| [`src/squareRender.js`](src/squareRender.js) | Renders overlapping tiles and streams PNG strips for square exports. |
| [`src/rooms.js`](src/rooms.js) | Defines room footprints, initial viewing directions and the clipping boundaries used by Isolate room. |
| [`src/designDimensions.js`](src/designDimensions.js) | Draws dimension lines, end marks and labels for apartment spans, measurements and designs. Anchors follow the model as the camera moves or the view explodes. |

For example, if a portable lamp stays visible when you turn off **Furnished**, check how `portableLamp()` in `twin.js` matches its Blender name. If the lamp disappears but still lights the room, check its switch and light source in `lighting.js`.

### Drawing, lighting and materials

See the [Shaded lighting roadmap](LIGHTING-TODO.md) for planned Cycles comparisons and quality settings.

| File | What it does |
| --- | --- |
| [`src/linework.js`](src/linework.js) | Draws visible edges and tracks the silhouettes of curved furniture as the camera moves. |
| [`src/occlusion.js`](src/occlusion.js) | Uses scene depth to add soft shading where surfaces meet. |
| [`src/flatColour.js`](src/flatColour.js) | Applies material colours, paper tint and optional hard shadows. |
| [`src/lighting.js`](src/lighting.js) | Calculates the sun’s position, connects lamp switches to their light sources and sets up surface materials and shadows. |
| [`src/diagram.js`](src/diagram.js) | Turns sunlight, lamp light and shadows into the fine dotted shading used in Diagram mode. |
| [`src/sky.js`](src/sky.js) | Builds the sky gradient from the sun’s elevation and direction. |
| [`src/windows.js`](src/windows.js), [`src/mirrors.js`](src/mirrors.js) | Group window panes by plane and identify mirror faces for reflections. |
| [`src/outside.js`](src/outside.js) | Loads the street meshes and applies the brick and mortar pattern. |
| [`src/finishes.js`](src/finishes.js) | Uses exported floor UVs, texture scales and bump heights to recreate grain, tile variation, fabric and plaster in Shaded and Diagram. |
| [`src/plywood.js`](src/plywood.js) | Maps grain to each board and draws the veneer layers along exposed edges. |
| [`src/prints.js`](src/prints.js) | Uses [`src/prints.json`](src/prints.json) to match picture frames to images in [`public/prints/`](public/prints/). [`blender/gallery_prints.py`](blender/gallery_prints.py) packs the images into the Blender scene. |

### Checks and diagnostics

[`package.json`](package.json) defines the npm commands. Run them from the repository root.

- [`scripts/check-model.mjs`](scripts/check-model.mjs) compares the source and export hashes with the lock file. Both [`vite.config.mjs`](vite.config.mjs) and the test suite run this check.
- `npm test` runs [`check.mjs`](scripts/check.mjs) for model consistency and design fit, [`solar.mjs`](scripts/solar.mjs) for sunlight and sky colours, and [`camera.mjs`](scripts/camera.mjs) for camera transitions and corrected perspective.
- [`scripts/seam.mjs`](scripts/seam.mjs) and [`scripts/verify_three.mjs`](scripts/verify_three.mjs) are standalone diagnostics for unwanted edges at specific wall joins.

## Updating the model

Open [blender/apartment.blend](blender/apartment.blend) in Blender 5.3. After saving edits, run these commands from the repository root.

```sh
blender -b blender/apartment.blend --python-exit-code 1 -P blender/export_model.py
npm test
npm run build
```

Commit the scene, both JSON exports and the generated `blender/model-lock.json` together. Keep permanent geometry in the Blender scene. Use the [Blender export workflow](.github/workflows/blender-sync.yml) to regenerate from a saved scene when a local Blender installation is unavailable. Blender is optional for web development.

## Finishes

The Blender wall colour approximates RAL 9010 Pure white in sRGB (#F1F0EA). Use Blender Material Preview for the procedural pine grain, mottled tiles and wool weave. Solid mode uses matching base colours.

- [floors.py](blender/floors.py) rebuilds the three pine floors and tiled entrance from the stored room footprints. Boards run towards the windows. The 158–161 mm board widths, staggered joints and 300 mm tile grid are estimates from photos. Finished floor height remains zero.
- [tid.py](blender/tid.py) applies an opaque beige flatweave to the [IKEA TIDTABELL](https://www.ikea.com/nl/en/p/tidtabell-rug-flatwoven-beige-50561852/) at its existing 2000 × 3000 × 6 mm size.
- In the viewer, **Layers → Floors → Floor joints** toggles the seams. Enable sunlight or lamps and select **Rendering → Shaded** for Blender material colours throughout the apartment. Diagram uses the same geometry in ink and paper.

The remaining Python scripts are historical edits for specific scene revisions. Run them from inside the blender directory on copies of the corresponding scenes. Some require external assets or earlier revisions that are not included. Some measurements are estimates.

## Rendering

**Rendering → Style** groups Two Tone, Tonal, Flat Colour, Diagram, Shaded, Path Tracing and X-ray. X-ray shows edges through surfaces and can be saved in a view. It resets on reload.

**Path Tracing** uses [three-gpu-pathtracer](https://github.com/gkjohnson/three-gpu-pathtracer) for progressive global illumination. Stop orbiting for 400 ms to start. Increase Samples to reduce noise and Bounces for more indirect light. Changing the view starts a new exposure. The renderer loads on demand and requires WebGL 2 floating-point render targets.

**Denoise** suppresses isolated bright samples and smooths nearby tones. Lower it to bring back fine texture. Adjusting this setting or the cinematic effects reuses the current trace.

**Rendering → Cinematic effects** adds depth of field, RGB shift, glow, vignette, warmth and film grain before labels and controls. All six start at zero. Increase Depth of field and tap a surface to focus. The tilted focus plane passes through the selected point as you orbit. Reset focus returns to automatic focus. Measurement takes priority when active. Use ↺ to clear just the effects.

**Save traced frame · PNG** captures the current viewport with annotations. Tracing is capped at 0.9 megapixels before upscaling to the viewport. The 8K square export is available in the other styles. The trace uses the apartment meshes, Blender colours, maps, sun and switched lights. Window glass is treated as clear, and procedural finishes, live precipitation, section caps and the drawing grid are preview-only.

**Tonal** shades the apartment between the Paper colour and Line colour in Rendering → Linework. Try ink `#2346A0` on paper `#F1F0EA` for Delft blue. Studio keeps the light fixed at any hour and lets it pass through the ceiling. Amsterdam sun follows the daylight controls and stops casting shadows at night. Lamps lighten surfaces towards the paper colour.

Start with continuous shading or choose 8, 5 or 3 tones for stepped fills. Occlusion, glass and strokes overlay the fills. Set stroke and occlusion to zero for a cleaner silhouette. Tonal starts at 55% depth, 100% contrast, 35% shadow strength, 20% occlusion and a 0.4 px stroke. Artwork turns the monochrome prints on or off.

**Weather** effects start off. The compass still shows current Amsterdam conditions, independently of manual daylight. Forecast scrub moves the readout to the chosen hour. The viewer uses [Open-Meteo](https://open-meteo.com/) at 52.36° N, 4.93° E. Live weather refreshes every 30 minutes. Forecast scrub selects an hour up to 48 hours ahead, moving the Amsterdam sun and weather together. Saved views keep the mode and relative offset. Choose Off or edit a daylight input for manual lighting.

Cloud cover softens direct shadows in daylight styles. Walk and Outside show a stylised sun when in view. Rain, snow cover, fog, window mist and storm light are visual approximations. Reduced motion disables falling motion and lightning. Slow devices can show static streaks while idle. Weather is separate from clear-sky Sun Study calculations.

**Sun Study** estimates direct sun on the apartment in Amsterdam local time. Choose a season preset or an exact date. Morning runs until noon, afternoon from noon to 18:00 and evening from 18:00 onwards. Custom windows stay within one day. Blue means zero hours. Red starts at eight hours across all dates and windows. Auto-fit sets red to the daylight duration in the selected window. In Instant mode, scrub the clock to see sun and shade at any minute. Sun hours mode shows maximum floor hours and the share of floor receiving at least three hours. A sunny parapet can shade the deck below. The cutaway omits the exposed gallery posts but includes their shadows.

A worker samples clear-sky visibility every 15 minutes on a 6.25 cm grid, reusing samples for the active date and geometry as the window changes. Camera cuts leave the physical walls and ceiling in place. Visible furnishings cast shadows and glazing passes sunlight. Thin details and shadow boundaries are approximate. The study excludes neighbouring buildings, weather and reflected light. Saved views retain the study settings.

**Thermal Camera** simulates apparent surface temperatures in °C. The crosshair samples the surface before blur and noise. The scale shows the palette limits. Narrow **Sensitivity** to reveal small differences. Pick Iron, Rainbow, White-hot or Black-hot. Set the outdoor temperature, thermostat and heating, then use Daylight to place moving sun patches and Indoor lighting to control lamp halos. Saved views retain these settings.

This is an illustration, not a temperature measurement or a building energy model. Room offsets, conduction, panel output, air plumes and lamp heating are estimates. Switching heating off shows a compressed cooldown over four seconds. The small bedroom radiator follows the window width with an estimated 700 mm height and a single 22 mm deep ribbed panel to clear the storage door.

**Time spent** is shared by Watercolour, Pencil and Crayon for the current session. The logarithmic slider starts at 1 minute with room shapes and a few silhouette strokes. At 10 minutes the main divisions and furniture blocks appear. By 1 hour smaller objects and materials are visible. The remaining time refines the linework up to the full drawing at 100 hours, the default. Loading a saved view leaves the slider where it is.

**Abstraction** remains available for Risograph and Papercraft. At 0 the original drawing is unchanged. Small objects and joints disappear first. Furniture loses its outlines, then only the largest pieces remain. At the top of the range the floor finishes merge by room and the open 3D view cuts the partitions down to the plan. This leaves the layer switches unchanged.

**Crayon** uses surface-anchored wax strokes and overlapping outlines. Filled areas ranges from outlines alone to full coverage. Coloured lines shifts the contours from dark ink to local wax colours. Expand Crayon texture for Scribble amount, Wobble, Brightness and Paper texture. Age ranges from 3 to 12, with looser colouring at younger ages. Crayon thickness changes both the width of the wax marks and their outlines. Saved views retain all eight Crayon settings.

**Pencil** draws in graphite using material brightness and studio shadows. Hatching follows the planes of the model. Adjust Line weight for the contours, Black shadows for solid fills and Paper warmth for the base tone. Pencil darkness, hatch density, smudge amount, line wobble and paper texture refine the drawing.

**Papercraft** gives surfaces a matte card finish. Adjust colour saturation, fold line darkness, facet amount and shadow softness. Both styles use the Flat Colour stroke width, save their settings with views and support square PNG export.

**Risograph** separates the flat drawing into navy and coral inks. Choose custom colours or enable a third ink. Misregistration shifts the plates in screen pixels and Grain adjusts the paper and ink texture. Overlapping plates multiply their colours.

**Watercolour** spreads pigment beyond ink outlines with Bleed. Pale furniture takes a deeper wash in plan view. Set Artistic licence to zero for material hues. Choose North Sea, Orchard, Terracotta, Dusk, Wildflower or Lagoon. Washes cover the whole model, including pale doors, ceilings and fittings. Adjacent wall faces take different washes. Randomise colours selects a new seeded mix. Imperfections adds optional uneven washes, speckles and edge wobble. These marks and the grain in both print styles follow the apartment as the camera moves. The blank paper stays fixed. Saved views retain these settings, the palette and seed. Both styles use the Flat Colour stroke width.

**Flat Colour** uses the Blender material colours with a single tone per floor finish. Start with 75% saturation, 15% paper influence, 90% contrast and a 0.7 px stroke. **Artwork** simplifies the gallery prints to a limited palette. Switch it off for blank frames. **Flat shadows** adds a single 13% ink tint where objects block the sun. The hidden ceiling is excluded here so daylight reaches the cutaway. Choose a daytime hour in Amsterdam to see the effect.

**Rendering → Show light fixtures** mirrors the Layers switch. Enable **Lamps** to restore hidden fixtures and control each of the 16 lights individually. Rendering reset shows the fixtures and returns to the unlit drawing.

Disable **Rendering → Linework → Tint interior walls** to match the walls to the paper in Two Tone and Diagram. Shaded keeps its material colours.

**Two Tone** returns to the flat drawing. Choose **Diagram** or **Shaded** to resume the previous lights, or sunlight on first use. Fine ink dots mark shadows and contours show approximate lamp coverage. Choose **Shaded** for continuous lighting. The drawing stays flat while both light switches are off.

[Lighting controls](src/lighting.js) use Amsterdam local time, including daylight saving, and a 164° plan bearing. Now follows the clock. Editing the date or time pauses live updates and enables sunlight. Turn off sunlight and interior lamps to restore the drawing view. The ceiling continues casting shadows in section views. Fixture lights are approximate, with no photometric calibration or indirect light simulation.

## Cycles photography

Open `blender/apartment.blend` and choose **06 Photorealistic | Cycles** from the Scene menu. Press Numpad 0 for the living room camera. Select another camera under **Render only | Cycles → 06 | Architectural cameras** and press Ctrl + Numpad 0 to make it active. F12 renders a still. Use Image → Save As to save it.

- 3840 × 2160, AgX, 512 maximum samples, adaptive sampling and OpenImageDenoise. For a quick test, set resolution to 25%. CPU is the portable default. For local acceleration configure a compatible GPU in Preferences → System and choose GPU Compute in Render Properties.
- The sky and sun are set to 15 April 2026 at 11:00 Amsterdam time. Their directions are fixed. The six lamp powers, colour temperatures and exposure are starting estimates. Disable **06 | Practical lights** for daylight only. Adjust exposure in Color Management.
- The ceiling is included. Walls and ceiling share the same RAL 9010 finish. Window glass passes shadow rays to admit sunlight. There is no exterior neighbourhood model.
- The architecture and furniture collections are linked to scene 01. Edits to shared objects apply in both scenes. Keep photography-only additions inside **Render only | Cycles**. The browser exporter reads scene 01. The one-time setup in `blender/cycles_setup.py` is already applied.

## Designs

**Layers → Designs** lists the five designs first. Designs only hides the apartment around the enabled designs. Select a design name for three toggles. Focus frames it in place, Isolate shows it with its enabled accessories, and Plan lays out front and side elevations, a top view and an axonometric drawing. The sheet shows closed joinery without accessories. To return to the apartment, use ← Flat in the Controls header, press the active button again or press Escape.

**00 · Breakfast bar** includes the plywood top, edge and supporting wall. The wine rack and bottles have a separate accessory switch. Stools remain under Furniture.

**01 · Hall cupboard** enables the optional birch plywood study for the session. Focus sections the hall for inspection. The upper and washer doors operate independently. Named views remember the design state.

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
