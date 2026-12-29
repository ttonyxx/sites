# Boulder Atlas

**Live:** https://tonyxin.com/sites/boulder-atlas/ (the old `/sites/buttermilks/` link redirects here)

An offline-first map of bouldering areas, built to grow into an atlas of the world's bouldering.
Regions so far (tap the region name under the title to switch):

- **Bishop, CA**: 1,527 problems on 339 boulders across 11 areas (Buttermilks, Happy & Sad
  Boulders, Druid Stones, and smaller spots).
- **Red Rock, NV**: 1,267 problems on 414 boulders across 21 areas (Kraft Boulders, Gateway
  Canyon, Red Spring, Ash Spring and the rest of Calico Basin, plus every Scenic Drive canyon:
  Sandstone Quarry, Willow Spring, Ice Box, Pine Creek, Oak Creek, First Creek, Black Velvet,
  Windy Canyon and more).
- **The Gunks, NY**: 299 problems across the Trapps, Near Trapps, Peterskill and White Dot.
- **Squamish, BC**: 874 problems across 20 areas (the Chief's Grand Wall, North Wall and Apron
  boulders, Murrin Park, Paradise Valley, Shannon Falls, the Smoke Bluffs, Powerline, plus the Sea to
  Sky spots Mountain Project files next to Squamish: Majestic, Porteau Cove, Cheakamus Canyon and more).

Saved climbs and lists can hold climbs from any region; a link to a climb or list in another
region opens that region (`data/ids.json` says which region each climb is in).

- **Atlas map**: zoomed out, each area is a labeled pill; tap one to fly in. Boulders are drawn at
  real-world size as map shapes (they scale smoothly while zooming). Roads, 4WD tracks and climber
  trails come from OpenStreetMap; a satellite layer is one tap away.
- **Your location**: GPS dot (plus a compass cone on phones that share heading), the nearest
  boulder, and distance and direction to anything you select. GPS needs no data connection.
- **Boulder drawings**: each boulder is drawn "unrolled" to scale next to a 5′9″ climber, every
  problem a numbered line left → right, reaching its listed height and colored by grade.
- **Catalog**: search by name or grade (`v4`, `v6+`, `vb`), filter by area, grade band and stars,
  sort by grade, stars, name or nearest-to-you.
- **Beta videos**: the videos climbers posted on each problem's Mountain Project page (973 of them),
  with titles and thumbnails, plus a YouTube search for more.
- **Saved & downloaded climbs**: Save keeps a climb in your list (synced across devices when signed
  in with Google). Download keeps the climb, its beta notes and its video list with thumbnails on the
  device for use with no signal. (YouTube/Vimeo don't allow saving the videos themselves.)
- **Offline / install**: a service worker keeps the app and the whole region on the device after the
  first visit. "Add to Home Screen" (iPhone) or "Install" (Android/desktop) makes it an app.

## Accounts (Google sign-in)

`auth.js` shows Google's own "Sign in with Google" button (Google Identity Services). The button
returns an ID token for the OAuth client "Boulder Atlas web" (Google Cloud project `tonyxin-8bae2` →
Google Auth Platform → Clients), and Firebase Auth turns it into a session with
`signInWithCredential`; Firebase accepts it because that client ID is on the Google provider's
safelist (Firebase → Authentication → Sign-in method → Google). Saved climbs live in Cloud
Firestore at `users/{uid}` = `{ saved: {problemId: savedAt}, updatedAt }`, and the rules in
`firestore.rules` let each person read and write only their own document. Config is in
`firebase-config.js` (public by design); to run without accounts, set it to `null`.

The same rules file also covers [Climb Plan](../training) (`training/{uid}/parts/*`), which shares this
Firebase project and Google client. A project has one set of rules, so publish the whole file.

To use a new domain, add it to the OAuth client's "Authorized JavaScript origins" and to
Firebase → Authentication → Settings → Authorized domains.

## Data

Generated, not hand-edited: `data/regions.json` (the atlas index) and one file per region in
`data/regions/`, plus `data/ids.json` (climb/boulder id → region, rewritten on every build).
To rebuild Bishop:

```sh
# 1. Mountain Project route-finder CSV exports (type=boulder); big areas are split into sub-areas
#    automatically because one export caps at 1000 rows
python3 -I tools/export_boulders.py /tmp/mp-csv https://www.mountainproject.com/area/106064825/bishop-area
# 2. Crawl the region's boulder areas + problem pages (cached; ~1 request/sec)
python3 -I tools/crawl_region.py /tmp/mp-cache /tmp/mp-csv https://www.mountainproject.com/area/106064825/bishop-area
# 3. Titles for the beta videos (oEmbed; drops deleted/private videos)
python3 -I tools/fetch_video_titles.py /tmp/mp-cache /tmp/video-titles.json
# 4. Build (writes data/regions/bishop.json and updates data/regions.json)
python3 -I tools/build_region.py --cache /tmp/mp-cache --csv /tmp/mp-csv --osm /tmp/osm.json \
  --videos /tmp/video-titles.json --root https://www.mountainproject.com/area/106064825/bishop-area \
  --id bishop --name Bishop --place "California, USA" --out data
# 5. OpenStreetMap paths for every area (uses the built region to pick bounding boxes), then build again
python3 -I tools/fetch_paths.py data/regions/bishop.json /tmp/osm.json
```

Other regions use the same steps with their own root area and naming options:

| Region | Root area | Extra build options |
| --- | --- | --- |
| `redrock` "Red Rock", Nevada, USA | `area/114274150/red-rock-boulders` (Mountain Project keeps Red Rock's bouldering apart from its routes) | `--split "Calico Basin Boulders" --strip '\s+(Boulders\|Bouldering\|Area)$' --rename "Kraft=Kraft Boulders"` |
| `gunks` "The Gunks", New York, USA | `area/105798167/the-gunks` | `--strip '\s+(Boulders\|Bouldering\|Area)$' --rename "The Trapps=Trapps" --rename "The Near Trapps=Near Trapps"` |
| `squamish` "Squamish", British Columbia, Canada | `area/105798170/squamish` plus the two Sea to Sky areas next to it (run export/crawl for each) | `--split "Stawamus Chief" --split "Sea to Sky (Horseshoe Bay to Squamish)" --split "Sea to Sky (Squamish to Whistler)" --extra-root https://www.mountainproject.com/area/126715887/sea-to-sky-horseshoe-bay-to-squamish --extra-root https://www.mountainproject.com/area/105958219/sea-to-sky-squamish-to-whistler` |

`--split` makes a top-level area's sub-areas the atlas areas, `--strip` trims area names and
`--rename` merges or renames areas, and `--extra-root` adds another Mountain Project area to the region.

Only facts are kept (names, grades, stars, heights, GPS, first ascent, the short "Location" note,
links to climbers' videos); full write-ups stay on Mountain Project, linked from every problem.
After changing data or code, bump `SHELL` in `sw.js` so installed copies update.

Fonts: [Barlow](https://github.com/jpt/barlow) (SIL OFL 1.1, `vendor/fonts/OFL.txt`).
