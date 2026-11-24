# Night log

## Phase 1: templates named by use

**Changed**
- The template picker is grouped: For videos, For streams, For games and film, Live. Each card shows a plain name and a one-line "use it for".
- Renamed: Boot intro is now Channel intro, Data readout is now Stat callout. Ids stay `boot` and `readout`, so saved projects still load.
- New templates: Scan, Incoming message, Lower third, Starting soon, Be right back, Stream ending, Docking console. That makes 12 in all.
- New modules: Scanner (any photo gets a dialect treatment, a sweep, focus brackets, dimension lines and a verdict plate), Name plate (for the lower third), Data stream (scrolling codes).
- Terminal text can now word-wrap. Countdowns can be centered. Long content fields get a text area.
- Only the current template's thumbnail re-renders while you type. All of them re-render on a dialect change.

**Decisions**
- Stream screens (Starting soon, Be right back, Stream ending) are live: their countdowns run on the real clock and they hold instead of looping, so they work as a browser source.
- Scan shows a procedural mineral specimen until a photo is dropped in, so it never looks empty.
- Location lock now defaults to "Target: Tokyo".
- In Phase 1 the Docking console uses the existing ring-station wireframe. Phase 3 replaces it.

**Rough**
- Lower third sits on black. A transparent WebM is still on the later list.
- The Scan focus box is a fixed rectangle. It doesn't find the subject in the photo; it can be moved with Focus X/Y in Advanced.
