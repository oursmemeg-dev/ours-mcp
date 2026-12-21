import { readFileSync } from 'node:fs';
import { ZERO_ADDRESS, decodeExchangeRouterSteps } from './crypto.mjs';

// Official BSC Testnet (chainId 97, Ours v1) signing contracts
const TESTNET_CONTRACTS = {
  USDC: '0x1779d6e43f77d3079f79ab02b1a54177235391d3',
  SequencedSettlementRouter: '0xd4c0b5a96c0c07e007b7b4dcb852cd6df004ebd3',
  SequencerVault: '0x918c8908486c57608db45a733481674ef4c3dc3e',
  GaslessOrders: '0xed3b2495613893c1eb7368e403b19d7f7c5102cb',
  OrderVault: '0x8d486aaa949927777f1d26d2ecbb8e24cbe27106',
  ExchangeRouter: '0xed76290aab7c092d2bc654cee1fa07a49af83c9d',
};
const MAINNET_USDC = '0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d';
export const MAINNET_CONTRACTS = {
  usdc: MAINNET_USDC,
  /* populated on mainnet deploy */
};
const ADDRESS = /^0x[\da-f]{40}$/i;
const ORDER_KEY = /^0x[\da-f]{64}$/i;
const MAX_SERVICE_FEE = 5n * 10n ** 18n;
const MAX_EXECUTION_FEE = 10n ** 16n; // 0.01 BNB per order
const MAX_REASONABLE_PERP_PRICE = 10n ** 36n; // USD <= 1e12 at 30 - decimals (decimals >= 6)

export { TESTNET_CONTRACTS, MAINNET_USDC };

const MAINNET_KEY_ALIASES = {
  USDC: ['USDC', 'usdc'],
  SequencedSettlementRouter: ['SequencedSettlementRouter', 'sequencerRouter', 'sequencedSettlementRouter'],
  SequencerVault: ['SequencerVault', 'sequencerVault'],
  GaslessOrders: ['GaslessOrders', 'gaslessOrders'],
  OrderVault: ['OrderVault', 'orderVault'],
  ExchangeRouter: ['ExchangeRouter', 'exchangeRouter'],
};

function resolveMainnetContracts(raw = MAINNET_CONTRACTS) {
  if (!raw || typeof raw !== 'object') return null;
  const contracts = {};
  for (const [canonicalKey, aliases] of Object.entries(MAINNET_KEY_ALIASES)) {
    let found = '';
    for (const alias of aliases) {
      if (typeof raw[alias] === 'string' && raw[alias].trim()) {
        found = raw[alias].trim().toLowerCase();
        break;
      }
    }
    if (!ADDRESS.test(found) || found === ZERO_ADDRESS) {
      return null;
    }
    contracts[canonicalKey] = found;
  }
  if (contracts.USDC !== MAINNET_USDC) {
    throw new Error('Deployment USDC does not match official chain USDC.');
  }
  return contracts;
}

export function signingDeployment(state, env = {}) {
  const chainId = Number(state.chainId);
  if (chainId !== 97 && chainId !== 56) {
    throw new Error('Trading requires a paired BSC chain ID (56 or 97). Re-pair your session.');
  }
  if (!env?.DEPLOYMENTS_JSON) {
    if (chainId === 97) {
      return { chainId, contracts: TESTNET_CONTRACTS };
    }
    const mainnetContracts = resolveMainnetContracts(MAINNET_CONTRACTS);
    if (mainnetContracts) {
      return { chainId, contracts: mainnetContracts };
    }
    throw new Error(
      'BSC mainnet signing requires MAINNET_CONTRACTS to be populated or a trusted local DEPLOYMENTS_JSON file.',
    );
  }
  const manifest = JSON.parse(readFileSync(env.DEPLOYMENTS_JSON, 'utf8'));
  if (Number(manifest.chainId) !== chainId) {
    throw new Error('Local deployment chain ID does not match the paired session.');
  }
  const contracts = {};
  for (const key of Object.keys(TESTNET_CONTRACTS)) {
    const address = String(manifest.contracts?.[key] || '').toLowerCase();
    if (!ADDRESS.test(address) || address === ZERO_ADDRESS) {
      throw new Error(`Missing trusted deployment contract: ${key}`);
    }
    contracts[key] = address;
  }
  const expectedOfficialUsdc = chainId === 56 ? MAINNET_USDC : TESTNET_CONTRACTS.USDC;
  if (contracts.USDC !== expectedOfficialUsdc) {
    throw new Error('Deployment USDC does not match official chain USDC.');
  }
  return { chainId, contracts };
}

export function checkChain(value, chainId) {
  if (value !== undefined && Number(value) !== chainId) {
    throw new Error('Response chain ID does not match the paired session.');
  }
}

