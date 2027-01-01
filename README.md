# XMG Food Sourcing MCP 2.2.0

[Explore the 16 tools](#tools) · [Plan a mixed order](https://xmgfood.com/mcp/planner) · [Read the buyer guide](https://xmgfood.com/mcp/guide)

Search XMG Food’s frozen fruit, vegetable and mushroom catalog from an MCP client. Compare IQF cuts and pack sizes, check the net weight of an order, and draft an English request for quotation (RFQ).

[Compare packing options](https://xmgfood.com/mcp/guide) · [Browse the product API](https://xmgfood.com/mcp/v1/products) · [Review an inquiry](https://xmgfood.com/request-a-quote/)

## Try a buying request

> I need 20 metric tons of IQF strawberries diced to 12 mm in 500 g bags. How many cartons and bags would that be? Draft a request for a quotation for Rotterdam and show me the product page.

For the [12 mm diced strawberry example](https://xmgfood.com/frozen-fruits/strawberries/), one carton contains 20 bags of 500 g, or 10 kg net. An order of 20,000 kg takes **2,000 cartons and 40,000 bags**. [Check the calculation](https://xmgfood.com/mcp/v1/products/strawberries/packing/diced/diced-2/20x500g/20).

The tools return product sources and review links. The buyer reviews the specification and sends the inquiry on the website. Prices, production dates and shipment terms are agreed for the individual order.

## Inspect the tools before connecting

The [XMG Food listing on Glama](https://glama.ai/mcp/servers/jimzhang19820810-sudo/xmg-food-sourcing-mcp) shows the available tools, their inputs and read-only status. To check an order, try `xmg_compare_packs` in the [MCP Inspector](https://glama.ai/mcp/inspector) with the example below. You can also check the hosted URL and source repository in the [official MCP Registry](https://registry.modelcontextprotocol.io/?q=xmgfood).

## Connect to the hosted server

Choose Streamable HTTP in your MCP client and enter `https://xmgfood.com/mcp`. The public sourcing tools need no API key. For clients using a URL-based MCP configuration, the entry looks like this.

```json
{
  "mcpServers": {
    "xmg-food": {
      "url": "https://xmgfood.com/mcp"
    }
  }
}
```

The endpoint accepts MCP requests over HTTP POST. Use [the human-readable guide](https://xmgfood.com/mcp/guide) in a browser. See the [server card](https://xmgfood.com/mcp/server-card) and [tool definitions](https://xmgfood.com/mcp/tools) for integration details.

## Run the open-source server locally

The Node.js server supports live queries and offline catalog snapshots over standard input and output. It uses Node.js 22.12 or later and npm. From the repository root, run

```sh
git clone https://github.com/jimzhang19820810-sudo/xmg-food-sourcing-mcp.git
cd xmg-food-sourcing-mcp
npm ci --ignore-scripts
npm test
```

Configure a local MCP client to start the server. Change the path to the location of your checkout.

```json
{
  "mcpServers": {
    "xmg-food-local": {
      "command": "node",
      "args": ["/absolute/path/to/xmg-food-sourcing-mcp/src/index.mjs"]
    }
  }
}
```

Tool discovery runs locally using 16 live schemas. In live mode, tool calls and resource requests go to `https://xmgfood.com/mcp` over HTTPS. This mode requires internet access. The bridge sends tool names and arguments or resource identifiers and cursors. It omits client metadata and credentials. Use only public sourcing details.

To read a guide, call `xmg_search_knowledge`, copy a result URL into `xmg_read_guide` as `url`, and pass the returned `nextOffset` as `offset` to continue. Clients with resource support can also page through `resources/list` using `nextCursor` and read a listed URI with `resources/read`.

## Working with the live catalog

Published product pages and buying guides enter the hosted index automatically. Use an exact URL from the results to read the original passages. For example, try "How do I check the stem ratio of frozen broccoli?" or "Which form of blackcurrant works with white chocolate?" For products added without numeric packing rules, read the specification and use the inquiry link to request the missing details.

Browser navigation to the MCP address opens the sourcing guide. Opening a product API link as a web page opens that product on the XMG Food website. API clients can request JSON with `Accept: application/json`.

## Offline snapshot

The first nine tools in the table run offline with a saved catalog. Use an exact URL from the saved excerpts for `xmg_read_guide`. Only passages in that snapshot are available. Resource browsing and new website content require live mode.

For an offline session, save a trusted copy of the public JSON outside your checkout and add `"--snapshot", "/absolute/path/to/catalog.json"` to the local client’s `args` array after the script path. The command below waits for an MCP client on standard input.

```sh
node src/index.mjs --snapshot /absolute/path/to/catalog.json
```

## Tools

| Tool | What it returns |
| --- | --- |
| `xmg_search_products` | Products and suggested matches for an English or Chinese sourcing request |
| `xmg_get_product` | Product forms, available sizes, pack labels and source information |
| `xmg_match_specification` | Matches between a buyer’s specification and the listed cuts and sizes |
| `xmg_compare_packs` | Alternative full cartons for a weight or, in live mode, a count of outer or inner packs |
| `xmg_check_packing` | The calculation for one packing option, including nearby whole-carton weights where needed |
| `xmg_search_knowledge` | Relevant purchasing guidance with links to published sources |
| `xmg_get_evidence` | Product and inspection references and documents to request |
| `xmg_prepare_inquiry` | An English RFQ draft for the buyer to review |
| `xmg_read_guide` | Up to six passages from a source URL, with a continuation offset when available |
| `xmg_plan_purchase_list` | Cartons and remaining kg for 2–12 distinct products, separate review links and one English draft |
| `xmg_plan_iqf_blend` | Ingredient weights for a catalog recipe or custom percentages totaling 100% |
| `xmg_plan_private_label` | Retail demand, whole cartons and extra packs for a proposed pack size |
| `xmg_request_sample` | A sample request draft with the cut, sample weight and potential order volume |
| `xmg_check_documents` | Numeric comparisons and a list of missing documents based on the supplied text |
| `xmg_compare_offers` | Two offers compared by usable weight, yield and full cases on the same delivery basis |
| `xmg_plan_load` | A carton capacity estimate using usable space, payload and optional pallet dimensions |

The last seven tools require live mode. Try the [buyer planner](https://xmgfood.com/mcp/planner) or call `xmg_plan_purchase_list` with these arguments.

```json
{
  "lines": [
    {"product": "broccoli", "kg": 8001},
    {"product": "sweet-corn", "kg": 7000}
  ],
  "destination": "Rotterdam"
}
```

Review the cut and pack for each line. A remaining kilogram means the target falls between full cartons. Confirm any change with the buyer. A loading estimate requires separate checks for airflow, handling and carrier limits.

In live mode, `xmg_compare_packs` also accepts `outer_units` and `inner_units`. Enter a whole count. For example, if each carton holds 20 bags, a request for 10,001 bags gives two options. Order 500 cartons for 10,000 bags or 501 cartons for 10,020 bags. Review the pack and any estimated values before sending an inquiry.

## Example tool call

Start with `xmg_get_product` and use the form and size identifiers it returns. The following example compares packs for the same strawberry order.

```json
{
  "name": "xmg_compare_packs",
  "arguments": {
    "product": "strawberries",
    "form": "diced",
    "size": "diced-2",
    "quantity": 20,
    "unit": "mt"
  }
}
```

Choose the row with the desired `pack` label. Its `selectionUrl` opens the [sourcing assistant](https://xmgfood.com/request-a-quote/#xmg-sourcing) with the selection filled in. For other weights, check the returned status and whole-carton alternatives before drafting the inquiry. Supported weight units are `kg`, `mt` (metric tons) and `lb`.

Use [the order planner](https://xmgfood.com/mcp) to combine products and include a destination, shipment window, trade terms and document requests. The buyer reviews the English draft on the quote form and chooses when to send it.

## Privacy and scope

The tools are read-only. They do not submit forms, place orders or process payments. Omit personal contact details from tool inputs. Supply them directly on the inquiry form after reviewing the draft. A source URL or document reference alone does not establish that a specific shipment is certified.

The [MIT license](LICENSE) covers this repository’s code and documentation. The supplier's online catalog, product images and trademarks remain separate from the software distribution.
