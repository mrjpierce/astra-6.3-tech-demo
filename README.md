# Astra — Night Harbor

[![North Quay at night with rain, illuminated cranes, and a cargo ship reflected in the harbor](docs/north-quay.jpg)](https://mrjpierce.github.io/astra-6.3-tech-demo/)

A real-time WebGL 2 scene of a working container terminal in the rain. The scene opens on North Quay. Drag to follow the lamps down the pier or switch to Waterline for a closer look at the ship.

## Run locally

From this folder, start a static server with Python 3.

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Open [the harbor](http://127.0.0.1:8000/) in a browser with WebGL 2 enabled. Use Ctrl+C in the terminal to stop the server. Opening the HTML file directly from the filesystem can prevent JavaScript modules from loading.

## GitHub Pages

Copy the site files to the root of the branch you want to publish. Keep `index.html`, `style.css`, `astra.svg`, and all the JavaScript modules together. In the repository's Pages settings, select branch deployment and the root directory of that branch. All project URLs are relative, so the same files work at a repository subpath. There is no build step or server-side code.

## Controls

| Action | Control |
| --- | --- |
| Look around | Drag with a mouse or finger |
| Zoom | Scroll or pinch |
| Reset the current view | Double-click or press R |
| Change cameras | Left and right arrows, or 1–4 |
| Pause or resume motion | P or Space |
| Toggle harbor audio | M |
| Change rain, wind, exposure, or quality | Sliders button |
| Show or hide controls | H, or tap the hidden interface to bring it back |
| Full screen | F when supported by the browser |

Sound starts muted. The animation starts paused when the device requests reduced motion. Auto quality adjusts resolution to maintain motion on slower devices. Select Performance to reduce GPU load further.

## How it works

- `geometry.js` generates triangle meshes, builds an atlas of lettering from system fonts, and supplies a deterministic random number generator.
- `harbor.js`, `containers.js`, `cranes.js`, and `ship.js` construct the scene in meters with Y up. The quay is at zero and the waterline is 1.15 m below it.
- `engine.js` runs the WebGL 2 passes. Static geometry shares a vertex buffer. The pendants, their illumination, and their reflections follow the same moving positions.
- `shaders.js` handles material weathering, clouds, wet concrete, the sea, and instanced rain. Two mirrored views supply the pavement and sea reflections. A displaced wave grid, layered directional wave slopes, and an animated ripple texture break up the reflections.
- `main.js` manages cameras, input, animation timing, and adaptive resolution. `audio.js` synthesizes stereo rain, waves, wind, and an occasional distant horn using Web Audio.

The renderer uses real-time approximations. The sea reflects a perturbed mean plane. Shadow maps are baked at the neutral positions of the three nearest lamp mounts. Screen-space contact shadows and bloom are applied to the final view. No external models, textures, audio clips, libraries, or remote services are required.
