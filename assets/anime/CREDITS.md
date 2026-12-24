# Anime base models

| File | Original | Author | Licence |
|---|---|---|---|
| `female.glb` | HairSample_Female (VRM 0.x) | pixiv Inc., VRoid Project | CC0 1.0 |
| `male.glb` | HairSample_Male (VRM 0.x) | pixiv Inc., VRoid Project | CC0 1.0 |
| `wear.pack`: hair, clothes, shoes, eyes | the two above, and Sendagaya_Shibu, Sendagaya_Shino, Darkness_Shibu, Victoria_Rubin, Vita, Sakurada_Fumiriya (VRM 0.x, beta samples) | pixiv Inc., VRoid Project | CC0 1.0 |
| `wear.pack`: `acc`, `g-*`, `headphones`, `bow*`, `beret`, `halo`, `horns`, `bunny`, `hairband`, `tiara`, `lens*`, plain `s-*` layers | made by `tools/wardrobe.py` | Kitchen Suite contributors | GPL-3.0-or-later |

- **Where the licence is stated:** pixiv's help page "Do VRoid Studio's sample models come with conditions of use?" (https://vroid.pixiv.help/hc/en-us/articles/4402614652569) lists both under CC0, and the `licenseName` inside both files is `CC0`. Read on 22 December 2026.
- **The other six samples:** the `licenseName` inside each file is `CC0`. pixiv's page no longer lists them by these names (it names "β Ver AvatarSample_1" to "4"), so their licence rests on the files and on two reposts that call them CC0 and point to pixiv's help pages: https://opengameart.org/content/vroid-studio-cc0-models and https://booth.pm/en/items/3094418.
- **Where the files came from:** https://github.com/madjin/vrm-samples (`vroid/beta/`).
- **Before publishing this plug-in:** pixiv's general VRoid Studio guidelines (https://vroid.com/en/studio/guidelines) ask for a separate licence for apps that output models made from VRoid meshes. Ask pixiv to confirm that the CC0 release covers this use.
- **CC0 text:** https://creativecommons.org/publicdomain/zero/1.0/
- **What was changed** (`tools/prep.py`): turned to face +Z, one mesh per material, only the base-colour textures (smaller, WebP), unused bones and shapes removed, hair bones renamed, hair, clothes and shoes taken off the bodies, face landmarks added, dark shorts painted on the skin. `tools/wardrobe.py`: hair split into fringe and back, clothes fitted to both bodies, dresses cut into tops and skirts, short versions cut, hair pictures evened out, painted stockings and suit taken from the skin pictures.

VRoid is a trademark of pixiv Inc. This plug-in is not made or endorsed by pixiv.
