// @vitest-environment node
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, test, vi } from 'vitest';

test('renders on the server without touching the DOM or warning', async () => {
  const { useIsomorphicLayoutEffect } = await import('./use-isomorphic-layout-effect');
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const effect = vi.fn();
  function Probe() {
    useIsomorphicLayoutEffect(effect);
    return createElement('div', null, 'ok');
  }
  expect(renderToString(createElement(Probe))).toContain('>ok</div>');
  expect(effect).not.toHaveBeenCalled();
  expect(error).not.toHaveBeenCalled();
});
