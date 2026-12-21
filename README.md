# react-barg

A small, accessible, SSR-safe bottom sheet for React. Built on native scroll, with no animation libraries.

Work in progress.

## Usage

```tsx
import { Sheet } from 'react-barg';

<Sheet.Root snapPoints={[0.5, 1]}>
  <Sheet.Trigger>Open</Sheet.Trigger>
  <Sheet.Content className="sheet" backdropClassName="backdrop">
    <Sheet.Handle className="handle" />
    <Sheet.Title>Filters</Sheet.Title>
    <Sheet.Description>Narrow down the results.</Sheet.Description>
    …
    <Sheet.Close>Done</Sheet.Close>
  </Sheet.Content>
</Sheet.Root>;
```

The package ships no CSS. Every part takes `className` and the usual HTML props. The backdrop's
opacity follows how far the sheet is open, and `--barg-progress` (0 to 1) is set on the sheet
for anything else you want to animate.

| Part | Renders | |
| --- | --- | --- |
| `Sheet.Root` | nothing | State and options. |
| `Sheet.Trigger` | `<button>` | Opens the sheet. Has `aria-expanded`. |
| `Sheet.Content` | `<dialog>` and the panel | Props go to the panel. `backdropClassName` styles the backdrop. |
| `Sheet.Handle` | `<button>` | Click moves to the next snap point; arrow keys move up and down. |
| `Sheet.Title` | `<h2>` | Becomes the sheet's accessible name. |
| `Sheet.Description` | `<p>` | Becomes the sheet's accessible description. |
| `Sheet.Close` | `<button>` | Closes the sheet. |

| `Sheet.Root` prop | Default | |
| --- | --- | --- |
| `open`, `defaultOpen`, `onOpenChange` | | Controlled or uncontrolled open state. |
| `snapPoints` | content height | Heights the sheet rests at, smallest first. Up to `1` is a fraction of the viewport, above is pixels. |
| `activeSnap`, `defaultSnap`, `onSnapChange` | `0` | Controlled or uncontrolled index of the current snap point. |
| `modal` | `true` | Traps focus, makes the page inert and shows the backdrop. |
| `dismissible` | `true` | Whether dragging down, Escape and backdrop clicks close it. |

Styling hooks: `data-state="open" | "closed"` on the trigger, sheet, panel and backdrop,
`data-snap` on the panel, and `data-barg-sheet`, `data-barg-panel`, `data-barg-backdrop`,
`data-barg-handle` to target parts.

### How it works

The sheet is a native `<dialog>` holding a full-screen scroll container: a spacer one screen tall,
then the panel. Opening scrolls the panel up into view. Dragging, flinging and momentum are the
browser's own scrolling, CSS scroll snap picks the resting point, and scrolling back to the bottom
closes the sheet. No animation runs in JavaScript.

## Development

```sh
npm ci
npm run typecheck   # TypeScript
npm test            # Vitest
npm run build       # tsup: ESM + CJS + types, with a 'use client' directive
npm run size        # size-limit budget check
npm run dev         # playground at http://localhost:5173
npm run e2e         # Playwright tests against the playground
```

CI runs all of the above on Node 22 and runs the tests against React 17, 18 and 19.
