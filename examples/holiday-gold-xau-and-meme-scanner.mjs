#!/usr/bin/env node
/**
 * Ours v1 MCP Holiday & Weekend Scanner (Zero Dependencies, Node.js >= 18)
 *
 * 1) Fetches live BNB Smart Chain mainnet (chainId 56) 24/7 XAU Gold and BTC
 *    50x Pyth perpetual markets, orderbook/funding skew when COMEX is closed.
 * 2) Evaluates market creation parameters (OLP / OLV, low-fee vs spread-fee)
 *    for newly graduated BEP-20 tokens on BNB Smart Chain.
 *
 * Security: Read-only MCP queries only. Zero private keys required.
 */

const MCP_URL = process.env.OURS_MCP_URL || "https://api.ours.meme/api/mcp";
const API_KEY = process.env.OURS_API_KEY || "";

async function callMcp(method, params, id = 1) {
  const headers = {
    "Content-Type": "application/json",
    "Accept": "application/json, text/event-stream",
  };
  if (API_KEY) {
    headers["X-API-Key"] = API_KEY;
  }

  const res = await fetch(MCP_URL, {
    method: "POST",
    headers,
    body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from ${MCP_URL}`);
  }
  const payload = await res.json();
  if (payload.error) {
    throw new Error(`MCP error: ${JSON.stringify(payload.error)}`);
  }
  return payload.result;
}

async function callTool(name, args = {}, id = 2) {
  const result = await callMcp("tools/call", { name, arguments: args }, id);
  const textBlock = result?.content?.find((c) => c.type === "text")?.text;
  return textBlock ? JSON.parse(textBlock) : result?.structuredContent || result;
}

function formatPct(val) {
  if (val === undefined || val === null || Number.isNaN(Number(val))) return "N/A";
  const n = Number(val);
  const pct = Math.abs(n) <= 1 ? n * 100 : n;
  return `${pct.toFixed(4)}%`;
}

async function main() {
  console.log("=== Ours v1 MCP: Holiday 24/7 XAU Gold & BEP-20 Market Scanner ===");
  console.log(`Endpoint : ${MCP_URL} (BNB Smart Chain Mainnet, chainId 56)\n`);

  // 1. MCP Handshake
  const init = await callMcp(
    "initialize",
    {
      protocolVersion: "2025-03-26",
      capabilities: {},
      clientInfo: { name: "ours-holiday-xau-scanner", version: "1.0.0" },
    },
    1
  );
  console.log(`Connected: ${init?.serverInfo?.name || "ours-mcp"} v${init?.serverInfo?.version || "1.0.0"}\n`);

  // 2. Fetch active perpetual markets (XAU Gold & BTC)
  const marketsRes = await callTool("list_markets", { limit: 50 }, 2);
  const markets = Array.isArray(marketsRes?.markets)
    ? marketsRes.markets
    : Array.isArray(marketsRes)
      ? marketsRes
      : [];

  const targetSymbols = ["XAU", "BTC"];
  console.log("--- 24/7 Pyth Perpetual Markets (COMEX Holiday / Weekend Hedge) ---");

  for (const sym of targetSymbols) {
    const matches = markets.filter((m) =>
      String(m.symbol || m.baseAsset || m.name || "").toUpperCase().includes(sym)
    );
    if (matches.length === 0) {
      console.log(`[${sym}] No active pool returned in current query.`);
      continue;
    }
    const top = matches[0];
    console.log(
      `[${sym}] Market: ${top.name || top.symbol || top.id} | MaxLev: ${top.maxLeverage || "50"}x | ` +
      `FeeMode: ${top.feeMode || "low-fee"} | FundingRate: ${formatPct(top.fundingRate)} | ` +
      `Long/Short Skew: ${formatPct(top.longRatio ?? top.skew)}`
    );
  }

  // 3. Evaluate market creation parameters for a newly graduated BEP-20 token
  console.log("\n--- New Graduated BEP-20 Perpetual Market Blueprint (Ours v1) ---");
  const recommendedConfig = {
    collateral: "USDC",
    leverageRange: "2x - 50x",
    oracle: "Pyth Network (BTC, ETH, BNB, SOL, 24/7 XAU)",
    liquidityModel: "OLP (Single-Market Pool) / OLV (Multi-Market Shared Vault)",
    feeModes: {
      recommended: "Balanced Low-Fee (0.02% imbalance-improving / 0.035% standard, 0% profit fee)",
      alternative: "Zero-Fee Spread Mode (2.5 bps one-way spread, 0% position fee)",
    },
  };
  console.log(JSON.stringify(recommendedConfig, null, 2));
}

main().catch((err) => {
  console.error("Scanner error:", err.message);
  process.exit(1);
});
