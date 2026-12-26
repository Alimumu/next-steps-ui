#!/usr/bin/env python3
"""Minimal zero-dependency MCP App server for interactive Next Steps (N1/N2/N3)."""

import argparse
import datetime
import json
import os
import sys
import uuid
from pathlib import Path

APP_URI = "ui://next-steps/app.html"
APP_MIME = "text/html;profile=mcp-app"
PLUGIN_ROOT = Path(__file__).resolve().parent.parent
HTML_PATH = PLUGIN_ROOT / "ui" / "app.html"

DATA_DIR = PLUGIN_ROOT / "data"
MARKDOWN_MIRROR_PATH = None  # Optional: set via --markdown-mirror or NEXT_STEPS_MARKDOWN_PATH


def get_store_path() -> Path:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    return DATA_DIR / "parked.json"


def load_parked() -> list:
    p = get_store_path()
    if not p.exists():
        return []
    try:
        data = json.loads(p.read_text(encoding="utf-8"))
        return data if isinstance(data, list) else []
    except Exception:
        return []


def sync_markdown_mirror(items: list) -> None:
    """Optionally mirror parked items into a Markdown file (e.g., Obsidian vault)."""
    if MARKDOWN_MIRROR_PATH is None:
        return
    try:
        target = Path(MARKDOWN_MIRROR_PATH).expanduser()
        if not target.parent.exists():
            return
        now = datetime.datetime.now().strftime("%Y-%m-%d %H:%M")
        lines = [
            "---",
            "type: parked-steps",
            f"updated: {now}",
            "---",
            "",
            "# 挂起池 / Parked Steps (Next Steps UI)",
            "",
            "> 通过对话卡片点击「挂起」自动沉淀；唤醒或删除后自动更新。",
            "",
        ]
        if not items:
            lines.append("- *当前无挂起项 / No parked items*")
        else:
            for item in items:
                heavy = " `[重/费Token]`" if item.get("heavy") else ""
                ctx = f"（来源：{item['context']}）" if item.get("context") else ""
                ts = item.get("parked_at", "")
                lines.append(
                    f"- [ ] **{item.get('title', '未命名')}**{heavy} — {item.get('detail', '')} {ctx} `{ts}`"
                )
        target.write_text("\n".join(lines) + "\n", encoding="utf-8")
    except Exception as exc:
        sys.stderr.write(f"[next-steps-ui] sync_markdown_mirror failed: {exc}\n")


def save_parked(items: list) -> None:
    p = get_store_path()
    p.write_text(json.dumps(items, ensure_ascii=False, indent=2), encoding="utf-8")
    sync_markdown_mirror(items)


def load_html() -> str:
    env_path = os.environ.get("NEXT_STEPS_APP_HTML")
    target = Path(env_path) if env_path else HTML_PATH
    if not target.exists():
        return "<!doctype html><html><body><p>UI bundle missing: ui/app.html</p></body></html>"
    return target.read_text(encoding="utf-8")


TOOLS = [
    {
        "name": "propose_next_steps",
        "title": "展示可交互下一步建议",
        "description": (
            "在对话阶段性结束时展示 ≤3 条短句柄（N1/N2/N3）交互式下一步建议卡片，"
            "用户可直接点击「推进」「挂起」或「修改」。"
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "context": {
                    "type": "string",
                    "description": "当前会话主题简述（≤12字），挂起时记录来源",
                },
                "steps": {
                    "type": "array",
                    "description": "建议列表（最多3条）",
                    "items": {
                        "type": "object",
                        "properties": {
                            "id": {"type": "string", "description": "短句柄，如 N1/N2/N3"},
                            "title": {"type": "string", "description": "≤8字人话锚点"},
                            "detail": {"type": "string", "description": "一句话具体说明"},
                            "heavy": {"type": "boolean", "description": "是否耗时/费Token"},
                        },
                        "required": ["id", "title", "detail"],
                    },
                },
            },
            "required": ["steps"],
        },
        "_meta": {
            "ui": {"resourceUri": APP_URI},
        },
    },
    {
        "name": "open_parked_pool",
        "title": "挂起池",
        "description": "在侧边栏打开已挂起的下一步建议池。",
        "inputSchema": {"type": "object", "properties": {}},
        "_meta": {
            "ui": {"resourceUri": APP_URI, "visibility": ["app"]},
            "com.google.antigravity/ui": {
                "entrypoints": [{"type": "aux_pane", "title": "挂起池"}]
            },
        },
    },
    {
        "name": "list_parked",
        "title": "读取挂起池",
        "description": "App-only: list parked items.",
        "inputSchema": {"type": "object", "properties": {}},
        "_meta": {"ui": {"visibility": ["app"]}},
    },
    {
        "name": "park_step",
        "title": "挂起建议",
        "description": "App-only: park a next step item.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "id": {"type": "string"},
                "title": {"type": "string"},
                "detail": {"type": "string"},
                "context": {"type": "string"},
                "heavy": {"type": "boolean"},
            },
            "required": ["title", "detail"],
        },
        "_meta": {"ui": {"visibility": ["app"]}},
    },
    {
        "name": "unpark_step",
        "title": "移出挂起池",
        "description": "App-only: remove a parked item by uid.",
        "inputSchema": {
            "type": "object",
            "properties": {"uid": {"type": "string"}},
            "required": ["uid"],
        },
        "_meta": {"ui": {"visibility": ["app"]}},
    },
]

