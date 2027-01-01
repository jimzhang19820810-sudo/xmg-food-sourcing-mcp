import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, rm, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const url = 'https://xmgfood.com/example/';
const label = '1 × 10 kg';
const fixture = {
  origin: 'https://xmgfood.com',
  path: '/request-a-quote/',
  products: [
    {
      aliases: [],
      guides: [],
      uses: '',
      slug: 'example',
      name: 'Example peas',
      url,
      date: '2025-01-01',
      applications: {},
      documents: [],
      packing: { bulk: [label] },
      forms: [
        {
          id: 'whole',
          label: 'Whole',
          sizes: [{ id: 'small', label: 'Small' }],
          xmgPacking: {
            by: 'Example',
            asOf: '2025-01-01',
            options: [{ family: 'bulk', label, caseKg: 10, unitsPerCarton: 1, unitGrams: 10000 }],
          },
        },
      ],
    },
  ],
  excerpts: [
    ...Array.from({ length: 6 }, (_, i) => ({ title: 'Example', section: 'Sample', text: String(i), product: 'example', url })),
    { title: 'Example', section: 'Storage', text: 'Keep frozen', product: 'example', url },
  ],
};

test('stdio tools run locally and keep inquiry drafts in memory', async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), 'sourcing-'));

  const file = join(cwd, 'example.json');
  await writeFile(file, JSON.stringify(fixture));
  const client = new Client({ name: 'example', version: '1.0.0' });
  t.after(async () => {
    await client.close();
    await rm(cwd, { recursive: true, force: true });
  });
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      cwd,
      args: [
        '--import=data:text/javascript,globalThis.fetch=()=>process.exit(2)',
        fileURLToPath(new URL('../src/index.mjs', import.meta.url)),
        '--snapshot',
        file,
      ],
    }),
  );
  const { tools } = await client.listTools();
  assert.equal(tools.length, 9);
  assert.equal(client.getServerVersion().version, '2.2.0');
  assert.ok(tools.every((tool) => tool.annotations.readOnlyHint));
  const call = (name, args) => client.callTool({ name: 'xmg_' + name, arguments: args });
  const product = { product: 'example' };
  const selection = { ...product, form: 'whole', size: 'small', quantity: 25, unit: 'kg' };
  for (const [name, args] of Object.entries({
    search_products: { query: 'peas' },
    get_product: product,
    match_specification: { ...product, form: 'whole', size: 'small' },
    check_packing: { ...selection, pack: label },
    search_knowledge: { query: 'frozen' },
    get_evidence: product,
    prepare_inquiry: { ...selection, pack: label },
  })) {
    const result = await call(name, args);
    assert.ok(result.structuredContent, name + JSON.stringify(result.content));
  }
  const page = (await call('read_guide', { url })).structuredContent;
  assert.equal(page.total, 7);
  assert.equal(page.passages.length, 6);
  assert.equal(page.nextOffset, 6);
  const last = (await call('read_guide', { url, offset: page.nextOffset })).structuredContent;
  assert.deepEqual(last.passages, [{ section: 'Storage', text: 'Keep frozen' }]);
  assert.equal(last.nextOffset, undefined);
  for (const invalid of [{ url, offset: 7 }, { url, offset: -1 }, { url: url + 'missing/' },
    { url: 'https://example.org/' }, { url, extra: true }])
    assert.equal((await call('read_guide', invalid)).isError, true);
  const result = await call('compare_packs', selection);
  const row = result.structuredContent.options[0];
  assert.deepEqual(
    row.alternatives.map((a) => a.cartons),
    [2, 3],
  );
  assert.equal(
    row.selectionUrl,
    'https://xmgfood.com/request-a-quote/#xmg-sourcing?product=example&form=whole&size=small&pack=1%20%C3%97%2010%20kg&quantity=25&unit=kg',
  );
  assert.equal((await call('prepare_inquiry', { ...product, email: 'invalid' })).isError, true);
  assert.equal((await call('compare_packs', { ...selection, quantity: -1 })).isError, true);
  assert.equal((await call('get_product', { product: 'unknown' })).isError, true);
  assert.deepEqual(await readdir(cwd), ['example.json']);
  assert.equal(await readFile(file, 'utf8'), JSON.stringify(fixture));
});

test('live discovery lists the 16 release tools without fetching any data', async (t) => {
  const client = new Client({ name: 'discovery-test', version: '1.0.0' });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command: process.execPath,
    args: ['--import=data:text/javascript,globalThis.fetch=()=>process.exit(2)',
      fileURLToPath(new URL('../src/index.mjs', import.meta.url))],
  }));
  const { tools } = await client.listTools();
  const meta = JSON.parse(await readFile(new URL('../server.json', import.meta.url), 'utf8'));
  const release = meta._meta['io.modelcontextprotocol.registry/publisher-provided'];
  assert.equal(meta.version, '2.2.0');
  assert.equal(client.getServerVersion().version, meta.version);
  assert.equal(new Set(tools.map((t) => t.name)).size, 16);
  assert.ok(Buffer.byteLength(JSON.stringify(meta._meta)) < 4096);
  assert.equal(release.toolCount, tools.length);
  assert.deepEqual(tools.map(({ name, description }) => ({ name, description })), release.tools);
  assert.ok(tools.every((t) => t.annotations.readOnlyHint));
  assert.deepEqual(tools.find((t) => t.name === 'xmg_compare_packs').inputSchema.properties.unit.enum,
    ['kg', 'mt', 'lb', 'outer_units', 'inner_units']);
});

test('all seven buyer calls preserve the supplied arguments over the live bridge', async (t) => {
  const client = new Client({ name: 'buyer-test', version: '1.0.0' });
  t.after(() => client.close());
  const mock = `
    globalThis.fetch = async (url, init) => {
      const { id, method, params } = JSON.parse(init.body);
      if (url !== 'https://xmgfood.com/mcp' || init.method !== 'POST' || method !== 'tools/call')
        throw Error('Unexpected request');
      return Response.json({ jsonrpc: '2.0', id, result: {
        content: [{ type: 'text', text: JSON.stringify(params) }], structuredContent: params,
      }});
    };
  `;
  await client.connect(new StdioClientTransport({
    command: process.execPath,
    args: ['--import=data:text/javascript,' + encodeURIComponent(mock),
      fileURLToPath(new URL('../src/index.mjs', import.meta.url))],
  }));
  const { tools } = await client.listTools();
  for (const { name, inputSchema } of tools.slice(9)) {
    assert.equal(inputSchema.additionalProperties, false);
    assert.ok(inputSchema.required.length);
    const args = Object.fromEntries(inputSchema.required.map((key) => {
      const field = inputSchema.properties[key];
      return [key, field.examples?.[0] ?? field.enum?.[0] ?? (field.type === 'string' ? 'Example' : 1)];
    }));
    const request = { name, arguments: args };
    assert.deepEqual((await client.callTool(request)).structuredContent, request);
  }
});
