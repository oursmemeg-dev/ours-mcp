#!/usr/bin/env node
/**
 * Ours v1 MCP 5-Minute Runnable Demo (Zero Dependencies, Node.js >= 18)
 * Theme: Trade 24/7 Gold (XAU) Perpetuals on BNB Chain with Claude / AI Agents
 * Security: Read-only & unsigned calldata preview only. Zero raw private keys.
 * Network: BNB Chain Testnet (chainId 97). Market figures are testnet demo data.
 */

const MCP_URL = process.env.OURS_MCP_URL || "https://devapi.ours.meme/api/mcp";
const API_KEY = process.env.OURS_API_KEY || "";
const PLACEHOLDER_WALLET = "0x" + "0".repeat(36) + "dEaD";
const WALLET = process.env.OURS_WALLET_ADDRESS || PLACEHOLDER_WALLET;

function maskAddress(addr) {
  if (typeof addr !== "string" || addr.length < 12) return String(addr || "");
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

function maskSlug(slug) {
  if (typeof slug !== "string") return "";
  if (slug.startsWith("0x") && slug.length >= 12) return maskAddress(slug);
  const parts = slug.split("-");
  const tail = parts[parts.length - 1];
  if (tail && tail.length >= 12) {
    return `${parts.slice(0, -1).join("-")}-${tail.slice(0, 4)}...${tail.slice(-4)}`;
  }
  return slug;
}

function normalizeLongPct(val) {
  const n = Number(val ?? 0.5);
  return n > 1 ? Math.min(100, Math.max(0, n)) : Math.min(100, Math.max(0, n * 100));
}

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

async function callTool(name, args, id) {
  const result = await callMcp("tools/call", { name, arguments: args }, id);
  const textBlock = result?.content?.find((c) => c.type === "text")?.text;
  return textBlock ? JSON.parse(textBlock) : result?.structuredContent || result;
}

async function main() {
  console.log("=== Ours v1 MCP: 24/7 Gold (XAU) Keyless Agent Demo (BNB Chain Testnet, chainId 97) ===");
  console.log(`Endpoint : ${MCP_URL}`);
  console.log(`Account  : ${maskAddress(WALLET)} (public address only, zero private keys)\n`);

  // 1. MCP Handshake
  const init = await callMcp(
    "initialize",
    {
      protocolVersion: "2025-03-26",
      capabilities: {},
      clientInfo: { name: "ours-xau-5min-demo", version: "1.0.0" },
    },
    1
  );
  console.log(`[1/4] MCP Handshake OK -> server=${init.serverInfo?.name} protocol=${init.protocolVersion}`);

  // 2. Live 24/7 Pyth Gold (XAU) Quote
  const quote = await callTool("get_price", { market: "XAU" }, 2);
  console.log(
    `[2/4] Live 24/7 Pyth XAU/USD -> bid=$${Number(quote.bid).toFixed(2)} | ask=$${Number(quote.ask).toFixed(2)} | mid=$${Number(quote.mid).toFixed(2)}`
  );

  // 3. Discover Isolated XAU Perpetual Markets on Testnet
  const listing = await callTool("list_markets", { under: "XAU", limit: 5 }, 3);
  const markets = listing?.markets || [];
  console.log(`[3/4] Active Testnet XAU Markets Found: ${markets.length} (Note: testnet demo figures, not mainnet data)`);
  if (markets.length === 0) {
    console.log("No active XAU market returned on testnet right now.");
    return;
  }

  for (const m of markets) {
    const longPctNum = normalizeLongPct(m.longPct);
    const longPct = longPctNum.toFixed(1);
    const shortPct = (100 - longPctNum).toFixed(1);
    const balancingSide = longPctNum <= 50 ? "long" : "short";
    console.log(
      `      - market=${maskSlug(m.slug)} | maxLev=${m.maxLev}x | feeMode=${m.feeMode} | skew=${longPct}%L/${shortPct}%S | skew-improving side=${balancingSide}`
    );
  }

  // 4. Build Unsigned Non-Custodial Order Calldata (Zero Raw Private Keys)
  const target = markets[0];
  const preferredSide = normalizeLongPct(target.longPct) <= 50 ? "long" : "short";
  const unsignedOrder = await callTool(
    "build_open_position",
    {
      account: WALLET,
      market: target.slug,
      side: preferredSide,
      collateralUsdc: 20,
      leverage: 5,
      slippagePct: 0.3,
    },
    4
  );

  console.log(`\n[4/4] Keyless Unsigned Order Preview (20 USDC x 5x ${preferredSide.toUpperCase()} on XAU):`);
  console.log(`      - Notional Size   : $${unsignedOrder.sizeUsd} USDC (0% profit haircut)`);
  console.log(`      - Estimated Fill  : $${Number(unsignedOrder.estimatedPrice).toFixed(2)}`);
  console.log(`      - Acceptable Bound: $${Number(unsignedOrder.acceptablePrice).toFixed(2)}`);
  console.log(`      - Signer Mode     : ${unsignedOrder.signer} (unsigned calldata steps=${unsignedOrder.steps?.length || 0})`);

  for (const step of unsignedOrder.steps || []) {
    const selector = typeof step.data === "string" ? step.data.slice(0, 10) : "0x";
    console.log(
      `      - Step ${step.step}: chainId=${step.chainId} to=${maskAddress(step.to)} selector=${selector} value=${step.value}`
    );
  }

  console.log("\nDone. No private key was loaded, requested, or transmitted.");
}

main().catch((err) => {
  console.error("Demo failed:", err.message);
  process.exit(1);
});
