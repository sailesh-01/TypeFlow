# Typeflow

A personal desktop auto-typer. It sends real keystrokes to whatever field is under your mouse,
so sites that block paste still accept the text.

## Run

    npm install
    npm start

## Use

1. Type or paste text into the box (or choose "Type my clipboard").
2. Hover over the target field and press **F8**, or press **Start typing** and move the mouse during the countdown.
3. **Esc** (or F8 again) stops typing.

## Package

    npm run dist

## Platform notes

- macOS: allow your terminal / the built app under Privacy & Security > Accessibility.
- Linux: works on X11. Wayland usually blocks simulated input.
- Windows: if the target app runs as administrator, run Typeflow as administrator too.

## Ideas for later

- Tray icon with quick snippets
- Per-snippet hotkeys
- Optional typo-and-correct mode for a more natural rhythm
- Import/export snippets as JSON
