# Character Creator for Spatula

Design characters in their own full-window editor. Open it from **File ▸ Open the Character Creator** or the Inspector. New here? Start with [the guide](GUIDE.md).

**Version 1.0.0** has six styles: anime, low-poly, voxel, 2D pixel, realistic and PS2 street (the look of open-world games of the early 2000s). A new character starts with the choice of a style. The first four share the same two bodies, sliders, hairstyles, clothes, accessories and colours, so one character can change style at any time. 3D characters go to Spatula's scene rigged and ready to animate; pixel characters go there as a sprite, or leave as a sprite sheet.

## Install

Preferences ▸ Plug-ins ▸ install `character-creator.zip` (or this folder), switch it on, then reload Spatula.

To remove it, uninstall it there. Projects keep opening. Characters in the scene are ordinary models and stay; Spatula keeps the plug-in's data in the file, so installing it again lets you edit them again.

## Use

- **Characters:** several per project (the list at the top), each with a name, a style, a female or male base and a height.
- **Style:** chosen when a character is made, and changed at any time in the Character tab. Each has its own settings. *Low-poly:* stylised proportions (big head, thin limbs, large hands and shoes) or tall ones, how hand-painted the textures look, polygons, texture size, smooth or faceted surface. *Voxel:* blocks, colours, head size, limbs. *2D pixel:* size in pixels, colours, head size, limbs, view from above, outline, 1, 4 or 8 directions, and a camera angle: *Front-on*, *Isometric* (30° from above, 8 directions, as in isometric role-playing games), *High up* (50°), or any angle up to 60°. Voxel and pixel also have eye shapes and a mouth switch in the Face tab.
- **Try a pose:** T-pose, relaxed, idle, walk and run, only in the preview. 3D files always hold the T-pose.
- **Face** and **Body:** eyes, skin and brow colours, then 18 and 14 sliders. *Surprise me* sets them at random; the arrow next to a section puts it back.
- **Hair:** 7 hairstyles. *Whole* changes everything; *Fringe* and *Back* mix two styles. Pigtails, length and volume, and colours for the hair, the tips and the ornaments.
- **Hair style:** 17 ready anime haircuts and 25 realistic ones, all made from artists' hair. *Move*: grab the hair anywhere and drag, and everything around it follows like clay; *Hair that follows* sets how far. *Volume* puffs it up (Shift presses it down), *Cut* cuts along a line, *Extra lock* draws loose locks on top, *One lock* picks a single lock to shorten or delete. On the right: length, volume, waves and ends for all the hair, clips and ribbons on or off, and hairstyle files to use on other characters. *Start from nothing* grows hair between guide lines that you draw, with brushes and sliders of its own; that hair follows the head as one piece, without bones.
- **Outfit:** 11 ready outfits (with a skin-tight bodysuit), or single tops, bottoms, socks, shoes and gloves. Everything fits both bodies. Each piece has up to three colours (cloth, second colour, details).
- **Extras:** ears and horns, headwear, glasses and neckwear, with size and position.
- **Objects:** 16 ready ones (hats, crown, cane, sword, shield, umbrella, backpack, wings and others) and your own files: GLB, glTF, VRM or OBJ, picked with *Import a file* or dropped on the character. Click an object to pick it, drag to move it. Choose what it follows (head, hands, back, hips…), its size, angle and colours; *Other hand* mirrors it.
- **Your own clothes and hair:** an imported file can be an *object*, *clothes* or *hair*. Clothes with a skeleton (Mixamo, VRM and similar names) are laid on the body by their bones, also when their arms hang down. Others are fitted by shape: pick what they cover, then adjust. Imported hair can be shaped and cut in *Hair style*. Imported things can be painted, are kept in the project and go into the exported file.
- **PS2 street:** the realistic body, clothes and hair with few triangles, small pictures and light that is worked out at the corners only, as games did around 2004. Settings: sturdy limbs, detail and texture size. It switches to and from realistic without losing anything.
- **Realistic:** a body of its own from MakeHuman, with about 60 sliders (age, muscle, weight, features, details of eyes, nose, lips, jaw and ears), 10 skins for each sex, 21 hairstyles, eyebrows, eyelashes and clothes that follow every body shape. It is lit like a soft studio, and its files hold normal real-time materials. When you switch between realistic and the other styles, the other look, with its paint, is kept and comes back.
- **Paint:** drag on the character to paint it, in every style. Strokes cross the seams of the texture, and mirror to the other side if you want. The part you touch is chosen for you.
  - Brush, eraser, fill (a piece, a similar colour or everything), soften, stickers (shapes, words, your own picture) and colour picker. A pen's pressure sets the brush size.
  - Up to 12 layers for each part, with opacity and four ways to blend. Patterns (stripes, pinstripe, checks, dots, fade) come as a layer.
  - Every hair lock, eye and shoe is painted by itself. *Only this lock* keeps a stroke on one lock; *Fill* set to *Piece* colours a whole lock.
  - *Flat* shows the texture beside the character; you can paint on both. *Only this part* hides the rest. *Guide* saves the texture with the mesh on it, to paint in another program, and *Import* brings it back as a layer.
  - Paint belongs to the garment or hairstyle: take it off and put it on again, and the paint is still there. Hats, glasses and horns have only colours.
  - In 2D pixel you paint the model behind the sprite, and see the sprite beside it.
  - Keys: `B` brush, `E` eraser, `G` fill, `S` soften, `T` sticker, `I` pick colour, `M` mirror, `[` `]` size, `Shift`+click straight line, `Alt`+click pick a colour, `Space` or right drag turns the view.
