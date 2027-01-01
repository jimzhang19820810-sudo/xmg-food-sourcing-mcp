#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { ListToolsRequestSchema, CallToolRequestSchema, ListResourcesRequestSchema, ReadResourceRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { create, definitions, terms, norm } from './engine.mjs';
import { compare, compareDefinition } from './compare.mjs';

import { buyerTools } from './buyers.mjs';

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
  { name: 'xmg-food-procurement', version: '2.2.0' },
  { capabilities: args.length ? { tools: {} } : { tools: {}, resources: {} } },
);

function checkSource(uri) {
  if (typeof uri !== 'string' || !uri.startsWith('https://xmgfood.com/') ||
      new URL(uri).origin !== 'https://xmgfood.com')
    throw Error('Use an indexed XMG Food URL.');
  return uri;
}

const guide = {
  name: 'xmg_read_guide',
  description: "Read six passages from one indexed product page, policy or buying guide using the exact source URL from xmg_search_knowledge or xmg_get_evidence. Supply nextOffset as offset to read the next passages.",
  inputSchema: {
    type: 'object',
    properties: {
      url: { type: 'string', maxLength: 500 },
      offset: { type: 'integer', minimum: 0, maximum: 100000 },
    },
    required: ['url'],
    additionalProperties: false,
  },
  annotations: { readOnlyHint: true },
};

function validateGuide(input) {
  checkSource(input.url);
  if (input.url.length > 500 || Object.keys(input).some((key) => !['url', 'offset'].includes(key)) ||
      (input.offset !== undefined && (!Number.isSafeInteger(input.offset) || input.offset < 0 || input.offset > 100000)))
    throw Error('Use an indexed URL and an optional passage offset between 0 and 100000.');
}

function readExcerpt(excerpts, input) {
  validateGuide(input);
  const { url, offset = 0 } = input;
  const rows = excerpts.filter((item) => item.url === url && typeof item.text === 'string' && item.text.trim());
  if (!rows.length) throw Error('No passages for that URL in this snapshot. Search saved knowledge first.');
  if (offset >= rows.length) throw Error('Passage offset is outside the saved guide.');
  const passages = rows.slice(offset, offset + 6).map(({ section, text }) => ({ section, text }));
  const next = offset + passages.length;
  return { url, title: rows[0].title, total: rows.length, offset, passages,
    ...(next < rows.length ? { nextOffset: next } : {}) };
}

// Keep discovery deterministic even in a network-isolated MCP inspector.
// The live schemas are checked against the hosted release before publication.
const liveCompare = structuredClone(compareDefinition);
liveCompare.description = "Compare packs by net weight (kg, mt, lb), outer_units (cartons, cases or drums) or inner_units (individual packs in multi-packs). For counts enter 1 to 1000000 whole units. Use IDs from xmg_get_product. Each option gives its own net kg, counts, planning basis and review links. Report both whole alternatives when needed.";
liveCompare.inputSchema.properties.unit.enum.push('outer_units', 'inner_units');
const liveDefinitions = definitions.map((tool) => tool.name === 'xmg_search_knowledge'
  ? { ...tool, description: "Search product FAQs, buyer articles, cold chain, inspection, certificates, traceability and export documents. Use xmg_read_guide with a result URL for more passages." }
  : tool);

function connectLive() {
  const version = '2025-11-25';
  const tools = [...liveDefinitions, liveCompare, guide, ...buyerTools];
  const allowed = new Set(tools.map((tool) => tool.name));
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

  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools }));
  server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
    const { name, arguments: input = {} } = params;
    if (!allowed.has(name)) throw Error('Unknown sourcing tool.');
    if (name === 'xmg_read_guide') validateGuide(input);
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
    tools: [...definitions, compareDefinition, {
      ...guide,
      description: 'Read up to six saved passages for an exact URL from snapshot knowledge search. Use nextOffset to continue.',
    }],
  }));
  server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
    try {
      const args = params.arguments ?? {};
      let output;
      if (params.name === guide.name) output = readExcerpt(excerpts, args);
      else if (params.name === compareDefinition.name) output = await compare(args, run);
      else output = await run(params.name, args);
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
