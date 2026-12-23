<p align="center"><img src="site/public/logo.svg" alt="" width="96" height="96"></p>

# react-barg

*Barg* (برگ) is Persian for *leaf*, and also a sheet of paper.

A small, accessible, SSR-safe bottom sheet for React, that can also open from the top, left or right. Built on native scroll, with no animation libraries.

**[Live demos and docs](https://react-barg.vercel.app/)**

- **Native feel.** Dragging, flinging and momentum are the browser's own scrolling, like Google Search's sheet. No animation runs in JavaScript.
- **Small.** About 4 kB brotlied, no dependencies.
- **Accessible.** Built on `<dialog>`: focus trap, inert page, Escape, labelled by its title, keyboard-operable handle.
- **SSR-safe.** Works with Next.js App Router (parts are client components) and Pages Router, Remix and Vite.
- **Unstyled.** Bring your own classes. `data-state` and `data-snap` attributes for styling.

## Install

```sh
npm install @mohofo7/react-barg
```

React 17 or later.

## Usage

```tsx
import * as Sheet from '@mohofo7/react-barg';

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
| `Sheet.SwipeArea` | `<div>` | Optional. [Swiping from the screen edge](#swiping-from-the-screen-edge) opens the sheet. |
| `Sheet.Content` | `<dialog>` and the panel | Props go to the panel. `backdropClassName` styles the backdrop. |
| `Sheet.Handle` | `<button>` | Click moves to the next snap point; arrow keys grow and shrink the sheet. |
| `Sheet.Title` | `<h2>` | Becomes the sheet's accessible name. |
| `Sheet.Description` | `<p>` | Becomes the sheet's accessible description. |
| `Sheet.Close` | `<button>` | Closes the sheet. |

| `Sheet.Root` prop | Default | |
| --- | --- | --- |
| `open`, `defaultOpen`, `onOpenChange` | | Controlled or uncontrolled open state. `onOpenChange(open, reason)` also says [what caused it](#keeping-the-sheet-open). |
| `side` | `'bottom'` | The screen edge the sheet opens from: `'bottom'`, `'top'`, `'left'` or `'right'`. |
| `snapPoints` | content size | Heights (widths for `left` and `right`) the sheet rests at, smallest first. Up to `1` is a fraction of the viewport, above is pixels. |
| `activeSnap`, `defaultSnap`, `onSnapChange` | `0` | Controlled or uncontrolled index of the current snap point. |
| `modal` | `true` | Traps focus, makes the page inert and shows the backdrop. |
| `dismissible` | `true` | Whether dragging it away, Escape and backdrop clicks close it. |

| `Sheet.Content` prop | Default | |
| --- | --- | --- |
| `initialFocus` | the sheet itself | Ref to the element that gets focus on open. Pick one visible at the opening snap point: the sheet does not scroll to it. |
| `pageRef` | | Ref to an element behind the sheet that [moves along with it](#moving-the-page-behind-the-sheet). |
| `backdropClassName` | | Class for the backdrop of a modal sheet. |

`autoFocus` on an element inside the sheet has no effect; use `initialFocus`. Focusing a text field
can open the on-screen keyboard on phones.

A starting point for the CSS:

```css
.backdrop { background: rgb(0 0 0 / 0.4); }
.sheet { background: white; border-radius: 16px 16px 0 0; padding: 0 16px 16px; }
.handle { display: block; width: 40px; height: 5px; margin: 8px auto; border: 0; border-radius: 3px; background: #ccc; }
```

Styling hooks: `data-state="open" | "closed"` on the trigger, sheet, panel and backdrop,
`data-snap` on the panel, and `data-barg-sheet`, `data-barg-panel`, `data-barg-backdrop`,
`data-barg-handle` to target parts.

### Stacked sheets

To open one sheet from another, put the second `Sheet.Root` inside the first one's `Sheet.Content`:

```tsx
<Sheet.Root>
  <Sheet.Trigger>Filters</Sheet.Trigger>
  <Sheet.Content>
    <Sheet.Title>Filters</Sheet.Title>
    <Sheet.Root>
      <Sheet.Trigger>Choose a city</Sheet.Trigger>
      <Sheet.Content>…</Sheet.Content>
    </Sheet.Root>
  </Sheet.Content>
</Sheet.Root>
```

Escape, the backdrop and dragging act on the top sheet only, and focus goes back to the button that
opened it. Closing the first sheet closes the sheets inside it too, and calls their `onOpenChange`.
A non-modal sheet inside a panel that has a CSS `transform` or `filter` is positioned against that
panel, so render its `Sheet.Content` through a portal.

### Side and top sheets

```tsx
<Sheet.Root side="right">
  <Sheet.Trigger>Menu</Sheet.Trigger>
  <Sheet.Content className="drawer" backdropClassName="backdrop">…</Sheet.Content>
</Sheet.Root>;
```

```css
.drawer { background: white; width: 320px; padding: 16px; }
```

- Swiping toward its edge closes the sheet, and all the other options work the same way.
- Left and right sheets are as tall as the screen. Set a width in CSS, or use `snapPoints`.
- `left` and `right` are physical sides, also on right-to-left pages.
- Long content scrolls inside the panel, not in the same gesture as the sheet.
- To center a top sheet that has a `max-width`, give it `width: 100%` and `margin: 0 auto`.
- `side` can change while the sheet is open, for example a bottom sheet on phones and a right
  sheet on wide screens. The content keeps its state.

### Keeping the sheet open

`onOpenChange` gets a reason: `'trigger'`, `'swipe'` (`Sheet.SwipeArea`), `'close'` (`Sheet.Close`, or a `<form method="dialog">`),
`'drag'`, `'escape'` (also Android's back gesture), `'backdrop'`, or `'parent'` when the sheet it is
stacked on closes. A controlled sheet can refuse to close, and slides back if it was dragged away:

```tsx
<Sheet.Root
  open={open}
  onOpenChange={(next, reason) => {
    if (!next && unsaved && reason !== 'close') setAskToDiscard(true);
    else setOpen(next);
  }}
>
```

It is not called when you change `open` yourself.

### Content that changes size

Without `snapPoints`, a sheet is as large as its content. When the content grows or shrinks, for example
from one step of a form to the next, the sheet slides to its new size. It changes at once if the
user asked for reduced motion, or if your own CSS transitions the height or width.

### Moving the page behind the sheet

Pass `Sheet.Content` a ref to the page's wrapper, and style the wrapper with
`--barg-page-progress`. It goes from 0 to 1 as the sheet opens, and follows a drag:

```tsx
const page = useRef<HTMLDivElement>(null);

<div ref={page} className="page">
  <Sheet.Root>
    <Sheet.Trigger>Open</Sheet.Trigger>
    <Sheet.Content pageRef={page}>…</Sheet.Content>
  </Sheet.Root>
</div>;
```

```css
.page[data-barg-page] { scale: calc(1 - 0.05 * var(--barg-page-progress)); }
```

`data-barg-page` is on the wrapper only while the sheet is there. Keep it in the selector: any `scale`,
even 1, moves `position: fixed` elements inside the wrapper, including non-modal sheets.

The page scales around the middle of the screen: the sheet sets the wrapper's `transform-origin` while
it is there. The variable is not inherited, so use it on the wrapper itself. Browsers without
`CSS.registerProperty` (Safari before 16.4, Firefox before 128) follow a drag, but jump when it opens.

### On-screen keyboard

When a field in the sheet opens the on-screen keyboard, the sheet moves into the part of the screen
above it, and the field scrolls into view. If the sheet rests too low to show the field, it goes up
to the next snap point that does. To keep buttons in view too, make them sticky:

```css
.actions { position: sticky; bottom: 0; background: white; }
```

Give fields a font size of at least 16px. iOS zooms the page in for smaller ones, and the sheet does
not adjust while the page is zoomed.

### Swiping from the screen edge

```tsx
<Sheet.Root side="left">
  <Sheet.SwipeArea />
  <Sheet.Content>…</Sheet.Content>
</Sheet.Root>
```

`Sheet.SwipeArea` is an invisible strip along the sheet's edge, 20px thick. Swiping from it into the
screen, by touch or pen, opens the sheet. The sheet slides in on its own once the swipe has gone 24px,
rather than under the finger. Always offer a button too: the strip does nothing for a mouse, a
keyboard or a screen reader.

- **It can clash with the system.** In Safari on iPhone, swiping from the left edge goes back and from the
  right edge goes forward, and a page cannot turn that off. A wider strip, such as `style={{ width: 40 }}`,
  also catches swipes that start further in. The bottom edge of the screen is the system's too, and Android's
  gesture navigation uses both sides.
- The strip takes taps from what is under it.

### Next.js and server rendering

Every part is a client component, so a Server Component can render them directly; use
`import * as Sheet from '@mohofo7/react-barg'` (named exports, which React Server Components can reference).
A closed sheet renders nothing on the server. See [`examples/nextjs`](examples/nextjs) for the
App Router and the Pages Router side by side.

### Browser support

Current Chrome, Edge, Firefox and Safari (16 or later), on desktop and mobile. Browsers without
`scrollend` fall back to a short debounce.

### How it works

The sheet is a native `<dialog>` holding a full-screen scroll container: a spacer one screen tall,
then the panel. Opening jumps to the snap point and slides the panel up with a CSS transform
(Web Animations API, no library). Dragging, flinging and momentum are the browser's own scrolling,
CSS scroll snap picks the resting point, and scrolling back to the bottom closes the sheet. With
snap points there is no inner scroller: content taller than the top snap point scrolls on in the
same gesture once the sheet is fully open, as on Google Search. Make a header `position: sticky`
to keep it in view. A sheet that is not dismissible stops at its lowest snap point with the
browser's own overscroll bounce. Side and top sheets use the same scroll container, turned to face
their edge, and turn that bounce off.

## Development

```sh
npm ci
npm run typecheck   # TypeScript
npm test            # Vitest
npm run build       # tsup: ESM + CJS + types, with a 'use client' directive
npm run size        # size-limit budget check
npm run dev         # playground at http://localhost:5173
npm run site        # demo and docs site at http://localhost:5173
npm run e2e         # Playwright tests against the playground
```

CI runs all of the above on Node 22, runs the tests against React 17, 18 and 19, and builds the
Next.js example.

## Demo and docs site

`site/` is a one-page demo and docs site, hosted on Vercel at
https://react-barg.vercel.app/. `vercel.json` tells Vercel to build it
with `npm run build:site` and serve `site/dist`. Each push to `main` deploys production, and each
pull request gets a preview.

## Releasing

Releases publish from GitHub Actions with npm trusted publishing, so no npm token is stored.

1. Bump `version` in `package.json` and merge it.
2. Publish a GitHub release. `release.yml` tests, builds and runs `npm publish`, authenticated by
   the workflow's OIDC identity, with provenance.

One-time setup: npm only allows a trusted publisher on a package that already exists, so the
first version is published by hand (`npm login`, then `npm publish`). Then, on npmjs.com, open
the package's settings and add a trusted publisher: GitHub Actions, user `mohofo7`, repository
`react-barg`, workflow `release.yml`.

## License

[MIT](LICENSE) © Mohammad Hosein Forghani ([@mohofo7](https://github.com/mohofo7))
