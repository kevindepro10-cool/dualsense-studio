# DualSense 3D Studio

Explore the DualSense controller from every angle: an interactive 3D web app with a freely rotatable model, six color options, and animated controls. Built with **Three.js** and **Vite**.

![Desktop view of DualSense 3D Studio with a white controller and color picker](docs/images/website-desktop.png)

## Features

- **Explore the 3D model:** rotate, zoom, and inspect details with your mouse or touchscreen.
- **Choose from six colors:** Glacier White, Midnight Black, Cosmic Red, Starlight Blue, Galactic Purple, and Nova Pink.
- **Switch between seven camera views:** studio, front, back, top, bottom, side, and trigger detail.
- **Interact with the controller:** click its buttons, enable automatic rotation, or enter fullscreen mode.
- **Use it on desktop or mobile:** a responsive interface with mouse, touch, and keyboard controls.

## Model details

These views show the textured 3D model as it appears in the studio.

| Front | Back | Triggers and shoulder buttons |
| --- | --- | --- |
| ![Front of the 3D controller showing its touchpad, sticks, and buttons](docs/images/model-front.png) | ![Back of the 3D controller showing its shell and grips](docs/images/model-back.png) | ![Close-up of the 3D controller's triggers and shoulder buttons](docs/images/model-triggers.png) |

## Website preview

**Color selection and camera views**

Starlight Blue with the camera menu open. Change the controller's color and viewing angle independently.

![Website with a blue DualSense controller and the camera view menu open](docs/images/website-blue.png)

**Mobile view**

Color selection and camera controls remain accessible on a phone. Drag with one finger to rotate and pinch with two fingers to zoom.

<img src="docs/images/website-mobile.png" alt="Mobile view of DualSense 3D Studio with the controller and color picker" width="280">

## Getting started

On Windows, download and extract the complete project, then **double-click `start.bat`**. The launcher handles setup automatically and opens the website in your browser. An internet connection is required for the first launch.

The included `scripts/setup.ps1` uses a compatible Node.js installation if one is available. If Node.js is missing or too old, it downloads a compatible LTS release from `nodejs.org`, verifies its SHA256 checksum, and installs it inside the project at `.runtime/node`. No administrator privileges are required. It then installs the project packages; subsequent launches reuse the existing setup.

Keep the console window open while the website is running. To stop the server, close the window or press `Ctrl+C`.

To install without starting the server:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/setup.ps1 -InstallOnly
```

Alternatively, run `npm install` once in the project folder, then start the app with `npm run dev`. Vite displays the local URL in the terminal. Run `npm run build` to create the production build in `dist/`.

When uploading to GitHub, include the **`scripts` and `docs`** folders and the **`.gitignore`** file so that setup and README images work. `node_modules`, `dist`, and `.runtime` are generated automatically and should be excluded from the repository.

## Controls

- Drag with your mouse or finger to rotate the controller. Use the mouse wheel or pinch with two fingers to zoom.
- The buttons at the top control automatic rotation, reset, and fullscreen mode. Use the view menu at the bottom right to select a camera position.
- Keyboard: arrow keys rotate, `+` and `−` zoom, Space toggles automatic rotation, `R` resets the view, `F` toggles fullscreen, and `1` through `6` select a color.

## 3D model credits

The **PS5 Controller** model by [Taohid Animation](https://sketchfab.com/3d-models/ps5-controller-b7bb9c5102a04cb0b1966c6d02bad7d6) is licensed under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/). The GLB comes from [Kollynce/dualsense-controller](https://github.com/Kollynce/dualsense-controller). This app preserves the embedded textures and normal maps, recolors only the removable shell panels and touchpad, adjusts the viewing direction for the studio, and animates the controls when clicked. Further details are available in [dualsense-hq-ATTRIBUTION.md](assets/models/dualsense-hq-ATTRIBUTION.md).

A local fallback model is used only if the high-detail model cannot be loaded.
