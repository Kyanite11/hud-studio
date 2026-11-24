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

## Phase 2: editing basics

**Changed**
- Undo and redo (Ctrl/Cmd+Z, Shift+Ctrl/Cmd+Z, Ctrl+Y) cover element edits, content fields, template switches and Restore template. Typing and nudging collapse into one step per burst, and history holds 120 steps.
- Smart snapping while moving or resizing: element edges and centers, the canvas center and edges, and the console margins (96 px sides, 64 px top and bottom). A pink guide shows each line you snap to. When nothing is close, it falls back to the 10 px grid. The snap button turns all of it off.
- Multi-select by Shift- or Ctrl-click, a drag box on empty canvas, or Ctrl+A. You can move, nudge, recolor, duplicate and delete a whole group.
- Shift while resizing keeps proportions. Shift while moving with snapping off locks to one axis.
- Arrow keys nudge 1 px, or 10 px with Shift.
- Align left, center, right, top, middle and bottom, plus distribute horizontally and vertically (3 or more). With one element selected, the same buttons align it to the screen.

**Decisions**
- History snapshots hold the project data (elements, fields, template). Dropped images aren't in history.

**Rough**
- Group resize isn't there yet; the handles only show for a single element.
- There's no undo button in the UI, only the shortcuts (listed in the Screen inspector).
