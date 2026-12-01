'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const mapping = require('../docs/technology-mapping.js');
const filter = require('../docs/technology-filter.js');
const seedData = require('../db/seed-data.json');

const ALL = { type: '', status: '' };

function rows(type, status) {
  return seedData.filter((row) => (!type || row.type === type) && (!status || row.status === status));
}

const SMALL = [
  { type: 'Datastores', status: 'HOLD', title: 'a' },
  { type: 'Datastores', status: 'ADOPT', title: 'b' },
  { type: 'Language', status: 'HOLD', title: 'c' },
  { type: 'Infrastructure', status: 'TRIAL', title: 'd' }
];

test('the filter values follow the mapping', () => {
  assert.deepEqual(filter.TYPE_VALUES, mapping.TYPE_ORDER);
  assert.deepEqual(filter.STATUS_VALUES, Object.keys(mapping.STATUSES));
  assert.deepEqual(filter.TYPE_VALUES, ['Datastores', 'Data Management', 'Infrastructure', 'Language']);
  assert.deepEqual(filter.STATUS_VALUES, ['ADOPT', 'TRIAL', 'ASSESS', 'HOLD']);
  assert.equal(filter.ALL, '');
});

test('"All" keeps every row', () => {
  assert.deepEqual(filter.filterRows(SMALL, ALL), SMALL);
  assert.equal(filter.countMatching(seedData, ALL), seedData.length);
  assert.equal(filter.isActive(ALL), false);
});

test('Type alone keeps only that type', () => {
  filter.TYPE_VALUES.forEach((type) => {
    const result = filter.filterRows(seedData, { type, status: '' });
    assert.deepEqual(result, rows(type, ''));
    assert.ok(result.length > 0, type);
    assert.ok(result.every((row) => row.type === type));
  });
});

test('Status alone keeps only that status', () => {
  filter.STATUS_VALUES.forEach((status) => {
    const result = filter.filterRows(seedData, { type: '', status });
    assert.deepEqual(result, rows('', status));
    assert.ok(result.every((row) => row.status === status));
  });
});

test('Type and Status combine with AND', () => {
  assert.deepEqual(
    filter.filterRows(SMALL, { type: 'Datastores', status: 'HOLD' }),
    [SMALL[0]]
  );
  filter.TYPE_VALUES.forEach((type) => {
    filter.STATUS_VALUES.forEach((status) => {
      assert.deepEqual(filter.filterRows(seedData, { type, status }), rows(type, status));
    });
  });
  assert.deepEqual(filter.filterRows(SMALL, { type: 'Language', status: 'ADOPT' }), []);
});

test('counts add up per type and per status', () => {
  const byType = filter.TYPE_VALUES.reduce((sum, type) => sum + filter.countMatching(seedData, { type, status: '' }), 0);
  const byStatus = filter.STATUS_VALUES.reduce((sum, status) => sum + filter.countMatching(seedData, { type: '', status }), 0);
  assert.equal(byType, seedData.length);
  assert.equal(byStatus, seedData.length);
});

test('matches checks one row and does not mutate it', () => {
  const row = { type: 'Language', status: 'HOLD' };
  assert.equal(filter.matches(row, { type: 'Language', status: '' }), true);
  assert.equal(filter.matches(row, { type: 'Language', status: 'ADOPT' }), false);
  assert.equal(filter.matches(row, { type: 'Datastores', status: 'HOLD' }), false);
  assert.deepEqual(row, { type: 'Language', status: 'HOLD' });
});

test('normalizeFilters keeps exact known values only', () => {
  assert.deepEqual(filter.normalizeFilters({ type: 'Datastores', status: 'HOLD' }), { type: 'Datastores', status: 'HOLD' });
  assert.deepEqual(filter.normalizeFilters({ type: 'datastores', status: 'hold' }), ALL);
  assert.deepEqual(filter.normalizeFilters({ type: 'Foo', status: 'HOLD' }), { type: '', status: 'HOLD' });
  assert.deepEqual(filter.normalizeFilters({ type: 'toString', status: '__proto__' }), ALL);
  assert.deepEqual(filter.normalizeFilters({ type: 3, status: null }), ALL);
  assert.deepEqual(filter.normalizeFilters({ type: ['Datastores'], status: {} }), ALL);
  assert.deepEqual(filter.normalizeFilters({}), ALL);
  assert.deepEqual(filter.normalizeFilters(null), ALL);
  assert.deepEqual(filter.normalizeFilters(undefined), ALL);
  assert.deepEqual(filter.normalizeFilters('type=Datastores'), ALL);
});