export function checkAddress(value, expected, label) {
  if (!ADDRESS.test(String(value || '')) || String(value).toLowerCase() !== expected.toLowerCase()) {
    throw new Error(`${label} does not match the trusted deployment or order account.`);
  }
  return expected;
}

export function readFee(value, limit = MAX_SERVICE_FEE) {
  const raw = String(value ?? '');
  if (!/^\d+$/.test(raw) || BigInt(raw) > limit) throw new Error('Fee exceeds local signing limits or is invalid.');
  return BigInt(raw);
}

export function validateRelayQuote(quote, deployment) {
  checkChain(quote.chainId, deployment.chainId);
  checkAddress(quote.gaslessOrders, deployment.contracts.GaslessOrders, 'GaslessOrders');
}

export function readRelayFees(quote) {
  return {
    serviceFeePerOrder: readFee(quote.serviceFeePerOrder),
    incExecFee: readFee(quote.executionFee?.increase, MAX_EXECUTION_FEE),
    decExecFee: readFee(quote.executionFee?.decrease, MAX_EXECUTION_FEE),
  };
}

export function validateOrderKeys(keys) {
  if (!Array.isArray(keys) || !keys.length || keys.some((key) => !ORDER_KEY.test(key)) ||
      new Set(keys.map((key) => key.toLowerCase())).size !== keys.length) {
    throw new Error('Expected distinct valid order keys.');
  }
}

function resolvePerpDecimalsForUsd(rawPrice, targetUsd, pinnedDecimals) {
  if (typeof rawPrice !== 'bigint' || rawPrice <= 0n || rawPrice > MAX_REASONABLE_PERP_PRICE) return null;
  if (!Number.isFinite(targetUsd) || targetUsd <= 0) return null;
  const candidates =
    Number.isInteger(pinnedDecimals) && pinnedDecimals >= 0 && pinnedDecimals <= 24
      ? [pinnedDecimals]
      : Array.from({ length: 25 }, (_, i) => i);
  for (const d of candidates) {
    const impliedUsd = Number(rawPrice) / 10 ** (30 - d);
    if (Math.abs(impliedUsd - targetUsd) / targetUsd <= 0.003) return d;
  }
  return null;
}

