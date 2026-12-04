'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const filter = require('../docs/technology-filter.js');
const mapping = require('../docs/technology-mapping.js');
const seed = require('../db/seed-data.json');

const rows = [
  { title: 'Redis', type: 'Datastores', status: 'ADOPT' },
  { title: 'Memcached', type: 'Datastores', status: 'HOLD' },
  { title: 'Kafka', type: 'Data Management', status: 'TRIAL' },
  { title: 'Terraform', type: 'Infrastructure', status: 'ASSESS' },
  { title: 'Puppet', type: 'Infrastructure', status: 'HOLD' },
  { title: 'Go', type: 'Language', status: 'ADOPT' },
];

const titles = (list) => list.map((row) => row.title);
const select = (filters) => rows.filter((row) => filter.matches(row, filters));

test('options equal the mapping keys', () => {
  assert.deepEqual(filter.TYPE_OPTIONS, ['Datastores', 'Data Management', 'Infrastructure', 'Language']);
  assert.deepEqual([...filter.TYPE_OPTIONS].sort(), Object.keys(mapping.TYPES).sort());
  assert.deepEqual(filter.STATUS_OPTIONS, ['ADOPT', 'TRIAL', 'ASSESS', 'HOLD']);
  assert.deepEqual([...filter.STATUS_OPTIONS].sort(), Object.keys(mapping.STATUSES).sort());
});

test('default filters match every row', () => {
  assert.deepEqual(filter.DEFAULT_FILTERS, { type: '', status: '' });
  assert.equal(select(filter.DEFAULT_FILTERS).length, rows.length);
  assert.equal(filter.isActive(filter.DEFAULT_FILTERS), false);
  assert.equal(select(undefined).length, rows.length);
});

test('type filter alone', () => {
  assert.deepEqual(titles(select({ type: 'Datastores', status: '' })), ['Redis', 'Memcached']);
  assert.deepEqual(titles(select({ type: 'Data Management', status: '' })), ['Kafka']);
  assert.deepEqual(titles(select({ type: 'Infrastructure', status: '' })), ['Terraform', 'Puppet']);
  assert.deepEqual(titles(select({ type: 'Language', status: '' })), ['Go']);
});

test('status filter alone', () => {
  assert.deepEqual(titles(select({ type: '', status: 'ADOPT' })), ['Redis', 'Go']);
  assert.deepEqual(titles(select({ type: '', status: 'TRIAL' })), ['Kafka']);
  assert.deepEqual(titles(select({ type: '', status: 'ASSESS' })), ['Terraform']);
  assert.deepEqual(titles(select({ type: '', status: 'HOLD' })), ['Memcached', 'Puppet']);
});

test('type and status combine with AND', () => {
  assert.deepEqual(titles(select({ type: 'Datastores', status: 'HOLD' })), ['Memcached']);
  assert.deepEqual(titles(select({ type: 'Language', status: 'HOLD' })), []);
});

test('every type and status option exists in the seed data', () => {
  filter.TYPE_OPTIONS.forEach((type) => {
    assert.ok(seed.some((row) => row.type === type), type);
  });
  filter.STATUS_OPTIONS.forEach((status) => {
    assert.ok(seed.some((row) => row.status === status), status);
  });
});

test('countMatches counts the matching rows', () => {
  assert.equal(filter.countMatches(rows, { type: '', status: '' }), 6);
  assert.equal(filter.countMatches(rows, { type: 'Datastores', status: '' }), 2);
  assert.equal(filter.countMatches(rows, { type: 'Datastores', status: 'HOLD' }), 1);
  assert.equal(filter.countMatches(rows, { type: 'Language', status: 'HOLD' }), 0);
  assert.equal(filter.countMatches([], { type: '', status: '' }), 0);
  const seedHold = seed.filter((row) => row.status === 'HOLD').length;
  assert.equal(filter.countMatches(seed, { type: '', status: 'HOLD' }), seedHold);
});

test('isActive is true when at least one filter is set', () => {
  assert.equal(filter.isActive({ type: 'Language', status: '' }), true);
  assert.equal(filter.isActive({ type: '', status: 'HOLD' }), true);
  assert.equal(filter.isActive({ type: 'Language', status: 'HOLD' }), true);
  assert.equal(filter.isActive({ type: 'Foo', status: '' }), false);
});

test('normalizeFilters turns unknown values into All', () => {
  assert.deepEqual(filter.normalizeFilters({ type: 'Foo', status: 'HOLD' }), { type: '', status: 'HOLD' });
  assert.deepEqual(filter.normalizeFilters({ type: 'Language', status: 'hold' }), { type: 'Language', status: '' });
  assert.deepEqual(filter.normalizeFilters({ type: 42, status: null }), { type: '', status: '' });
  assert.deepEqual(filter.normalizeFilters(null), { type: '', status: '' });
  assert.deepEqual(filter.normalizeFilters(), { type: '', status: '' });
});

test('parseQuery reads valid values', () => {
  assert.deepEqual(filter.parseQuery('?type=Datastores&status=HOLD'), { type: 'Datastores', status: 'HOLD' });
  assert.deepEqual(filter.parseQuery('type=Data%20Management'), { type: 'Data Management', status: '' });
  assert.deepEqual(filter.parseQuery('?type=Data+Management'), { type: 'Data Management', status: '' });
  assert.deepEqual(filter.parseQuery('?status=ADOPT'), { type: '', status: 'ADOPT' });
});

test('parseQuery ignores unknown, wrong-case, empty and missing values', () => {
  assert.deepEqual(filter.parseQuery('?type=Foo&status=HOLD'), { type: '', status: 'HOLD' });
  assert.deepEqual(filter.parseQuery('?type=Datastores&status=Bar'), { type: 'Datastores', status: '' });
  assert.deepEqual(filter.parseQuery('?type=datastores&status=hold'), { type: '', status: '' });
  assert.deepEqual(filter.parseQuery('?type=&status='), { type: '', status: '' });
  assert.deepEqual(filter.parseQuery(''), { type: '', status: '' });
  assert.deepEqual(filter.parseQuery(undefined), { type: '', status: '' });
  assert.deepEqual(filter.parseQuery('?other=1'), { type: '', status: '' });
});

test('buildQuery leaves out All and keeps other parameters', () => {
  assert.equal(filter.buildQuery({ type: '', status: '' }, ''), '');
  assert.equal(filter.buildQuery({ type: 'Datastores', status: 'HOLD' }, ''), '?type=Datastores&status=HOLD');
  assert.equal(filter.buildQuery({ type: '', status: 'HOLD' }, ''), '?status=HOLD');
  assert.equal(filter.buildQuery({ type: 'Data Management', status: '' }, ''), '?type=Data+Management');
  assert.equal(filter.buildQuery({ type: 'Language', status: '' }, '?debug=1&type=Foo&status=HOLD'), '?debug=1&type=Language');
  assert.equal(filter.buildQuery({ type: '', status: '' }, '?debug=1&type=Language'), '?debug=1');
});

test('buildQuery and parseQuery round-trip', () => {
  const filters = { type: 'Data Management', status: 'ASSESS' };
  assert.deepEqual(filter.parseQuery(filter.buildQuery(filters, '')), filters);
});
