// @vitest-environment node
import { renderToString } from 'react-dom/server';
import { expect, test, vi } from 'vitest';
import { Sheet } from './sheet';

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
