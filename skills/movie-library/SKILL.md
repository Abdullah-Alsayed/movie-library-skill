---
name: movie-library
description: Turns a folder of movie files (and optionally a folder of TV series) into a Netflix-style home library web app with IMDb ratings, posters, cast photos, genre/rating/length filters, a built-in video player and a tiny local server so phones and TVs on the same Wi-Fi can watch too. Use when the user wants to set up, install, rebuild or update this movie library, or says things like "make me a Netflix for my movies folder".
---

# Movie Library

Builds a personal, offline-first "Netflix" for the user's own video files. Everything the app needs is in
`template/` next to this file. You copy it into the user's movies folder, write one config file, run the
scanners, and start the server. Nothing is uploaded anywhere. The scanners only *read* public IMDb data.

Talk to the user in their own language (many users of this skill speak Arabic). Keep it short and friendly:
they want to watch movies, not learn the internals.

## What the finished app has

- Home page: random hero, "Top 10 on IMDb in your library", rows per rating band and per genre, My List
- Filters: genre chips, rating (8+ / 7–7.9 / below 7), length (< 1h40 / 1h40–2h / 2h–2h30 / 2h30+), sort
- Series page with seasons and episodes, and autoplay of the next episode
- Actors page with photos; click an actor to see every title they're in
- Player (Plyr): speed, picture-in-picture, fullscreen, keyboard shortcuts
- 18+ switch: hides anything inside an `Adult 18+` folder until it's turned on
- Update button in the header (only on the PC that runs the server): runs the three scans from inside the page with a live log, then offers a reload. No need to open the folders and double-click the .bat
- Delete button: sends files to the Recycle Bin. It only appears on the PC that runs the server.
- Works from a phone or TV browser on the same Wi-Fi (the server prints the address)

## Requirements

- **Windows.** The `.bat` and `.vbs` launchers and the Recycle-Bin delete are Windows-only. On macOS or
  Linux everything else works: run the `.mjs` files with `node` directly. Delete will fail there, so
  tell the user.
- **Node.js 18 or newer.** Check with `node -v`. If it's missing or old, ask the user to install the
  LTS version from https://nodejs.org. With their OK you can instead run
  `winget install OpenJS.NodeJS.LTS`. After installing, a new terminal is needed before `node` is
  found.
- **Internet**, for the first scan. The scanners call IMDb's suggestion API and stream two public
  IMDb dataset files (about 250 MB combined, nothing is saved to disk). The first run takes **about
  5 minutes**. Later runs only look up new files and are much faster.

## Steps

### 1. Ask for the folders

Ask the user for:
1. **Movies folder.** The folder that holds their movie files. The app will live *inside* it
   (`MoviesApp.html` plus a `_system` folder).
2. **Series folder** (optional). One sub-folder per show, e.g. `D:\Series\Breaking Bad\...`.
   It should be **outside** the movies folder. If it has to be inside, its name must start with `_`
   (e.g. `_Series`); otherwise the movie scan picks up every episode as a movie. Skip it if they have no series.

Check that both paths exist and list a few entries so you both agree it's the right folder.

### 2. Check what's already there

