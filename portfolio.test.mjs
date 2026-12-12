import test from 'node:test';
import assert from 'node:assert/strict';
import { Portfolio, Stock } from './portfolio.mjs';

test('moves a $1,000 portfolio from 70/30 to 40/60 without changing the holdings', () => {
  const meta = new Stock('META', 7, 10_000);
  const aapl = new Stock('AAPL', 1.5, 20_000);
  const portfolio = new Portfolio([meta, aapl], { META: 40, AAPL: 60 });
  const plan = [
    { symbol: 'META', action: 'SELL', amountCents: 30_000, shares: 3 },
    { symbol: 'AAPL', action: 'BUY', amountCents: 30_000, shares: 1.5 },
  ];
  assert.deepEqual(portfolio.rebalance(), plan);
  assert.deepEqual(portfolio.rebalance(), plan);
  assert.equal(meta.shares, 7);
  assert.equal(aapl.shares, 1.5);
});

test('reads the latest price each time and skips balanced positions', () => {
  const a = new Stock('A', 1, 100);
  const portfolio = new Portfolio([a, new Stock('B', 1, 100)], { A: 50, B: 50 });
  assert.deepEqual(portfolio.rebalance(), []);
  a.setCurrentPrice(300);
  assert.deepEqual(portfolio.rebalance(), [
    { symbol: 'A', action: 'SELL', amountCents: 100, shares: 1 / 3 },
    { symbol: 'B', action: 'BUY', amountCents: 100, shares: 1 },
  ]);
});

test('sells an omitted stock in full and buys a new holding', () => {
  const stocks = [new Stock('OLD', 0.29, 50), new Stock('NEW', 0, 200)];
  assert.deepEqual(new Portfolio(stocks, { NEW: 100 }).rebalance(), [
    { symbol: 'OLD', action: 'SELL', amountCents: 15, shares: 0.29 },
    { symbol: 'NEW', action: 'BUY', amountCents: 15, shares: 0.075 },
  ]);
});

test('gives the last cent to the largest remainder, then uses stock order for ties', () => {
  const stocks = [new Stock('A', 1, 1), new Stock('B', 0, 1), new Stock('C', 0, 1)];
  const thirds = new Portfolio(stocks, { A: 33.33, B: 33.33, C: 33.34 });
  assert.deepEqual(thirds.rebalance(), [
    { symbol: 'A', action: 'SELL', amountCents: 1, shares: 1 },
    { symbol: 'C', action: 'BUY', amountCents: 1, shares: 1 },
  ]);
  assert.deepEqual(new Portfolio(stocks, { B: 50, A: 50 }).rebalance(), []);
});

test('returns no trades when the portfolio has no invested capital', () => {
  assert.deepEqual(new Portfolio([new Stock('A', 0, 150)], { A: 100 }).rebalance(), []);
});

test('purchases and sales match to the cent across different portfolio values', () => {
  const a = new Stock('A', 1, 1);
  const stocks = [a, new Stock('B', 0, 200), new Stock('C', 0, 120)];
  const portfolio = new Portfolio(stocks, { A: 12.5, B: 37.5, C: 50 });
  for (let cents = 1; cents <= 100; cents++) {
    a.setCurrentPrice(cents);
    let cash = 0;
    for (const trade of portfolio.rebalance()) {
      assert.ok(Number.isInteger(trade.amountCents) && trade.amountCents > 0);
      cash += trade.action === 'SELL' ? trade.amountCents : -trade.amountCents;
    }
    assert.equal(cash, 0);
  }
});

test('rejects duplicate symbols, unknown targets and invalid weights', () => {
  const a = new Stock('A', 1, 100);
  const b = new Stock('B', 1, 200);
  assert.throws(() => new Portfolio([a, a], { A: 100 }), /Duplicate stock/);
  assert.throws(() => new Portfolio([a], { B: 100 }), /Missing stock/);
  assert.throws(() => new Portfolio([a], { A: 99 }), /total 100%/);
  assert.throws(() => new Portfolio([a, b], { A: -1, B: 101 }), /percentage/);
  assert.throws(() => new Portfolio([a, b], { A: 33.333, B: 66.667 }), /percentage/);
});

test('rejects invalid stock data and unsafe portfolio totals', () => {
  assert.throws(() => new Stock('', 5, 10), /symbol/);
  assert.throws(() => new Stock('A', -1, 10), /Shares/);
  assert.throws(() => new Stock('A', 5, 0), /Price/);
  assert.throws(() => new Stock('A', 1, 10.5), /Price/);
  const a = new Stock('A', 1, 100);
  assert.throws(() => a.setCurrentPrice(NaN), /Price/);
  assert.equal(a.priceCents, 100);
  const huge = new Stock('A', 1, Number.MAX_SAFE_INTEGER);
  assert.throws(() => new Portfolio([huge], { A: 100 }).rebalance(), /too large/);
});
