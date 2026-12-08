'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const mapping = require('../docs/technology-mapping.js');
const filter = require('../docs/technology-filter.js');
const seedData = require('../db/seed-data.json');

const rows = [
  { type: 'Datastores', status: 'HOLD' },
  { type: 'Datastores', status: 'ADOPT' },
  { type: 'Datastores', status: 'TRIAL' },
  { type: 'Data Management', status: 'HOLD' },
  { type: 'Infrastructure', status: 'ASSESS' },
  { type: 'Language', status: 'HOLD' },
  { type: 'Language', status: 'ADOPT' },
];

const none = { type: '', status: '' };

test('the options equal the mapping keys', () => {
  assert.deepEqual(filter.TYPE_OPTIONS, ['Datastores', 'Data Management', 'Infrastructure', 'Language']);
  assert.deepEqual(filter.STATUS_OPTIONS, ['ADOPT', 'TRIAL', 'ASSESS', 'HOLD']);
  assert.deepEqual(filter.TYPE_OPTIONS.slice().sort(), Object.keys(mapping.TYPES).sort());
  assert.deepEqual(filter.STATUS_OPTIONS.slice().sort(), Object.keys(mapping.STATUSES).sort());
});

test('"All" matches every row', () => {
  assert.equal(filter.ALL, '');
  assert.equal(filter.countMatches(rows, none), rows.length);
  assert.equal(filter.countMatches(rows, {}), rows.length);
  assert.equal(filter.countMatches(rows), rows.length);
  assert.equal(filter.isActive(none), false);
});

test('each type alone matches exactly the rows of that type', () => {
  for (const type of filter.TYPE_OPTIONS) {
    const filters = { type, status: '' };
    const expected = rows.filter((row) => row.type === type);
    assert.deepEqual(rows.filter((row) => filter.matches(row, filters)), expected, type);
    assert.equal(filter.countMatches(rows, filters), expected.length, type);
    assert.equal(filter.isActive(filters), true);
  }
});

test('each status alone matches exactly the rows of that status', () => {
  for (const status of filter.STATUS_OPTIONS) {
    const filters = { type: '', status };
    const expected = rows.filter((row) => row.status === status);
    assert.deepEqual(rows.filter((row) => filter.matches(row, filters)), expected, status);
    assert.equal(filter.countMatches(rows, filters), expected.length, status);
    assert.equal(filter.isActive(filters), true);
  }
});

test('type and status combine with AND', () => {
  const filters = { type: 'Datastores', status: 'HOLD' };
  assert.deepEqual(
    rows.filter((row) => filter.matches(row, filters)),
    [{ type: 'Datastores', status: 'HOLD' }]
  );
  for (const type of filter.TYPE_OPTIONS) {
    for (const status of filter.STATUS_OPTIONS) {
      const expected = rows.filter((row) => row.type === type && row.status === status).length;
      assert.equal(filter.countMatches(rows, { type, status }), expected, type + ' + ' + status);
    }
  }
  assert.equal(filter.countMatches(rows, { type: 'Infrastructure', status: 'HOLD' }), 0);
});

test('the counts over the seed data add up for every filter', () => {
  const byType = filter.TYPE_OPTIONS.reduce((sum, type) => sum + filter.countMatches(seedData, { type }), 0);
  const byStatus = filter.STATUS_OPTIONS.reduce((sum, status) => sum + filter.countMatches(seedData, { status }), 0);
  assert.equal(byType, seedData.length);
  assert.equal(byStatus, seedData.length);
});

