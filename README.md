<p align="center"><img src="public/manzar.png" alt="" width="96" /></p>

<h1 align="center">Manzar</h1>

<p align="center">Record your screen with yourself in the corner, then make it look good.<br />Free and open source, for Mac and Windows.</p>

Manzar (منظر, Urdu for "view") is a screen recorder with a live camera circle. Put the circle in any
corner, talk over your screen, and it lands in the same corner of the finished video.

There is no account, no watermark, no time limit and no usage tracking. Recordings stay on your
computer.

## What it does

- Records a window or the whole screen, with your microphone and the computer's sound
- Shows your camera in a round window while you record: drag it anywhere, resize it, hide it
- Zooms in on your clicks automatically, and smooths the cursor
- Puts your recording on a wallpaper, colour or gradient, with rounded corners and a shadow
- Trims, cuts, speeds up, and adds text, arrows and images
- Writes captions on your own computer, and lets you cut the video by deleting words
- Exports MP4 or GIF, in wide, square and vertical shapes
- Speaks 18 languages

## Install

Manzar is new, and there is no finished release yet. Test builds for both systems come from the
[Build apps](https://github.com/mxbilal/manzar/actions/workflows/build.yml) workflow: open the newest
green run and download the file for your computer. You need to be signed in to GitHub.

**Mac** (macOS 13 or later). Open the `.dmg` and drag Manzar to Applications. The app is not yet
signed with an Apple certificate, so macOS stops it the first time: open **System Settings → Privacy &
Security** and choose **Open Anyway**. Then allow **Screen Recording** and **Accessibility** when asked.

**Windows** (10 version 1903, or 11). Run the installer. It is not signed yet either, so if SmartScreen
appears, choose **More info**, then **Run anyway**.

## Run it from source

You need Node 22 and, for the native parts, Rust and your system's compiler (Xcode Command Line Tools
on a Mac, Visual Studio Build Tools on Windows).

```bash
npm ci
```

```bash
npm run dev
```

Recording and export use native helpers. `npm run build:mac` or `npm run build:win` builds them along
with the installer. The same source builds both apps.

## What comes next

- Live streaming
- Signed installers that open without a warning
- Sharing a recording by link

## Credits

Manzar is built on [OpenScreen](https://github.com/getopenscreen/openscreen), version 2.5.0, created by
[Siddharth Vaddem](https://github.com/siddharthvaddem) and continued by
[Etienne Lescot](https://github.com/EtienneLescot) and its contributors. The recording engine, the editor
and the exporter are their work. Manzar adds the live camera circle, a new look and its own builds, and
removes usage tracking. It is a separate project: please report Manzar's problems
[here](https://github.com/mxbilal/manzar/issues), not to them.

Released under the [MIT License](LICENSE), like OpenScreen. Projects are still saved as `.openscreen`
files, so they open in both apps. Other software it includes is listed in
[THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
