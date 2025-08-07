#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import chokidar from 'chokidar';

/**
 * Finds the root directory for scanning entry points AND for resolving @/ aliases.
 * If tsconfig.json specifies "@/*", use that mapping. Otherwise: src/ > app/ > pages/ > cwd
 */
function findUniversalRoot(): string {
  const cwd = process.cwd();
  const tsconfigPath = path.join(cwd, 'tsconfig.json');
  if (fs.existsSync(tsconfigPath)) {
    const config = JSON.parse(fs.readFileSync(tsconfigPath, 'utf-8'));
    const paths = config.compilerOptions?.paths;
    if (paths && paths['@/*']) {
      // Take first mapping, remove trailing /* and leading ./ if present
      let target = paths['@/*'][0].replace(/\/\*$/, '').replace(/^\.\//, '');
      return target ? path.join(cwd, target) : cwd;
    }
  }
  const hasSrc = fs.existsSync(path.join(cwd, 'src'));
  const hasApp = fs.existsSync(path.join(cwd, 'app'));
  const hasPages = fs.existsSync(path.join(cwd, 'pages'));
  if (hasSrc) return path.join(cwd, 'src');
  if (hasApp) return path.join(cwd, 'app');
  if (hasPages) return path.join(cwd, 'pages');
  return cwd;
}

/**
 * Regex to match relative imports or @/ alias imports.
 */
const importRegex = /import\s+[\w{},* ]+\s+from\s+['"]((\.\/|@\/)[\w\d\-_\/\.]+)['"]/g;

/**
 * Extracts all local component imports from a file (relative paths or @/ alias).
 */
function getComponentImports(filePath: string): string[] {
  const content = fs.readFileSync(filePath, 'utf-8');
  const imports: string[] = [];
  let match;
  while ((match = importRegex.exec(content)) !== null) {
    imports.push(match[1]);
  }
  return imports;
}

/**
 * Determines if a component is a Next.js server component.
 * By convention, if it does NOT start with "use client", it is a server component.
 */
function isServerComponent(filePath: string): boolean {
  const content = fs.readFileSync(filePath, 'utf-8');
  return !content.startsWith('"use client"') && !content.startsWith("'use client'");
}

/**
 * Returns the name of the default exported function, or the file name as fallback.
 */
function getExportDefaultName(filePath: string): string {
  const content = fs.readFileSync(filePath, 'utf-8');
  const match = content.match(/export\s+default\s+function\s+(\w+)/);
  return match ? match[1] : path.basename(filePath);
}

/**
 * Looks for existing (tsx/jsx) files, checking both direct and index files.
 */
function resolveComponentPath(basePath: string, exts = ['.tsx', '.jsx']): string | null {
  for (const ext of exts) {
    if (fs.existsSync(basePath + ext)) return basePath + ext;
    if (fs.existsSync(basePath + '/index' + ext)) return basePath + '/index' + ext;
  }
  return null;
}

/**
 * Recursively builds the component tree starting from a given file.
 */
function scanFile(filePath: string, root: string, visited = new Set<string>()): any {
  if (visited.has(filePath)) return null;
  visited.add(filePath);

  const isServer = isServerComponent(filePath);
  const defaultName = getExportDefaultName(filePath);

  // Resolve all local imports in this file (both relative and alias)
  const imports = getComponentImports(filePath)
    .map(imp => {
      let componentPath: string;
      if (imp.startsWith('@/')) {
        // Handle alias @/ => resolve to the root directory
        componentPath = path.join(root, imp.replace('@/', ''));
      } else {
        // Handle relative path
        componentPath = path.resolve(path.dirname(filePath), imp);
      }
      return resolveComponentPath(componentPath);
    })
    .filter(Boolean) as string[];

  // Recursively scan all imported components
  let children: any = {};
  for (const childPath of imports) {
    const childName = getExportDefaultName(childPath);
    children[`${childName}`] = scanFile(childPath, root, visited) ?? null;
  }

  // Use the specified key format for the component node
  const key = `${path.basename(filePath)}${isServer ? '*' : ''} (${defaultName})`;
  return Object.keys(children).length > 0 ? children : null;
}

/**
 * CLI entry point: Generates the appSchema.json in the project root.
 */
function generateAppSchema() {
  const root = findUniversalRoot();
  console.log(`📁 Scanning root directory: ${root}`);

  // Entry points: page.tsx/.jsx, app.tsx/.jsx, index.tsx/.jsx, layout.tsx/.jsx (case-insensitive)
  const entryNames = [
    'page.tsx', 'page.jsx',
    'app.tsx', 'app.jsx',
    'index.tsx', 'index.jsx',
    'layout.tsx', 'layout.jsx'
  ].map(e => e.toLowerCase());

  let found: string[] = [];

  function search(dir: string) {
    const files = fs.readdirSync(dir);
    for (const file of files) {
      const full = path.join(dir, file);
      if (fs.statSync(full).isDirectory()) search(full); // Recursive, includes [slug]
      else if (entryNames.includes(file.toLowerCase())) found.push(full);
    }
  }
  search(root);

  let appSchema: any = {};
  for (const entryPath of found) {
    const name = `${path.relative(root, entryPath)}${isServerComponent(entryPath) ? '*' : ''} (${getExportDefaultName(entryPath)})`;
    appSchema[name] = scanFile(entryPath, root);
  }

  // Write the schema to a JSON file in the current working directory
  fs.writeFileSync(
    path.join(process.cwd(), 'appSchema.json'),
    JSON.stringify(appSchema, null, 2),
    'utf-8'
  );
  console.log('✅ appSchema.json generated!');
}

/**
 * Watch mode: Re-generates the schema whenever source files change.
 */
function watchAndGenerate() {
  const root = findUniversalRoot();
  console.log('👀 Watch mode enabled...');
  chokidar.watch(root, { ignored: /node_modules/ }).on('all', (event, path_) => {
    if (/\.(tsx|jsx)$/.test(path_)) {
      generateAppSchema();
    }
  });
  generateAppSchema();
}

// Simple CLI argument parser
const arg = process.argv[2];
if (arg === '--watch' || arg === 'watch') {
  watchAndGenerate();
} else {
  generateAppSchema();
}