- **Sprite** (2D pixel): a pixel editor for the sprite itself.
  - Pencil, eraser, fill, line, rectangle, shade, colour picker and restore; two colours (left and right button), brush sizes, mirror, grid, previous frame, the sprite's own colours and a moving preview.
  - *All views:* what you draw goes onto the 3D character, so every direction, pose and frame shows it in exactly that colour.
  - *Eraser:* *Clothes* takes clothes and hair away and the skin below comes back. *Body* takes an arm or a leg away, *Both* takes it with its sleeve or trouser leg, for characters with a limb difference. Start on an arm and only that arm changes.
  - *Draw as Paint* colours what is there; pixels beside the figure are added to it. *Draw as Object* makes a solid thing, also over the figure. *Round* makes it as deep as it is wide, so a hat drawn from the front is right from every side; without it you set the thickness. Draw from the side as well to add what the front does not show.
  - *Draw at eye level* shows the figure straight on while the sprites keep an angle from above.
  - *This frame:* changes one frame in one direction only. Here any pixel can be cleared.
  - *Only the piece I start on* keeps a stroke on one sleeve or garment. *All the way around* also changes the side you don't see.
  - Drawn and erased places are layers in the Paint tab (*Drawn on the sprite*, *Cut away on the sprite*), so they can be hidden or deleted. They show in the other anime-family styles and in GLB files too, and so do added pixels and objects.
  - Keys: `B` pencil, `E` eraser, `G` fill, `L` line, `U` rectangle, `D` shade, `I` pick colour, `R` restore, `X` swap colours, `M` mirror, `[` `]` size, `,` `.` frame, `1`–`8` direction, `Space` or middle drag moves the view, `Alt`+click picks a colour, `Shift`+click straight line.
- **Sits on or holds** (2D pixel, in *Character* and *Sprite*): a wheelchair, crutches, a walker, a chair, a skateboard, a horse or a rowing boat, in every direction and frame. The body sits, the hands stay on the rims, grips, reins or oars; wheels, hooves and oars move in *Walk* and *Run*. The boat is cut off at the waterline, to stand on water tiles. Its own colours, height and size. It goes together with missing limbs.
  - *Seated* and *Riding* give only the pose. Draw the thing yourself with *Draw as Object* and *Stands on the ground*: a throne, a raft, a dragon.
  - Pixels drawn on a wheelchair or a horse stay with it, but do not turn with its wheels or legs.
  - It is only for sprites: the 3D styles and GLB files leave it out, and so they do with objects that stand on the ground. *Send to Spatula* puts the first Idle frame in the scene; the animations are in the sprite sheet.
