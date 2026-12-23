import { useRef, useState, type ReactNode, type RefObject } from 'react';
import { createRoot } from 'react-dom/client';
import * as Sheet from '../src';

const REPO = 'https://github.com/mohofo7/react-barg';

/* ---------- Demos ---------- */

function DemoCard({ title, children, sheet }: { title: string; children: ReactNode; sheet: ReactNode }) {
  return (
    <div className="demo">
      <h3>{title}</h3>
      <p>{children}</p>
      {sheet}
    </div>
  );
}

function ContentHeight() {
  return (
    <Sheet.Root>
      <Sheet.Trigger className="btn">Open</Sheet.Trigger>
      <Sheet.Content className="sheet" backdropClassName="backdrop">
        <Sheet.Handle className="handle" />
        <Sheet.Title>Share</Sheet.Title>
        <Sheet.Description>No snap points, so the sheet is as tall as its content.</Sheet.Description>
        <ul className="list">
          <li>Copy link</li>
          <li>Send by email</li>
          <li>Save to collection</li>
        </ul>
        <div className="row">
          <Sheet.Close className="btn">Cancel</Sheet.Close>
        </div>
      </Sheet.Content>
    </Sheet.Root>
  );
}

function SnapPoints() {
  const [snap, setSnap] = useState(0);
  const points = [0.35, 0.65, 0.95];
  return (
    <Sheet.Root snapPoints={points} onSnapChange={setSnap} onOpenChange={(o) => o && setSnap(0)}>
      <Sheet.Trigger className="btn">Open</Sheet.Trigger>
      <Sheet.Content className="sheet" backdropClassName="backdrop">
        <Sheet.Handle className="handle" />
        <Sheet.Title>Snap points</Sheet.Title>
        <Sheet.Description>
          Drag or fling between {points.map((p) => `${p * 100}%`).join(', ')}. Click the handle, or focus it and use the arrow
          keys.
        </Sheet.Description>
        <p className="snap-readout">
          Resting at snap point {snap} ({points[snap]! * 100}%)
        </p>
        <ul className="list">
          {Array.from({ length: 24 }, (_, i) => (
            <li key={i}>Result {i + 1}</li>
          ))}
        </ul>
      </Sheet.Content>
    </Sheet.Root>
  );
}

function Controlled() {
  const [open, setOpen] = useState(false);
  const [snap, setSnap] = useState(0);
  return (
    <Sheet.Root open={open} onOpenChange={setOpen} snapPoints={[0.4, 0.9]} activeSnap={snap} onSnapChange={setSnap}>
      <button className="btn" onClick={() => { setSnap(0); setOpen(true); }}>
        Open small
      </button>{' '}
      <button className="btn" onClick={() => { setSnap(1); setOpen(true); }}>
        Open full
      </button>
      <Sheet.Content className="sheet" backdropClassName="backdrop">
        <Sheet.Handle className="handle" />
        <Sheet.Title>Controlled</Sheet.Title>
        <Sheet.Description>Open state and snap point live in your component state.</Sheet.Description>
        <div className="row">
          <button className="btn" onClick={() => setSnap(snap ? 0 : 1)}>
            {snap ? 'Shrink' : 'Expand'}
          </button>
          <button className="btn" onClick={() => setOpen(false)}>
            Close from state
          </button>
        </div>
      </Sheet.Content>
    </Sheet.Root>
  );
}

function NotDismissible() {
  return (
    <Sheet.Root snapPoints={[0.45]} dismissible={false}>
      <Sheet.Trigger className="btn">Open</Sheet.Trigger>
      <Sheet.Content className="sheet" backdropClassName="backdrop">
        <Sheet.Handle className="handle" />
        <Sheet.Title>Confirm your order</Sheet.Title>
        <Sheet.Description>
          Dragging down, Escape and the backdrop do nothing here. The sheet springs back; only the buttons close it.
        </Sheet.Description>
        <div className="row">
          <Sheet.Close className="btn primary">Place order</Sheet.Close>
          <Sheet.Close className="btn">Go back</Sheet.Close>
        </div>
      </Sheet.Content>
    </Sheet.Root>
  );
}