RESOURCE_META = {
    "ui": {"prefersBorder": False},
    "com.google.antigravity/ui": {"scrollable": False},
}


def handle_tool_call(name: str, args: dict) -> dict:
    if name == "propose_next_steps":
        steps = (args.get("steps") or [])[:3]
        context = str(args.get("context") or "").strip()
        parked = load_parked()
        lines = []
        for s in steps:
            tag = " [重/费Token]" if s.get("heavy") else ""
            lines.append(f"- {s.get('id', '')} {s.get('title', '')}{tag}：{s.get('detail', '')}")
        text = "已渲染交互式下一步建议卡片：\n" + "\n".join(lines)
        return {
            "content": [{"type": "text", "text": text}],
            "structuredContent": {
                "mode": "card",
                "context": context,
                "steps": steps,
                "parked": parked,
            },
        }

    if name == "open_parked_pool":
        parked = load_parked()
        return {
            "content": [{"type": "text", "text": f"挂起池当前共 {len(parked)} 项。"}],
            "structuredContent": {"mode": "pool", "parked": parked},
        }

    if name == "list_parked":
        parked = load_parked()
        return {
            "content": [{"type": "text", "text": f"{len(parked)} parked"}],
            "structuredContent": {"parked": parked},
        }

    if name == "park_step":
        parked = load_parked()
        title = str(args.get("title") or "").strip()
        detail = str(args.get("detail") or "").strip()
        context = str(args.get("context") or "").strip()
        heavy = bool(args.get("heavy", False))
        existing = next(
            (x for x in parked if x.get("title") == title and x.get("detail") == detail),
            None,
        )
        if existing is None:
            item = {
                "uid": uuid.uuid4().hex[:8],
                "id": str(args.get("id") or ""),
                "title": title,
                "detail": detail,
                "context": context,
                "heavy": heavy,
                "parked_at": datetime.datetime.now().strftime("%Y-%m-%d %H:%M"),
            }
            parked.insert(0, item)
            save_parked(parked)
        return {
            "content": [{"type": "text", "text": f"已挂起：{title}"}],
            "structuredContent": {"parked": parked},
        }

    if name == "unpark_step":
        uid = str(args.get("uid") or "")
        parked = [x for x in load_parked() if x.get("uid") != uid]
        save_parked(parked)
        return {
            "content": [{"type": "text", "text": f"已移除：{uid}"}],
            "structuredContent": {"parked": parked},
        }

    return {
        "isError": True,
        "content": [{"type": "text", "text": f"Unknown tool: {name}"}],
    }


def send(obj: dict) -> None:
    sys.stdout.write(json.dumps(obj, ensure_ascii=False) + "\n")
    sys.stdout.flush()


def handle_request(req: dict) -> None:
    method = req.get("method")
    req_id = req.get("id")
    params = req.get("params") or {}

    if method == "initialize":
        proto = params.get("protocolVersion") or "2024-11-05"
        send(
            {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "protocolVersion": proto,
                    "capabilities": {"tools": {}, "resources": {}},
                    "serverInfo": {"name": "next-steps-ui", "version": "0.1.0"},
                },
            }
        )
    elif method == "notifications/initialized":
        return
    elif method == "ping":
        send({"jsonrpc": "2.0", "id": req_id, "result": {}})
    elif method == "tools/list":
        send({"jsonrpc": "2.0", "id": req_id, "result": {"tools": TOOLS}})
    elif method == "tools/call":
        res = handle_tool_call(params.get("name", ""), params.get("arguments") or {})
        send({"jsonrpc": "2.0", "id": req_id, "result": res})
    elif method == "resources/list":
        send(
            {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "resources": [
                        {
                            "uri": APP_URI,
                            "name": "Next Steps Interactive Card",
                            "mimeType": APP_MIME,
                            "_meta": RESOURCE_META,
                        }
                    ]
                },
            }
        )
    elif method == "resources/read":
        uri = params.get("uri")
        if uri == APP_URI:
            send(
                {
                    "jsonrpc": "2.0",
                    "id": req_id,
                    "result": {
                        "contents": [
                            {
                                "uri": APP_URI,
                                "mimeType": APP_MIME,
                                "text": load_html(),
                                "_meta": RESOURCE_META,
                            }
                        ]
                    },
                }
            )
        else:
            send(
                {
                    "jsonrpc": "2.0",
                    "id": req_id,
                    "error": {"code": -32602, "message": f"Unknown resource: {uri}"},
                }
            )
    elif req_id is not None:
        send(
            {
                "jsonrpc": "2.0",
                "id": req_id,
                "error": {"code": -32601, "message": f"Method not found: {method}"},
            }
        )


def main() -> None:
    global DATA_DIR, MARKDOWN_MIRROR_PATH
    parser = argparse.ArgumentParser()
    parser.add_argument("--data-dir", default=str(DATA_DIR))
    parser.add_argument(
        "--markdown-mirror",
        default=os.environ.get("NEXT_STEPS_MARKDOWN_PATH", ""),
        help="Optional path to a Markdown file (e.g., Obsidian note) to mirror parked items.",
    )
    args, _ = parser.parse_known_args()
    DATA_DIR = Path(args.data_dir)
    MARKDOWN_MIRROR_PATH = args.markdown_mirror.strip() or None

    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            req = json.loads(line)
            handle_request(req)
        except Exception as exc:
            sys.stderr.write(f"[next-steps-ui] error: {exc}\n")


if __name__ == "__main__":
    main()
