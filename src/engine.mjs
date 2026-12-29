const short = (description, maxLength = 110) => ({ type: 'string', maxLength, description });
const sku = short('Product slug from search, e.g. broccoli', 80);
const q = short('Search in English or Chinese', 360);
const spec = {
  product: sku,
  form: short('Cut or form ID from product details'),
  size: short('Size ID belonging to that form'),
};
const pack = {
  ...spec,
  packing: { type: 'string', enum: ['bulk', 'foodservice', 'retail'] },
  pack: short('Exact pack label from product details', 160),
  quantity: { type: 'number', exclusiveMinimum: 0, maximum: 1000000000 },
  unit: { type: 'string', enum: ['kg', 'mt', 'lb'] },
};
const limit = { type: 'integer', minimum: 1, maximum: 10 };
const tool = (name, description, properties, required = []) => ({
  name: 'xmg_' + name,
  description,
  inputSchema: { type: 'object', properties, required, additionalProperties: false },
  annotations: { readOnlyHint: true },
});
export const definitions = [
  tool(
    'search_products',
    'Find XMG products by name or cut. Include the target size and order weight for a packing recommendation and a quotation link.',
    { query: q, limit },
    ['query'],
  ),
  tool(
    'get_product',
    'Get cuts, reference sizes, packing choices and document requests for one XMG product.',
    { product: sku },
    ['product'],
  ),
  tool(
    'match_specification',
    'Check a cut or given size against published product options. An unmatched request needs manual review.',
    { ...spec, query: q },
    ['product'],
  ),
  tool(
    'check_packing',
    'Return the XMG suggested pack for a cut or use an explicit pack. Include the order weight for a carton and inner bag count.',
    pack,
    ['product'],
  ),
  tool(
    'search_knowledge',
    'Find XMG purchasing guidance, visible FAQ and inspection passages with source URLs.',
    { query: q, product: sku, limit },
    ['query'],
  ),
  tool(
    'get_evidence',
    'List product, inspection and document references. A facility or certificate must be confirmed for each order.',
    { product: sku },
    ['product'],
  ),
  tool(
    'prepare_inquiry',
    'Draft an English RFQ and a review link. Never sends, saves, quotes or places an order. Do not include contact details.',
    {
      ...pack,
      application: short('Application ID'),
      documents: { type: 'array', items: short('Document requested'), maxItems: 12 },
      destination: short('Port and country, no contact information'),
      timing: short('Desired shipping period'),
    },
    ['product'],
  ),
];
const scope =
  'For a project quote, share your preferred pack, order volume, destination port and shipping window.';
const own = (o, k) => Object.hasOwn(o, k);
function checkValue(v, s) {
  if (s.enum && !s.enum.includes(v)) return false;
  if (s.type === 'array')
    return Array.isArray(v) && v.length <= s.maxItems && v.every((x) => checkValue(x, s.items));
  if (s.type === 'integer') return Number.isInteger(v) && v >= s.minimum && v <= s.maximum;
  if (s.type === 'number') return Number.isFinite(v) && v > s.exclusiveMinimum && v <= s.maximum;
  return (
    typeof v === 'string' &&
    v.trim().length > 0 &&
    v.length <= (s.maxLength || 160) &&
    !/[\u0000-\u001f\u007f<>\u202a-\u202e\u2066-\u2069]/.test(v)
  );
}
function validate(def, a) {
  if (!def || !a || typeof a !== 'object' || Array.isArray(a))
    throw new Error('Unsupported tool or input');
  let { properties, required } = def.inputSchema;
  for (const [k, v] of Object.entries(a)) {
    if (!own(properties, k) || !checkValue(v, properties[k]))
      throw new Error('Invalid input. Use the published tool fields and option IDs.');
    if (['timing', 'destination'].includes(k)) {
      const isDate = k === 'timing' && /^\d{4}-\d{2}-\d{2}$/.test(v);
      if (isDate) {
        const d = new Date(v + 'T00:00:00Z');
        if (!Number.isFinite(+d) || d.toISOString().slice(0, 10) !== v)
          throw new Error('Invalid shipment date.');
      } else if (
        /[^\p{Script=Latin}\d ,.'()\/-]|www\.|\d[\d .()+-]{8,}\d/iu.test(v) ||
        !/[a-z]/i.test(v)
      )
        throw new Error('Enter only the port, country or shipping period in English.');
    }
  }
  if (required.some((k) => !own(a, k))) throw new Error('Missing required tool field');
}
const map = [
  ['西兰花米|西蓝花米', 'broccoli rice'],
  ['小朵|小花', 'small florets'],
  ['大朵|大花', 'large florets'],
  ['梗丁', 'stem diced'],
  ['花径|花冠|花球', 'floret crown width'],
  ['茎占比|梗占比|梗比例|梗比', 'stem ratio'],
  ['葱白.*?绿|白绿比|葱白比例', 'white green ratio'],
  ['葱圈|葱花', 'rings'],
  ['斜切', 'diagonal cut'],
  ['葱条', 'strips'],
  ['胡萝卜丝|切丝', 'julienne'],
  ['波纹(?:切片|片)?', 'crinkle cut'],
  ['胡萝卜片|切片', 'slices'],
  ['切丁|胡萝卜丁', 'diced'],
  ['粗细|尺寸|粒径|规格|大小', 'size'],
  ['检测报告|检验报告', 'coa report'],
  ['检验标准|检验|验收|检查', 'inspection'],
  ['送样|试样|样品|取样|打样', 'sample'],
  ['试单|试产', 'trial sample'],
  ['装箱|包装|箱规', 'packing carton'],
  ['散装', 'bulk'],
  ['餐饮', 'foodservice'],
  ['零售', 'retail'],
  ['证书|认证|资质', 'certificate facility scope'],
  ['溯源|追溯', 'traceability'],
  ['原产地|产地', 'origin'],
  ['旺季|产季', 'crop timing'],
  ['运输|装运|出货', 'shipment'],
  ['储存|保存', 'storage'],
  ['质检|质量', 'quality'],
  ['批次|批号', 'lot'],
  ['冷链', 'cold chain'],
  ['加工', 'manufacturing'],
  ['文件|单据', 'documents'],
  ['配料|成分', 'ingredient'],
  ['预制菜|预制餐', 'ready meals'],
  ['烹调|烹饪', 'cooking'],
  ['毫米', 'mm'],
];
const norm = (s) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[–—−]/g, '-')
    .replace(/(\d)\s*[x×]\s*(?=\d)/g, '$1x')
    .replace(/(\d)\s*-\s*(?=\d)/g, '$1-')
    .replace(/\s+/g, ' ')
    .trim();
