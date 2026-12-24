import assert from 'node:assert/strict';
import { test } from 'node:test';
import { amount, separator } from './separator.mjs';

test('one amount with cents is enough', () => {
  assert.equal(separator(['1.234', '422,96']), ',');
  assert.equal(separator(['1,234', '422.96']), '.');
  assert.equal(separator(['1.234,56']), ',');
  assert.equal(separator(['1,23,456.78']), '.');
});

test('a sign that stands there twice is for thousands', () => {
  assert.equal(separator(['1.234.567']), ',');
  assert.equal(separator(['1,23,456']), '.');
});

test('a sign after a zero or after four digits is not for thousands', () => {
  assert.equal(separator(['0.125']), '.');
  assert.equal(separator(['1234,567']), ',');
});

test('whole amounts below a million say nothing', () => {
  assert.equal(separator(['1.234', '999', '45.000']), 'unknown');
  assert.equal(separator([]), 'unknown');
});

test('two ways of writing in one column', () => assert.equal(separator(['422,96', '422.96']), 'mixed'));

test('reads an amount once the sign is known', () => {
  assert.equal(amount('1.234,56', ','), 1234.56);
  assert.equal(amount('1.234', ','), 1234);
  assert.equal(amount('1.234', '.'), 1.234);
  assert.equal(amount('1,234.56', '.'), 1234.56);
  assert.equal(amount('1,23,456.78', '.'), 123456.78);
  assert.equal(amount('1\u202f234,56', ','), 1234.56);
  assert.equal(amount('1’234.56', '.'), 1234.56);
  assert.equal(amount('1234.5', '.'), 1234.5);
});

test('without a sign it reads only what has no comma and no point', () => {
  assert.equal(amount('1 234', 'unknown'), 1234);
  assert.equal(amount('999', 'mixed'), 999);
  assert.equal(amount('1.234', 'unknown'), null);
});

test('refuses what does not fit', () => {
  for (const [text, sign] of [['1,234.56', ','], ['1.234,56', '.'], ['422.96', ','], ['12.34.567', ','], ['1,2', '.'], ['', '.'], ['abc', '.'], ['1.234 5', ',']])
    assert.equal(amount(text, sign), null, text);
});
