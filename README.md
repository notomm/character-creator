<div align="center">

<img src="docs/img/icon.png" width="104" alt="Spatula">

# Character Creator

**Design characters, inside Spatula.**<br>
Six styles, from anime to pixel sprites. Rigged and ready to animate.

[![License: GPL v3](https://img.shields.io/badge/license-GPL--3.0--or--later-bfa226?style=flat-square)](LICENSE)
![Version](https://img.shields.io/badge/version-1.0.1-bfa226?style=flat-square)
![For Spatula](https://img.shields.io/badge/for-Spatula%201.0.0--beta.2%20or%20newer-555?style=flat-square)
![Languages](https://img.shields.io/badge/languages-English%20·%20Italiano-555?style=flat-square)

<a href="docs/Character%20Creator%20Manual.pdf"><img src="https://img.shields.io/badge/Read-the%20manual-bfa226?style=for-the-badge" alt="Read the manual"></a>
&nbsp;
<a href="https://github.com/notomm/kitchen-suite"><img src="https://img.shields.io/badge/Get-Kitchen%20Suite-333?style=for-the-badge" alt="Get Kitchen Suite"></a>

<br>

<img src="docs/img/preview.webp" alt="Character Creator: six styles, and props that follow the body">

</div>

## Video

https://github.com/user-attachments/assets/f7e7b91c-46cc-46af-8aa4-a78b664d224f


<br>

> [!NOTE]
> An official plug-in for **Spatula**, part of [Kitchen Suite](https://github.com/notomm/kitchen-suite): free, open tools for making
> games. The suite is in open beta, so expect rough edges and please [tell us what breaks](https://github.com/notomm/character-creator/issues).

> [!TIP]
> **No AI and no internet.** Every style is built by code from ready-made bodies and wardrobes. You make the choices.

## What it does

<img src="docs/img/styles.jpg" alt="Six styles, from anime to PS2 street">

<table>
<tr>
<td width="50%" valign="top">

### Shape and dress
Sliders for face and body, hairstyles you can mix, ready outfits and single pieces in your own colours. Clothes fit every body.
</td>
<td width="50%" valign="top">

### Hair you can shape
42 ready haircuts to grab, puff up and cut like clay, or draw your own locks.
</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/img/outfit.jpg" alt="Shape and dress"></td>
<td width="50%" valign="top"><img src="docs/img/hair.jpg" alt="Hair you can shape"></td>
</tr>
<tr>
<td width="50%" valign="top">

### Pixel sprites
Draw on one sprite and every direction and frame changes with it. Isometric and top-down angles, and sprite sheets with idle, walk and run.
</td>
<td width="50%" valign="top">

### Wheelchairs, crutches and mounts
Moving in every direction and frame, and missing limbs with one eraser. Horses, skateboards and rowing boats too.
</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/img/sprite.jpg" alt="Pixel sprites"></td>
<td width="50%" valign="top"><img src="docs/img/stance.jpg" alt="Wheelchairs, crutches and mounts"></td>
</tr>
<tr>
<td width="50%" valign="top">

### Objects and your own files
Ready hats, swords and wings, or your own GLB, VRM, glTF and OBJ as an object, clothes or hair.
</td>
<td width="50%" valign="top">

### Realistic people
A body of its own with sliders for age, build and features, and a PS2-era version of it.
</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/img/objects.jpg" alt="Objects and your own files"></td>
<td width="50%" valign="top"><img src="docs/img/realistic.jpg" alt="Realistic people"></td>
</tr>
</table>

- **Paint** on the model with layers, stickers and patterns, in every style.
- **References:** front, side and back pictures behind the character while you work.
- **Send to Spatula** with bones and expressions for animation and lip-sync, or save a **GLB** or a **sprite sheet**.
- In the scene they are ordinary models and sprites, so exports to **Godot, Unreal and Blender** contain them.

## Install

1. In Spatula open **Preferences ▸ Plug-ins** and pick **Character Creator** from *Official plug-ins*. You can also install `character-creator.zip` there.
2. Switch it on and reload Spatula.
3. Choose **File ▸ Open the Character Creator**.

Press <kbd>F1</kbd> there for the manual, or hover over any control and choose **Open in docs ›**.

## For developers

The code is in [`plugin/src/`](plugin/src).

| File | For |
|---|---|
| `recipe.js` | The data of a character (`project.characterCreator`) |
| `styles.js`, `facet.js`, `voxel.js`, `pixel.js`, `real.js` | The styles, their sliders and how each one is built |
| `model.js`, `wardrobe.js`, `rig.js` | Reshaping a base model, everything that can be worn, and the preview poses |
| `clay.js`, `grow.js`, `strands.js`, `salon.js`, `shade.js` | Hair: haircuts, guides, locks, the Hair style tab and the shade below it |
| `paint.js`, `studio.js`, `unwrap.js` | Layers and strokes, the Paint tab, and a patch of texture for every lock |
| `sprite.js`, `port.js`, `stance.js` | The Sprite tab, carrying drawn pixels back to the model, and the wheelchair and other stances |
| `items.js`, `depot.js`, `refs.js` | Objects, imported files and reference pictures |
| `export.js`, `view.js` | The GLB file and the 3D view |
| `host.js` | The only file that talks to Spatula |
| `tools/` | The scripts that build the packs in `assets/` from the original models |

- Install the folder with *Preferences ▸ Plug-ins ▸ Install*. Installing copies it, so install again after a change.
- The manual is [`docs/manual.html`](docs/manual.html), with its pictures in `docs/img`. `src/docs.js` shows it in Spatula's own manual window.
- How plug-ins work: [docs/PLUGINS.md](https://github.com/notomm/kitchen-suite/blob/main/docs/PLUGINS.md) in kitchen-suite.

## License

Character Creator is free software under the [GNU General Public License v3.0 or later](LICENSE).

## Credits

- **Realistic bodies, skins, hair and clothes:** **MakeHuman** (Data Collection AB, Joel Palmius, Jonas Hauquier and the MakeHuman team;
  more hair by Cortu, culturalibre, faydaen and toigo), CC0 1.0. [Details](plugin/assets/real/CREDITS.md).
- **Base models, hair, clothes, shoes and eyes of the other styles:** VRoid Studio sample models by **pixiv Inc. (VRoid Project)**,
  CC0 1.0. [Details](plugin/assets/anime/CREDITS.md). VRoid is a trademark of pixiv Inc.
- **three.js** r170, [MIT](plugin/src/THREE-LICENSE.txt).

This plug-in is not made or endorsed by pixiv or the MakeHuman project.

<p align="center"><sub>Made by the Kitchen Suite contributors.</sub></p>