function NonModal() {
  return (
    <Sheet.Root snapPoints={[0.25, 0.6]} modal={false}>
      <Sheet.Trigger className="btn">Open</Sheet.Trigger>
      <Sheet.Content className="sheet">
        <Sheet.Handle className="handle" />
        <Sheet.Title>Nearby places</Sheet.Title>
        <Sheet.Description>No backdrop and no focus trap. The page behind stays scrollable and clickable.</Sheet.Description>
        <ul className="list">
          {['Café Lumen', 'Bookshop on 5th', 'Riverside Park', 'Night market'].map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
        <div className="row">
          <Sheet.Close className="btn">Close</Sheet.Close>
        </div>
      </Sheet.Content>
    </Sheet.Root>
  );
}

function FormSheet() {
  const search = useRef<HTMLInputElement>(null);
  return (
    <Sheet.Root snapPoints={[0.6, 0.95]}>
      <Sheet.Trigger className="btn">Open</Sheet.Trigger>
      <Sheet.Content className="sheet" backdropClassName="backdrop" initialFocus={search}>
        <Sheet.Handle className="handle" />
        <Sheet.Title>Filters</Sheet.Title>
        <Sheet.Description>Tab through the fields: focus stays inside the sheet until it closes.</Sheet.Description>
        <label className="field">
          Search
          <input ref={search} type="search" placeholder="Pizza, sushi…" />
        </label>
        <div className="chips">
          {['Open now', 'Free delivery', 'Top rated', 'Vegetarian'].map((c) => (
            <label key={c}>
              <input type="checkbox" /> {c}
            </label>
          ))}
        </div>
        <label className="field">
          Max price
          <input type="number" defaultValue={20} />
        </label>
        <div className="row sticky-actions">
          <Sheet.Close className="btn primary">Show results</Sheet.Close>
          <Sheet.Close className="btn">Cancel</Sheet.Close>
        </div>
      </Sheet.Content>
    </Sheet.Root>
  );
}

function StickyHeader() {
  return (
    <Sheet.Root snapPoints={[0.5, 0.95]}>
      <Sheet.Trigger className="btn">Open</Sheet.Trigger>
      <Sheet.Content className="sheet" backdropClassName="backdrop">
        <div className="sheet-header">
          <Sheet.Handle className="handle" />
          <Sheet.Title>Inbox</Sheet.Title>
          <Sheet.Description>Keep scrolling past full height: this header stays at the top.</Sheet.Description>
        </div>
        <ul className="list">
          {Array.from({ length: 60 }, (_, i) => (
            <li key={i}>Message {i + 1}</li>
          ))}
        </ul>
      </Sheet.Content>
    </Sheet.Root>
  );
}

function Stacked() {
  const [city, setCity] = useState('Lisbon');
  return (
    <Sheet.Root snapPoints={[0.7]}>
      <Sheet.Trigger className="btn">Open</Sheet.Trigger>
      <Sheet.Content className="sheet" backdropClassName="backdrop">
        <Sheet.Handle className="handle" />
        <Sheet.Title>Trip</Sheet.Title>
        <Sheet.Description>Going to {city}.</Sheet.Description>
        <div className="row">
          <Sheet.Root>
            <Sheet.Trigger className="btn primary">Change city</Sheet.Trigger>
            <Sheet.Content className="sheet" backdropClassName="backdrop">
              <Sheet.Handle className="handle" />
              <Sheet.Title>Choose a city</Sheet.Title>
              <Sheet.Description>Escape, the backdrop or a drag closes only this sheet.</Sheet.Description>
              <div className="row">
                {['Lisbon', 'Kyoto', 'Oslo'].map((name) => (
                  <Sheet.Close key={name} className="btn" onClick={() => setCity(name)}>
                    {name}
                  </Sheet.Close>
                ))}
              </div>
            </Sheet.Content>
          </Sheet.Root>
          <Sheet.Close className="btn">Done</Sheet.Close>
        </div>
      </Sheet.Content>
    </Sheet.Root>
  );
}

function Sides() {
  return (
    <div className="row">
      {(['left', 'right', 'top'] as const).map((side) => (
        <Sheet.Root key={side} side={side}>
          {side === 'right' && <Sheet.SwipeArea />}
          <Sheet.Trigger className="btn">{side[0]!.toUpperCase() + side.slice(1)}</Sheet.Trigger>
          <Sheet.Content className={`sheet from-${side}`} backdropClassName="backdrop">
            <Sheet.Title>Menu</Sheet.Title>
            <Sheet.Description>Swipe toward the {side} edge to close.</Sheet.Description>
            <ul className="list">
              <li>Home</li>
              <li>Orders</li>
              <li>Settings</li>
            </ul>
            <div className="row">
              <Sheet.Close className="btn">Close</Sheet.Close>
            </div>
          </Sheet.Content>
        </Sheet.Root>
      ))}
    </div>
  );
}

function Steps() {
  const [step, setStep] = useState(1);
  return (
    <Sheet.Root onOpenChange={(open) => open && setStep(1)}>
      <Sheet.Trigger className="btn">Open</Sheet.Trigger>
      <Sheet.Content className="sheet" backdropClassName="backdrop">
        <Sheet.Handle className="handle" />
        <Sheet.Title>Step {step} of 3</Sheet.Title>
        <Sheet.Description>The sheet slides to the size of each step.</Sheet.Description>
        <ul className="list">
          {['Pickup', 'Delivery', 'Courier', 'Locker', 'Drone'].slice(0, [2, 5, 1][step - 1]).map((o) => (
            <li key={o}>{o}</li>
          ))}
        </ul>
        <div className="row">
          {step > 1 && (
            <button className="btn" onClick={() => setStep(step - 1)}>
              Back
            </button>
          )}
          {step < 3 ? (
            <button className="btn primary" onClick={() => setStep(step + 1)}>
              Next
            </button>
          ) : (
            <Sheet.Close className="btn primary">Done</Sheet.Close>
          )}
        </div>
      </Sheet.Content>
    </Sheet.Root>
  );
}

function PageEffect({ page }: { page: RefObject<HTMLElement | null> }) {
  return (
    <Sheet.Root snapPoints={[0.5, 0.9]}>
      <Sheet.Trigger className="btn">Open</Sheet.Trigger>
      <Sheet.Content className="sheet" backdropClassName="backdrop" pageRef={page}>
        <Sheet.Handle className="handle" />
        <Sheet.Title>Watch the page</Sheet.Title>
        <Sheet.Description>It moves back as the sheet opens, and follows your finger.</Sheet.Description>
        <pre>{`.page[data-barg-page] {
  scale: calc(1 - 0.05 * var(--barg-page-progress));
}`}</pre>
      </Sheet.Content>
    </Sheet.Root>
  );
}

function Progress() {
  return (
    <Sheet.Root snapPoints={[0.5, 0.9]}>
      <Sheet.Trigger className="btn">Open</Sheet.Trigger>
      <Sheet.Content className="sheet fancy" backdropClassName="backdrop">
        <Sheet.Handle className="handle" />
        <Sheet.Title>Driven by CSS</Sheet.Title>
        <Sheet.Description>
          This panel scales with <code>--barg-progress</code> as you drag it. Pure CSS, no JavaScript animation.
        </Sheet.Description>
        <pre>{`.sheet.fancy {
  transform: scale(calc(0.94 + 0.06 * var(--barg-progress)));
}`}</pre>
      </Sheet.Content>
    </Sheet.Root>
  );
}

/* ---------- Docs ---------- */

const Code = ({ children }: { children: string }) => (
  <pre>
    <code>{children.trim()}</code>
  </pre>
);

function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>{head.map((h) => <th key={h}>{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const c = (s: string) => <code>{s}</code>;

function App() {
  const page = useRef<HTMLElement>(null);
  return (
    <>
      <header className="top">
        <div className="wrap">
          <strong className="brand">
            <img src="/logo.svg" alt="" width="24" height="24" />
            react-barg
          </strong>
          <nav>
            <a href="#demos">Demos</a>
            <a href="#docs">Docs</a>
            <a href="#api">API</a>
            <a href={REPO}>GitHub</a>
          </nav>
        </div>
      </header>

      <main className="wrap page" ref={page}>
        <div className="hero">
          <h1>A bottom sheet that scrolls like the page.</h1>
          <p>
            Small, accessible and SSR-safe. Dragging, flinging and momentum are the browser's own scrolling, so it feels
            native on every phone, with no animation library and no dependencies.
          </p>
          <p className="meaning">
            <em>Barg</em> (برگ) is Persian for <em>leaf</em>, and also a sheet of paper.
          </p>
          <div className="install">
            <code>npm install @mohofo7/react-barg</code>
          </div>
        </div>

        <section id="demos">
          <h2>Demos</h2>
          <p className="lead">Best on a phone, or with your browser's device mode. Every sheet here is styled by this page's CSS.</p>
          <div className="demos">
            <DemoCard title="Content height" sheet={<ContentHeight />}>
              Without snap points the sheet fits its content, like an action menu.
            </DemoCard>
            <DemoCard title="Snap points" sheet={<SnapPoints />}>
              Three resting heights and a long list that scrolls on once the sheet is at full height.
            </DemoCard>
            <DemoCard title="Sticky header" sheet={<StickyHeader />}>
              A long list that scrolls on in the same swipe, under a <code>position: sticky</code> header.
            </DemoCard>
            <DemoCard title="Controlled" sheet={<Controlled />}>
              Drive <code>open</code> and <code>activeSnap</code> from your own state.
            </DemoCard>
            <DemoCard title="Not dismissible" sheet={<NotDismissible />}>
              For steps the user must answer. Only explicit buttons close it.
            </DemoCard>
            <DemoCard title="Non-modal" sheet={<NonModal />}>
              Sits over the page like a map's place list. The page stays usable.
            </DemoCard>
            <DemoCard title="Form and focus" sheet={<FormSheet />}>
              Opens with the search field focused. On a phone, the field and the buttons stay above the keyboard.
            </DemoCard>
            <DemoCard title="Stacked" sheet={<Stacked />}>
              Open one sheet from another. Each closes on its own.
            </DemoCard>
            <DemoCard title="Side and top" sheet={<Sides />}>
              The same sheet from another edge, with the <code>side</code> prop. On a phone, a swipe from the right edge
              opens that one too.
            </DemoCard>
            <DemoCard title="Steps" sheet={<Steps />}>
              The sheet grows and shrinks smoothly as its content changes.
            </DemoCard>
            <DemoCard title="Page effect" sheet={<PageEffect page={page} />}>
              Shrink the page behind the sheet with one line of CSS.
            </DemoCard>
            <DemoCard title="Progress variable" sheet={<Progress />}>
              Animate anything from <code>--barg-progress</code> with plain CSS.
            </DemoCard>
          </div>
          <div className="map">Page content behind the non-modal sheet</div>
        </section>

        <section id="docs">
          <h2>Getting started</h2>
          <Code>{`npm install @mohofo7/react-barg`}</Code>
          <p>React 17 or later. The package ships no CSS; you style every part with your own classes.</p>
          <Code>{`
import * as Sheet from '@mohofo7/react-barg';

export function Filters() {
  return (
    <Sheet.Root snapPoints={[0.5, 1]}>
      <Sheet.Trigger>Open</Sheet.Trigger>
      <Sheet.Content className="sheet" backdropClassName="backdrop">
        <Sheet.Handle className="handle" />
        <Sheet.Title>Filters</Sheet.Title>
        <Sheet.Description>Narrow down the results.</Sheet.Description>
        {/* … */}
        <Sheet.Close>Done</Sheet.Close>
      </Sheet.Content>
    </Sheet.Root>
  );
}`}</Code>
          <p>A starting point for the CSS:</p>
          <Code>{`
.backdrop { background: rgb(0 0 0 / 0.4); }
.sheet { background: white; border-radius: 16px 16px 0 0; padding: 0 16px 16px; }
.handle { display: block; width: 40px; height: 5px; margin: 8px auto;
          border: 0; border-radius: 3px; background: #ccc; }`}</Code>

          <h3>Snap points</h3>
          <p>
            {c('snapPoints')} lists the heights the sheet rests at, smallest first. A number up to {c('1')} is a fraction
            of the viewport height; a larger number is pixels. So {c('[200, 0.9]')} rests at 200px and at 90% of the
            screen. The panel is as tall as the largest snap point, and its content scrolls inside it. Leave{' '}
            {c('snapPoints')} out and the sheet sizes itself to its content, up to the full screen, and slides to its new
            size when the content changes.
          </p>

          <h3>Side and top sheets</h3>
          <Code>{`<Sheet.Root side="right">…</Sheet.Root>`}</Code>
          <p>
            {c('side')} is {c("'bottom'")}, {c("'top'")}, {c("'left'")} or {c("'right'")}. Left and right sheets are as tall
            as the screen: set a width in CSS, or use {c('snapPoints')}, which are widths there. Long content scrolls
            inside the panel. {c('side')} can change while the sheet is open, so one sheet can open from the bottom on
            phones and from the right on wide screens.
          </p>

          <h3>Swiping from the screen edge</h3>
          <Code>{`
<Sheet.Root side="left">
  <Sheet.SwipeArea />
  <Sheet.Content>…</Sheet.Content>
</Sheet.Root>`}</Code>
          <p>
            {c('Sheet.SwipeArea')} is an invisible strip along the sheet's edge, 20px thick. Offer a button too, as the
            strip only works for touch and pen. It can clash with the system: Safari on iPhone uses swipes from the left
            and right edges to go back and forward. A wider strip, such as {c('style={{ width: 40 }}')}, also catches swipes
            that start further in.
          </p>

          <h3>On-screen keyboard</h3>
          <Code>{`.actions { position: sticky; bottom: 0; background: white; }`}</Code>
          <p>
            When a field opens the keyboard, the sheet moves above it and the field scrolls into view. Make the buttons
            sticky to keep them in view too. Use a font size of at least 16px for fields: iOS zooms in on smaller ones,
            and the sheet does not adjust while the page is zoomed.
          </p>

          <h3>Controlled state</h3>
          <Code>{`
const [open, setOpen] = useState(false);
const [snap, setSnap] = useState(0);

<Sheet.Root open={open} onOpenChange={setOpen}
            snapPoints={[0.4, 0.9]} activeSnap={snap} onSnapChange={setSnap}>
  …
</Sheet.Root>`}</Code>
          <p>
            Each pair can be controlled on its own. An uncontrolled sheet opens at {c('defaultSnap')} every time.
          </p>

          <h3>Keeping the sheet open</h3>
          <Code>{`
<Sheet.Root
  open={open}
  onOpenChange={(next, reason) => {
    if (!next && unsaved && reason !== 'close') setAskToDiscard(true);
    else setOpen(next);
  }}
>`}</Code>
          <p>
            A controlled sheet can refuse to close, and slides back if it was dragged away. {c('reason')} says what the
            user did, so you can ask only when it makes sense.
          </p>

          <h3>Stacked sheets</h3>
          <Code>{`
<Sheet.Root>
  <Sheet.Trigger>Filters</Sheet.Trigger>
  <Sheet.Content>
    <Sheet.Title>Filters</Sheet.Title>
    <Sheet.Root>
      <Sheet.Trigger>Choose a city</Sheet.Trigger>
      <Sheet.Content>…</Sheet.Content>
    </Sheet.Root>
  </Sheet.Content>
</Sheet.Root>`}</Code>
          <p>
            Put the second {c('Sheet.Root')} inside the first one's {c('Sheet.Content')}. Escape, the backdrop and dragging
            act on the top sheet only. Closing the first sheet closes the sheets inside it too.
          </p>

          <h3>Styling</h3>
          <p>Every part takes {c('className')}, {c('style')} and the usual HTML props. Hooks for CSS:</p>
          <Table
            head={['Hook', 'On', 'Value']}
            rows={[
              [c('data-state'), 'trigger, sheet, panel, backdrop', c('"open" | "closed"')],
              [c('data-snap'), 'panel', 'index of the current snap point'],
              [c('--barg-progress'), 'sheet (inherited by the panel)', '0 when closed, 1 at the lowest snap point'],
              [
                <>
                  {c('data-barg-sheet')} {c('data-barg-panel')} {c('data-barg-backdrop')} {c('data-barg-handle')}
                </>,
                'each part',
                'present, to target parts without classes',
              ],
            ]}
          />
          <p>The backdrop's opacity already follows {c('--barg-progress')}, so it fades as the sheet is dragged.</p>

          <h3>Moving the page behind the sheet</h3>
          <Code>{`
<div ref={page} className="page">
  <Sheet.Root>
    <Sheet.Trigger>Open</Sheet.Trigger>
    <Sheet.Content pageRef={page}>…</Sheet.Content>
  </Sheet.Root>
</div>

.page[data-barg-page] { scale: calc(1 - 0.05 * var(--barg-page-progress)); }`}</Code>
          <p>
            The variable follows the sheet as it opens, closes and is dragged. Use it on the wrapper itself, as it is not
            inherited. {c('data-barg-page')} is there only while the sheet is: keep it in the selector, because any scale, even
            1, moves {c('position: fixed')} elements and non-modal sheets inside the wrapper.
          </p>

          <h3>Next.js and server rendering</h3>
          <p>
            Every part is a client component ({c("'use client'")} is in the bundle), so a Server Component can render
            them directly. Import with {c("import * as Sheet from '@mohofo7/react-barg'")}: the parts are named exports, which
            React Server Components can reference. A closed sheet renders nothing on the server. Works with the App
            Router, the Pages Router, Remix and Vite. See{' '}
            <a href={`${REPO}/tree/main/examples/nextjs`}>examples/nextjs</a>.
          </p>

          <h3>Accessibility</h3>
          <ul>
            <li>
              Built on {c('<dialog>')}. A modal sheet uses {c('showModal()')}: focus is trapped, the rest of the page is
              inert, and focus returns to the trigger on close.
            </li>
            <li>{c('Sheet.Title')} and {c('Sheet.Description')} name and describe the dialog. Without a title, pass {c('aria-label')} to {c('Sheet.Content')}.</li>
            <li>Escape closes a dismissible sheet. On a non-modal sheet, focus must be inside it.</li>
            <li>
              {c('Sheet.Handle')} is a button: activating it moves to the next snap point, and the arrow keys grow
              and shrink the sheet.
            </li>
            <li>Respects {c('prefers-reduced-motion')}: programmatic moves jump instead of scrolling smoothly.</li>
          </ul>

          <h3>How it works</h3>
          <p>
            The sheet is a native {c('<dialog>')} holding a full-screen scroll container: a spacer one screen tall,
            then the panel. Opening scrolls the panel up into view. Dragging, flinging and momentum are the browser's own
            scrolling, CSS scroll snap picks the resting point, and scrolling back to the bottom closes the sheet. No
            animation runs in JavaScript, which is why it stays smooth on slow phones.
          </p>

          <h3>Browser support</h3>
          <p>
            Current Chrome, Edge, Firefox and Safari 16 or later, on desktop and mobile. Browsers without{' '}
            {c('scrollend')} fall back to a short debounce.
          </p>
        </section>

        <section id="api">
          <h2>API</h2>
          <h3>Parts</h3>
          <Table
            head={['Part', 'Renders', '']}
            rows={[
              [c('Sheet.Root'), 'nothing', 'Holds state and options.'],
              [c('Sheet.Trigger'), c('<button>'), <>Opens the sheet. Sets {c('aria-expanded')}.</>],
              [c('Sheet.SwipeArea'), c('<div>'), 'Optional strip along the screen edge: swiping from it opens the sheet.'],
              [
                c('Sheet.Content'),
                <>{c('<dialog>')} and the panel</>,
                <>
                  Props go to the panel; {c('aria-label')}, {c('aria-labelledby')} and {c('aria-describedby')} go to
                  the dialog.
                </>,
              ],
              [c('Sheet.Handle'), c('<button>'), 'Click for the next snap point; arrow keys grow and shrink the sheet.'],
              [c('Sheet.Title'), c('<h2>'), "The sheet's accessible name."],
              [c('Sheet.Description'), c('<p>'), "The sheet's accessible description."],
              [c('Sheet.Close'), c('<button>'), 'Closes the sheet.'],
            ]}
          />
          <p>
            {c('Trigger')}, {c('Handle')} and {c('Close')} call your {c('onClick')} first; call{' '}
            {c('event.preventDefault()')} to stop their default action.
          </p>

          <h3>Sheet.Root props</h3>
          <Table
            head={['Prop', 'Type', 'Default', '']}
            rows={[
              [c('open'), c('boolean'), '', 'Controlled open state.'],
              [c('defaultOpen'), c('boolean'), c('false'), 'Initial open state when uncontrolled.'],
              [c('onOpenChange'), c('(open: boolean, reason: SheetOpenChangeReason) => void'), '', <>Called when the user opens or closes the sheet. {c('reason')} is {c("'trigger'")}, {c("'swipe'")}, {c("'close'")}, {c("'drag'")}, {c("'escape'")}, {c("'backdrop'")} or {c("'parent'")}.</>],
              [c('side'), <>{c("'bottom' | 'top'")} {c("| 'left' | 'right'")}</>, c("'bottom'"), 'Screen edge the sheet opens from.'],
              [c('snapPoints'), c('number[]'), 'content size', 'Resting heights (widths for left and right), smallest first. ≤ 1 is a fraction of the viewport, > 1 is pixels.'],
              [c('defaultSnap'), c('number'), c('0'), 'Index the sheet opens at when uncontrolled.'],
              [c('activeSnap'), c('number'), '', 'Controlled index of the current snap point.'],
              [c('onSnapChange'), c('(index: number) => void'), '', 'Called when the sheet rests at another snap point.'],
              [c('modal'), c('boolean'), c('true'), 'Trap focus, make the page inert and show the backdrop.'],
              [c('dismissible'), c('boolean'), c('true'), 'Whether dragging it away, Escape and backdrop clicks close it.'],
            ]}
          />

          <h3>Sheet.Content props</h3>
          <Table
            head={['Prop', 'Type', '']}
            rows={[
              [c('backdropClassName'), c('string'), 'Class for the backdrop of a modal sheet.'],
              [c('pageRef'), c('RefObject<HTMLElement | null>'), <>Element behind the sheet, given {c('--barg-page-progress')} (0 to 1) while the sheet is there.</>],
              [c('initialFocus'), c('RefObject<HTMLElement | null>'), 'Element to focus on open, visible at the opening snap point. Default: the sheet itself.'],
              ['…rest', c('HTMLAttributes<HTMLDivElement>'), 'Passed to the panel.'],
            ]}
          />

          <h3>Types</h3>
          <Code>{`import type { SheetRootProps, SheetContentProps, SheetOpenChangeReason, SheetSide, SnapPoint } from '@mohofo7/react-barg';`}</Code>
        </section>
      </main>

      <footer>
        <div className="wrap">
          MIT licensed. <a href={REPO}>Source on GitHub</a> · <a href="https://www.npmjs.com/package/@mohofo7/react-barg">npm</a>
        </div>
      </footer>
    </>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
