/**
 * Protocol and tool tests for the MCP server in web/src/lib/mcp/server.ts.
 *
 *   bun test scripts/evals
 */

import { describe, expect, test } from "bun:test";
import { handleMcpRequest } from "../../web/src/lib/mcp/server.ts";

const post = (body: unknown) =>
    handleMcpRequest(
        new Request("http://localhost/api/mcp", {
            method: "POST",
            headers: {
                "content-type": "application/json",
                accept: "application/json, text/event-stream",
            },
            body: typeof body === "string" ? body : JSON.stringify(body),
        })
    );

const call = async (name: string, args: Record<string, unknown>) => {
    const res = await post({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name, arguments: args },
    });
    return (await res.json()).result;
};

describe("protocol", () => {
    test("initialize negotiates the protocol version", async () => {
        const init = (v: string) =>
            post({
                jsonrpc: "2.0",
                id: 1,
                method: "initialize",
                params: { protocolVersion: v, capabilities: {} },
            }).then((r) => r.json());
        const known = await init("2025-06-18");
        expect(known.result.protocolVersion).toBe("2025-06-18");
        expect(known.result.capabilities.tools).toBeDefined();
        expect(known.result.instructions).toContain("confident=false");
        expect((await init("1999-01-01")).result.protocolVersion).toBe(
            "2025-11-25"
        );
    });

    test("notifications get 202 with no body", async () => {
        const res = await post({
            jsonrpc: "2.0",
            method: "notifications/initialized",
        });
        expect(res.status).toBe(202);
        expect(await res.text()).toBe("");
    });

    test("tools/list lists the three read-only tools", async () => {
        const res = await (
            await post({ jsonrpc: "2.0", id: 2, method: "tools/list" })
        ).json();
        const tools = res.result.tools;
        expect(tools.map((t: { name: string }) => t.name)).toEqual([
            "search_resources",
            "get_resources",
            "catalog_overview",
        ]);
        for (const t of tools) expect(t.annotations.readOnlyHint).toBe(true);
    });

    test("errors", async () => {
        expect((await post("not json")).status).toBe(400);
        const unknownMethod = await (
            await post({ jsonrpc: "2.0", id: 3, method: "nope" })
        ).json();
        expect(unknownMethod.error.code).toBe(-32601);
        const unknownTool = await (
            await post({
                jsonrpc: "2.0",
                id: 4,
                method: "tools/call",
                params: { name: "nope", arguments: {} },
            })
        ).json();
        expect(unknownTool.error.code).toBe(-32602);
        const get = await handleMcpRequest(
            new Request("http://localhost/api/mcp")
        );
        expect(get.status).toBe(405);
    });

    test("batches answer each request", async () => {
        const res = await post([
            { jsonrpc: "2.0", id: 1, method: "ping" },
            { jsonrpc: "2.0", method: "notifications/initialized" },
            { jsonrpc: "2.0", id: 2, method: "ping" },
        ]);
        expect((await res.json()).map((r: { id: number }) => r.id)).toEqual([
            1, 2,
        ]);
    });
});

describe("tools", () => {
    test("search_resources finds a Turkish request and applies filters", async () => {
        const r = await call("search_resources", {
            query: "ağaç oluşturma",
            limit: 5,
        });
        expect(r.structuredContent.confident).toBe(true);
        expect(r.structuredContent.results.length).toBeGreaterThan(0);

        const mcp = await call("search_resources", {
            query: "blender mcp",
            agent: ["mcp", "headless"],
            free: true,
        });
        for (const e of mcp.structuredContent.results) {
            expect(e.agent).toEqual(
                expect.arrayContaining(["mcp", "headless"])
            );
            expect(e.paid).toBeUndefined();
        }
    });

    test("search_resources is not confident for requests outside Blender", async () => {
        const r = await call("search_resources", {
            query: "kek tarifi ve yemek pişirme",
        });
        expect(r.structuredContent.confident).toBe(false);
        expect(r.structuredContent.note).toBeTruthy();
    });

    test("bad filter values are tool errors, not protocol errors", async () => {
        const r = await call("search_resources", {
            query: "x",
            engines: ["cryengine"],
        });
        expect(r.isError).toBe(true);
        expect(r.content[0].text).toContain("cryengine");
    });

    test("get_resources returns records and reports unknown ids", async () => {
        const r = await call("get_resources", {
            ids: ["auto-rig-pro", "does-not-exist"],
        });
        expect(r.structuredContent.resources[0].id).toBe("auto-rig-pro");
        expect(r.structuredContent.notFound).toEqual(["does-not-exist"]);
    });

    test("catalog_overview lists sections, tags and filters", async () => {
        const all = (await call("catalog_overview", {})).structuredContent;
        expect(all.sections.length).toBe(6);
        expect(all.tags.length).toBeGreaterThan(50);
        const one = (await call("catalog_overview", { section: "ai-mcp" }))
            .structuredContent;
        expect(one.sections.map((s: { id: string }) => s.id)).toEqual([
            "ai-mcp",
        ]);
    });
});
