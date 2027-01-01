# OURS MCP Server (`ours-mcp` v1.1)

[![muranwirebaugh-cmyk/ours-mcp MCP server](https://glama.ai/mcp/servers/muranwirebaugh-cmyk/ours-mcp/badges/score.svg)](https://glama.ai/mcp/servers/muranwirebaugh-cmyk/ours-mcp)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![ARD 1.0](https://img.shields.io/badge/ARD_1.0-100%2F100-brightgreen)](https://ours.meme/.well-known/ai-catalog.json)

Official **Model Context Protocol (MCP)** server, **0-Gas TradingSession executor**, and zero-dependency stdio bridge for **[OURS (`ours.meme`)](https://ours.meme/en)** — an AI-native perpetual DEX on **BNB Smart Chain (BSC)** supporting both **USDC-margined** (with shared MLV/GLV pools) and **isolated Meme token-margined** markets, featuring `0%` open / losing-close / stop-loss fees, pure **Pyth Network** `BTC / ETH / 24x7 Gold (XAU)` bid/ask execution, and **~250ms sequenced fills**.

- **English Portal**: [https://ours.meme/en](https://ours.meme/en) | **简体中文**: [https://ours.meme](https://ours.meme) | **日本語**: [https://ours.meme/ja](https://ours.meme/ja) | **한국어**: [https://ours.meme/ko](https://ours.meme/ko)
- **1-Click AI Session Pairing & Kill-Switch**: [https://ours.meme/agent](https://ours.meme/agent)
- **56-Tool Agent & MCP Specification**: [https://ours.meme/agent.md](https://ours.meme/agent.md)
- **TradingView PineScript v5 Indicators**: [oursmemeg-dev/ours-tradingview-indicators](https://github.com/oursmemeg-dev/ours-tradingview-indicators) (24/7 XAUUSD weekend gap tracker & 50x perp breakeven HUD)
- **Bundled Agent Skill (`SKILL.md`)**: [`./skills/oursmeme/SKILL.md`](./skills/oursmeme/SKILL.md)

---

## Protocol Highlights

- **Genesis Top-10 Market Creator Incentive (50% Month-1 Revenue in Real USDC)**: Top 10 Mainnet Markets share **50% of Platform Month-1 Revenue in real USDC**! Launch your own independent perp market via [ours.meme/create](https://ours.meme/create), [ours.meme/create/import](https://ours.meme/create/import), or MCP `create_market` tools.
- **Live T+1 Anti-Wash Loss Mining (`LossMining.sol`)**: `100%` liquidation weight, `24h` linear hold weight against wash-farming, and `T+1` transferable LP-locked tokens earning **7-day `1.2x` compounding Coin-Days USDC dividends** ([Loss Mining Guide](https://ours.meme/learn/loss-mining)).
- **0% Profit Haircut + 0.02% / 0.035% OI-Balancing Fees + 24/7 XAU Gold 50x**: Creator-selectable OI-balancing fees (`0.02%` skew-improving / `0.035%` standard, or `2.5 bps` spread-only), `0%` profit haircut, and `5` live Pyth feeds (`BTC`, `ETH`, `BNB`, `SOL`, `24/7 XAU` Gold up to `50x` leverage) on **BNB Smart Chain Mainnet (`chainId 56`)**.
- **Community & Updates**: [https://ours.meme/learn/loss-mining](https://ours.meme/learn/loss-mining) · [https://x.com/OursPerp](https://x.com/OursPerp)

---

## Network Status

| Environment | Chain ID | Web App | API / MCP | Notes |
|---|---|---|---|---|
| **BNB Smart Chain Mainnet** | `56` | https://ours.meme | https://api.ours.meme | **Live** — Ours v1, 5 Pyth perpetual markets (`BTC`, `ETH`, `BNB`, `SOL`, `24/7 XAU Gold`), `OLP` & `OLV`, `0.02%` / `0.035%` balanced fee |
| **BNB Smart Chain Testnet** | `97` | https://test.ours.meme | https://devapi.ours.meme | Free `10,000,000 Test USDC` zero-risk sandbox |

- **DefiLlama Mainnet Adapters (Merged):** [TVL Adapter (`DefiLlama-Adapters`)](https://github.com/DefiLlama/DefiLlama-Adapters/blob/main/projects/ours/index.js) · [Volume & Fees Adapter (`dimension-adapters`)](https://github.com/DefiLlama/dimension-adapters/blob/master/fees/ours.ts)

## Why Local `ours-mcp` v1.1? (56 Tools = 48 Upstream + 8 Local 0-Gas Tools)

While remote HTTP (`https://devapi.ours.meme/api/mcp`) provides 48 read-only & unsigned calldata builder tools, running **`npx -y ours-mcp`** locally unlocks **non-custodial 0-BNB-Gas order execution in ~250ms** without ever exposing your main wallet private key:

1. **1-Click Browser Pairing (`ours_pair_start` -> `/agent?pair=1...`)**: Generates a scoped `TradingSession` key locally (`~/.ours/session.json`, `chmod 0600`). You sign **once** in MetaMask / Rabby / OKX on `ours.meme/agent` (platform sponsors the BNB gas).
2. **Smart-Contract Enforced Safety**: On-chain `TradingSessionRegistry` strictly forbids withdrawals, token transfers, or third-party receivers — PnL can only settle back to your own wallet or `SequencerVault`.
3. **250ms Sequenced Fills + Gasless TP/SL**:
   - `ours_open_position` / `ours_close_position`: Instant market orders via `SequencedSettlementRouter` (`0 BNB` gas) or limit/TP/SL orders via `GaslessOrders`.
   - `ours_set_tp_sl` / `ours_cancel_orders`: Manage risk orders 24/7 with `0 BNB` gas.
   - `ours_session_status` / `ours_set_guardrails`: Local per-order USDC cap, max leverage cap, UTC daily cap, market allowlist, and instant kill-switch (`paused: true`).

Trading signatures are tied to the paired chain and locally trusted contracts. BSC testnet ships with the v19 deployment. For BSC mainnet, set `DEPLOYMENTS_JSON` in the local MCP process to a trusted deployment file with `chainId: 56` and the `USDC`, `ExchangeRouter`, `OrderVault`, `SequencedSettlementRouter`, `SequencerVault`, and `GaslessOrders` contract addresses. Pairing links accept only official OURS HTTPS origins.

---

## Quick Start

### Option A — Full 0-Gas Execution Mode (Recommended for Claude Code / Cursor / Desktop / Agents)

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

Then simply tell your AI agent:
> *"Pair my OURS trading session with a 50 USDC per-order cap and 10x max leverage."*

### Option B — Remote Streamable HTTP (Read-Only + Unsigned Calldata Builders)

```bash
claude mcp add --transport http oursmeme https://devapi.ours.meme/api/mcp
```

### Run Tests from Source

```bash
git clone https://github.com/oursmemeg-dev/ours-mcp.git
cd ours-mcp
npm test
```

---

## BNB Smart Chain Mainnet (`chainId 56`) — Live `XFID` OI Imbalance (`0.02%` Fee) & Funding Rate Scanner

Quant developers and AI Trading Agents can scan live BSC mainnet (`chainId 56`) isolated `OLP` pools and shared `OLV` vaults (`BTC`, `ETH`, `BNB`, `SOL`, `24/7 XAU`) with **zero private keys** using a single unauthenticated command:

```bash
curl -s https://api.ours.meme/api/v1/markets | node -e "
const d = JSON.parse(require('fs').readFileSync(0, 'utf8'));
const rows = (d.data || d.markets || d).filter(m => Number(m.chainId) === 56 || !m.chainId);
console.table(rows.map(m => ({
  market: m.symbol || m.name,
  address: m.marketAddress || m.address,
  longPct: m.longPct,
  fundingHourly: m.fundingHourly,
  oiBalanceFee: '0.02% (vs 0.035% standard)'
})));
"
```

Or ask your MCP-connected AI agent (using the 48 keyless read-only & unsigned-calldata tools):
> *"Scan all BSC mainnet (`chainId 56`) `XFID` markets (`BTC`, `ETH`, `BNB`, `SOL`, `24/7 XAU`) for `longPct` skew, `fundingHourly` rate, and `0.02%` OI-balancing fee windows."*

*Note: Read-only market-structure scanning with zero private key exposure. Not financial advice.*

---

## Local 0-Gas Session Tools Reference

| Tool | Description |
| --- | --- |
| `ours_session_status` | Check paired wallet, `SequencerVault` USDC margin, on-chain session expiry, and active guardrails |
| `ours_pair_start` | Generate local `TradingSession` key & open 1-click browser pairing URL (`127.0.0.1` auto-callback + remote token) |
| `ours_pair_complete` | Verify loopback pairing or import `ours_pair_v1_...` token on remote SSH / cloud servers |
| `ours_set_guardrails` | Configure `paused` kill-switch, `maxMarginPerOrderUsdc`, `maxLeverage`, `dailyMarginCapUsdc`, `allowedMarkets` |
| `ours_open_position` | Execute 0-Gas market (~250ms Sequencer) or limit / TP / SL open order |
| `ours_close_position` | Execute 0-Gas market (~250ms Sequencer back to Vault) or limit close order |
| `ours_set_tp_sl` | Place or update 0-Gas Take-Profit / Stop-Loss orders via `GaslessOrders` |
| `ours_cancel_orders` | Cancel pending orders with 0 BNB Gas via `GaslessOrders` |

## Examples

- [`examples/holiday-gold-xau-and-meme-scanner.mjs`](examples/holiday-gold-xau-and-meme-scanner.mjs) — Zero-dependency Node.js scanner querying `https://api.ours.meme/api/mcp` for 24/7 XAU Gold & BTC 50x Pyth perpetual funding skew and BEP-20 market creation parameters.
- [`examples/loss-mining-and-dividend-calculator.mjs`](examples/loss-mining-and-dividend-calculator.mjs) — Zero-dependency CLI calculator (`node examples/loss-mining-and-dividend-calculator.mjs --loss 1000 --hold-hours 12 --days 28`) querying live 50x Pyth markets and computing exact `LossMining.sol` anti-wash weights and `CoinDaysDividend.sol` real USDC multipliers ([Loss Mining Docs](https://ours.meme/learn/loss-mining)).
## Technical Deep-Dives & Calculators

- [How T+1 Anti-Wash Loss Mining Works on BNB Smart Chain (LossMining.sol vs Synthetic Loss Farming)](https://gist.github.com/oursmemeg-dev/29406f8d42294a4fb6a448bc1361e003)
- [Trading 24/7 On-Chain Gold (XAU-USD) 50x Perpetuals During Weekend & Holiday COMEX Closures on BNB Smart Chain](https://gist.github.com/oursmemeg-dev/f3e2372c12e116823f1645484f39180e)
- [Connect Claude Code & Cursor to BNB Chain 50x Perpetuals & Loss-Mining Estimator via MCP (npx -y ours-mcp)](https://gist.github.com/oursmemeg-dev/e5d2a665f779d0f2da78fb41ab4e7eb6)
- Interactive Loss-Mining & Dividend Calculator: [https://ours.meme/learn/loss-mining#calculator](https://ours.meme/learn/loss-mining#calculator)
