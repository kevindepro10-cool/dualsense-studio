# DualSense Model Source and Attribution

**PS5 Controller** by **Taohid Animation**, licensed under **Creative Commons Attribution 4.0 International (CC BY 4.0)**.

- Original creator: [Taohid Animation](https://sketchfab.com/taohidanimation)
- Original work: [PS5 Controller](https://sketchfab.com/3d-models/ps5-controller-b7bb9c5102a04cb0b1966c6d02bad7d6)
- License: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Sharing, modification, and commercial use are permitted. Attribution and the license link must be retained, and changes must be indicated.
- Public mirror of the original GLB: [Manav-Sonawane / Playstation-Revamp](https://github.com/Manav-Sonawane/Playstation-Revamp/blob/main/public/ps5_controller.glb)
- Prepared version with separate parts used in this project: [Kollynce / dualsense-controller](https://github.com/Kollynce/dualsense-controller/blob/main/controller/dualsense.glb). Thanks for splitting connected components, baking transforms, and adding semantic names. Its [original attribution](https://github.com/Kollynce/dualsense-controller/blob/main/controller/ATTRIBUTION.md) is retained alongside the source assets.

## Changes Made in This Project

The original model's main geometry, UVs, normals, and embedded textures are preserved. Blender was used to transform coordinates, group interactive nodes, set local pivots, and separate material instances; project the existing four face-button texture decals onto the curved button surfaces; replace inconsistent D-pad decals with thin gray arrows; adjust the roughness and metallic properties of plastic and rubber; separate the left and right sections of the light bar; and add empty nodes for touch positioning and attaching future effects. An editable Blender project with packed textures and a self-contained GLB were generated.

These changes do not alter the original model's CC BY 4.0 license. This demo is not an official Sony product or a dimensionally accurate CAD model. PlayStation, DualSense, and related marks belong to their respective owners; the model license does not grant trademark rights or imply official endorsement.

## Source Verification Record

On 2026-10-28, a query to Sketchfab's official public model API returned `license.slug=by`, the license URL `creativecommons.org/licenses/by/4.0/`, the author Taohid Animation, and `isDownloadable=true`. The record is stored in this asset module at `source/third-party/taohid/sketchfab-model-metadata.json`. The `asset.extras` fields in both the downloaded original GLB and the GLB with separate parts contain matching author details, the original work link, and the CC-BY-4.0 statement. No downloaded scripts were executed.
