// Public read-only tool definitions from the hosted XMG Food server.
export const buyerTools = [
  {
    "name": "xmg_plan_purchase_list",
    "title": "Plan a mixed order",
    "description": "Build one English RFQ draft for separately packed IQF products. Return cartons, residuals and one review link per line. No container fit claim or submission.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "lines": {
          "type": "array",
          "minItems": 2,
          "maxItems": 12,
          "items": {
            "type": "object",
            "properties": {
              "product": {
                "type": "string",
                "maxLength": 128,
                "description": "Use the exact product slug from xmg_search_products.",
                "examples": [
                  "strawberries"
                ]
              },
              "kg": {
                "type": "integer",
                "minimum": 1,
                "maximum": 1000000,
                "description": "Net kilograms, whole kg only."
              },
              "size": {
                "type": "string",
                "maxLength": 140,
                "description": "Size ID from xmg_get_product, including its form prefix. If omitted, check the returned catalog example before use."
              }
            },
            "required": [
              "product",
              "kg"
            ],
            "additionalProperties": false
          },
          "examples": [
            [
              {
                "product": "broccoli",
                "kg": 8000
              },
              {
                "product": "sweet-corn",
                "kg": 7000
              },
              {
                "product": "strawberries",
                "kg": 5000
              }
            ]
          ]
        },
        "destination": {
          "type": "string",
          "maxLength": 90,
          "description": "Optional delivery port or country. Do not include contact details."
        }
      },
      "required": [
        "lines"
      ],
      "additionalProperties": false
    },
    "annotations": {
      "readOnlyHint": true,
      "idempotentHint": true,
      "destructiveHint": false,
      "openWorldHint": false
    }
  },
  {
    "name": "xmg_plan_iqf_blend",
    "title": "Break down an IQF blend",
    "description": "Calculate net ingredient weights in a single finished blend. Omit percent for the catalog formula or provide all ingredient percentages totaling 100. No losses or availability assumed.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "product": {
          "type": "string",
          "enum": [
            "mixed-berries",
            "mixed-mushrooms",
            "mixed-vegetables"
          ],
          "examples": [
            "mixed-vegetables"
          ]
        },
        "kg": {
          "type": "integer",
          "minimum": 1,
          "maximum": 1000000,
          "description": "Net kilograms, whole kg only.",
          "examples": [
            20000
          ]
        },
        "percent": {
          "type": "object",
          "properties": {
            "strawberry": {
              "type": "integer",
              "minimum": 0,
              "maximum": 100,
              "description": "Whole percent"
            },
            "blueberry": {
              "type": "integer",
              "minimum": 0,
              "maximum": 100,
              "description": "Whole percent"
            },
            "raspberry": {
              "type": "integer",
              "minimum": 0,
              "maximum": 100,
              "description": "Whole percent"
            },
            "blackberry": {
              "type": "integer",
              "minimum": 0,
              "maximum": 100,
              "description": "Whole percent"
            },
            "blackcurrant": {
              "type": "integer",
              "minimum": 0,
              "maximum": 100,
              "description": "Whole percent"
            },
            "shiitake": {
              "type": "integer",
              "minimum": 0,
              "maximum": 100,
              "description": "Whole percent"
            },
            "oyster": {
              "type": "integer",
              "minimum": 0,
              "maximum": 100,
              "description": "Whole percent"
            },
            "nameko": {
              "type": "integer",
              "minimum": 0,
              "maximum": 100,
              "description": "Whole percent"
            },
            "boletus": {
              "type": "integer",
              "minimum": 0,
              "maximum": 100,
              "description": "Whole percent"
            },
            "black fungus": {
              "type": "integer",
              "minimum": 0,
              "maximum": 100,
              "description": "Whole percent"
            },
            "carrot": {
              "type": "integer",
              "minimum": 0,
              "maximum": 100,
              "description": "Whole percent"
            },
            "peas": {
              "type": "integer",
              "minimum": 0,
              "maximum": 100,
              "description": "Whole percent"
            },
            "sweet corn": {
              "type": "integer",
              "minimum": 0,
              "maximum": 100,
              "description": "Whole percent"
            },
            "green beans": {
              "type": "integer",
              "minimum": 0,
              "maximum": 100,
              "description": "Whole percent"
            }
          },
          "additionalProperties": false,
          "description": "Supply only the ingredient names belonging to the chosen formula. Default recipe by product {\"mixed-berries\":{\"strawberry\":30,\"blueberry\":25,\"raspberry\":20,\"blackberry\":15,\"blackcurrant\":10},\"mixed-mushrooms\":{\"shiitake\":30,\"oyster\":25,\"nameko\":20,\"boletus\":15,\"black fungus\":10},\"mixed-vegetables\":{\"carrot\":30,\"peas\":25,\"sweet corn\":25,\"green beans\":20}}",
          "examples": [
            {
              "carrot": 30,
              "peas": 25,
              "sweet corn": 25,
              "green beans": 20
            }
          ]
        },
        "destination": {
          "type": "string",
          "maxLength": 90,
          "description": "Optional delivery port or country. Do not include contact details."
        }
      },
      "required": [
        "product",
        "kg"
      ],
      "additionalProperties": false
    },
    "annotations": {
      "readOnlyHint": true,
      "idempotentHint": true,
      "destructiveHint": false,
      "openWorldHint": false
    }
  },
  {
    "name": "xmg_plan_private_label",
    "title": "Plan private label volume",
    "description": "Translate store demand into retail packs, complete cartons, surplus and net kg. Requested format and printing minimums remain subject to supplier review.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "product": {
          "type": "string",
          "maxLength": 128,
          "description": "Use the exact product slug from xmg_search_products.",
          "examples": [
            "strawberries"
          ]
        },
        "stores": {
          "type": "integer",
          "minimum": 1,
          "maximum": 100000,
          "description": "Store count",
          "examples": [
            80
          ]
        },
        "weeklyPacks": {
          "type": "integer",
          "minimum": 1,
          "maximum": 10000,
          "description": "Packs per store per week",
          "examples": [
            24
          ]
        },
        "weeks": {
          "type": "integer",
          "minimum": 1,
          "maximum": 104,
          "description": "Sales horizon in weeks",
          "examples": [
            4
          ]
        },
        "packGrams": {
          "type": "integer",
          "minimum": 1,
          "maximum": 25000,
          "description": "Requested grams per retail pack",
          "examples": [
            500
          ]
        },
        "packsPerCase": {
          "type": "integer",
          "minimum": 1,
          "maximum": 200,
          "description": "Retail packs in one carton",
          "examples": [
            20
          ]
        },
        "destination": {
          "type": "string",
          "maxLength": 90,
          "description": "Optional delivery port or country. Do not include contact details."
        },
        "size": {
          "type": "string",
          "maxLength": 140,
          "description": "Size ID from xmg_get_product, including its form prefix. If omitted, check the returned catalog example before use."
        }
      },
      "required": [
        "product",
        "stores",
        "weeklyPacks",
        "weeks",
        "packGrams",
        "packsPerCase"
      ],
      "additionalProperties": false
    },
    "annotations": {
      "readOnlyHint": true,
      "idempotentHint": true,
      "destructiveHint": false,
      "openWorldHint": false
    }
  },
  {
    "name": "xmg_request_sample",
    "title": "Draft a sample request",
    "description": "Prepare an unsent English request for a sample and a potential order.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "product": {
          "type": "string",
          "maxLength": 128,
          "description": "Use the exact product slug from xmg_search_products.",
          "examples": [
            "strawberries"
          ]
        },
        "form": {
          "type": "string",
          "maxLength": 500,
          "description": "Requested cut, size and trial specifications",
          "examples": [
            "Diced 10 × 10 × 10 mm"
          ]
        },
        "sample_kg": {
          "type": "number",
          "maximum": 1000000,
          "minimum": 0.001,
          "description": "Sample net weight in kg",
          "examples": [
            2
          ]
        },
        "order_kg": {
          "type": "number",
          "maximum": 1000000,
          "minimum": 0.001,
          "description": "Projected commercial order in kg",
          "examples": [
            20000
          ]
        }
      },
      "required": [
        "product",
        "form",
        "sample_kg",
        "order_kg"
      ],
      "additionalProperties": false
    },
    "annotations": {
      "readOnlyHint": true,
      "idempotentHint": true,
      "destructiveHint": false,
      "openWorldHint": false
    }
  },
  {
    "name": "xmg_check_documents",
    "title": "Check specifications and documents",
    "description": "Compare up to four numeric requirements with reported values. Use one line per field with matching units and names. List document names separated by commas.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "requirements": {
          "type": "string",
          "maxLength": 500,
          "description": "Up to 4 lines of limits, e.g. Defects % <= 2. Separate lines with a newline.",
          "examples": [
            "Broken pieces % <= 5\nDefects % <= 2\nSize mm >= 15"
          ]
        },
        "actual": {
          "type": "string",
          "maxLength": 500,
          "description": "Up to 4 reported values, e.g. Defects % = 1. Use identical field names and units.",
          "examples": [
            "Broken pieces % = 4\nDefects % = 3"
          ]
        },
        "documents": {
          "type": "string",
          "maxLength": 500,
          "description": "Required documents, comma-separated",
          "examples": [
            "Specification, COA, Packing list"
          ]
        },
        "received": {
          "type": "string",
          "maxLength": 500,
          "description": "Documents already supplied, comma-separated",
          "examples": [
            "COA"
          ]
        }
      },
      "required": [
        "requirements",
        "documents"
      ],
      "additionalProperties": false
    },
    "annotations": {
      "readOnlyHint": true,
      "idempotentHint": true,
      "destructiveHint": false,
      "openWorldHint": false
    }
  },
  {
    "name": "xmg_compare_offers",
    "title": "Compare two landed offers",
    "description": "Compare A and B on one delivery basis. Prices per net kg, yields in percent. Target is usable weight. Enter comparable specifications as text.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "currency": {
          "type": "string",
          "maxLength": 500,
          "description": "Three-letter currency code",
          "examples": [
            "USD"
          ]
        },
        "basis": {
          "type": "string",
          "maxLength": 500,
          "description": "Common destination, charges and delivery basis",
          "examples": [
            "Delivered to Rotterdam warehouse"
          ]
        },
        "target_kg": {
          "type": "number",
          "maximum": 1000000,
          "minimum": 0.001,
          "description": "Required usable kg after losses",
          "examples": [
            10000
          ]
        },
        "requested": {
          "type": "string",
          "maxLength": 500,
          "description": "Target specification",
          "examples": [
            "IQF slices 10 mm"
          ]
        },
        "price_a": {
          "type": "number",
          "maximum": 1000000,
          "minimum": 0.001,
          "description": "Delivered price per net kg for offer A",
          "examples": [
            2.5
          ]
        },
        "yield_a": {
          "type": "number",
          "maximum": 100,
          "minimum": 0.001,
          "description": "Usable yield in percent for offer A",
          "examples": [
            95
          ]
        },
        "case_kg_a": {
          "type": "number",
          "maximum": 1000000,
          "minimum": 0.001,
          "description": "Net kg per carton for offer A",
          "examples": [
            10
          ]
        },
        "spec_a": {
          "type": "string",
          "maxLength": 500,
          "description": "Offered specification for offer A",
          "examples": [
            "IQF slices 10 mm"
          ]
        },
        "price_b": {
          "type": "number",
          "maximum": 1000000,
          "minimum": 0.001,
          "description": "Delivered price per net kg for offer B",
          "examples": [
            2.4
          ]
        },
        "yield_b": {
          "type": "number",
          "maximum": 100,
          "minimum": 0.001,
          "description": "Usable yield in percent for offer B",
          "examples": [
            88
          ]
        },
        "case_kg_b": {
          "type": "number",
          "maximum": 1000000,
          "minimum": 0.001,
          "description": "Net kg per carton for offer B",
          "examples": [
            12
          ]
        },
        "spec_b": {
          "type": "string",
          "maxLength": 500,
          "description": "Offered specification for offer B",
          "examples": [
            "IQF slices 12 mm"
          ]
        }
      },
      "required": [
        "currency",
        "basis",
        "target_kg",
        "requested",
        "price_a",
        "yield_a",
        "case_kg_a",
        "spec_a",
        "price_b",
        "yield_b",
        "case_kg_b",
        "spec_b"
      ],
      "additionalProperties": false
    },
    "annotations": {
      "readOnlyHint": true,
      "idempotentHint": true,
      "destructiveHint": false,
      "openWorldHint": false
    }
  },
  {
    "name": "xmg_plan_load",
    "title": "Estimate carton capacity",
    "description": "Use usable inside dimensions after clearances in mm and remaining payload in kg. For pallets provide all five pallet fields including usable deck dimensions and total loaded height limit.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "length_mm": {
          "type": "integer",
          "maximum": 1000000,
          "minimum": 1,
          "description": "Usable length after clearance (mm)",
          "examples": [
            11500
          ]
        },
        "width_mm": {
          "type": "integer",
          "maximum": 1000000,
          "minimum": 1,
          "description": "Usable width after clearance (mm)",
          "examples": [
            2250
          ]
        },
        "height_mm": {
          "type": "integer",
          "maximum": 1000000,
          "minimum": 1,
          "description": "Usable height after clearance (mm)",
          "examples": [
            2350
          ]
        },
        "payload_kg": {
          "type": "number",
          "maximum": 1000000,
          "minimum": 0.001,
          "description": "Available payload (kg)",
          "examples": [
            26000
          ]
        },
        "carton_length_mm": {
          "type": "integer",
          "maximum": 1000000,
          "minimum": 1,
          "examples": [
            400
          ]
        },
        "carton_width_mm": {
          "type": "integer",
          "maximum": 1000000,
          "minimum": 1,
          "examples": [
            300
          ]
        },
        "carton_height_mm": {
          "type": "integer",
          "maximum": 1000000,
          "minimum": 1,
          "examples": [
            200
          ]
        },
        "gross_kg": {
          "type": "number",
          "maximum": 1000000,
          "minimum": 0.001,
          "description": "Gross kg per carton",
          "examples": [
            10.5
          ]
        },
        "net_kg": {
          "type": "number",
          "maximum": 1000000,
          "minimum": 0.001,
          "description": "Net kg per carton",
          "examples": [
            10
          ]
        },
        "pallet_length_mm": {
          "type": "integer",
          "maximum": 1000000,
          "minimum": 1,
          "examples": [
            1200
          ]
        },
        "pallet_width_mm": {
          "type": "integer",
          "maximum": 1000000,
          "minimum": 1,
          "examples": [
            1000
          ]
        },
        "pallet_height_mm": {
          "type": "integer",
          "maximum": 1000000,
          "minimum": 1,
          "examples": [
            150
          ]
        },
        "tare_kg": {
          "type": "number",
          "maximum": 1000000,
          "minimum": 0.001,
          "description": "Tare kg per pallet",
          "examples": [
            25
          ]
        },
        "loaded_height_mm": {
          "type": "integer",
          "maximum": 1000000,
          "minimum": 1,
          "description": "Total height limit per loaded pallet (mm)",
          "examples": [
            2100
          ]
        }
      },
      "required": [
        "length_mm",
        "width_mm",
        "height_mm",
        "payload_kg",
        "carton_length_mm",
        "carton_width_mm",
        "carton_height_mm",
        "gross_kg",
        "net_kg"
      ],
      "additionalProperties": false
    },
    "annotations": {
      "readOnlyHint": true,
      "idempotentHint": true,
      "destructiveHint": false,
      "openWorldHint": false
    }
  }
];
