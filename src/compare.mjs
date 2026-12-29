export const compareDefinition = {
  name: 'xmg_compare_packs',
  description:
    'Compare packs for the same product, form, size and net weight. Use IDs from xmg_get_product. Return carton counts, inner units, neighboring whole-carton weights and links to review the selection.',
  inputSchema: {
    type: 'object',
    properties: {
      product: {
        type: 'string',
        maxLength: 80,
        description: 'Product slug from search, e.g. broccoli',
      },
      form: { type: 'string', maxLength: 110, description: 'Cut or form ID from product details' },
      size: { type: 'string', maxLength: 110, description: 'Size ID belonging to that form' },
      quantity: { type: 'number', exclusiveMinimum: 0, maximum: 1000000000 },
      unit: { type: 'string', enum: ['kg', 'mt', 'lb'] },
    },
    required: ['product', 'form', 'size', 'quantity', 'unit'],
    additionalProperties: false,
  },
  annotations: { readOnlyHint: true },
};
function selectUrl(a) {
  const fields = ['product', 'form', 'size', 'pack', 'quantity', 'unit'];
  return (
    'https://xmgfood.com/request-a-quote/#xmg-sourcing?' +
    fields
      .map(
        (k) =>
          k +
          '=' +
          encodeURIComponent(a[k]).replace(
            /[!'()*]/g,
            (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase(),
          ),
      )
      .join('&')
  );
}
export async function compare(a, run) {
  const required = compareDefinition.inputSchema.required;
  if (
    !a ||
    Object.keys(a).length !== required.length ||
    required.some((k) => !Object.prototype.hasOwnProperty.call(a, k))
  )
    throw Error('Use a product, form, size, quantity and unit.');

  const p = await run('xmg_get_product', { product: a.product });
  const f = p.forms.find((f) => f.id === a.form);
  if (!f?.sizes.some((s) => s.id === a.size)) throw Error('Use a listed specification.');
  const opts =
    f.xmgPacking?.options ||
    Object.entries(p.packing).flatMap(([family, labels]) =>
      labels.filter((l) => !f.packs || f.packs.includes(l)).map((label) => ({ family, label })),
    );
  const options = [];
  let netKg = null;
  for (const { family: packing, label: pack } of opts) {
    const args = { ...a, product: p.product, packing, pack };
    const o = await run('xmg_check_packing', args);
    netKg = o.netKg;
    const { caseKg, cartons, quoteUrl } = o;
    const unitsPerCarton =
      o.unitsPerCarton || (caseKg ? Number(pack.match(/^(\d+)\s*[x×]/)?.[1]) || null : null);
    const row = {
      packing,
      pack,
      caseKg,
      cartons,
      unitsPerCarton,
      innerUnits: cartons && unitsPerCarton ? cartons * unitsPerCarton : null,
      status: !caseKg ? 'outer_pack_needed' : cartons ? 'exact' : 'adjacent_cartons',
      quoteUrl,
      selectionUrl: selectUrl(args),
    };
    if (caseKg && !cartons) {
      const low = Math.floor(netKg / caseKg);
      row.alternatives = [low, low + 1]
        .filter((n) => n > 0)
        .map((n) => ({
          cartons: n,
          netKg: +(n * caseKg).toFixed(8),
          differenceKg: +(n * caseKg - netKg).toFixed(8),
        }));
    }
    Object.assign(row, {
      container: o.container || 'carton',
      display: o.display || pack,
      hasBags: o.hasBags ?? false,
      outerCount: cartons,
    });
    options.push(row);
  }
  return {
    product: p.product,
    form: f.id,
    size: a.size,
    netKg,
    options,
    source: p.source,
    asOf: f.xmgPacking?.asOf || p.asOf,
    nextStep:
      'Choose an exact pack or review the closest whole-carton weights. Use selectionUrl to review the quantity and generate an inquiry. We confirm price and shipment timing for each order.',
  };
}
