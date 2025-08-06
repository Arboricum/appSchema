#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import chokidar from 'chokidar';

/**
 * Finds the root directory to analyze.
 * Priority: src/ > app/ > pages/ > cwd
 */
function findRootDir(): string {
  const cwd = process.cwd();
  const hasSrc = fs.existsSync(path.join(cwd, 'src'));
  const hasApp = fs.existsSync(path.join(cwd, 'app'));
  const hasPages = fs.existsSync(path.join(cwd, 'pages'));
  if (hasSrc) return path.join(cwd, 'src');
  if (hasApp) return path.join(cwd, 'app');
  if (hasPages) return path.join(cwd, 'pages');
  return cwd;
}

/**
 * Parses a TSX/JSX file and returns local component imports (relative paths).
 */
function getComponentImports(filePath: string): string[] {
  const content = fs.readFileSync(filePath, 'utf-8');
  // Simple regex for matching local component imports (relative paths)
  const importRegex = /import\s+[\w{},* ]+\s+from\s+['"](\.\/[\w\d\-_\/\.]+)['"]/g;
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
 * Returns the name of the exported default function, or the file name as fallback.
 */
function getExportDefaultName(filePath: string): string {
  const content = fs.readFileSync(filePath, 'utf-8');
  const match = content.match(/export\s+default\s+function\s+(\w+)/);
  return match ? match[1] : path.basename(filePath);
}

/**
 * Recursively builds the component tree starting from a given file.
 */
function scanFile(filePath: string, visited = new Set<string>()): any {
  if (visited.has(filePath)) return null;
  visited.add(filePath);

  const isServer = isServerComponent(filePath);
  const defaultName = getExportDefaultName(filePath);

  // Resolve all local imports in this file
  const imports = getComponentImports(filePath)
    .map(imp => {
      const componentPath = path.resolve(path.dirname(filePath), imp);
      const exts = ['.tsx', '.jsx'];
      for (const ext of exts) {
        if (fs.existsSync(componentPath + ext)) return componentPath + ext;
        if (fs.existsSync(componentPath + '/index' + ext)) return componentPath + '/index' + ext;
      }
      return null;
    })
    .filter(Boolean) as string[];

  // Recursively scan all imported components
  let children: any = {};
  for (const childPath of imports) {
    const childName = getExportDefaultName(childPath);
    children[`${childName}`] = scanFile(childPath, visited) ?? null;
  }

  // Use the specified key format for the component node
  const key = `${path.basename(filePath)}${isServer ? '*' : ''} (${defaultName})`;
  return Object.keys(children).length > 0 ? children : null;
}

/**
 * CLI entry point: Generates the appSchema.json in the project root.
 */
function generateAppSchema() {
  const root = findRootDir();
  console.log(`📁 Scanning root directory: ${root}`);

  // Find main entry points: page.tsx, App.tsx, index.tsx, index.jsx, layout.tsx, layout.jsx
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
      if (fs.statSync(full).isDirectory()) search(full); // Ricorsivo, include [slug]
      else if (entryNames.includes(file.toLowerCase())) found.push(full);
    }
  }
  search(root);

  let appSchema: any = {};
  for (const entryPath of found) {
    const name = `${path.relative(root, entryPath)}${isServerComponent(entryPath) ? '*' : ''} (${getExportDefaultName(entryPath)})`;
    appSchema[name] = scanFile(entryPath);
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
  const root = findRootDir();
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
