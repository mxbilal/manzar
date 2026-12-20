Fixes for sound and export.

## What's new

- **Windows:** fixes a timing fault that could chop the sound of some microphones and audio interfaces, mostly ones that run at a different rate, such as 192 kHz.
- **Windows:** if a microphone or the computer's sound stops part way through, Manzar now tells you when the recording is saved. Before, you only found out when you played it back.
- **Mac:** closes tiny gaps in sound from 44.1 kHz microphones.
- **Export:** sound is prepared while the picture renders, and cancelling an export now stops all of its work.

## Download

- **Mac with an Apple chip (M1 or newer):** the `Apple-Silicon` file
- **Mac with an Intel chip:** the `Intel` file
- **Windows 10 or 11:** the `.exe` file

## Opening it the first time

Manzar is not signed with a paid certificate yet, so your computer warns you once.

- **Mac:** drag Manzar to Applications and open it. When macOS stops it, go to System Settings → Privacy & Security and choose **Open Anyway**. Then allow Screen Recording, Camera and Microphone.
- **Windows:** if SmartScreen appears, choose **More info**, then **Run anyway**.

## Good to know

- It is an early version. The Windows app is tested on clean Windows machines in the cloud, not yet on many real PCs. Please [report problems](https://github.com/mxbilal/manzar/issues).
- No account, no watermark, no usage tracking.
- Built on [OpenScreen](https://github.com/getopenscreen/openscreen) (MIT). The sound fixes come from its contributors Etienne Lescot and Nick San George.
