import * as React from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Check, Copy, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SITE_URL } from "@/lib/seo";
import { cn } from "@/lib/utils";

type ClientTab =
    | "json"
    | "claude-code"
    | "codex"
    | "antigravity"
    | "opencode"
    | "pi";

interface McpDialogProps {
    dialogRef: React.RefObject<HTMLDialogElement | null>;
    totalCount: number;
}

const MCP_URL = `${SITE_URL.replace(/\/$/, "")}/api/mcp`;
const INSTALL_PROMPT = `Add the Awesome Blender remote HTTP MCP server to my MCP config using name "awesome-blender" and URL "${MCP_URL}" (Streamable HTTP, no API key required), then verify it works by calling catalog_overview.`;

const CLIENT_SNIPPETS: Array<{
    id: ClientTab;
    label: string;
    hint: string;
    code: string;
}> = [
    {
        id: "json",
        label: "JSON",
        hint: "Cursor · Claude Desktop · T3 Code",
        code: JSON.stringify(
            {
                mcpServers: {
                    "awesome-blender": {
                        url: MCP_URL,
                    },
                },
            },
            null,
            2
        ),
    },
    {
        id: "claude-code",
        label: "Claude Code",
        hint: "Run in your terminal",
        code: `claude mcp add --transport http awesome-blender ${MCP_URL}`,
    },
    {
        id: "codex",
        label: "Codex",
        hint: "Run in your terminal",
        code: `codex mcp add awesome-blender --url ${MCP_URL}`,
    },
    {
        id: "antigravity",
        label: "Antigravity (agy)",
        hint: "Run in your terminal (or add to ~/.gemini/config/mcp_config.json)",
        code: `agy mcp add awesome-blender ${MCP_URL}`,
    },
    {
        id: "opencode",
        label: "OpenCode",
        hint: "Run in your terminal (add --global for all projects)",
        code: `opencode mcp add --url ${MCP_URL} awesome-blender`,
    },
    {
        id: "pi",
        label: "Pi",
        hint: "Run in your terminal (or add to ~/.pi/agent/mcp.json)",
        code: `pi mcp add awesome-blender --url ${MCP_URL}`,
    },
];

const MCP_TOOLS = [
    {
        name: "catalog_overview",
        description: "Sections, categories, tags, and supported filters.",
    },
    {
        name: "search_resources",
        description:
            "Search by query, Blender version, license, render engine, or install method.",
    },
    {
        name: "get_resources",
        description: "Fetch full details for specific catalog entries by ID.",
    },
];

