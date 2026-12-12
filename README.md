# Portfolio rebalance

`Portfolio.rebalance()` returns the trades needed to reach a target allocation at the latest quoted prices. It leaves the holdings unchanged. An empty array means no trades are needed at cent precision.

## Run the tests

From this folder, run `node --test`. The project uses only Node.js built-ins and was tested with Node.js 22.14.0.

## Example

Save the following as `example.mjs` next to `portfolio.mjs` and run `node example.mjs`.

```js
import { Stock, Portfolio } from './portfolio.mjs';

const meta = new Stock('META', 7, 10_000);    // 7 shares at $100
const aapl = new Stock('AAPL', 1.5, 20_000); // 1.5 shares at $200
const portfolio = new Portfolio([meta, aapl], { META: 40, AAPL: 60 });

console.log(portfolio.rebalance());
// [
//   { symbol: 'META', action: 'SELL', amountCents: 30000, shares: 3 },
//   { symbol: 'AAPL', action: 'BUY', amountCents: 30000, shares: 1.5 }
// ]

meta.setCurrentPrice(12_000); // Future plans use the updated quote.
```

The portfolio is worth $1,000. META accounts for $700 and AAPL for $300. The targets are $400 and $600, so selling $300 of META funds the $300 purchase of AAPL.

## How the calculation works

1. Multiply each holding by its price and round each position to the nearest cent. Sum those values to get the portfolio total.
2. Multiply the total by each target weight. Round down to whole cents, then give any leftover cents to the largest fractional remainders. Ties follow the order of stocks in the constructor. This keeps the target values equal in total to the original portfolio.
3. Subtract each current value from its target. A positive difference means buy, a negative difference means sell, and zero means skip. Trades follow the input order. Each amount is positive and the action indicates the direction.

## Assumptions and limits

- The portfolio is fully invested in a single currency. The calculation ignores fees, taxes, cash deposits and price changes during execution.
- Prices are positive integer cents. Share counts are finite, nonnegative numbers and can be fractional. Each stock has a fixed symbol and share count. Use `setCurrentPrice(priceCents)` to update its quote.
- Symbols are unique and case-sensitive. Include a stock with zero shares and a price to buy a new symbol. A holding omitted from the allocation has a target of zero.
- Percentages have up to two decimal places and must total 100%. Weights use integer basis points internally, so 40% is 4,000 of 10,000. The method rejects totals whose multiplication by 10,000 would exceed JavaScript's safe integer range.
- Monetary amounts are authoritative in cents. Fractional shares use JavaScript numbers, so quantities can be approximate. The initial valuation uses a small floating-point tolerance at half cents. A holding worth less than half a cent can round to zero. When a sale closes a position, the plan uses the actual share count to avoid selling more than the investor owns.

## AI disclosure

Codex generated the [implementation](./portfolio.mjs) and [tests](./portfolio.test.mjs). The [technical conversation](./AI-CONVERSATION.md) is included.
