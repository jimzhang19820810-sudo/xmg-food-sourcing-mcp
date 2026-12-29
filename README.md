# XMG Food Sourcing MCP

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

This repository contains the standalone Node.js implementation of the sourcing tools and an MCP transport over standard input and output. It uses Node.js 22.12 or later and npm. From the repository root, run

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

The default local server downloads the [public quote catalog](https://xmgfood.com/mcp/sourcing/data/3638.json) once on startup. It then runs tool queries in memory. Restart it to pick up catalog changes. Knowledge search uses excerpts from the snapshot. The hosted service searches a larger collection of published pages.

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
| `xmg_compare_packs` | Cartons and inner packs for alternative pack formats at the same net weight |
| `xmg_check_packing` | The calculation for one packing option, including nearby whole-carton weights where needed |
| `xmg_search_knowledge` | Relevant purchasing guidance with links to published sources |
| `xmg_get_evidence` | Product and inspection references and documents to request |
| `xmg_prepare_inquiry` | An English RFQ draft for the buyer to review |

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

## Privacy and scope

The tools are read-only. They do not submit forms, place orders or process payments. Omit personal contact details from tool inputs. Supply them directly on the inquiry form after reviewing the draft. A source URL or document reference alone does not establish that a specific shipment is certified.

The [MIT license](LICENSE) covers this repository’s code and documentation. The supplier's online catalog, product images and trademarks remain separate from the software distribution.
