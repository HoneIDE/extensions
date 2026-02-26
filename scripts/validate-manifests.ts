#!/usr/bin/env tsx
/**
 * Validates all hone-extension.json manifests against the manifest schema.
 * Run with: tsx scripts/validate-manifests.ts
 */

import { readFileSync, readdirSync, existsSync } from 'fs';
import { join } from 'path';
import Ajv from 'ajv';

const EXTENSIONS_DIR = join(import.meta.dirname ?? __dirname, '..', 'extensions');
const SCHEMA_PATH = join(import.meta.dirname ?? __dirname, '..', 'schemas', 'hone-extension.schema.json');

let errors = 0;
let checked = 0;

const ajv = new Ajv({ allErrors: true });

// Load schema if it exists, otherwise use a basic structural check
const validateWithSchema = existsSync(SCHEMA_PATH);
let validate: ((manifest: unknown) => boolean) | null = null;

if (validateWithSchema) {
  const schema = JSON.parse(readFileSync(SCHEMA_PATH, 'utf-8'));
  validate = ajv.compile(schema);
}

const extensions = readdirSync(EXTENSIONS_DIR, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name);

console.log(`Validating manifests for ${extensions.length} extensions...\n`);

for (const ext of extensions) {
  const manifestPath = join(EXTENSIONS_DIR, ext, 'hone-extension.json');
  checked++;

  if (!existsSync(manifestPath)) {
    console.error(`❌ ${ext}: Missing hone-extension.json`);
    errors++;
    continue;
  }

  let manifest: Record<string, unknown>;
  try {
    manifest = JSON.parse(readFileSync(manifestPath, 'utf-8'));
  } catch (e) {
    console.error(`❌ ${ext}: Invalid JSON in hone-extension.json - ${e}`);
    errors++;
    continue;
  }

  // Basic structural validation
  const required = ['id', 'name', 'version', 'publisher', 'main', 'engines', 'activationEvents'];
  const missing = required.filter((field) => !(field in manifest));
  if (missing.length > 0) {
    console.error(`❌ ${ext}: Missing required fields: ${missing.join(', ')}`);
    errors++;
    continue;
  }

  // Validate id convention
  if (!String(manifest['id']).startsWith('hone.')) {
    console.error(`❌ ${ext}: Extension ID must start with 'hone.' (got: ${manifest['id']})`);
    errors++;
    continue;
  }

  // Validate command id convention
  const contributes = manifest['contributes'] as Record<string, unknown> | undefined;
  const commands = (contributes?.['commands'] as Array<{ command: string }> | undefined) ?? [];
  for (const cmd of commands) {
    if (!cmd.command.startsWith('hone.')) {
      console.error(`❌ ${ext}: Command ID must start with 'hone.' (got: ${cmd.command})`);
      errors++;
    }
  }

  // Validate snippet paths exist
  const snippets = (contributes?.['snippets'] as Array<{ path: string }> | undefined) ?? [];
  for (const snippet of snippets) {
    const snippetPath = join(EXTENSIONS_DIR, ext, snippet.path);
    if (!existsSync(snippetPath)) {
      console.error(`❌ ${ext}: Snippet file not found: ${snippet.path}`);
      errors++;
    }
  }

  // Validate entry point exists
  const main = manifest['main'] as string;
  const entryPath = join(EXTENSIONS_DIR, ext, main);
  if (!existsSync(entryPath)) {
    console.error(`❌ ${ext}: Entry point not found: ${main}`);
    errors++;
    continue;
  }

  // Schema validation if schema is available
  if (validate) {
    const valid = validate(manifest);
    if (!valid) {
      console.error(`❌ ${ext}: Schema validation failed:`);
      for (const err of validate.errors ?? []) {
        console.error(`   ${err.instancePath}: ${err.message}`);
      }
      errors++;
      continue;
    }
  }

  console.log(`✅ ${ext}`);
}

console.log(`\n${checked} extensions checked, ${errors} errors found.`);
if (errors > 0) {
  process.exit(1);
}
