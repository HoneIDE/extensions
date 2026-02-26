// tests/snippets.test.ts
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { globSync } from 'glob';

const snippetFiles = globSync('extensions/*/snippets/*.json');

describe('Snippet files', () => {
  for (const file of snippetFiles) {
    describe(file, () => {
      const content = JSON.parse(readFileSync(file, 'utf-8'));

      it('is valid JSON with correct structure', () => {
        for (const [name, snippet] of Object.entries(content)) {
          const s = snippet as { prefix: string; body: string | string[]; description: string };
          expect(s.prefix).toBeDefined();
          expect(s.body).toBeDefined();
          expect(s.description).toBeDefined();
          expect(typeof s.prefix).toBe('string');
          expect(
            typeof s.body === 'string' || Array.isArray(s.body)
          ).toBe(true);
        }
      });

      it('has unique prefixes', () => {
        const prefixes = Object.values(content).map(
          (s: any) => s.prefix
        );
        expect(new Set(prefixes).size).toBe(prefixes.length);
      });
    });
  }
});
