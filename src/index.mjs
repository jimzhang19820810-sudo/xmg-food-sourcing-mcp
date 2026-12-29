#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { ListToolsRequestSchema, CallToolRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { create, definitions, terms, norm } from './engine.mjs';
import { compare, compareDefinition } from './compare.mjs';

async function loadCatalog(args) {
  let data;
  if (!args.length) {
    const response = await fetch('https://xmgfood.com/mcp/sourcing/data/3638.json', {
      redirect: 'error',
      signal: AbortSignal.timeout(25000),
      credentials: 'omit',
    });
    if (response.status !== 200)
      throw Error('Catalog unavailable. Use --snapshot with a trusted public catalog.');
    data = await response.json();
  } else if (args.length === 2 && args[0] === '--snapshot') {
    data = JSON.parse(await readFile(args[1], 'utf8'));
  } else throw Error('Usage: xmg-food-sourcing-mcp [--snapshot FILE]');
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

const { products, excerpts } = await loadCatalog(process.argv.slice(2));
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

const server = new Server(
  { name: 'xmg-food-procurement', version: '2.0.0' },
  { capabilities: { tools: {} } },
);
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
await server.connect(new StdioServerTransport());