- **Expressions** (on the right) are a preview. Blink, the vowels and the emotions stay in the character and follow its new face.
- **Send to Spatula** puts the character in the scene as a rigged model with Mixamo bone names. Apply an animation library from the Kits panel, use the Face panel, or lip-sync it to a voice. After a change, **Update in the scene** gives that model its new look and keeps its place and animations; **Add a copy** makes another one.
- **Save as GLB** (the arrow) writes a file for Godot, Blender and other programs.
- **2D pixel:** *Send to Spatula* puts the front view in the 2D scene, with its arms apart for Rigging ▸ Auto-rig. The arrow saves a PNG sheet: 8 columns, one row for each pose (Idle 4 frames, Walk 8, Run 8) and direction (towards you, then clockwise seen from above).
- **References:** add PNG, JPG or WebP pictures or drop them on the view. `front`, `side` or `back` in a file name picks the view. Drag a picture or its corners in its own view, or use the numbers on the right: position, height, rotation, opacity, mirror, in front of the figure, lock and hide.
- **Groups** move, scale and fade several pictures together. Pictures added together start in one group.
- **View:** `1` front, `2` side (the character's left), `3` back, `4` face, `5` 3D. Drag to orbit, right drag to move, wheel to zoom.
- `Ctrl+Z` / `Ctrl+Y` undo inside the editor. In Spatula, one visit to the editor is one undo step. `Ctrl+S` saves the project, `Esc` goes back.

Pictures are kept in the project at up to 1600 px on the longest side, 8 MB per project in all. Exports to Godot, Unreal and Blender leave them out.

## Roadmap

**Milestone 1: the sprite editor carries everything (0.16, done).** Erase clothes, body or both; solid and round objects; isometric and high camera angles in 8 directions; cuts and objects in all anime-family styles and in GLB files; a mirror button in Paint and Sprite.

**Milestone 2: sprites that sit on, ride or hold something (0.17, done).** For sprites only: 3D characters get such things in the scene, parented to a bone. Ready stances with moving parts, seated and riding poses for things you draw yourself, and objects that stand on the ground.

**Later:** checks on more computers; more ready stances (bicycle, bed, carrying someone).

## Good to know

- No AI and no internet: every style is made by code in the plug-in, from ready-made bodies and wardrobes, and always gives the same result.
- Hair throws a soft shade on the skin around it. It is stored as vertex colours, also in the GLB.
- Anime characters are unlit: their textures hold the shading, so lights in the scene do not change them. Low-poly and voxel characters are lit, so that their sides show.
- Painted hair and shoes get a larger texture, where every lock and each shoe has its own place, so the exported file grows a little.
- Imports: up to 60,000 points and 8 materials each, 12 MB per project; pictures are reduced to 1024. Files compressed with Draco or Meshopt, FBX files and moving parts of a file are not read. An object is rigid: a hand does not close around it by itself.
- Voxel and pixel characters use the main colour of the eyes, the same for both, so paint on one eye does not show there; brows and small face sliders do not show at that size.
- Skirts follow the legs. That works for standing, walking and running; when sitting on the floor a leg can come through.
- Long hair and skirts are laid over the clothes in the rest pose; in strong poses they can still touch.
- Characters made with 0.3 open with the clothes and colours they had. Older versions of the plug-in do not know the new clothes.
- The hair has bones (`Hair_…`), but nothing moves them by itself.

- In the Sprite tab the face cannot be erased in *All views*, and a female base keeps a plain top when hers is cut away, as in the Outfit tab. Drawn changes belong to the anime, low-poly, voxel and pixel styles; the realistic ones have another body.
- Hats, glasses and horns have no paint of their own: pixels drawn on them become thin blocks in front, and to erase one, take it off in Extras.
- *This frame* changes belong to one sprite size: after changing *Pixels tall* they are not shown until you set it back.

## Credits and licences

- **Realistic bodies, skins, hair and clothes:** **MakeHuman** (Data Collection AB, Joel Palmius, Jonas Hauquier and the MakeHuman team; more hair by Cortu, culturalibre, faydaen and toigo), released under CC0 1.0. See `assets/real/CREDITS.md`.
- **Base models, hair, clothes, shoes and eyes of the other styles:** VRoid Studio sample models by **pixiv Inc. (VRoid Project)**, released under CC0 1.0. See `assets/anime/CREDITS.md` for the list, the sources and what was changed. The headwear, glasses, horns and bunny ears, and the plain socks, gloves and fitted tops were made for this plug-in.
- `three.module.min.js` is three.js r170 (MIT, `THREE-LICENSE.txt`). Everything else is GPL-3.0-or-later.

## For developers

`recipe.js` describes the data (`project.characterCreator`), `styles.js` lists the styles and their sliders, `paint.js` holds layers and strokes, `clay.js` holds the haircuts and the field that shapes hair, `grow.js` grows hair from guides, `strands.js` handles locks, `salon.js` is the Hair style tab, `shade.js` the shade under the hair, `unwrap.js` gives every lock its own patch of texture, `studio.js` the Paint tab, `sprite.js` the Sprite tab, `port.js` carries what is drawn on a sprite back to the model, `stance.js` holds the wheelchair and the other stances, `model.js` reshapes and recolours a base model, `wardrobe.js` lists everything that can be worn, `tools/wardrobe.py` and `tools/pack.py` build `wear.pack` from the samples, `rig.js` holds the preview poses, `facet.js`, `voxel.js` and `pixel.js` build the other styles, `export.js` writes the GLB, `view.js` is the 3D view, `refs.js` reads pictures, `host.js` is the only file that talks to Spatula (documented plug-in API; sending a model drops the file on Spatula's window, because the API has no import yet), `main.js` is the window. The base models are separate files, so they can be replaced: `tools/prep.py` makes them from VRM files.