export function McpDialog({ dialogRef, totalCount }: McpDialogProps) {
    const [activeClient, setActiveClient] = React.useState<ClientTab>("json");
    const [copiedKey, setCopiedKey] = React.useState<
        "url" | "snippet" | "prompt" | null
    >(null);
    const copyTimerRef = React.useRef<number | null>(null);

    React.useEffect(() => {
        const dialog = dialogRef.current;
        if (dialog && !dialog.open) {
            dialog.showModal();
        }
    }, [dialogRef]);

    React.useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;
        if ("closedBy" in HTMLDialogElement.prototype) return;

        const isOutside = (e: PointerEvent, el: HTMLDialogElement) => {
            const r = el.getBoundingClientRect();
            return (
                e.clientX < r.left ||
                e.clientX > r.right ||
                e.clientY < r.top ||
                e.clientY > r.bottom
            );
        };

        let pressedOutside = false;
        const onPointerDown = (e: PointerEvent) => {
            pressedOutside = isOutside(e, dialog);
        };
        const onPointerUp = (e: PointerEvent) => {
            if (pressedOutside && isOutside(e, dialog)) {
                dialog.close();
            }
        };

        dialog.addEventListener("pointerdown", onPointerDown);
        dialog.addEventListener("pointerup", onPointerUp);
        return () => {
            dialog.removeEventListener("pointerdown", onPointerDown);
            dialog.removeEventListener("pointerup", onPointerUp);
        };
    }, [dialogRef]);

    React.useEffect(() => {
        return () => {
            if (copyTimerRef.current !== null) {
                window.clearTimeout(copyTimerRef.current);
            }
        };
    }, []);

    const currentSnippet =
        CLIENT_SNIPPETS.find((item) => item.id === activeClient) ??
        CLIENT_SNIPPETS[0];

    const handleCopy = async (
        key: "url" | "snippet" | "prompt",
        value: string
    ) => {
        await navigator.clipboard.writeText(value);
        setCopiedKey(key);
        if (copyTimerRef.current !== null) {
            window.clearTimeout(copyTimerRef.current);
        }
        copyTimerRef.current = window.setTimeout(() => {
            setCopiedKey(null);
            copyTimerRef.current = null;
        }, 1500);
    };

    return (
        <dialog
            ref={dialogRef}
            closedby="any"
            aria-labelledby="mcp-dialog-title"
            className="stack-dialog"
        >
            <div className="detail-hero-wash flex items-center justify-between gap-3 border-b border-border/70 px-5 py-4 sm:px-6">
                <div className="flex flex-wrap items-center gap-2">
                    <h2
                        id="mcp-dialog-title"
                        className="font-editorial text-[23px] font-bold tracking-[-0.02em]"
                    >
                        Awesome Blender MCP
                    </h2>
                    <span className="inline-flex items-center rounded-full border border-border bg-muted/70 px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
                        HTTP · Read-only
                    </span>
                </div>

                <form method="dialog">
                    <Button
                        type="submit"
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Close dialog"
                        autoFocus
                    >
                        <X className="size-4" />
                    </Button>
                </form>
            </div>

            <div className="filter-rail flex-1 overflow-y-auto p-5 space-y-5 sm:p-6">
                <p className="text-sm leading-relaxed text-muted-foreground">
                    Connect your AI coding agent to search all {totalCount}{" "}
                    curated Blender add-ons, tools, and tutorials directly — no
                    API key required.
                </p>

                <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                        Endpoint
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/80 bg-muted/35 px-3.5 py-2.5">
                        <code className="select-all break-all font-mono text-[12.5px] font-medium text-foreground">
                            {MCP_URL}
                        </code>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => void handleCopy("url", MCP_URL)}
                            className="shrink-0"
                        >
                            {copiedKey === "url" ? (
                                <>
                                    <Check className="size-3.5" />
                                    <span>Copied</span>
                                </>
                            ) : (
                                <>
                                    <Copy className="size-3.5" />
                                    <span>Copy URL</span>
                                </>
                            )}
                        </Button>
                    </div>
                </div>

                <div className="space-y-2.5">
                    <div
                        role="tablist"
                        aria-label="Client setup snippets"
                        className="flex flex-wrap items-center gap-1 rounded-lg border border-border/80 bg-muted/40 p-1"
                    >
                        {CLIENT_SNIPPETS.map((snippet) => {
                            const selected = snippet.id === activeClient;
                            return (
                                <button
                                    key={snippet.id}
                                    type="button"
                                    role="tab"
                                    aria-selected={selected}
                                    onClick={() =>
                                        setActiveClient(snippet.id)
                                    }
                                    className={cn(
                                        "cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold transition-colors",
                                        selected
                                            ? "bg-card text-foreground shadow-xs"
                                            : "text-muted-foreground hover:text-foreground"
                                    )}
                                >
                                    {snippet.label}
                                </button>
                            );
                        })}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs text-muted-foreground">
                            {currentSnippet.hint}
                        </div>

                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                                void handleCopy("snippet", currentSnippet.code)
                            }
                            className="shrink-0"
                        >
                            {copiedKey === "snippet" ? (
                                <>
                                    <Check className="size-3.5" />
                                    <span>Copied</span>
                                </>
                            ) : (
                                <>
                                    <Copy className="size-3.5" />
                                    <span>Copy</span>
                                </>
                            )}
                        </Button>
                    </div>
                    <pre className="overflow-x-auto rounded-xl border border-border/80 bg-muted/40 p-3.5 font-mono text-xs leading-relaxed text-foreground">
                        <code>{currentSnippet.code}</code>
                    </pre>
                </div>

                <div className="space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                        Available tools
                    </div>
                    <ul className="divide-y divide-border/70 rounded-xl border border-border/80 bg-muted/20">
                        {MCP_TOOLS.map((tool) => (
                            <li
                                key={tool.name}
                                className="flex flex-col gap-0.5 px-3.5 py-2.5 sm:flex-row sm:items-baseline sm:gap-3"
                            >
                                <code className="shrink-0 font-mono text-xs font-semibold text-foreground">
                                    {tool.name}
                                </code>
                                <span className="text-xs leading-relaxed text-muted-foreground">
                                    {tool.description}
                                </span>
                            </li>
                        ))}
                    </ul>
                </div>

                <div className="rounded-xl border border-dashed border-border bg-muted/25 px-3.5 py-3">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                        Try asking
                    </div>
                    <p className="mt-1 text-sm font-medium text-foreground">
                        &ldquo;Find free Blender 4.x geometry nodes add-ons on
                        Blender Extensions&rdquo;
                    </p>
                </div>

                <div className="space-y-2 rounded-xl border border-border/80 bg-muted/30 px-3.5 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                            Install with a prompt
                        </div>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                                void handleCopy("prompt", INSTALL_PROMPT)
                            }
                            className="shrink-0"
                        >
                            {copiedKey === "prompt" ? (
                                <>
                                    <Check className="size-3.5" />
                                    <span>Copied</span>
                                </>
                            ) : (
                                <>
                                    <Copy className="size-3.5" />
                                    <span>Copy prompt</span>
                                </>
                            )}
                        </Button>
                    </div>
                    <p className="select-all text-xs leading-relaxed text-foreground">
                        {INSTALL_PROMPT}
                    </p>
                </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/80 bg-card px-5 py-3.5 sm:px-6">
                <div className="flex items-center gap-4 text-xs font-semibold">
                    <Link
                        to="/stats"
                        hash="agents"
                        onClick={() => dialogRef.current?.close()}
                        className="inline-flex items-center gap-1 text-muted-foreground transition-colors hover:text-foreground"
                    >
                        <span>Live agent stats</span>
                        <ArrowUpRight className="size-3.5" aria-hidden="true" />
                    </Link>
                    <a
                        href="/llms.txt"
                        className="text-muted-foreground transition-colors hover:text-foreground"
                    >
                        llms.txt
                    </a>
                </div>

                <form method="dialog">
                    <Button type="submit" variant="outline" size="sm">
                        Done
                    </Button>
                </form>
            </div>
        </dialog>
    );
}
