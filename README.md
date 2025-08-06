# appschema

[![npm version](https://img.shields.io/npm/v/appschema)](https://www.npmjs.com/package/appschema)

> CLI tool per generare lo schema ad albero dei componenti React/Next.js di un’applicazione.

---

## 🚀 Caratteristiche

- Scansione automatica dell’albero dei componenti React/Next.js
- Supporta progetti con `src/`, `app/`, `pages/` e tutte le sottocartelle (inclusi `[slug]`)
- Riconosce **server** e **client components** (Next.js)
- Modalità **watch**: aggiorna automaticamente lo schema al variare dei file
- Output in formato `appSchema.json` leggibile e documentabile

---

## 📦 Installazione

### Globale (consigliato per uso CLI)
```bash
npm install -g appschema
