// tests/manifest-validation.test.ts
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'fs';
import { join } from 'path';
import Ajv from 'ajv';

const EXTENSIONS_DIR = join(__dirname, '..', 'extensions');
const MANIFEST_SCHEMA = JSON.parse(
  readFileSync(join(__dirname, '..', 'schemas', 'hone-extension.schema.json'), 'utf-8')
);

const ajv = new Ajv({ allErrors: true });
const validate = ajv.compile(MANIFEST_SCHEMA);

describe('Extension manifests', () => {
  const extensions = readdirSync(EXTENSIONS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);

  for (const ext of extensions) {
    describe(ext, () => {
      const manifestPath = join(EXTENSIONS_DIR, ext, 'hone-extension.json');

      it('has a valid hone-extension.json', () => {
        expect(existsSync(manifestPath)).toBe(true);
        const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8'));
        const valid = validate(manifest);
        if (!valid) {
          console.error(validate.errors);
        }
        expect(valid).toBe(true);
      });

      it('references existing files for snippets', () => {
        const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8'));
        const snippets = manifest.contributes?.snippets ?? [];
        for (const snippet of snippets) {
          const snippetPath = join(EXTENSIONS_DIR, ext, snippet.path);
          expect(existsSync(snippetPath)).toBe(true);
        }
      });

      it('has a valid entry point', () => {
        const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8'));
        const entryPath = join(EXTENSIONS_DIR, ext, manifest.main);
        expect(existsSync(entryPath)).toBe(true);
      });
    });
  }
});
