// @vitest-environment node
import { renderToString } from 'react-dom/server';
import { expect, test, vi } from 'vitest';
import * as Sheet from './sheet';

test('server-renders a closed sheet as nothing', () => {
  const html = renderToString(
    <Sheet.Root>
      <Sheet.Content>Hi</Sheet.Content>
    </Sheet.Root>,
  );
  expect(html).toBe('');
});

test('server-renders an open sheet without warnings', () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const html = renderToString(
    <Sheet.Root defaultOpen snapPoints={[0.5, 1]}>
      <Sheet.Content className="panel" aria-label="Menu">
        Hi
      </Sheet.Content>
    </Sheet.Root>,
  );
  expect(html).toContain('<dialog');
  expect(html).toContain('aria-label="Menu"');
  expect(html).toContain('class="panel"');
  expect(error).not.toHaveBeenCalled();
});

test('Content outside Root throws a helpful error', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  expect(() => renderToString(<Sheet.Content />)).toThrow('<Sheet.Content> must be inside <Sheet.Root>');
});

test('server-renders every part', () => {
  const html = renderToString(
    <Sheet.Root defaultOpen snapPoints={[0.5, 1]}>
      <Sheet.Trigger>Open</Sheet.Trigger>
      <Sheet.SwipeArea />
      <Sheet.Content>
        <Sheet.Handle />
        <Sheet.Title>Menu</Sheet.Title>
        <Sheet.Description>Pick one</Sheet.Description>
        <Sheet.Close>Close</Sheet.Close>
      </Sheet.Content>
    </Sheet.Root>,
  );
  expect(html).toContain('aria-expanded="true"');
  expect(html).toContain('data-barg-swipe-area');
  expect(html).toContain('data-snap="0"');
  expect(html).toMatch(/<h2 id="[^"]+">Menu<\/h2>/);
  expect(html).toContain('aria-label="Resize sheet"');
});