function validateOrderPrices(action, createOrders, args, guard, built) {
  const guardSlip = Number(guard?.maxSlippagePct) > 0 ? Number(guard.maxSlippagePct) : 2;
  const reqSlip =
    args.slippagePct !== undefined && args.slippagePct !== null ? Number(args.slippagePct) : guardSlip;
  if (!Number.isFinite(reqSlip) || reqSlip <= 0 || reqSlip > guardSlip * (1 + 1e-9)) {
    throw new Error('Requested slippage exceeds local maxSlippagePct guardrail.');
  }
  const effectiveSlipPct = Math.min(guardSlip, reqSlip);
  const slipBps = BigInt(Math.round(effectiveSlipPct * 100)) + 25n;

  let pinnedDec =
    Number.isInteger(built?.indexDecimals) && built.indexDecimals >= 0 && built.indexDecimals <= 24
      ? built.indexDecimals
      : null;
  const refUsd = Number(args.referencePrice ?? built?.estimatedPrice);
  const builtAcceptableUsd = Number(built?.acceptablePrice);

  for (const order of createOrders) {
    const { orderType, isLong } = order;
    const { acceptablePrice, triggerPrice, sizeDeltaUsd } = order.numbers;
    if (acceptablePrice < 0n || acceptablePrice > MAX_REASONABLE_PERP_PRICE) {
      throw new Error('Order acceptablePrice is out of safe bounds.');
    }
    if (triggerPrice < 0n || triggerPrice > MAX_REASONABLE_PERP_PRICE) {
      throw new Error('Order triggerPrice is out of safe bounds.');
    }

    if (orderType === 2 || orderType === 4) {
      if (triggerPrice !== 0n) {
        throw new Error('Market order must have triggerPrice == 0.');
      }
      if (sizeDeltaUsd > 0n && acceptablePrice <= 0n) {
        throw new Error('Market order must specify a positive acceptablePrice.');
      }
      if (sizeDeltaUsd > 0n && Number.isFinite(refUsd) && refUsd > 0) {
        const candidates =
          pinnedDec !== null ? [pinnedDec] : Array.from({ length: 25 }, (_, i) => i);
        let matchedDec = null;
        let impliedUsd = 0;
        for (const d of candidates) {
          const candUsd = Number(acceptablePrice) / 10 ** (30 - d);
          if (candUsd >= refUsd * 0.5 && candUsd <= refUsd * 1.5) {
            matchedDec = d;
            impliedUsd = candUsd;
            break;
          }
        }
        if (matchedDec === null) {
          throw new Error('Order acceptablePrice deviates excessively from reference price.');
        }
        if (pinnedDec === null) pinnedDec = matchedDec;
        const isBuy = (orderType === 2 && isLong) || (orderType === 4 && !isLong);
        if (isBuy) {
          if (impliedUsd > refUsd * (1 + effectiveSlipPct / 100 + 0.0025) || impliedUsd < refUsd * 0.8) {
            throw new Error('Order acceptablePrice exceeds local maxSlippagePct ceiling.');
          }
        } else if (impliedUsd < refUsd * (1 - effectiveSlipPct / 100 - 0.0025) || impliedUsd > refUsd * 1.2) {
          throw new Error('Order acceptablePrice exceeds local maxSlippagePct floor.');
        }
      }
      if (sizeDeltaUsd > 0n && Number.isFinite(builtAcceptableUsd) && builtAcceptableUsd > 0) {
        const d = resolvePerpDecimalsForUsd(acceptablePrice, builtAcceptableUsd, pinnedDec);
        if (d === null) {
          throw new Error('Calldata acceptablePrice does not match built acceptablePrice.');
        }
        if (pinnedDec === null) pinnedDec = d;
      }
    } else if (orderType === 3) {
      const limitUsd = Number(args.limitPrice);
      if (!Number.isFinite(limitUsd) || limitUsd <= 0 || triggerPrice <= 0n || acceptablePrice <= 0n) {
        throw new Error('Invalid limit order triggerPrice or acceptablePrice.');
      }
      const d = resolvePerpDecimalsForUsd(triggerPrice, limitUsd, pinnedDec);
      if (d === null) {
        throw new Error('Built limit triggerPrice does not match requested limitPrice.');
      }
      if (pinnedDec === null) pinnedDec = d;
      if (isLong) {
        if (acceptablePrice * 10000n > triggerPrice * (10000n + slipBps) || acceptablePrice * 10000n < triggerPrice * 8000n) {
          throw new Error('Limit buy acceptablePrice exceeds local maxSlippagePct.');
        }
      } else if (acceptablePrice * 10000n < triggerPrice * (10000n - slipBps) || acceptablePrice * 10000n > triggerPrice * 12000n) {
        throw new Error('Limit sell acceptablePrice exceeds local maxSlippagePct.');
      }
    } else if (orderType === 5 || orderType === 6) {
      const targetTriggerUsd = Number(orderType === 5 ? args.takeProfit : args.stopLoss);
      if (!Number.isFinite(targetTriggerUsd) || targetTriggerUsd <= 0 || triggerPrice <= 0n || acceptablePrice <= 0n) {
        throw new Error('Invalid TP/SL triggerPrice or acceptablePrice.');
      }
      const d = resolvePerpDecimalsForUsd(triggerPrice, targetTriggerUsd, pinnedDec);
      if (d === null) {
        throw new Error('Built TP/SL triggerPrice does not match requested takeProfit/stopLoss.');
      }
      if (pinnedDec === null) pinnedDec = d;
      const exitSlipPct = orderType === 6 ? Math.max(effectiveSlipPct, 1) : effectiveSlipPct;
      const exitSlipBps = BigInt(Math.round(exitSlipPct * 100)) + 25n;
      if (isLong) {
        if (acceptablePrice * 10000n < triggerPrice * (10000n - exitSlipBps) || acceptablePrice * 10000n > triggerPrice * 10050n) {
          throw new Error('TP/SL acceptablePrice exceeds local maxSlippagePct.');
        }
      } else if (acceptablePrice * 10000n > triggerPrice * (10000n + exitSlipBps) || acceptablePrice * 10000n < triggerPrice * 9950n) {
        throw new Error('TP/SL acceptablePrice exceeds local maxSlippagePct.');
      }
    }
  }
}

