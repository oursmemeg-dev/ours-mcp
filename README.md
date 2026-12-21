# Ours MCP Server (`ours-mcp` v1.1.6)

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-oursmemeg-dev-ours-mcp-c2592a7f/badge.svg)](https://www.tensorblock.co/mcp/servers/github-oursmemeg-dev-ours-mcp-c2592a7f)

[![oursmemeg-dev/ours-mcp MCP server](https://glama.ai/mcp/servers/oursmemeg-dev/ours-mcp/badges/score.svg)](https://glama.ai/mcp/servers/oursmemeg-dev/ours-mcp)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![ARD 1.0](https://img.shields.io/badge/ARD_1.0-100%2F100-brightgreen)](https://ours.meme/.well-known/ai-catalog.json)

Official **Model Context Protocol (MCP)** server, **0-Gas TradingSession executor**, and zero-dependency stdio bridge for **[Ours (`ours.meme`)](https://ours.meme)** on **BNB Smart Chain (BSC Testnet, `chainId 97`)**.

Ours v1 enables anyone to launch and trade isolated perpetual futures markets (`OLP` single-market pools and `OLV` project-level shared liquidity vaults, zero LP lockup) across **5 live Pyth Network feeds** (`BTC`, `ETH`, `BNB`, `SOL`, and `24/7 XAU` Gold, `USDC`-margined, `2x` to `50x` leverage), with creator-selectable **`0.02%` (`2 bps`) OI-balancing / `0.035%` standard position fees** (or optional `2.5 bps` spread-only mode), **`0%` profit haircut**, non-custodial `SubaccountRouter` bounded session keys, and **~250ms sequenced fills**.

- **Ours Terminal (BNB Chain Testnet)**: [https://ours.meme/markets](https://ours.meme/markets)
- **1-Click AI Session Pairing & Guardrails**: [https://ours.meme/agent](https://ours.meme/agent)
- **GitBook Documentation**: [https://oursperp.gitbook.io/ours-documentation](https://oursperp.gitbook.io/ours-documentation)
- **LLM & Agent Specs**: [https://ours.meme/llms-en.txt](https://ours.meme/llms-en.txt) | [https://ours.meme/agent.md](https://ours.meme/agent.md) | [https://ours.meme/baw.md](https://ours.meme/baw.md)
- **5-Minute Demo: Trade 24/7 Gold (`XAU`) with Claude & AI Agents (Zero Raw Private Keys)**: [`./examples/claude-24x7-gold-xau-demo`](./examples/claude-24x7-gold-xau-demo)
- **Market-Maker & 2-bps OI-Balancing Arbitrage Starter Kit (TS + Python + Hummingbot V2)**: [`./examples/market-maker-oi-arb-starter`](./examples/market-maker-oi-arb-starter)

> **Testnet Notice**: Currently running on **BNB Chain Testnet (`chainId 97`)** with test `USDC` and `tBNB`. All testnet market numbers are demonstration data and must not be cited as mainnet trading metrics.

---

## Featured 5-Minute Demo: Trade 24/7 Gold (`XAU`) Perpetuals with Claude & AI Agents

Run [`./examples/claude-24x7-gold-xau-demo`](./examples/claude-24x7-gold-xau-demo) to connect Claude Code, Claude Desktop, Cursor, or Codex to Ours MCP, query live 24/7 Pyth Gold (`XAU`) quotes even while traditional gold futures are closed on weekends, inspect isolated `OLP`/`OLV` markets, and build unsigned order calldata with **zero raw private keys**:

```bash
git clone https://github.com/oursmemeg-dev/ours-mcp.git
node ours-mcp/examples/claude-24x7-gold-xau-demo/demo-xau-24x7.mjs
```

Full 5-minute copy-paste walkthrough, ready-made `mcp.claude.json`, and Claude prompts: **[`examples/claude-24x7-gold-xau-demo/README.md`](./examples/claude-24x7-gold-xau-demo/README.md)**.

---

## Market-Maker & 2-bps OI-Balancing Arbitrage Starter Kit (TypeScript & Python)

For quantitative market makers, delta-neutral basis desks, and algorithmic LPs, [`./examples/market-maker-oi-arb-starter`](./examples/market-maker-oi-arb-starter) provides **TypeScript** and **Python** engines wired to the public OpenAPI 3.1 endpoints (`https://devapi.ours.meme/api/agent/openapi.json`):

- **2-bps OI-Balancing Scanner**: Scans all 5 Pyth feeds (`BTC`, `ETH`, `BNB`, `SOL`, `24/7 XAU`), ranks directional OI skew (`longPct`), and targets the **`0.02%` (`2 bps`)** minority-side entry + positive hourly funding carry (`0%` profit haircut) for external CEX basis hedging.
- **Zero-Lockup `OLP` / `OLV` Vault Provision**: Builds deterministic calldata for `0`-lockup liquidity deposits and withdrawals (`build_deposit_lp`).
- **Cold/Hot Key Isolation (`SubaccountRouter`)**: Treasury MPC / Safe wallets delegate bounded hot execution keys on-chain (`maxActions`, `days`, `usdcBudget`, zero withdrawal privileges) via `build_agent_authorize`.
- **Hummingbot V2 `ScriptStrategyBase` & HGP Blueprint**: Drop [`./examples/market-maker-oi-arb-starter/hummingbot/oursmeme_oi_funding_arb_v2.py`](./examples/market-maker-oi-arb-starter/hummingbot/oursmeme_oi_funding_arb_v2.py) directly into `hummingbot/scripts/` to pair Ours `2-bps` minority-side entries with external perpetual delta hedges (see [`HGP-oursmeme-perpetual-connector-spec.md`](./examples/market-maker-oi-arb-starter/hummingbot/HGP-oursmeme-perpetual-connector-spec.md)).

```bash
git clone https://github.com/oursmemeg-dev/ours-mcp.git
node --experimental-strip-types ours-mcp/examples/market-maker-oi-arb-starter/typescript/mm-oi-arb.ts
python3 ours-mcp/examples/market-maker-oi-arb-starter/python/mm_oi_arb.py
python3 ours-mcp/examples/market-maker-oi-arb-starter/hummingbot/oursmeme_oi_funding_arb_v2.py --standalone-check
```

---

## Why Local `ours-mcp` v1.1.6? (56 Tools = 48 Upstream + 8 Local 0-Gas Tools)

While remote HTTP (`https://devapi.ours.meme/api/mcp`) provides 48 read-only and unsigned calldata builder tools (and `https://devapi.ours.meme/api/baw/mcp` provides 50 tools for Binance Agentic Wallet `baw`), running **`npx -y ours-mcp`** locally enables **non-custodial 0-BNB-Gas order execution in ~250ms** without ever exposing your main wallet private key:

1. **1-Click Browser Pairing (`ours_pair_start` -> `/agent?pair=1...`)**: Generates a scoped `TradingSession` key locally (`~/.ours/session.json`, `chmod 0600`). You sign **once** in MetaMask, Rabby, or OKX Wallet on `ours.meme/agent` (platform sponsors the BNB gas).
2. **Smart-Contract Enforced Safety**: On-chain `TradingSessionRegistry` strictly forbids withdrawals, token transfers, or third-party receivers. Settled PnL returns exclusively to your own wallet or `SequencerVault`.
3. **250ms Sequenced Fills + Gasless TP/SL**:
   - `ours_open_position` / `ours_close_position`: Instant market orders via `SequencedSettlementRouter` (`0 BNB` gas) or limit/TP/SL orders via `GaslessOrders`.
   - `ours_set_tp_sl` / `ours_cancel_orders`: Manage risk orders 24/7 with `0 BNB` gas.
   - `ours_session_status` / `ours_set_guardrails`: Local per-order USDC cap, max leverage cap, UTC daily cap, market allowlist, and instant kill-switch (`paused: true`).

---

## Quick Start

### Option A: Full 0-Gas Execution Mode (Recommended for Claude Code / Cursor / Desktop / Agents)

```bash
claude mcp add oursmeme -- npx -y ours-mcp
```

Or add to `.cursor/mcp.json` / `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "oursmeme": {
      "command": "npx",
      "args": ["-y", "ours-mcp"],
      "env": {
        "OURS_MCP_URL": "https://devapi.ours.meme/api/mcp"
      }
    }
  }
}
```

Then ask your AI agent:
> *"Pair my Ours trading session with a 50 USDC per-order cap and 10x max leverage."*

### Option B: Remote Streamable HTTP (Claude Code Plugin, OpenAI Codex CLI, GitHub Copilot, Cursor)

```bash
# Claude Code Remote HTTP MCP (48 tools):
claude mcp add --transport http oursmeme https://devapi.ours.meme/api/mcp

# Binance Agentic Wallet Remote HTTP MCP (50 tools):
claude mcp add --transport http oursmeme-baw https://devapi.ours.meme/api/baw/mcp

# Claude Code Plugin Marketplace (installs remote MCP + bundled skills/oursmeme):
claude plugin marketplace add oursmemeg-dev/ours-mcp
claude plugin install oursmeme@ours-mcp

# OpenAI Codex CLI:
codex mcp add oursmeme --url https://devapi.ours.meme/api/mcp
```

For VS Code / GitHub Copilot (`.vscode/mcp.json`):

```json
{
  "servers": {
    "oursmeme": {
      "type": "http",
      "url": "https://devapi.ours.meme/api/mcp"
    }
  }
}
```

---

## Local 0-Gas Session Tools Reference

| Tool | Description |
| --- | --- |
| `ours_session_status` | Check paired wallet, `SequencerVault` USDC margin, on-chain session expiry, and active guardrails |
| `ours_pair_start` | Generate local `TradingSession` key & open 1-click browser pairing URL (`127.0.0.1` auto-callback + remote token) |
| `ours_pair_complete` | Verify loopback pairing or import `ours_pair_v1_...` token on remote SSH / cloud servers |
| `ours_set_guardrails` | Configure `paused` kill-switch, `maxMarginPerOrderUsdc`, `maxLeverage`, `dailyMarginCapUsdc`, `allowedMarkets` |
| `ours_open_position` | Execute 0-Gas market (~250ms Sequencer, `OursSettlementRouter` EIP-712) or limit / TP / SL open order (supports optional `channelId` attribution) |
| `ours_close_position` | Execute 0-Gas market (~250ms Sequencer back to Vault) or limit close order (supports optional `channelId` attribution) |
| `ours_set_tp_sl` | Place or update 0-Gas Take-Profit / Stop-Loss orders via `GaslessOrders` (supports optional `channelId` attribution) |
| `ours_cancel_orders` | Cancel pending orders with 0 BNB Gas via `GaslessOrders` |

---

## Pinned Signing Contracts (BSC Testnet, `chainId 97` — Ours v1)

To protect local `TradingSession` keys against spoofed EIP-712 domains, `lib/signing-policy.mjs` pins the official Ours v1 BSC Testnet signing contracts (`OursSettlementRouter` domain for sequenced orders):

| Contract | Address |
| --- | --- |
| `USDC` | `0x1779d6e43f77d3079f79ab02b1a54177235391d3` |
| `SequencedSettlementRouter` | `0xd4c0b5a96c0c07e007b7b4dcb852cd6df004ebd3` |
| `SequencerVault` | `0x918c8908486c57608db45a733481674ef4c3dc3e` |
| `GaslessOrders` | `0xed3b2495613893c1eb7368e403b19d7f7c5102cb` |
| `OrderVault` | `0x8d486aaa949927777f1d26d2ecbb8e24cbe27106` |
| `ExchangeRouter` | `0xed76290aab7c092d2bc654cee1fa07a49af83c9d` |