test('parseFilters reads valid parameters, with or without the leading "?"', () => {
  assert.deepEqual(filter.parseFilters('?type=Datastores&status=HOLD'), { type: 'Datastores', status: 'HOLD' });
  assert.deepEqual(filter.parseFilters('type=Datastores&status=HOLD'), { type: 'Datastores', status: 'HOLD' });
  assert.deepEqual(filter.parseFilters('?type=Data%20Management'), { type: 'Data Management', status: '' });
  assert.deepEqual(filter.parseFilters('?type=Data+Management'), { type: 'Data Management', status: '' });
  assert.deepEqual(filter.parseFilters('?status=TRIAL'), { type: '', status: 'TRIAL' });
  assert.deepEqual(filter.parseFilters('?other=1&status=ASSESS&x=y'), { type: '', status: 'ASSESS' });
});

test('parseFilters ignores unknown values without affecting the other filter', () => {
  assert.deepEqual(filter.parseFilters('?type=Foo&status=HOLD'), { type: '', status: 'HOLD' });
  assert.deepEqual(filter.parseFilters('?type=Datastores&status=Nope'), { type: 'Datastores', status: '' });
  assert.deepEqual(filter.parseFilters('?type=datastores&status=hold'), ALL);
  assert.deepEqual(filter.parseFilters('?type=toString&status=__proto__'), ALL);
  assert.deepEqual(filter.parseFilters('?type=constructor&status=hasOwnProperty'), ALL);
  assert.deepEqual(filter.parseFilters('?type=&status='), ALL);
  assert.deepEqual(filter.parseFilters('?type'), ALL);
  assert.deepEqual(filter.parseFilters('?type=Datastores&type=Language'), { type: 'Datastores', status: '' });
  assert.deepEqual(filter.parseFilters(''), ALL);
  assert.deepEqual(filter.parseFilters('?'), ALL);
  assert.deepEqual(filter.parseFilters(undefined), ALL);
  assert.deepEqual(filter.parseFilters(null), ALL);
});

test('toQueryString only lists the active filters', () => {
  assert.equal(filter.toQueryString(ALL), '');
  assert.equal(filter.toQueryString({ type: 'Datastores', status: 'HOLD' }), 'type=Datastores&status=HOLD');
  assert.equal(filter.toQueryString({ type: 'Datastores', status: '' }), 'type=Datastores');
  assert.equal(filter.toQueryString({ type: '', status: 'HOLD' }), 'status=HOLD');
  assert.equal(filter.toQueryString({ type: 'Foo', status: 'HOLD' }), 'status=HOLD');
});

test('toQueryString and parseFilters round-trip', () => {
  filter.TYPE_VALUES.concat(['']).forEach((type) => {
    filter.STATUS_VALUES.concat(['']).forEach((status) => {
      const filters = { type, status };
      assert.deepEqual(filter.parseFilters('?' + filter.toQueryString(filters)), filters);
    });
  });
  assert.equal(filter.toQueryString({ type: 'Data Management', status: '' }), 'type=Data+Management');
});

test('isActive is true as soon as one filter is set', () => {
  assert.equal(filter.isActive({ type: 'Language', status: '' }), true);
  assert.equal(filter.isActive({ type: '', status: 'HOLD' }), true);
  assert.equal(filter.isActive({ type: 'Language', status: 'HOLD' }), true);
  assert.equal(filter.isActive({ type: 'Foo', status: 'bar' }), false);
});

test('summaryText formats the counter', () => {
  assert.equal(filter.summaryText(3, 12), 'Showing 3 of 12 technologies');
  assert.equal(filter.summaryText(0, 0), 'Showing 0 of 0 technologies');
});

test('index.html loads the module and has two labelled selects', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'docs', 'index.html'), 'utf8');
  assert.match(html, /<script src="technology-filter\.js"><\/script>/);
  assert.ok(html.indexOf('technology-mapping.js') < html.indexOf('technology-filter.js'));
  assert.match(html, /<label for="filter-type"[^>]*>Type<\/label>\s*<select id="filter-type"/);
  assert.match(html, /<label for="filter-status"[^>]*>Status<\/label>\s*<select id="filter-status"/);
  assert.match(html, /id="filter-counter"/);
  assert.match(html, /id="filter-reset"/);
});
