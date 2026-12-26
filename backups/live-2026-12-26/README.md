# Backup of what was live on 26 Dec 2026 (owner's request, before the website redesign)

The commit that adds this folder holds everything needed to restore both live pages:

- **Website** (artifact version 1798322827-7b00): `website/` in this commit is byte for byte what is live (paths aside:
  `../design/` is `design/` online). Here only what the repository does not hold otherwise: the published `index.html`,
  the tuner, `fire.html` and the older fire engine it runs (`fire/`), and the saved tuning (`tuning.json`).
- **Prototype** (artifact version 1798310925-b3ca): the published bundle as it was (`assets/index-CRB_zqv3.js.gz`, unzip
  it to use it), its CSS, `index.html`, both tuners and the saved tuning. The worklet and the fonts are not copied: a
  build of this commit gives the same files. The source is slightly newer than the published bundle: it also has the
  wood cheeks' colour #261c17 set in code.
- **Saved sounds:** all 101 are in `data/user-sounds.json`, checked equal to the prototype's database.

Never shipped or imported by anything.
