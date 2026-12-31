#!/usr/bin/env node
/**
 * Ours v1 Loss Mining & CoinDays Dividend Calculator (Zero Dependencies, Node.js >= 18)
 *
 * 1) Connects to https://api.ours.meme/api/mcp to fetch live BNB Smart Chain Mainnet
 *    (chainId 56) 50x Pyth perpetual market states (XAU, BTC, ETH, BNB, SOL).
 * 2) Computes exact T+1 anti-wash mining weights per LossMining.sol:
 *    - Liquidation: 100% weight immediately
 *    - Manual stop-out: min(holdSeconds, 86400) / 86400 linear anti-wash weight
 *    - Vesting: 15-day linear release (daily unlock = totalWeight / 15)
 * 3) Computes real USDC dividend multiplier per CoinDaysDividend.sol:
 *    - 1.2x compounding every 7 continuous holding days, capped at 12.92x (98 days)
 *
 * Usage:
 *   node examples/loss-mining-and-dividend-calculator.mjs
 *   node examples/loss-mining-and-dividend-calculator.mjs --loss 1000 --hold-hours 12 --days 28
 *   node examples/loss-mining-and-dividend-calculator.mjs --loss 500 --liq --days 98
 *
 * Security: Read-only MCP queries only. Zero private keys required.
 */

const MCP_URL = process.env.OURS_MCP_URL || "https://api.ours.meme/api/mcp";
const API_KEY = process.env.OURS_API_KEY || "";

const MAX_ANTI_WASH_SECONDS = 86400; // 24 hours
const VESTING_DAYS = 15;
const DIVIDEND_STEP_DAYS = 7;
const DIVIDEND_STEP_MULTIPLIER = 1.2;
const DIVIDEND_MAX_MULTIPLIER = 12.92;

function parseArgs(argv) {
  const opts = {
    lossUsdc: 1000,
    holdHours: 12,
    isLiquidation: false,
    holdDays: 28,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--loss" && argv[i + 1]) {
      opts.lossUsdc = Math.max(0, Number(argv[++i]) || 0);
    } else if (arg === "--hold-hours" && argv[i + 1]) {
      opts.holdHours = Math.max(0, Number(argv[++i]) || 0);
    } else if (arg === "--days" && argv[i + 1]) {
      opts.holdDays = Math.max(0, Number(argv[++i]) || 0);
    } else if (arg === "--liq" || arg === "--liquidation") {
      opts.isLiquidation = true;
    }
  }
  return opts;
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

async function callTool(name, args = {}, id = 2) {
  const result = await callMcp("tools/call", { name, arguments: args }, id);
  const textBlock = result?.content?.find((c) => c.type === "text")?.text;
  return textBlock ? JSON.parse(textBlock) : result?.structuredContent || result;
}

function calculateLossMining({ lossUsdc, holdHours, isLiquidation }) {
  const holdSeconds = Math.max(0, holdHours * 3600);
  const weightRatio = isLiquidation
    ? 1.0
    : Math.min(holdSeconds, MAX_ANTI_WASH_SECONDS) / MAX_ANTI_WASH_SECONDS;
  const effectiveLossWeightUsdc = lossUsdc * weightRatio;
  const dailyVestingUsdcEquivalent = effectiveLossWeightUsdc / VESTING_DAYS;

  return {
    exitType: isLiquidation ? "liquidation" : "manual_stop",
    realizedNetLossUsdc: Number(lossUsdc.toFixed(2)),
    holdSeconds,
    antiWashWeightPct: Number((weightRatio * 100).toFixed(2)),
    effectiveLossWeightUsdc: Number(effectiveLossWeightUsdc.toFixed(2)),
    vestingDays: VESTING_DAYS,
    dailyVestingUsdcEquivalent: Number(dailyVestingUsdcEquivalent.toFixed(4)),
    settlement: "T+1 after 00:00 UTC via LossMining.claimDay(day)",
  };
}

function calculateCoinDaysDividend(holdDays) {
  const completedWeeks = Math.floor(Math.max(0, holdDays) / DIVIDEND_STEP_DAYS);
  const rawMultiplier = Math.pow(DIVIDEND_STEP_MULTIPLIER, completedWeeks);
  const effectiveMultiplier = Math.min(DIVIDEND_MAX_MULTIPLIER, rawMultiplier);

  return {
    continuousHoldDays: holdDays,
    completed7DayEpochs: completedWeeks,
    dividendWeightMultiplier: Number(effectiveMultiplier.toFixed(2)),
    maxMultiplierCap: DIVIDEND_MAX_MULTIPLIER,
    payoutAsset: "Real USDC (perpetual trading fees via CoinDaysDividend.sol)",
  };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));

  console.log("=== Ours v1 Loss Mining & CoinDays Dividend Calculator ===");
  console.log(`Endpoint : ${MCP_URL} (BNB Smart Chain Mainnet, chainId 56)\n`);

  const init = await callMcp(
    "initialize",
    {
      protocolVersion: "2025-03-26",
      capabilities: {},
      clientInfo: { name: "ours-loss-mining-calculator", version: "1.0.0" },
    },
    1
  );
  console.log(`Connected: ${init?.serverInfo?.name || "ours-mcp"} v${init?.serverInfo?.version || "1.0.0"}`);

  const marketsRes = await callTool("list_markets", { limit: 50 }, 2);
  const markets = Array.isArray(marketsRes?.markets)
    ? marketsRes.markets
    : Array.isArray(marketsRes)
      ? marketsRes
      : [];

  const targetSymbols = ["XAU", "BTC", "ETH", "BNB", "SOL"];
  const marketSnapshot = targetSymbols.map((sym) => {
    const match = markets.find((m) =>
      String(m.symbol || m.baseAsset || m.name || "").toUpperCase().includes(sym)
    );
    return {
      asset: sym,
      market: match ? match.name || match.symbol || match.id : "Not listed in current page",
      maxLeverage: match?.maxLeverage ? `${match.maxLeverage}x` : "50x",
      feeMode: match?.feeMode || "low-fee (0.02% OI-balancing / 0.035% standard)",
    };
  });

  console.log("\n--- Live 50x Pyth Perpetual Markets (BNB Chain Mainnet) ---");
  console.table(marketSnapshot);

  const lossMining = calculateLossMining(opts);
  const coinDaysDividend = calculateCoinDaysDividend(opts.holdDays);

  console.log("\n--- Structured LossMining.sol & CoinDaysDividend.sol Estimate ---");
  console.log(JSON.stringify({ lossMining, coinDaysDividend }, null, 2));
}

main().catch((err) => {
  console.error("Calculator error:", err.message);
  process.exit(1);
});
