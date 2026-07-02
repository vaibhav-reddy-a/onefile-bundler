#!/usr/bin/env node
// onefile — bundle a React (or plain JS) app into ONE self-contained index.html.
//
// Bundles the entry with esbuild, converts CSS-module imports into class-name
// maps, inlines every image and url(...) reference as a data URI, then folds
// the resulting JS + CSS into a single index.html that runs from file://.
//
// Usage:
//   node build.mjs [--src ./src] [--entry index.js] [--out ./dist/index.html] [--title "My App"]

import * as esbuild from 'esbuild';
import postcss from 'postcss';
import postcssModules from 'postcss-modules';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function arg(name, fallback) {
    const i = process.argv.indexOf(`--${name}`);
    return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const SRC = path.resolve(arg('src', path.join(__dirname, 'src')));
const ENTRY = arg('entry', 'index.js');
const OUT_PATH = path.resolve(arg('out', path.join(__dirname, 'dist', 'index.html')));
const TITLE = arg('title', 'App');
const OUT_DIR = path.dirname(OUT_PATH);

const MIME = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.svg': 'image/svg+xml'
};

async function fileToDataURI(absPath) {
    const ext = path.extname(absPath).toLowerCase();
    const mime = MIME[ext] || 'application/octet-stream';
    const data = await fs.readFile(absPath);
    return `data:${mime};base64,${data.toString('base64')}`;
}

// Plugin: convert .css imports into JS modules that export the class-name map.
// Side effect: accumulates the *global* CSS into a string we read at the end.
function cssModulesPlugin(cssChunks) {
    return {
        name: 'css-modules',
        setup(build) {
            build.onLoad({ filter: /\.css$/ }, async (args) => {
                const raw = await fs.readFile(args.path, 'utf8');

                // Inline url(...) references as data URIs first
                const dir = path.dirname(args.path);
                const urlRe = /url\(\s*(['"]?)([^'")]+)\1\s*\)/g;
                let inlined = '';
                let last = 0;
                let m;
                while ((m = urlRe.exec(raw))) {
                    inlined += raw.slice(last, m.index);
                    const ref = m[2];
                    if (/^(data:|https?:|\/\/)/.test(ref)) {
                        inlined += m[0];
                    } else {
                        const abs = path.resolve(dir, ref);
                        const dataUri = await fileToDataURI(abs);
                        inlined += `url(${dataUri})`;
                    }
                    last = urlRe.lastIndex;
                }
                inlined += raw.slice(last);

                let exportMap = {};
                const result = await postcss([
                    postcssModules({
                        generateScopedName: '[name]-[local]-[hash:base64:5]',
                        getJSON: (_filename, json) => { exportMap = json; }
                    })
                ]).process(inlined, { from: args.path });

                cssChunks.push(result.css);

                const js = `export default ${JSON.stringify(exportMap)};`;
                return { contents: js, loader: 'js' };
            });
        }
    };
}

// Plugin: inline image imports as data URIs (used by patterns.js)
function imageDataURIPlugin() {
    return {
        name: 'image-dataurl',
        setup(build) {
            build.onLoad({ filter: /\.(jpg|jpeg|png|svg)$/ }, async (args) => {
                const dataUri = await fileToDataURI(args.path);
                return { contents: `export default ${JSON.stringify(dataUri)};`, loader: 'js' };
            });
        }
    };
}

async function main() {
    await fs.mkdir(OUT_DIR, { recursive: true });
    const cssChunks = [];

    const result = await esbuild.build({
        entryPoints: [path.join(SRC, ENTRY)],
        bundle: true,
        write: false,
        format: 'iife',
        target: 'es2017',
        loader: {
            '.js': 'jsx'
        },
        jsx: 'transform',
        jsxFactory: 'React.createElement',
        jsxFragment: 'React.Fragment',
        define: {
            'process.env.NODE_ENV': JSON.stringify('production')
        },
        nodePaths: [SRC, path.join(__dirname, 'node_modules')],
        plugins: [cssModulesPlugin(cssChunks), imageDataURIPlugin()],
        minify: true,
        legalComments: 'none',
        logLevel: 'info'
    });

    const js = result.outputFiles[0].text;
    const css = cssChunks.join('\n');

    const html = `<!doctype html>
<html lang="en-US">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, user-scalable=no, maximum-scale=1, viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="theme-color" content="#000000">
<title>${TITLE}</title>

<style>
${css}
</style>
</head>
<body>
<div id="app" class="app"></div>
<script>
${js}
</script>
</body>
</html>
`;

    const outPath = OUT_PATH;
    await fs.writeFile(outPath, html);
    const stat = await fs.stat(outPath);
    console.log(`\nWrote ${outPath} (${(stat.size / 1024).toFixed(1)} KB)`);
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
