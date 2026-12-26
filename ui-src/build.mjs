import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, '../ui');
fs.mkdirSync(outDir, { recursive: true });

const res = await build({
  entryPoints: [path.join(__dirname, 'app.js')],
  bundle: true,
  minify: true,
  format: 'iife',
  write: false,
});

const jsCode = res.outputFiles[0].text;

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Next Steps UI</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 4px 0;
    background: transparent;
    color: var(--color-text-primary, #1f2328);
    font-family: var(--font-sans, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif);
    font-size: 13px;
    line-height: 1.45;
  }
  .wrap {
    border: 1px solid var(--color-border-primary, rgba(128,128,128,0.25));
    border-radius: 10px;
    background: var(--color-background-secondary, rgba(128,128,128,0.06));
    overflow: hidden;
  }
  .topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 8px 12px;
    border-bottom: 1px solid var(--color-border-primary, rgba(128,128,128,0.2));
  }
  .topbar-left { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; min-width: 0; }
  .topbar-title { font-weight: 600; font-size: 12px; letter-spacing: 0.02em; }
  .tab-btn {
    border: 1px solid var(--color-border-primary, rgba(128,128,128,0.3));
    background: var(--color-background-primary, transparent);
    color: var(--color-text-secondary, inherit);
    border-radius: 6px;
    padding: 3px 8px;
    font-size: 12px;
    cursor: pointer;
  }
  .tab-btn:hover { opacity: 0.85; }
  .list { display: flex; flex-direction: column; }
  .step-item {
    padding: 9px 12px;
    border-bottom: 1px solid var(--color-border-primary, rgba(128,128,128,0.14));
  }
  .step-item:last-child { border-bottom: none; }
  .step-item.is-done { opacity: 0.62; }
  .step-main {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
  }
  .step-info { flex: 1 1 240px; min-width: 0; }
  .step-head { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .handle {
    display: inline-block;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-weight: 700;
    font-size: 12px;
    padding: 1px 6px;
    border-radius: 5px;
    background: var(--color-background-tertiary, rgba(128,128,128,0.16));
  }
  .step-title { font-weight: 600; font-size: 13px; }
  .step-detail {
    margin-top: 2px;
    font-size: 12px;
    color: var(--color-text-secondary, #656d76);
  }
  .step-actions { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
  .btn {
    border: 1px solid var(--color-border-primary, rgba(128,128,128,0.3));
    background: var(--color-background-primary, transparent);
    color: var(--color-text-primary, inherit);
    border-radius: 6px;
    padding: 4px 9px;
    font-size: 12px;
    cursor: pointer;
    white-space: nowrap;
  }
  .btn:hover:not(:disabled) { filter: brightness(0.95); }
  .btn:disabled { opacity: 0.45; cursor: not-allowed; }
  .btn-primary {
    border-color: var(--color-border-info, #2563eb);
    background: var(--color-background-info, rgba(37,99,235,0.14));
    color: var(--color-text-info, #2563eb);
    font-weight: 600;
  }
  .badge {
    font-size: 11px;
    padding: 1px 6px;
    border-radius: 999px;
    font-weight: 500;
  }
  .badge-warn {
    background: var(--color-background-warning, rgba(217,119,6,0.15));
    color: var(--color-text-warning, #b45309);
  }
  .meta-tag {
    font-size: 11px;
    padding: 1px 6px;
    border-radius: 5px;
    background: var(--color-background-tertiary, rgba(128,128,128,0.14));
    color: var(--color-text-secondary, #656d76);
  }
  .meta-time { font-size: 11px; color: var(--color-text-secondary, #656d76); }
  .status-pill { font-size: 12px; font-weight: 500; padding: 2px 6px; border-radius: 6px; }
  .status-ok { color: var(--color-text-success, #15803d); }
  .status-muted { color: var(--color-text-secondary, #656d76); }
  .edit-row { display: flex; gap: 6px; margin-top: 8px; }
  .edit-input {
    flex: 1;
    min-width: 0;
    padding: 5px 8px;
    font-size: 12px;
    border-radius: 6px;
    border: 1px solid var(--color-border-primary, rgba(128,128,128,0.35));
    background: var(--color-background-primary, transparent);
    color: var(--color-text-primary, inherit);
    outline: none;
  }
  .edit-input:focus { border-color: var(--color-border-info, #2563eb); }
  .empty { padding: 14px 12px; font-size: 12px; color: var(--color-text-secondary, #656d76); }
  .toast { font-size: 11px; color: var(--color-text-info, #2563eb); }
</style>
</head>
<body>
<div id="app"></div>
<script>${jsCode}</script>
</body>
</html>
`;

fs.writeFileSync(path.join(outDir, 'app.html'), html, 'utf8');
console.log('Built ui/app.html:', html.length, 'bytes');
