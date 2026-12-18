import { readFile, writeFile } from 'node:fs/promises';
import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
  target: 'es2020',
  treeshake: true,
  // Mark the bundle as a client module for React Server Components (Next.js App Router).
  // Prepended after bundling because the bundler strips module-level directives.
  async onSuccess() {
    for (const file of ['dist/index.js', 'dist/index.cjs']) {
      await writeFile(file, `'use client';\n${await readFile(file, 'utf8')}`);
    }
  },
});
