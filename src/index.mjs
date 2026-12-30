#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { ListToolsRequestSchema, CallToolRequestSchema, ListResourcesRequestSchema, ReadResourceRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { create, definitions, terms, norm } from './engine.mjs';
import { compare, compareDefinition } from './compare.mjs';

async function loadCatalog(args) {
  if (args.length !== 2 || args[0] !== '--snapshot')
    throw Error('Usage: xmg-food-sourcing-mcp [--snapshot FILE]');
  const data = JSON.parse(await readFile(args[1], 'utf8'));
  if (
    data.origin !== 'https://xmgfood.com' ||
    data.path !== '/request-a-quote/' ||
    !Array.isArray(data.products) ||
    !data.products.length ||
    !data.products.every(
      (p) => p.url?.startsWith(data.origin + '/') && p.slug && Array.isArray(p.forms) && p.packing,
    ) ||
    !Array.isArray(data.excerpts)
  )
    throw Error('Invalid public catalog');
  return data;
}

const args = process.argv.slice(2);
const server = new Server(
  { name: 'xmg-food-procurement', version: '2.0.0' },
  { capabilities: args.length ? { tools: {} } : { tools: {}, resources: {} } },
);

function checkSource(uri) {
  if (typeof uri !== 'string' || !uri.startsWith('https://xmgfood.com/') ||
      new URL(uri).origin !== 'https://xmgfood.com')
    throw Error('Use an indexed XMG Food URL.');
  return uri;
}

function connectLive() {
  const version = '2025-11-25';
  const allowed = new Set([...definitions.map((tool) => tool.name), compareDefinition.name, 'xmg_read_guide']);
  let sequence = 0;

  async function request(method, params) {
    const id = ++sequence;
    const response = await fetch('https://xmgfood.com/mcp', {
      method: 'POST',
      redirect: 'error',
      credentials: 'omit',
      signal: AbortSignal.timeout(25000),
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        'MCP-Protocol-Version': version,
      },
      body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
    });
    if (response.status !== 200) throw Error('XMG service unavailable.');
    const reply = await response.json();
    if (reply.jsonrpc !== '2.0' || reply.id !== id || reply.error || !reply.result)
      throw Error('Invalid XMG response or request.');
    return reply.result;
  }

  server.setRequestHandler(ListToolsRequestSchema, async () => {
    const { tools } = await request('tools/list', {});
    const selected = tools.filter((tool) => allowed.has(tool.name));
    if (selected.length !== allowed.size || new Set(selected.map((tool) => tool.name)).size !== allowed.size)
      throw Error('Incomplete XMG tool list.');
    return { tools: selected.map(({ name, description, inputSchema }) => ({
      name, description, inputSchema, annotations: { readOnlyHint: true },
    })) };
  });
  server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
    const { name, arguments: input = {} } = params;
    if (!allowed.has(name)) throw Error('Unknown sourcing tool.');
    if (name === 'xmg_read_guide') {
      checkSource(input.url);
      if (Object.keys(input).some((key) => !['url', 'offset'].includes(key)) ||
          (input.offset !== undefined && (!Number.isSafeInteger(input.offset) || input.offset < 0)))
        throw Error('Use url and an optional nonnegative integer offset.');
    }
    const { content, structuredContent, isError } = await request('tools/call', { name, arguments: input });
    return { content, structuredContent, isError };
  });
  server.setRequestHandler(ListResourcesRequestSchema, async ({ params }) => {
    const { resources, nextCursor } = await request('resources/list', { cursor: params?.cursor });
    return {
      resources: resources.map(({ uri, name, description, mimeType }) => ({
        uri: checkSource(uri), name, description, mimeType,
      })),
      nextCursor,
    };
  });
  server.setRequestHandler(ReadResourceRequestSchema, async ({ params }) => {
    const uri = checkSource(params.uri);
    const { contents } = await request('resources/read', { uri });
    if (contents.length !== 1 || contents[0].uri !== uri || typeof contents[0].text !== 'string')
      throw Error('Unexpected XMG resource.');
    const { text, mimeType } = contents[0];
    return { contents: [{ uri, mimeType, text }] };
  });
}

async function connectSnapshot() {
  const { products, excerpts } = await loadCatalog(args);
  const run = create(products, (query, slug, limit) => {
    const tokens = terms(query);
    return excerpts
      .filter((x) => !slug || !x.product || x.product === slug)
      .map((x) => {
        const content = norm(x.title + ' ' + x.section + ' ' + x.text);
        return { x, score: tokens.filter((t) => content.includes(t)).length };
      })
      .filter((row) => row.score)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((r) => r.x);
  });

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: [...definitions, compareDefinition],
  }));
  server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
    try {
      const args = params.arguments ?? {};
      const output =
        params.name === compareDefinition.name
          ? await compare(args, run)
          : await run(params.name, args);
      return { content: [{ type: 'text', text: JSON.stringify(output) }], structuredContent: output };
    } catch (error) {
      return {
        isError: true,
        content: [
          {
            type: 'text',
            text: error instanceof TypeError ? 'Invalid catalog or input' : error.message,
          },
        ],
      };
    }
  });
}

if (args.length) await connectSnapshot();
else connectLive();
await server.connect(new StdioServerTransport());
