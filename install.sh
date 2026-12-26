#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TARGET_DIR="${HOME}/.gemini/config/plugins/next-steps-ui"

mkdir -p "${TARGET_DIR}/bin" "${TARGET_DIR}/ui" "${TARGET_DIR}/rules"
cp "${SCRIPT_DIR}/plugin.json" "${TARGET_DIR}/plugin.json"
cp "${SCRIPT_DIR}/mcp_config.json" "${TARGET_DIR}/mcp_config.json"
cp "${SCRIPT_DIR}/bin/server.py" "${TARGET_DIR}/bin/server.py"
cp "${SCRIPT_DIR}/ui/app.html" "${TARGET_DIR}/ui/app.html"
cp "${SCRIPT_DIR}/rules/AGENTS.md" "${TARGET_DIR}/rules/AGENTS.md"
chmod +x "${TARGET_DIR}/bin/server.py"

echo "Installed next-steps-ui to: ${TARGET_DIR}"
echo "Tip: Open Antigravity Plugins Manager or refresh MCP servers to activate."