const singular = (s) => s.replace(/ies$/, 'y').replace(/([^s])s$/, '$1');
function terms(str) {
  let v = norm(str);
  for (let [from, to] of map) v = v.replace(new RegExp(from, 'g'), ' ' + to + ' ');
  return [
    ...new Set(
      (v.match(/[a-z0-9]+/g) || []).filter(
        (t) =>
          t.length > 1 &&
          !/^(is|and|or|the|on|as|for|what|how|to|which|why|do|does|can|that|you|your|xmg|food|from|in|with|of|an|frozen|iqf|about|are|at|need|please|me|we|have|my)$/.test(
            t,
          ),
      ),
    ),
  ].slice(0, 16);
}
const profiles = new WeakMap();
function labelsFor(p) {
  if (!profiles.has(p)) {
    const labels = [
      p.slug,
      p.slug.replaceAll('-', ' '),
      p.name,
      ...p.aliases,
      ...Object.values(p.translations || {}).map((t) => t.title),
    ]
      .map(norm)
      .filter(Boolean);
    const simple = p.slug
      .replaceAll('-', ' ')
      .replace(/ies$/, 'y')
      .replace(/oes$/, 'o')
      .replace(/(on|ot|oom|an|epper|pea|ice|nut|otato|prout|ive|eed|errie)s$/, '$1');
    if (simple !== p.slug) labels.push(simple);
    const words = [p.name, p.slug, ...p.aliases].flatMap(terms).map(singular);
    const forms = terms(p.forms.map((f) => f.label).join(' ')).map(singular);
    profiles.set(p, { labels, words, forms, more: terms(p.uses) });
  }
  return profiles.get(p);
}
function search(ps, query) {
  const s = norm(query),
    keys = terms(query);
  return ps
    .map((p) => {
      const { labels, words, forms, more } = labelsFor(p);
      const weight = labels.reduce((score, name) => {
        if (s === name) return 500;
        if (!s.includes(name)) return score;
        if (/^[a-z0-9 -]+$/.test(name) && !new RegExp('\\b' + name + '\\b').test(s)) return score;
        return Math.max(score, 100 + name.length * 2);
      }, 0);
      const score =
        weight +
        keys.reduce(
          (n, k) =>
            n +
            (words.includes(singular(k))
              ? 10
              : forms.includes(singular(k))
                ? 3
                : more.includes(k)
                  ? 1
                  : 0),
          0,
        );
      return { p, score };
    })
    .filter((o) => o.score > 0)
    .sort((a, b) => b.score - a.score);
}
function find(ps, product) {
  const p =
    ps.find((x) => x.slug === product) ||
    ps.find((x) =>
      [x.name, ...x.aliases, ...Object.values(x.translations || {}).map((t) => t.title)].some(
        (alias) => norm(alias) === norm(product),
      ),
    );
  if (!p) throw new Error('Unknown product. Search the published catalog first.');
  return p;
}
const fmt = (n) => n.toLocaleString('en-US', { maximumFractionDigits: 4 });
function pickPack(p, args) {
  const f = p.forms.find((x) => x.id === args.form);
  const opts = f?.xmgPacking?.options;
  if (!opts) return args;
  const exact = opts.find(
    (o) =>
      (!args.packing || args.packing === o.family) &&
      args.pack &&
      (args.pack === o.label || args.pack === o.display),
  );
  if (exact) return { ...args, packing: exact.family, pack: exact.label };
  const short = (v) => norm(v).split(' (')[0].replace(/\s/g, '');
  const chosen = opts.find(
    (o) =>
      (!args.packing || args.packing === o.family) &&
      (!args.pack ||
        args.pack === o.label ||
        short(o.label) === norm(args.pack).replace(/\s/g, '')),
  );
  if (!chosen) return args;
  return { ...args, packing: chosen.family, pack: chosen.label };
}
function quoteLink(p, a, sel) {
  const { f, s, family, docs } = sel;
  const url = new URL('https://xmgfood.com/request-a-quote/');
  if (p.rfq && !p.referenceOnly) {
    const keys = {
      inquiry_product: p.slug,
      xmg_rfq_source: p.slug,
      form: f?.id,
      size: s?.id,
      application: a.application,
      packing: family,
    };
    for (const [k, v] of Object.entries(keys)) if (v) url.searchParams.set(k, v);
    for (const d of docs) if (d !== 'Product sample' || s) url.searchParams.append('xmg_doc', d);
  } else {
    url.searchParams.set('inquiry_product', p.name);
    url.searchParams.set('inquiry_product_url', new URL(p.url).pathname);
    const specification = [f?.label, s?.label, a.pack].filter(Boolean).join(' · ');
    if (specification) url.searchParams.set('inquiry_specification', specification);
    if (family) url.searchParams.set('inquiry_packing', family);
    if (p.quoteMode === 'specification') {
      if (family) url.searchParams.set('packing', family);
      if (a.application) url.searchParams.set('application', a.application);
    }
  }
  return url.toString();
}
function summarize(p, a, sel, out) {
  const { f, s } = sel;
  const basis = f?.xmgPacking;
  const option = basis?.options.find((x) => x.label === a.pack);
  const quoteUrl = quoteLink(p, a, sel);
  if (!option) return { quoteUrl };
  const bag =
    option.unitGrams >= 1000 ? fmt(option.unitGrams / 1000) + ' kg' : option.unitGrams + ' g';
  const innerUnits = out.cartons === null ? null : out.cartons * option.unitsPerCarton;
  const calculation =
    out.cartons === null
      ? ''
      : ' For ' +
        fmt(out.netKg) +
        ' kg, that is ' +
        fmt(out.cartons) +
        ' ' +
        out.container +
        (out.cartons === 1 ? '' : 's') +
        (option.unitsPerCarton > 1
          ? ' (' + fmt(innerUnits) + (option.hasBags === false ? ' packs)' : ' bags)')
          : '') +
        '.';
  const advice =
    option.unitsPerCarton === 1
      ? 'one ' + bag + ' bulk pack per carton'
      : option.unitsPerCarton + ' bags of ' + bag + ' per carton';
  const description =
    p.slug === 'strawberries'
      ? {
          'whole-strawberries': 'whole strawberries',
          diced: 'diced strawberries',
          slices: 'strawberry slices',
          halves: 'strawberry halves',
          puree: 'strawberry purée',
        }[f.id]
      : f.label;
  const focus = [description, s?.label].filter(Boolean).join(' · ').replace(/\.$/, '');
  const breakdown =
    'We offer ' + focus + ' in ' + option.caseKg + ' kg net cartons, with ' + advice + '.';
  const display = option.display || option.label;
  const answer = option.container
    ? 'We offer ' +
      focus +
      ' in ' +
      display.replace(/\.$/, '') +
      '.' +
      calculation +
      (out.alternatives
        ? ' ' + out.notes[0].replace('Please quote the closest', 'Compare the closest')
        : '')
    : breakdown + calculation;
  const selectionUrl =
    a.quantity && a.unit && s?.id
      ? 'https://xmgfood.com/request-a-quote/#xmg-sourcing?' +
        ['product', 'form', 'size', 'pack', 'quantity', 'unit']
          .map((k) => k + '=' + encodeURIComponent(k === 'product' ? p.slug : a[k]))
          .join('&')
      : undefined;
  return {
    answer,
    display,
    selectionUrl,
    hasBags: option.hasBags ?? true,
    quoteUrl,
    pack: option.label,
    innerUnits,
    unitsPerCarton: option.unitsPerCarton,
    unitGrams: option.unitGrams,
    packingBasis: { by: basis.by, asOf: basis.asOf },
    nextStep: 'Share your target quantity, destination port and shipment window for a quote.',
  };
}
const inChinese = /\p{Script=Han}/u;
function directAnswer(p, query) {
  if (!p?.packingUpdated && !p?.quoteMode && !p?.xmgPhase) return;
  let text = norm(query)
    .replace(/卷心菜|圆白菜/g, '包菜')
    .replace(/土豆切片|马铃薯片/g, '土豆片')
    .replace(/山药切丁/g, '山药丁')
    .replace(/芋头切片/g, '芋头片')
    .replace(/包菜切丁/g, '包菜丁');
  const names = {
    'garlic-puree-blocks': /蒜泥|garlic (?:paste|puree)|puree blocks?/,
    'ginger-puree-cubes': /姜泥|ginger (?:paste|puree)|puree cubes?/,
    'iqf-potato-slices': /土豆片|potato slices?|sliced potatoes?/,
    'diced-chinese-yam': /山药丁|diced (?:chinese )?yam|yam dice/,
    'taro-slices': /芋头片|taro slices?|sliced taro/,
    'cabbage-pieces': /包菜片|cabbage pieces|cabbage slices/,
    'diced-cabbage': /包菜丁|diced cabbage|cabbage dice/,
  };
  const berries = {
    'whole-strawberries': /\bwhole\b|整颗|整粒|整果|草莓整果/,
    diced: /\bdice[ds]?\b|草莓丁|草莓切丁|切丁/,
    slices: /\bslice[sd]?\b|草莓片|草莓切片/,
    halves: /\bhal(?:f|ves|ved)\b|对半|半切|切半/,
    puree: /\bpuree\b|草莓泥|草莓果泥/,
  };
  let candidates = p.forms.filter(
    (f) =>
      f.xmgPacking &&
      (text.includes(norm(f.label)) ||
        text.includes(f.nameZh) ||
        names[f.id]?.test(text) ||
        (p.slug === 'strawberries' && berries[f.id]?.test(text))),
  );
  if (p.slug === 'black-tiger-paw-mushrooms' && /\bgrade\s*[bc]\b|[bc]\s*级/iu.test(text)) return;
  let outerChoice;
  if (p.xmgPhase) {
    let pool = p.forms;
    const unit = text.match(
      /(\d+(?:\.\d+)?)\s*(kg|千克|公斤)\s*(?:net\s+per\s+|plastic\s+)?(drums?|pails?|bulk cases?|大桶|桶装|大箱)(?![a-z])/u,
    );
    const bag = text.match(
      /(\d+(?:\.\d+)?)\s*(kg|g|千克|公斤|克)\s*(?:per\s+)?(?:bags?|pouches?|袋装)(?![a-z])/u,
    );
    if (unit) {
      const kind =
        { 桶装: 'pail', 大桶: 'drum', 大箱: 'bulk case' }[unit[3]] || unit[3].replace(/s$/, '');
      text = text.replace(unit[0], ' ');
      pool = pool.filter((f) =>
        f.xmgPacking.options.some((o) => {
          if (o.container === kind && o.caseKg === Number(unit[1])) {
            outerChoice = o.label;
            return true;
          }
          return false;
        }),
      );
    } else if (bag) {
      const grams = Math.round(Number(bag[1]) * (/kg|千克|公斤/.test(bag[2]) ? 1000 : 1));
      pool = pool.filter((f) => f.xmgPacking.options.some((o) => o.unitGrams === grams));
    }
    const mm = text.match(/(\d+(?:\.\d+)?(?:\s*[x-]\s*\d+(?:\.\d+)?)*)\s*(?:mm\b|毫米)/u);
    if (mm) {
      const dim = mm[1].replace(/\s/g, '');
      pool = pool.filter((f) =>
        f.sizes.some((s) =>
          (norm(s.label).match(/\d+(?:\.\d+)?(?:[-x]\d+(?:\.\d+)?)*\s*mm\b/g) || []).some((x) => {
            const v = x.replace(/\s/g, '');
            return (
              v === dim + 'mm' ||
              (/dice/.test(f.id) &&
                [dim + 'x' + dim + 'mm', dim + 'x' + dim + 'x' + dim + 'mm'].includes(v))
            );
          }),
        ),
      );
    }
    for (const [signal, target] of [
      [/\bdice[ds]?\b|切丁|果丁|芒果丁/, /dice/],
      [/\bslice[ds]?\b|切片|菇片/, /slice/],
      [/\bflorets?\b/, /floret/],
      [/\bwhole\b|整颗/, /whole/],
      [/\bpuree\b|果泥/, /puree/],
    ]) {
      if (signal.test(text)) pool = pool.filter((f) => target.test(f.id));
    }
    if (!pool.length) return;
    if (pool.length === 1 || !candidates.length) candidates = pool;
    else candidates = candidates.filter((f) => pool.includes(f));
    const adj = text.match(/\b(small|medium|large)\b/);
    if (candidates.length > 1 && adj)
      candidates = candidates.filter((f) => norm(f.label).includes(adj[1]));
  }

  if (!candidates.length && p.forms.length === 1 && p.forms[0].xmgPacking)
    candidates.push(p.forms[0]);
  if (candidates.length !== 1 || /\bbqf\b/i.test(text)) return;
  const form = candidates[0];
  // Keep individual pieces, bags and order weight separate in a single buyer question.
  const explicitBags = outerChoice ? [outerChoice] : [];
  let invalidBag = false;
  function takeBag(amount, unit, count) {
    const grams = Math.round(Number(amount) * (/公斤|千克|kg/.test(unit) ? 1000 : 1));
    const bag = form.xmgPacking.options.find(
      (o) => o.unitGrams === grams && (!count || Number(count) === o.unitsPerCarton),
    );
    if (!bag) invalidBag = true;
    else explicitBags.push(bag.label);
    return ' ';
  }
  text = text
    .replace(/(\d+)\s*x\s*(\d+(?:\.\d+)?)\s*(kg\b|g\b|公斤|千克|克)/g, (_, n, amount, u) =>
      takeBag(amount, u, n),
    )
    .replace(/(?:每袋|每包|袋装|袋重)\s*(\d+(?:\.\d+)?)\s*(kg\b|g\b|公斤|千克|克)/g, (_, n, u) =>
      takeBag(n, u),
    )
    .replace(
      /(\d+(?:\.\d+)?)\s*(kg|g|公斤|千克|克)\s*(?:袋装|一袋|一包|\/\s*[袋包]|\/\s*bag|(?:per\s+)?(?:bags?|pouches?)\b)/g,
      (_, n, u) => takeBag(n, u),
    )
    .replace(/每箱\s*(\d+)\s*[袋包]/g, (_, n) => {
      const bag = form.xmgPacking.options.find((o) => o.unitsPerCarton === Number(n));
      if (!bag) invalidBag = true;
      else explicitBags.push(bag.label);
      return ' ';
    });
  if (invalidBag || new Set(explicitBags).size > 1) return;
  const dims =
    text.match(/\d+(?:\.\d+)?(?:[-x]\d+(?:\.\d+)?)*\s*(?:mm\b|毫米|g\b|(?<!千)克(?!重))/g) || [];
  const canon = (v) => norm(v).replace(/毫米/g, 'mm').replace(/克/g, 'g').replace(/\s/g, '');
  const sizeList = dims.length
    ? form.sizes.filter((v) =>
        dims.every((d) =>
          (norm(v.label).match(/\d+(?:\.\d+)?(?:[-x]\d+(?:\.\d+)?)*\s*(?:mm|g)\b/g) || []).some(
            (k) => {
              const x = canon(d),
                y = canon(k);
              const edge = x.match(/^(\d+)mm$/);
              return (
                x === y ||
                Boolean(
                  edge &&
                    /dice/.test(form.id) &&
                    (y === edge[1] + 'x' + edge[1] + 'mm' ||
                      y === Array(3).fill(edge[1]).join('x') + 'mm'),
                )
              );
            },
          ),
        ),
      )
    : form.sizes;
  if (!sizeList.length) return;
  const size = sizeList.length === 1 ? sizeList[0] : null;
  const quantity = text
    .replace(/(\d),(?=\d{3}\b)/g, '$1')
    .match(
      /(?:^|[^\d.\-x])(\d+(?:\.\d+)?)\s*(mt\b|metric tons?\b|tonnes?\b|tons?\b|t\b|公吨|吨|kg\b|千克|公斤|lb[s]?\b|磅)/,
    );
  const unit =
    quantity && (/kg|千克|公斤/.test(quantity[2]) ? 'kg' : /lb|磅/.test(quantity[2]) ? 'lb' : 'mt');
  const q = Number(quantity?.[1]);
  if (quantity && (!Number.isFinite(q) || q <= 0 || q > 1e9)) return;
  const stated = /零售|retail/.test(text)
    ? 'retail'
    : /餐饮|foodservice/.test(text)
      ? 'foodservice'
      : /散装|bulk/.test(text)
        ? 'bulk'
        : null;
  const exact = form.xmgPacking.options.find((o) => o.label === explicitBags[0]);
  if (stated && exact && exact.family !== stated) return;
  const family = exact?.family || stated;
  if (family && !form.xmgPacking.options.some((o) => o.family === family)) return;
  const args = pickPack(p, {
    product: p.slug,
    form: form.id,
    ...(size ? { size: size.id } : {}),
    ...(family ? { packing: family } : {}),
    ...(exact ? { pack: exact.label } : {}),
    ...(quantity ? { quantity: q, unit } : {}),
  });
  const sel = selected(p, args),
    data = convert(p, args, sel);
  const { answer, quoteUrl, pack, caseKg, cartons, innerUnits, packingBasis, nextStep } = data;
  if (!answer) return;
  const sizeZh = size?.label
    .replace(/\.$/, '')
    .replace(/ g per (block|cube)/, ' 克/块')
    .replace(/^Slice thickness /, '片厚 ')
    .replace(/ mm slice thickness/, ' 毫米厚')
    .replace(/ mm/g, ' 毫米');
  const each = data.unitGrams >= 1000 ? data.unitGrams / 1000 + ' 公斤' : data.unitGrams + ' 克';
  const phrase =
    data.unitsPerCarton === 1
      ? '每箱 1 袋，每袋 ' + each
      : '每袋 ' + each + '，每箱 ' + data.unitsPerCarton + ' 袋';
  let chinese =
    (form.nameZh || form.label) +
    (sizeZh ? '（' + sizeZh + '）' : '') +
    '，建议' +
    phrase +
    '，每箱净重 ' +
    caseKg +
    ' 公斤。' +
    (cartons
      ? '按 ' +
        fmt(data.netKg) +
        ' 公斤计，共 ' +
        fmt(cartons) +
        ' 箱' +
        (innerUnits > cartons ? '、' + fmt(innerUnits) + ' 袋' : '') +
        '。'
      : '');
  if (data.hasBags === false) {
    const word = { pail: '桶', drum: '大桶', 'bulk case': '大箱', carton: '箱' }[data.container];
    chinese =
      (form.nameZh || form.label) +
      '，每' +
      word +
      '净重 ' +
      caseKg +
      ' 公斤。' +
      (cartons ? '共 ' + fmt(cartons) + ' ' + word + '。' : '');
  }
  return {
    answer: inChinese.test(text) ? chinese : answer,
    selectionUrl: data.selectionUrl,
    display: data.display,
    alternatives: data.alternatives,
    container: data.container,
    form: form.id,
    size: size?.id,
    pack,
    packing: args.packing,
    quantity: args.quantity,
    unit: args.unit,
    caseKg,
    cartons,
    innerUnits,
    packingBasis,
    quoteUrl,
    nextStep: inChinese.test(text) ? '提供采购量、目的港和交期，即可询价。' : nextStep,
  };
}
function selected(p, a) {
  const f = p.forms.find((x) => x.id === a.form),
    s = f?.sizes.find((x) => x.id === a.size);
  if ((a.form && !f) || (a.size && !s) || (a.application && !own(p.applications, a.application)))
    throw new Error('The form, size or application does not match this product.');
  if (a.packing && !own(p.packing, a.packing)) throw new Error('Unknown packing family.');
  const family = a.packing || Object.keys(p.packing).find((k) => p.packing[k].includes(a.pack));
  if (
    a.pack &&
    (!family || !p.packing[family].includes(a.pack) || (f?.packs && !f.packs.includes(a.pack)))
  )
    throw new Error(
      'This combination requires pack confirmation. Select a listed pack for this form.',
    );
  const docs = [...new Set(a.documents || [])];
  if (docs.some((x) => !p.documents.includes(x))) throw new Error('Unknown document request');
  return { f, s, family, docs };
}
function convert(p, a, sel) {
  const { family, f } = sel;
  const missing = [],
    notes = [];
  if (!a.quantity) missing.push('quantity');
  if (a.quantity && !a.unit) missing.push('unit of measure');
  if (!a.pack) missing.push('net pack and units per carton');
  const kg = { kg: 1, mt: 1000, lb: 0.45359237 };
  const netKg = a.quantity && a.unit ? Number((a.quantity * kg[a.unit]).toPrecision(13)) : null;
  let cartons = null,
    caseKg = null,
    extraKg = null;
  const choice = f?.xmgPacking?.options.find((o) => o.label === a.pack);
  const container = choice?.container || 'carton';
  let alternatives;
  if (p.xmgPhase && f && a.pack && !choice) throw Error('Select a listed pack for this form.');
  const m = norm(a.pack).match(
    /^(?:(\d+)\s*x\s*)?(\d*\.?\d+)\s*(kg|lb|g)(?:\s*(?:(?:net )?per carton|case|\(.*?per carton[^)]*\))(?:\. .*)?)?$/,
  );
  if (
    choice ||
    (m && (m[1] || /(?:per carton|case)/.test(a.pack)) && (!p.forms.some((x) => x.packs) || f))
  ) {
    caseKg =
      choice?.caseKg ??
      Number(
        ((Number(m[1]) || 1) * Number(m[2]) * (m[3] === 'g' ? 0.001 : kg[m[3]])).toPrecision(13),
      );
    if (netKg && caseKg > 0) {
      const ratio = netKg / caseKg;
      if (
        ratio > 0 &&
        Math.abs(ratio - Math.round(ratio)) < 1e-8 &&
        Math.round(ratio) > 0 &&
        Number.isSafeInteger(Math.round(ratio))
      )
        cartons = Math.round(ratio);
      else {
        extraKg = Number((netKg - Math.floor(ratio) * caseKg).toPrecision(12));
        const low = Math.floor(ratio);
        alternatives = [low, low + 1]
          .filter((n) => n > 0)
          .map((n) => ({
            cartons: n,
            netKg: +(n * caseKg).toFixed(8),
            differenceKg: +(n * caseKg - netKg).toFixed(8),
          }));
        notes.push(
          'Please quote the closest whole ' +
            container +
            ' quantities of ' +
            alternatives
              .map(
                (t) =>
                  fmt(t.cartons) +
                  ' ' +
                  container +
                  (t.cartons === 1 ? '' : 's') +
                  ' (' +
                  t.netKg.toLocaleString('en-US', { maximumFractionDigits: 8 }) +
                  ' kg)',
              )
              .join(' or ') +
            '.',
        );
      }
    }
  } else if (a.pack) {
    notes.push('Confirm the form and units per outer carton before calculating a case count.');
    missing.push('confirmed carton configuration');
  }
  return {
    netKg,
    caseKg,
    cartons,
    extraKg,
    missing,
    notes,
    container,
    outerCount: cartons,
    alternatives,
    ...summarize(p, a, sel, { netKg, caseKg, cartons, container, alternatives, notes }),
    options: Object.fromEntries(
      Object.entries(p.packing)
        .filter(([k]) => !family || family === k)
        .map(([k, v]) => [k, f?.packs ? v.filter((x) => f.packs.includes(x)) : v]),
    ),
  };
}
function prepare(p, a, sel) {
  const { f, s, family, docs } = sel,
    details = convert(p, a, sel);
  const { missing, notes, cartons } = details;
  const outer = details.container + (cartons === 1 ? '' : 's');
  if (!f) missing.push('form or cut');
  if (!s) missing.push('target size or grade');
  if (!a.destination) missing.push('destination port and country');

  const amount = a.quantity
    ? Number(a.quantity).toLocaleString('en-US', { maximumSignificantDigits: 14 }) +
      ' ' +
      ({ mt: 'metric tons', lb: 'lb', kg: 'kg' }[a.unit] || '(unit to confirm)')
    : 'To be confirmed';
  let lines = [
    'Dear XMG Food team,',
    '',
    'Please quote the following sourcing request.',
    '',
    'Product: ' + p.name,
    'Form and size: ' +
      [f?.label, s?.label || 'Please advise on available sizes'].filter(Boolean).join(', '),
    a.application && 'Application: ' + p.applications[a.application],
    'Quantity: ' +
      amount +
      (cartons
        ? ' (' +
          cartons.toLocaleString('en-US') +
          ' ' +
          outer +
          ' at ' +
          details.caseKg +
          ' kg net each)'
        : ''),
    'Packing: ' +
      (details.display || a.pack || family || 'Please recommend a suitable pack') +
      (details.innerUnits > cartons
        ? ' — ' +
          fmt(details.innerUnits) +
          (details.hasBags === false ? ' packs in total' : ' bags in total')
        : ''),
    'Destination: ' + (a.destination || 'To be confirmed'),
    'Requested shipment: ' + (a.timing || 'Please advise on the earliest available shipment'),
    docs.length > 0 && 'Please confirm availability of these items: ' + docs.join(', ') + '.',
    ...notes.filter((t) => !t.startsWith('Copy ')),
    '',
    'Please confirm the final specification and tolerances, minimum order, unit price, trade terms and lead time. Please list freight separately and identify the applicable facility and certificate scope.',
    '',
    'Thank you.',
  ];
  const review = [
    'XMG Food | ' + p.name + ' | Purchasing check',
    'Product page checked ' + p.date + ' — ' + p.url,
    details.packingBasis && 'XMG Food packing options · ' + details.packingBasis.asOf,
    'Product option: ' + ([f?.label, s?.label].filter(Boolean).join(', ') || 'Not selected'),
    'Packing requested: ' + (details.display || a.pack || family || 'Not selected'),
    details.netKg && 'Requested net weight: ' + details.netKg + ' kg',
    cartons
      ? 'Calculated quantity: ' + cartons + ' ' + outer + ' at ' + details.caseKg + ' kg net.'
      : details.alternatives
        ? 'Review the whole ' + details.container + ' weights below.'
        : 'Please specify the pack and weight.',
    docs.length && 'Requested documents: ' + docs.join(', ') + '.',
    missing.length && 'Still needed: ' + missing.join(', ') + '.',
    ...notes,
    scope,
    ...p.guides.slice(0, 3).map((g) => g.title + ' — ' + g.url),
  ]
    .filter(Boolean)
    .join('\n');
  return {
    ...details,
    review,
    draft: lines.filter((v) => typeof v === 'string').join('\n'),
    quoteUrl: details.quoteUrl,
  };
}
function match(p, a) {
  const { f, s } = selected(p, a);
  const text = norm(a.query)
    .replace(/草莓丁/g, ' diced strawberries ')
    .replace(/草莓片/g, ' strawberry slices ')
    .replace(/草莓泥/g, ' strawberry puree ')
    .replace(/毫米/g, ' mm ')
    .replace(/克/g, ' g ')
    .replace(/蒜泥块/g, ' garlic puree blocks ')
    .replace(/姜泥块/g, ' ginger puree cubes ')
    .replace(/山药丁/g, ' diced chinese yam ')
    .replace(/包菜丁|卷心菜丁/g, ' diced cabbage ')
    .replace(/包菜片|卷心菜片/g, ' cabbage pieces ')
    .replace(/土豆片|土豆切片/g, ' potato slices ')
    .replace(/芋头片|芋头切片/g, ' taro slices ');
  const dims = text.match(/\d+(?:\.\d+)?(?:[-x]\d+(?:\.\d+)?)*\s*(?:mm|cm|g)\b/gi) || [];
  const tk = terms(text)
    .filter((v) => !/\d/.test(v) && !['mm', 'cm', 'size'].includes(v))
    .map(singular);
  const sig = (v) => norm(v).replace(/\s/g, '');
  const withoutDims = dims.reduce((t, d) => t.replace(d, ''), text);
  if (/\d/.test(withoutDims) || /(?:^|\s)-\d/.test(text))
    return { matches: [], status: 'review_required', scope };
  const candidates = [];
  const vocabulary = new Set([
    'diced',
    'julienne',
    'slice',
    'strip',
    'ring',
    'diagonal',
    'small',
    'large',
    'crinkle',
    'floret',
    'rice',
    'whole',
    'stem',
    'chopped',
    'chunk',
    'puree',
    'halves',
    'wedge',
  ]);
  const requested = tk.filter((t) => vocabulary.has(t) && !terms(p.name).map(singular).includes(t));
  for (const variant of p.forms) {
    if (f && variant !== f) continue;
    const fw = terms(variant.label).map(singular);
    if (requested.some((t) => !fw.includes(t))) continue;
    const score = tk.filter((w) => fw.includes(w)).length;
    for (const z of variant.sizes) {
      if (s && s !== z) continue;
      const labels =
        norm(z.label).match(/\d+(?:\.\d+)?(?:[-x]\d+(?:\.\d+)?)*\s*(?:mm|cm|g)\b/gi) || [];
      const supported = dims.every((d) =>
        labels.some(
          (l) =>
            sig(d) === sig(l) ||
            (p.slug === 'strawberries' &&
              variant.id === 'diced' &&
              /^(\d+)mm$/.test(sig(d)) &&
              sig(l) === Array(3).fill(parseInt(d, 10)).join('x') + 'mm'),
        ),
      );
      if (supported)
        candidates.push({
          form: variant.id,
          size: z.id,
          label: variant.label,
          reference: z.label,
          score,
          ...(variant.xmgPacking ? { packing: variant.xmgPacking } : {}),
        });
    }
  }
  const best = Math.max(0, ...candidates.map((v) => v.score));
  const matches = candidates.filter((z) => z.score === best && (!text || dims.length || best > 0));
  return {
    matches,
    status: !matches.length
      ? 'review_required'
      : matches.length === 1
        ? 'reference_match'
        : 'choose_form',
    scope,
  };
}
export function create(products, searchKnowledge) {
  return async function run(name, args = {}) {
    const def = definitions.find((x) => x.name === name);
    validate(def, args);
    if (name === 'xmg_search_products') {
      const ranked = search(products, args.query);
      return {
        results: ranked
          .filter((x) => x.score >= Math.max(1, (ranked[0]?.score || 0) * 0.5))
          .slice(0, args.limit || 6)
          .map(({ p }) => ({
            product: p.slug,
            name: p.name,
            url: p.url,
            ...(p.packingUpdated || p.quoteMode || p.xmgPhase
              ? { recommendation: directAnswer(p, args.query) }
              : {}),
            translations: p.translations,
            forms: p.forms.map((f) => f.label),
            asOf: p.date,
          })),
      };
    }
    if (name === 'xmg_search_knowledge') {
      const slug = args.product ? find(products, args.product).slug : '';
      const limit = args.limit || 5;
      const product = slug ? find(products, slug) : search(products, args.query)[0]?.p;
      const recommendation = directAnswer(product, args.query);
      const results = await searchKnowledge(args.query, slug, limit);
      if (
        recommendation &&
        /包装|箱|吨|装|千克|公斤|袋|carton|pack|tons?|tonne|\bmt\b|\bkg\b/i.test(args.query)
      ) {
        const first = {
          title: product.name,
          section: 'XMG Food · ' + recommendation.pack,
          text: recommendation.answer + ' ' + recommendation.nextStep,
          product: product.slug,
          url: product.url,
          asOf: recommendation.packingBasis.asOf,
          kind: 'xmg-packing',
          quoteUrl: recommendation.quoteUrl,
        };
        return { results: [first, ...results].slice(0, limit), recommendation, scope };
      }
      return { results, scope };
    }
    const p = find(products, args.product);
    if (name === 'xmg_check_packing' || name === 'xmg_prepare_inquiry') args = pickPack(p, args);
    let result;
    if (name === 'xmg_get_product')
      result = {
        name: p.name,
        translations: p.translations,
        forms: p.forms,
        packing: p.packing,
        applications: p.applications,
        documents: p.documents,
        facts: p.facts,
      };
    if (name === 'xmg_get_evidence')
      result = {
        guides: p.guides,
        packingRecommendations: p.forms
          .filter((f) => f.xmgPacking)
          .map((f) => ({ form: f.id, ...f.xmgPacking })),
        requestedDocuments: p.documents,
        faq: p.faq,
        certificateStatus:
          'Verify holder, facility, product, scope and validity for the proposed order.',
      };
    if (name === 'xmg_match_specification') result = match(p, args);
    if (name === 'xmg_check_packing') result = convert(p, args, selected(p, args));
    if (name === 'xmg_prepare_inquiry') result = prepare(p, args, selected(p, args));
    return { product: p.slug, source: p.url, asOf: p.date, scope, ...result };
  };
}
export { terms, norm };