- If `<movies>\MoviesApp.html` or `<movies>\_system\` already exists, this is an **update or re-install**.
  Ask before replacing `MoviesApp.html` or the scripts. **Never** overwrite these files, because they
  hold the user's data and fixes: `_system\config.json`, `_system\movies-data.js`,
  `_system\series-data.js`, `_system\actors-data.js`, and any `OVERRIDES` the user added to
  `update-movies.mjs` / `update-series.mjs`.
- The launchers use **port 8080**, and they **force-close whatever is listening on 8080**. Check first
  (`netstat -ano | findstr :8080`). If something else is using that port, tell the user before you go on.

### 3. Copy the template

Copy everything in `template/` into the movies folder, keeping the structure:

```
<movies>\MoviesApp.html
<movies>\_system\serve.mjs, update-movies.mjs, update-series.mjs, update-actors.mjs
<movies>\_system\update-movies.bat, start-server.bat, stop-server.bat, Movies.vbs
```

### 4. Write `_system\config.json`

```json
{
  "seriesDir": "D:\\Series",
  "minSizeMB": 300,
  "autoSort": true
}
```

- `autoSort`: `true` (default) moves loose movie files into genre / rating-band folders on every scan. `false` leaves files where they are.

- `seriesDir`: absolute path to the series folder, or `""` if they have none. Escape backslashes in JSON.
- `minSizeMB`: video files smaller than this are ignored, so samples and trailers stay out. Keep 300
  unless the user has small files they actually want listed (e.g. old low-quality rips). Then lower it.
- The movies folder is never written here: it's always the folder that contains `_system`.

### 5. Explain how the folders are read (they can reorganise any time)

No reorganising is required: loose files work. The structure only adds information:

| Where a file is | What the app does |
|---|---|
| `<movies>\Action\...` (any top-level folder name) | That folder name becomes the genre |
| loose in `<movies>\` | Genre comes from IMDb. A file name in Arabic script goes to "Arabic & Egyptian". **Auto-sort:** each time `update-movies.mjs` runs, matched loose files are *moved* into `<Genre>\<rating band>\` (e.g. `Action\8+ Excellent\`). Folders are created as needed. Unmatched or unrated files stay put. Set `"autoSort": false` in `config.json` to turn this off. Tell the user before the first scan, because it moves their files. |
| any `8+ Excellent`, `7-7.9 Good`, `Below 7` folder | Used as the rating band only when IMDb has no rating |
| anywhere under an `Adult 18+` folder | Hidden until the 18+ switch is on |
| folders whose names start with `_` or `.` | Skipped (that's how `_system` is ignored) |
| `<series>\<Show name>\...` | One show per top-level folder. Seasons come from `S01E02` names, from `S2` / `Season 2` sub-folders, or from Arabic `الموسم الثاني` / `الحلقة 5`. |
| `.rar` / `.zip` / `.7z` inside a show | Listed, but marked "extract it first" |

The genre order is set by `GENRE_ORDER` in `MoviesApp.html`. Any other genre folder names appear after it.

### 6. Run the first scan

From `<movies>\_system` run these in order (run them in the background, they take minutes):

```
node update-movies.mjs
node update-series.mjs
node update-actors.mjs
```

The `update-movies.bat` launcher does the same three steps for the user later.

### 7. Check the matches

Read `_system\update-report.txt` and `_system\series-report.txt`. Each line is `file => IMDb id, title (year), rating`
or `NOT FOUND`. Look for:
- **NOT FOUND:** usually Arabic-only titles, unusual release names, or titles IMDb doesn't have.
- **Wrong match:** a different film with a similar name, or the wrong year of a remake.

Fix them by adding an entry to `OVERRIDES` at the top of `update-movies.mjs` (movies) or
`update-series.mjs` (series). Both files have examples in comments. Prefix the title with `__none__`
to skip IMDb for a file and keep its own name. Then re-run:
- after fixing a **NOT FOUND**, a normal run is enough, because unmatched files are retried every time;
- after fixing a **wrong match**, run `node update-movies.mjs --full` (or `update-series.mjs --full`).
  Matched files are cached by path, so the fix is only picked up on a full re-scan.

Show the user a short summary: how many titles were found, plus the ones you fixed or couldn't fix.

### 8. Start it

- **Everyday use:** double-click `_system\Movies.vbs`. It starts the server with no window and opens the
  browser. `_system\stop-server.bat` stops it.
- **To see the server log**, or the address for phones and TVs: `_system\start-server.bat`.
- Open http://localhost:8080/. Other devices on the same Wi-Fi use the `http://<PC-IP>:8080/` address
  that `start-server.bat` prints. Windows Firewall may ask to allow Node the first time. That prompt is
  the user's choice, so let them answer it.

If you have a browser tool, open the page and check that posters and rows show up and the console has no
errors. Suggest the user creates a desktop shortcut to `Movies.vbs`.

### 9. Tell the user how to live with it

- **Added or removed movies?** Press the **Update** button in the app header (only visible on the server PC; shows a live log, then **Reload page**), or double-click `_system\update-movies.bat`, then press Ctrl+F5 in the browser.
- **A file won't play** (common with `.mkv` / `.ts` / HEVC)? The player says so and shows the path. Open
  it in VLC. Browsers only play some codecs.
- **Delete** only shows when the page is opened on the server PC itself. Files go to the Recycle Bin.
- **My List** is saved per browser.

## Files in `template/`

| File | Role |
|---|---|
| `MoviesApp.html` | The whole app: one page, no build step. Loads `_system/*.js` data files and Plyr from cdnjs. |
| `_system/update-movies.mjs` | Scans the movies folder, matches IMDb, writes `movies-data.js`, `config.js`, `update-report.txt` |
| `_system/update-series.mjs` | Scans `seriesDir`, writes `series-data.js`, `series-report.txt` |
| `_system/update-actors.mjs` | Finds a photo for every billed actor and writes `actors-data.js` |
| `_system/serve.mjs` | Static server with video seeking. `/` is the movies folder, `/Series/` is `seriesDir`. Also handles the delete API. `PORT` and `HOST` env vars are optional. |
| `_system/*.bat`, `Movies.vbs` | Windows launchers |
