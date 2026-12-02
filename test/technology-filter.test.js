'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const filter = require('../docs/technology-filter.js');
const seedData = require('../db/seed-data.json');

const ALL = { type: '', status: '' };

test('the dropdown options are the ones of the issue, in order', () => {
  assert.deepEqual(filter.TYPE_OPTIONS, ['Datastores', 'Data Management', 'Infrastructure', 'Language']);
  assert.deepEqual(filter.STATUS_OPTIONS, ['ADOPT', 'TRIAL', 'ASSESS', 'HOLD']);
  assert.equal(filter.ALL, '');
});

test('"All" matches every technology', () => {
  for (const row of seedData) {
    assert.equal(filter.matches(row, ALL), true);
    assert.equal(filter.matches(row, {}), true);
    assert.equal(filter.matches(row, undefined), true);
  }
  assert.equal(filter.countMatches(seedData, ALL), seedData.length);
});

test('each Type alone keeps exactly the technologies of that type', () => {
  for (const type of filter.TYPE_OPTIONS) {
    const expected = seedData.filter((row) => row.type === type).length;
    assert.ok(expected > 0, type);
    assert.equal(filter.countMatches(seedData, { type, status: '' }), expected, type);
    for (const row of seedData) {
      assert.equal(filter.matches(row, { type, status: '' }), row.type === type);
    }
  }
});

test('each Status alone keeps exactly the technologies of that status', () => {
  for (const status of filter.STATUS_OPTIONS) {
    const expected = seedData.filter((row) => row.status === status).length;
    assert.ok(expected > 0, status);
    assert.equal(filter.countMatches(seedData, { type: '', status }), expected, status);
    for (const row of seedData) {
      assert.equal(filter.matches(row, { type: '', status }), row.status === status);
    }
  }
});

test('the counts per type, and per status, add up to the total', () => {
  const byType = filter.TYPE_OPTIONS
    .reduce((sum, type) => sum + filter.countMatches(seedData, { type, status: '' }), 0);
  const byStatus = filter.STATUS_OPTIONS
    .reduce((sum, status) => sum + filter.countMatches(seedData, { type: '', status }), 0);
  assert.equal(byType, seedData.length);
  assert.equal(byStatus, seedData.length);
});

test('both filters combine with AND, for every combination', () => {
  for (const type of filter.TYPE_OPTIONS) {
    for (const status of filter.STATUS_OPTIONS) {
      const expected = seedData.filter((row) => row.type === type && row.status === status).length;
      assert.equal(filter.countMatches(seedData, { type, status }), expected, type + ' + ' + status);
    }
  }
});

test('Datastores + HOLD shows only Datastores on HOLD', () => {
  const rows = [
    { type: 'Datastores', status: 'HOLD' },
    { type: 'Datastores', status: 'ADOPT' },
    { type: 'Language', status: 'HOLD' }
  ];
  const filters = { type: 'Datastores', status: 'HOLD' };
  assert.deepEqual(rows.map((row) => filter.matches(row, filters)), [true, false, false]);
  assert.equal(filter.countMatches(rows, filters), 1);
});

test('a combination with no match counts zero', () => {
  const rows = [{ type: 'Datastores', status: 'ADOPT' }];
  assert.equal(filter.countMatches(rows, { type: 'Datastores', status: 'HOLD' }), 0);
  assert.equal(filter.countMatches([], ALL), 0);
});

test('normalizeFilters keeps known values and turns the others into All', () => {
  assert.deepEqual(filter.normalizeFilters({ type: 'Datastores', status: 'HOLD' }),
    { type: 'Datastores', status: 'HOLD' });
  const unknown = ['datastores', 'hold', 'Nope', 'toString', '__proto__', 'constructor', ' HOLD',
    '', null, undefined, 3, {}, ['HOLD'], ['Datastores']];
  for (const value of unknown) {
    assert.deepEqual(filter.normalizeFilters({ type: value, status: value }), ALL, String(value));
  }
  assert.deepEqual(filter.normalizeFilters(null), ALL);
  assert.deepEqual(filter.normalizeFilters(), ALL);
});