test('normalizeFilters ignores unknown, wrong-case, non-string and missing values', () => {
  assert.deepEqual(filter.normalizeFilters({ type: 'Datastores', status: 'HOLD' }), { type: 'Datastores', status: 'HOLD' });
  assert.deepEqual(filter.normalizeFilters({ type: 'Foo', status: 'hold' }), none);
  assert.deepEqual(filter.normalizeFilters({ type: 'datastores', status: 'Hold' }), none);
  assert.deepEqual(filter.normalizeFilters({ type: 5, status: null }), none);
  assert.deepEqual(filter.normalizeFilters({ type: ['Datastores'], status: {} }), none);
  assert.deepEqual(filter.normalizeFilters({ type: 'toString', status: '__proto__' }), none);
  assert.deepEqual(filter.normalizeFilters({ type: ' Datastores', status: 'HOLD ' }), none);
  assert.deepEqual(filter.normalizeFilters({}), none);
  assert.deepEqual(filter.normalizeFilters(), none);
  assert.deepEqual(filter.normalizeFilters(null), none);
  // an unknown value in one filter does not affect the other
  assert.deepEqual(filter.normalizeFilters({ type: 'Foo', status: 'HOLD' }), { type: '', status: 'HOLD' });
});

test('matches treats an unknown filter value as "All"', () => {
  assert.equal(filter.matches({ type: 'Language', status: 'ADOPT' }, { type: 'Foo', status: 'adopt' }), true);
});

test('parseQuery reads the type and status parameters', () => {
  assert.deepEqual(filter.parseQuery('?type=Datastores&status=HOLD'), { type: 'Datastores', status: 'HOLD' });
  assert.deepEqual(filter.parseQuery('type=Language'), { type: 'Language', status: '' });
  assert.deepEqual(filter.parseQuery('?status=TRIAL'), { type: '', status: 'TRIAL' });
  assert.deepEqual(filter.parseQuery(''), none);
  assert.deepEqual(filter.parseQuery('?other=1'), none);
  assert.deepEqual(filter.parseQuery(), none);
});

test('parseQuery decodes spaces written as %20 or +', () => {
  assert.deepEqual(filter.parseQuery('?type=Data%20Management'), { type: 'Data Management', status: '' });
  assert.deepEqual(filter.parseQuery('?type=Data+Management'), { type: 'Data Management', status: '' });
});

test('parseQuery ignores unknown values per parameter', () => {
  assert.deepEqual(filter.parseQuery('?type=Foo&status=hold'), none);
  assert.deepEqual(filter.parseQuery('?type=Foo&status=HOLD'), { type: '', status: 'HOLD' });
  assert.deepEqual(filter.parseQuery('?type=&status='), none);
  assert.deepEqual(filter.parseQuery('?type=Datastores&type=Language'), { type: 'Datastores', status: '' });
});

test('toQuery only contains the active filters', () => {
  assert.equal(filter.toQuery(none), '');
  assert.equal(filter.toQuery({}), '');
  assert.equal(filter.toQuery({ type: 'Datastores', status: '' }), 'type=Datastores');
  assert.equal(filter.toQuery({ type: '', status: 'HOLD' }), 'status=HOLD');
  assert.equal(filter.toQuery({ type: 'Datastores', status: 'HOLD' }), 'type=Datastores&status=HOLD');
  assert.equal(filter.toQuery({ type: 'Foo', status: 'hold' }), '');
});

test('toQuery and parseQuery round-trip every combination', () => {
  const types = [''].concat(filter.TYPE_OPTIONS);
  const statuses = [''].concat(filter.STATUS_OPTIONS);
  for (const type of types) {
    for (const status of statuses) {
      const filters = { type, status };
      assert.deepEqual(filter.parseQuery('?' + filter.toQuery(filters)), filters, type + ' + ' + status);
    }
  }
  assert.equal(filter.toQuery({ type: 'Data Management', status: '' }), 'type=Data+Management');
});

test('index.html has labelled Type and Status selects and loads the filter script after the mapping', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'docs', 'index.html'), 'utf8');
  assert.match(html, /<label for="filter-type">Type<\/label>/);
  assert.match(html, /<select id="filter-type"/);
  assert.match(html, /<label for="filter-status">Status<\/label>/);
  assert.match(html, /<select id="filter-status"/);
  const mappingAt = html.indexOf('<script src="technology-mapping.js">');
  const filterAt = html.indexOf('<script src="technology-filter.js">');
  assert.ok(mappingAt !== -1 && filterAt > mappingAt);
});
