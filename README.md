# react-barg

A small, accessible, SSR-safe bottom sheet for React. Built on native scroll, with no animation libraries.

Work in progress.

## Usage

```tsx
import { Sheet } from 'react-barg';

function Example() {
  const [open, setOpen] = useState(false);
  return (
    <Sheet.Root open={open} onOpenChange={setOpen} snapPoints={[0.5, 1]}>
      <button onClick={() => setOpen(true)}>Open</button>
      <Sheet.Content className="sheet" backdropClassName="backdrop" aria-label="Menu">
        …
      </Sheet.Content>
    </Sheet.Root>
  );
}
```

The package ships no CSS. Give the panel and the backdrop your own classes; the backdrop's
opacity follows how far the sheet is open, and `--barg-progress` (0 to 1) is set on the sheet
for anything else you want to animate.

| `Sheet.Root` prop | Default | |
| --- | --- | --- |
| `open`, `defaultOpen`, `onOpenChange` | | Controlled or uncontrolled open state. |
| `snapPoints` | content height | Heights the sheet rests at, smallest first. Up to `1` is a fraction of the viewport, above is pixels. |
| `defaultSnap` | `0` | Index of the snap point the sheet opens at. |
| `modal` | `true` | Traps focus, makes the page inert and shows the backdrop. |
| `dismissible` | `true` | Whether dragging down, Escape and backdrop clicks close it. |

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
