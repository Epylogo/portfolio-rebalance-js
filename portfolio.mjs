export class Stock {
  #priceCents;

  constructor(symbol, shares, priceCents) {
    if (typeof symbol !== 'string' || !symbol.trim()) {
      throw new TypeError('A stock needs a symbol');
    }
    if (!Number.isFinite(shares) || shares < 0) {
      throw new RangeError('Shares must be finite and nonnegative');
    }
    this.symbol = symbol;
    this.shares = shares;
    this.setCurrentPrice(priceCents);
    // Keep the holding fixed. The private quote can still change.
    Object.freeze(this);
  }

  setCurrentPrice(priceCents) {
    if (!Number.isSafeInteger(priceCents) || priceCents <= 0) {
      throw new RangeError('Price must be a positive integer in cents');
    }
    this.#priceCents = priceCents;
  }

  get priceCents() {
    return this.#priceCents;
  }
}

export class Portfolio {
  #stocks = new Map();
  #weights = new Map();

  constructor(stocks, allocation) {
    for (const stock of stocks) {
      if (!(stock instanceof Stock)) throw new TypeError('Expected a Stock');
      if (this.#stocks.has(stock.symbol)) throw new Error('Duplicate stock: ' + stock.symbol);
      this.#stocks.set(stock.symbol, stock);
    }

    // 1 basis point = 0.01%. Integer weights make the 100% check exact.
    let sum = 0;
    for (const [symbol, percent] of Object.entries(allocation)) {
      if (!this.#stocks.has(symbol)) throw new Error('Missing stock: ' + symbol);
      const weight = Math.round(percent * 100);
      if (weight / 100 !== percent || weight < 0 || weight > 10_000) {
        throw new RangeError('Expected a percentage from 0 to 100 with up to two decimals');
      }
      this.#weights.set(symbol, weight);
      sum += weight;
    }
    if (sum !== 10_000) throw new RangeError('Allocation must total 100%');
  }

  rebalance() {
    const positions = [];
    let totalCents = 0;
    for (const stock of this.#stocks.values()) {
      const value = stock.shares * stock.priceCents;
      // Account for floating-point noise at half cents, e.g. 0.29 * 50.
      const valueCents = Math.round(value + value * Number.EPSILON);
      totalCents += valueCents;
      positions.push({ stock, valueCents });
    }
    if (!Number.isSafeInteger(totalCents * 10_000)) {
      throw new RangeError('Portfolio too large for safe integer arithmetic');
    }

    // Round down first. Rounding each target independently could create or lose cash.
    let remaining = totalCents;
    for (const position of positions) {
      const weight = this.#weights.get(position.stock.symbol) ?? 0;
      const numerator = totalCents * weight;
      position.targetCents = Math.floor(numerator / 10_000);
      position.remainder = numerator % 10_000;
      remaining -= position.targetCents;
    }

    // Award spare cents to the largest remainders. Input order breaks ties.
    const ranked = [...positions].sort((a, b) => b.remainder - a.remainder);
    for (let i = 0; i < remaining; i++) ranked[i].targetCents++;

    const trades = [];
    for (const { stock, valueCents, targetCents } of positions) {
      const delta = targetCents - valueCents;
      if (delta === 0) continue;
      const amountCents = Math.abs(delta);
      trades.push({
        symbol: stock.symbol,
        action: delta > 0 ? 'BUY' : 'SELL',
        amountCents,
        // On a full exit, use the actual holding to avoid overselling after rounding.
        shares: targetCents === 0 ? stock.shares : amountCents / stock.priceCents,
      });
    }
    return trades;
  }
}
