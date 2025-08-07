# appschemanr

[![npm version](https://img.shields.io/npm/v/appschemanr)](https://www.npmjs.com/package/appschemanr)

> CLI tool to generate the React/Next.js component tree schema for your application.

---

## 🚀 Features

- Automatic scanning of your React/Next.js component tree
- Supports projects with `src/`, `app/`, `pages/` and all subfolders (including `[slug]`)
- Detects **server** and **client components** (Next.js)
- **Watch mode**: auto-updates the schema on file changes
- Output in readable, documentable `appSchema.json` format

---

## 📦 Installation, Usage, and Output

```bash
# Global installation (recommended)
npm install -g appschemanr

# Or local (devDependency)
npm install --save-dev appschemanr

# Run (generates appSchema.json in your project root)
appschema

# Watch mode (auto-update on file change)
appschema --watch

# Alternatively, with npx
npx appschema
npx appschema --watch

# Example output (appSchema.json)
# {
#   "pages/index.tsx* (IndexPage)": {
#     "Navbar.tsx* (Navbar)": {
#       "UserCard.tsx* (UserCard)": null
#     },
#     "Footer.tsx* (Footer)": null
#   }
# }
# * indicates a Server Component (Next.js).


## 🔍 Supported Options
--watch or watch: Watch mode, auto-regenerates the schema on file changes

## 🧑‍💻 Contributing
PRs, issues, and suggestions are welcome!
Repository: https://github.com/Arboricum/appSchema

## 📜 License
MIT