export function validateBuiltOrders(action, built, args, state, guard, deployment) {
  const { steps } = built;
  if (!Array.isArray(steps) || !steps.length) throw new Error('Missing order steps.');
  const { chainId, contracts } = deployment;
  for (const step of steps) {
    checkChain(step.chainId, chainId);
    // Wallet approval steps are not part of the order and the session never signs them.
    if (String(step.data).slice(0, 10).toLowerCase() !== '0x095ea7b3') {
      checkAddress(step.to, contracts.ExchangeRouter, 'Order step router');
    }
    if (step.from !== undefined) checkAddress(step.from, state.account, 'Order step sender');
  }
  const decoded = decodeExchangeRouterSteps(steps);
  const { sendTokensCalls, createOrders, cancelKeys } = decoded;
  const open = action === 'open';
  const close = action === 'close';
  if (args.side !== 'long' && args.side !== 'short') throw new Error('Invalid requested order side.');
  const expectedTypes = [];
  if (open) expectedTypes.push(args.limitPrice == null ? 2 : 3);
  if (close) expectedTypes.push(4);
  if (!close && args.takeProfit != null) expectedTypes.push(5);
  if (!close && args.stopLoss != null) expectedTypes.push(6);
  if (!expectedTypes.length || createOrders.length !== expectedTypes.length ||
      createOrders.some((order, index) => order.orderType !== expectedTypes[index])) {
    throw new Error('Built order types or count do not match the requested action.');
  }
  if (cancelKeys.length) {
    if (action !== 'tp_sl') throw new Error('Order build contains unexpected cancellations.');
    validateOrderKeys(cancelKeys);
  }

  const market = createOrders[0].addresses.market;
  if (!ADDRESS.test(market) || market.toLowerCase() === ZERO_ADDRESS) throw new Error('Invalid order market.');
  const requestedMarket = String(args.market || '').trim();
  if (!requestedMarket) throw new Error('Missing requested market.');
  if (ADDRESS.test(requestedMarket)) {
    checkAddress(market, requestedMarket, 'Requested market');
  } else {
    const normalized = requestedMarket.replace(/^\$+/, '').toLowerCase();
    if (built.market?.market) {
      checkAddress(market, built.market.market, 'Resolved market');
      const aliases = [built.market.slug, built.market.symbol, built.market.sym, built.market.under];
      if (!aliases.some((value) => typeof value === 'string' && value.toLowerCase() === normalized)) {
        throw new Error('Resolved market does not match the requested market.');
      }
    } else {
      const summaryMarket =
        typeof built.summary === 'object' && built.summary !== null
          ? String(built.summary.market || '').toLowerCase()
          : typeof built.summary === 'string'
            ? built.summary.toLowerCase()
            : '';
      if (!summaryMarket.includes(normalized)) {
        throw new Error('Built order response missing verifiable market binding for non-address market.');
      }
    }
  }
  if (built.market?.market) {
    checkAddress(market, built.market.market, 'Resolved market');
  }
  for (const order of createOrders) {
    checkAddress(order.addresses.market, market, 'Order market');
    checkAddress(order.addresses.initialCollateralToken, contracts.USDC, 'Collateral token');
    checkAddress(order.addresses.receiver, state.account, 'Order receiver');
    checkAddress(order.addresses.cancellationReceiver, state.account, 'Cancellation receiver');
    if (order.isLong !== (args.side === 'long') || order.numbers.sizeDeltaUsd <= 0n) {
      throw new Error('Order side or size does not match the request.');
    }
    if ((order.orderType === 5 || order.orderType === 6) &&
        (order.numbers.initialCollateralDeltaAmount !== 0n || order.numbers.triggerPrice <= 0n)) {
      throw new Error('Invalid TP/SL order terms.');
    }
  }
  validateOrderPrices(action, createOrders, args, guard, built);

  if (!open) {
    if (sendTokensCalls.length) throw new Error('Exit orders cannot transfer in collateral.');
    if (close && args.sizeUsd !== undefined &&
        Number(createOrders[0].numbers.sizeDeltaUsd) / 1e30 > Number(args.sizeUsd) * (1 + 1e-12)) {
      throw new Error('Built close size exceeds the requested size.');
    }
    return { ...decoded, collateralRaw: 0n };
  }

  for (const transfer of sendTokensCalls) {
    checkAddress(transfer.token, contracts.USDC, 'Margin transfer token');
    checkAddress(transfer.receiver, contracts.OrderVault, 'Margin transfer destination');
  }
  const collateralRaw = sendTokensCalls.reduce((sum, transfer) => sum + transfer.amount, 0n);
  const requested = Number(args.collateralUsdc ?? args.collateral);
  const actual = Number(collateralRaw) / 1e18;
  const orderCollateral = createOrders[0].numbers.initialCollateralDeltaAmount;
  if (collateralRaw <= 0n || (orderCollateral !== 0n && orderCollateral !== collateralRaw) ||
      Math.abs(actual - requested) > requested * 1e-12 || actual > guard.maxMarginPerOrderUsdc * (1 + 1e-12)) {
    throw new Error('Built collateral does not match the requested margin or local limit.');
  }
  const leverage = Number(createOrders[0].numbers.sizeDeltaUsd) / 1e30 / actual;
  if (!Number.isFinite(leverage) || leverage > guard.maxLeverage * (1 + 1e-12) ||
      Math.abs(leverage - Number(args.leverage)) > Number(args.leverage) * 1e-12) {
    throw new Error('Built leverage does not match the request or local limit.');
  }
  return { ...decoded, collateralRaw };
}
