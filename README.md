# onefile-bundler

Bundle a React (or plain JS) app into **one self-contained `index.html`** that runs straight from `file://` — no server, no assets folder, nothing to deploy but a single file.

Built with esbuild + PostCSS. Three tricks in ~150 lines:

1. **CSS modules → JS** — every `import styles from './x.css'` becomes a scoped class-name map; the actual CSS is accumulated and folded into a `<style>` tag.
2. **Images → data URIs** — image imports *and* `url(...)` references inside CSS are inlined as base64 data URIs.
3. **Everything → one file** — the minified IIFE bundle and collected CSS are written into a single HTML document.

## Usage

```bash
npm install
node build.mjs --src ./src --entry index.js --title "My App" --out ./dist/index.html
```

| Flag | Default | Meaning |
|---|---|---|
| `--src` | `./src` | Source directory (also added to the module path) |
| `--entry` | `index.js` | Entry file inside `--src` |
| `--out` | `./dist/index.html` | Output file |
| `--title` | `App` | `<title>` for the generated page |

## Try the example

```bash
npm install
npm run example
open example/dist/index.html   # a working React app in one file
```

## Why

Single-file builds are perfect for game jams, offline demos, e-mail-able prototypes, and kiosk-style deployments — anywhere "send one file" beats "host a site". I originally wrote this to package a browser game into something that runs from a double-click.

## License

MIT © Vaibhav Reddy A
