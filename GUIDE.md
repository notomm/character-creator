# Character Creator: the guide

This guide takes you from an empty project to a character in your scene. The README lists every feature; here you find what to do, in order.

## 1. Your first character

1. In Spatula choose **File ▸ Open the Character Creator**.
2. Pick a style, a female or male base, and press **Create**.
3. Go down the tabs on the left. Skip any you don't need.
4. Press **Send to Spatula**.

![Choosing a style](docs/start.jpg)

| Style | Good for |
| --- | --- |
| Anime | Detailed characters with painted shading |
| Low-poly | Games with a PS2-era look |
| Voxel | Characters made of blocks |
| 2D pixel | Sprites and sprite sheets |
| Realistic | Lifelike people |
| PS2 street | People like in open-world games of the early 2000s |

You can change style later in the **Character** tab. Anime, low-poly, voxel and 2D pixel share body, hair and clothes. Realistic and PS2 street share another body; when you switch between the two groups, the other look is kept and comes back.

## 2. Face, body and clothes

- Start with **Surprise me** if you have no idea yet, then correct what you don't like.
- The arrow beside a section puts that section back.
- In **Outfit**, choose a ready outfit first, then swap single pieces and colours.
- Check the character from the **Side** and **Back** too, not only from the front.
- **Try a pose** shows how clothes and hair behave when the character moves. It is only a preview.

## 3. Hair

![The hair editor](docs/hair.jpg)

1. Open **Hair style** and click the haircut on the right that is closest to what you want.
2. Set **Length**, **Volume**, **Waves** and **Ends** for all of it.
3. With **Move**, grab the hair where you want to change it and drag. Everything around it follows. *Hair that follows* sets how much: 3 cm for one tip, 15 cm for a whole side.
4. Hold **Volume** where the hair looks flat. With `Shift` it presses down.
5. **Cut** along a line you drag across the hair. It cuts everything behind the line too, so turn the character first.
6. Add an **Extra lock** or two where the outline looks too neat.
7. Choose the colours in the **Hair** tab.

Tips:

- *Mirror left and right* works on both sides at once. Switch it off for a parting on one side.
- **One lock** picks a single lock to shorten or delete.
- **Save hairstyle** writes a file that you can open on another character.
- In the anime, low-poly, voxel and pixel styles you can mix the fringe of one hairstyle with the back of another in the **Hair** tab, then shape the result here.

**Drawing your own hair.** Press **Start from nothing**: you get a very short cut and the *Extra lock* tool. Draw locks on it with the mouse, the big ones first, and shape everything with *Move* and *Cut*.

## 4. Objects and your own files

![Objects](docs/objects.jpg)

- Click a ready object, then drag it into place. *Attached to* decides which part of the body carries it.
- **Import a file** reads GLB, glTF, VRM and OBJ. For a glTF or OBJ, select its pictures and other files together with it.
- When you import, say whether it is an *object*, *clothes* or *hair*.
- Clothes with a skeleton usually fit by themselves. For others, pick what they cover, then adjust size and position.
- FBX is not read. Open the file in Blender and save it as GLB.

## 5. Painting

1. Open **Paint** and drag on the character. The part you touch is chosen for you.
2. Add a layer for each idea, such as make-up, dirt or a logo, so you can hide or fade it later.
3. Use *Only this lock* to colour one lock of hair, or **Fill** set to *Piece* to colour a whole lock at once.
4. *Flat* shows the texture beside the character.

To paint in another program, save the texture with *Guide*, paint over it there, and bring it back with *Import*.

**Drawing on a 2D pixel sprite**

![The sprite editor](docs/sprite.jpg)

1. Open **Sprite** and pick a pose, a frame and a direction.
2. Draw with *All views* on. The small pictures below show the same change from the other sides.
3. To take a sleeve off, choose the **Eraser**, start on the sleeve and rub it out. *Arms apart* gives you the most room.
4. For a character without an arm or a leg, set the eraser to **Both** and rub out the limb the same way.
5. For a hat, choose the pencil, *Draw as* **Object** and **Round**, and draw it once from the front.
6. Finish with *This frame* for single pixels that should change in one picture only.

**Wheelchairs, crutches and mounts:** choose one under *Sits on or holds* on the right, then look at *Walk*. For something that is not in the list, choose *Seated* or *Riding*, switch the pencil to **Object** with *Stands on the ground*, turn *Round* off, and draw it from the side with a good *Thickness*.

![A wheelchair in all directions](docs/stance.jpg)

**Restore** brings the original back where you brush. **Mirror left and right** (`M`) makes the same change on the other side.

For an isometric or top-down game, set the **Camera angle** on the right (or in *Character*) to *Isometric* or *High up*. The sheet then holds 8 directions.

## 6. Working from a reference

1. Open **References** and drop your pictures on the view. Names with `front`, `side` or `back` go to the right view.
2. Match the height: the feet on the floor and the top of the head at the same level.
3. Lower the opacity and set the body, then the face, then the hair.

## 7. Into the scene, and out again

- **Send to Spatula** adds the character with bones and expressions. Animations from the Kits panel work on it.
- After a change, **Update in the scene** keeps its place and its animations. **Add a copy** makes a second one.
- The arrow beside the button saves a GLB for Godot, Blender and other programs. For 2D pixel it saves a sprite sheet.
- Save the Spatula project as usual. The character stays editable inside it.

## If something is wrong

| What you see | What to do |
| --- | --- |
| A gap in hair made from guides | Draw one more guide there with *Fill*, or raise *Lock width*. |
| Long hair goes through the body in a pose | Use *Move* to bring it behind the shoulders. |
| Imported clothes sit wrong | Check that you imported them as *clothes*, then choose again what they cover. |
| An imported file has no colours | Import its pictures together with it. |
| A new version does not show up | Spatula keeps its own copy of a plug-in. Install the new zip in Preferences ▸ Plug-ins and reload Spatula. |

## Keys

| Key | What it does |
| --- | --- |
| `1` `2` `3` `4` `5` | Front, side, back, face, 3D |
| `Space` or right drag | Turn the view while a tool is active |
| `[` `]` | Brush size |
| `Ctrl+Z` / `Ctrl+Y` | Undo and redo |
| `Ctrl+S` | Save the project |
| `Esc` | Back to Spatula |
| Hair style | `G` move, `V` volume, `X` cut, `D` extra lock, `O` one lock; for hair from guides also `N` new guide, `C` comb, `L` longer, `S` smooth |
| Sprite | `B` pencil, `E` eraser, `G` fill, `L` line, `U` rectangle, `D` shade, `I` pick colour, `R` restore, `X` swap colours, `M` mirror, `,` `.` frame, `1`–`8` direction |
| Paint | `B` brush, `E` eraser, `G` fill, `S` soften, `T` sticker, `I` pick colour, `M` mirror |