test('parseFilters reads the type and status parameters', () => {
  assert.deepEqual(filter.parseFilters('?type=Datastores&status=HOLD'),
    { type: 'Datastores', status: 'HOLD' });
  assert.deepEqual(filter.parseFilters('type=Language'), { type: 'Language', status: '' });
  assert.deepEqual(filter.parseFilters('?status=TRIAL'), { type: '', status: 'TRIAL' });
  assert.deepEqual(filter.parseFilters('?type=Data%20Management'), { type: 'Data Management', status: '' });
  assert.deepEqual(filter.parseFilters('?type=Data+Management'), { type: 'Data Management', status: '' });
});

test('parseFilters ignores unknown values, each parameter on its own', () => {
  assert.deepEqual(filter.parseFilters('?type=Nope&status=HOLD'), { type: '', status: 'HOLD' });
  assert.deepEqual(filter.parseFilters('?type=Datastores&status=hold'), { type: 'Datastores', status: '' });
  assert.deepEqual(filter.parseFilters('?type=toString&status=__proto__'), ALL);
  assert.deepEqual(filter.parseFilters('?type=datastores'), ALL);
  assert.deepEqual(filter.parseFilters('?type=&status='), ALL);
  assert.deepEqual(filter.parseFilters('?other=1'), ALL);
  assert.deepEqual(filter.parseFilters(''), ALL);
  assert.deepEqual(filter.parseFilters(null), ALL);
  assert.deepEqual(filter.parseFilters(undefined), ALL);
});

test('serializeFilters only writes the active filters', () => {
  assert.equal(filter.serializeFilters({ type: 'Datastores', status: 'HOLD' }), '?type=Datastores&status=HOLD');
  assert.equal(filter.serializeFilters({ type: 'Datastores', status: '' }), '?type=Datastores');
  assert.equal(filter.serializeFilters({ type: '', status: 'HOLD' }), '?status=HOLD');
  assert.equal(filter.serializeFilters(ALL), '');
  assert.equal(filter.serializeFilters({ type: 'Nope', status: 'nope' }), '');
  assert.equal(filter.serializeFilters({ type: 'Data Management', status: '' }), '?type=Data+Management');
});

test('serializeFilters keeps the other parameters and replaces the filter ones', () => {
  assert.equal(filter.serializeFilters({ type: '', status: 'HOLD' }, '?debug=1&type=Language'),
    '?debug=1&status=HOLD');
  assert.equal(filter.serializeFilters(ALL, '?debug=1&type=Language&status=HOLD'), '?debug=1');
  assert.equal(filter.serializeFilters(ALL, '?type=Language'), '');
});

test('serializeFilters and parseFilters round-trip', () => {
  for (const type of [''].concat(filter.TYPE_OPTIONS)) {
    for (const status of [''].concat(filter.STATUS_OPTIONS)) {
      const filters = { type, status };
      assert.deepEqual(filter.parseFilters(filter.serializeFilters(filters)), filters);
    }
  }
});

test('isActive is true as soon as one filter is set', () => {
  assert.equal(filter.isActive(ALL), false);
  assert.equal(filter.isActive({ type: 'Language', status: '' }), true);
  assert.equal(filter.isActive({ type: '', status: 'HOLD' }), true);
  assert.equal(filter.isActive({ type: 'Language', status: 'HOLD' }), true);
  assert.equal(filter.isActive({ type: 'Nope', status: 'nope' }), false);
});

test('summaryText uses the wording of the issue', () => {
  assert.equal(filter.summaryText(3, 40), 'Showing 3 of 40 technologies');
  assert.equal(filter.summaryText(1, 1), 'Showing 1 of 1 technologies');
  assert.equal(filter.summaryText(0, 12), 'Showing 0 of 12 technologies');
});

test('index.html loads the filter module and has the labelled controls', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'docs', 'index.html'), 'utf8');
  assert.match(html, /<script src="technology-filter\.js"><\/script>/);
  assert.ok(html.indexOf('technology-mapping.js') < html.indexOf('technology-filter.js'));
  assert.match(html, /<label for="filter-type">Type<\/label>/);
  assert.match(html, /<select id="filter-type"/);
  assert.match(html, /<label for="filter-status">Status<\/label>/);
  assert.match(html, /<select id="filter-status"/);
  assert.match(html, /id="filter-count"/);
  assert.match(html, /id="filter-reset"[^>]*>Reset</);
});
