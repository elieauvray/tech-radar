'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Filters = require('../docs/technology-filters');
const Mapping = require('../docs/technology-mapping');

const ITEMS = [
  { type: 'Datastores', status: 'ADOPT' },
  { type: 'Datastores', status: 'HOLD' },
  { type: 'Datastores', status: 'HOLD' },
  { type: 'Data Management', status: 'TRIAL' },
  { type: 'Infrastructure', status: 'ASSESS' },
  { type: 'Language', status: 'HOLD' },
  { type: 'Language', status: 'ADOPT' },
];

function pick(filters) {
  return ITEMS.filter((item) => Filters.matches(filters, item));
}

test('option lists match the TechnologyMapping keys', () => {
  assert.deepEqual(Filters.TYPE_OPTIONS, ['Datastores', 'Data Management', 'Infrastructure', 'Language']);
  assert.deepEqual(Filters.STATUS_OPTIONS, ['ADOPT', 'TRIAL', 'ASSESS', 'HOLD']);
  assert.deepEqual([...Filters.TYPE_OPTIONS].sort(), Object.keys(Mapping.TYPES).sort());
  assert.deepEqual([...Filters.STATUS_OPTIONS].sort(), Object.keys(Mapping.STATUSES).sort());
});

test('reset returns "All" for both filters', () => {
  assert.deepEqual(Filters.reset(), { type: '', status: '' });
  assert.equal(Filters.ALL, '');
});

test('"All" matches everything', () => {
  assert.equal(pick(Filters.reset()).length, ITEMS.length);
});

test('each type alone matches only that type', () => {
  for (const type of Filters.TYPE_OPTIONS) {
    const result = pick({ type, status: '' });
    assert.ok(result.length > 0, type);
    assert.ok(result.every((item) => item.type === type), type);
    assert.equal(result.length, ITEMS.filter((item) => item.type === type).length);
  }
});

test('each status alone matches only that status', () => {
  for (const status of Filters.STATUS_OPTIONS) {
    const result = pick({ type: '', status });
    assert.ok(result.length > 0, status);
    assert.ok(result.every((item) => item.status === status), status);
  }
});

test('both filters combine with AND', () => {
  const result = pick({ type: 'Datastores', status: 'HOLD' });
  assert.equal(result.length, 2);
  assert.ok(result.every((item) => item.type === 'Datastores' && item.status === 'HOLD'));
});

test('a combination without any match gives an empty result', () => {
  assert.deepEqual(pick({ type: 'Infrastructure', status: 'HOLD' }), []);
});

test('countMatching counts the matching items', () => {
  assert.equal(Filters.countMatching(Filters.reset(), ITEMS), 7);
  assert.equal(Filters.countMatching({ type: 'Datastores', status: '' }, ITEMS), 3);
  assert.equal(Filters.countMatching({ type: '', status: 'HOLD' }, ITEMS), 3);
  assert.equal(Filters.countMatching({ type: 'Datastores', status: 'HOLD' }, ITEMS), 2);
  assert.equal(Filters.countMatching({ type: 'Infrastructure', status: 'HOLD' }, ITEMS), 0);
  assert.equal(Filters.countMatching({ type: 'Language', status: '' }, []), 0);
});

test('isActive is true when at least one filter is set', () => {
  assert.equal(Filters.isActive({ type: '', status: '' }), false);
  assert.equal(Filters.isActive({ type: 'Language', status: '' }), true);
  assert.equal(Filters.isActive({ type: '', status: 'HOLD' }), true);
  assert.equal(Filters.isActive({ type: 'Language', status: 'HOLD' }), true);
});

test('parseFilters reads valid values', () => {
  assert.deepEqual(Filters.parseFilters('?type=Datastores&status=HOLD'), { type: 'Datastores', status: 'HOLD' });
  assert.deepEqual(Filters.parseFilters('?type=Data%20Management'), { type: 'Data Management', status: '' });
  assert.deepEqual(Filters.parseFilters('?type=Data+Management'), { type: 'Data Management', status: '' });
  assert.deepEqual(Filters.parseFilters('status=TRIAL'), { type: '', status: 'TRIAL' });
});

test('parseFilters treats empty and missing params as All', () => {
  assert.deepEqual(Filters.parseFilters(''), { type: '', status: '' });
  assert.deepEqual(Filters.parseFilters('?'), { type: '', status: '' });
  assert.deepEqual(Filters.parseFilters('?type=&status='), { type: '', status: '' });
  assert.deepEqual(Filters.parseFilters('?other=1'), { type: '', status: '' });
});

test('parseFilters ignores unknown values and wrong case', () => {
  assert.deepEqual(Filters.parseFilters('?type=Foo&status=hold'), { type: '', status: '' });
  assert.deepEqual(Filters.parseFilters('?type=datastores&status=Hold'), { type: '', status: '' });
  assert.deepEqual(Filters.parseFilters('?type=Datastores&status=nope'), { type: 'Datastores', status: '' });
  assert.deepEqual(Filters.parseFilters('?type=toString&status=constructor'), { type: '', status: '' });
});

test('parseFilters uses the first value of a repeated param', () => {
  assert.deepEqual(Filters.parseFilters('?type=Language&type=Datastores'), { type: 'Language', status: '' });
  assert.deepEqual(Filters.parseFilters('?type=Foo&type=Datastores'), { type: '', status: '' });
});

test('parseFilters accepts undefined and non-string input', () => {
  assert.deepEqual(Filters.parseFilters(undefined), { type: '', status: '' });
  assert.deepEqual(Filters.parseFilters(null), { type: '', status: '' });
  assert.deepEqual(Filters.parseFilters(42), { type: '', status: '' });
  assert.deepEqual(Filters.parseFilters({}), { type: '', status: '' });
});

test('buildSearch writes the active filters', () => {
  assert.equal(Filters.buildSearch('', { type: 'Datastores', status: 'HOLD' }), '?type=Datastores&status=HOLD');
  assert.equal(Filters.buildSearch('', { type: '', status: 'HOLD' }), '?status=HOLD');
  assert.equal(Filters.buildSearch('', { type: 'Datastores', status: '' }), '?type=Datastores');
});

test('buildSearch returns an empty string when nothing is left', () => {
  assert.equal(Filters.buildSearch('', Filters.reset()), '');
  assert.equal(Filters.buildSearch('?type=Datastores&status=HOLD', Filters.reset()), '');
  assert.equal(Filters.buildSearch(undefined, Filters.reset()), '');
});

test('buildSearch drops the param of a filter set to All', () => {
  assert.equal(Filters.buildSearch('?type=Datastores&status=HOLD', { type: '', status: 'HOLD' }), '?status=HOLD');
  assert.equal(Filters.buildSearch('?type=Datastores&status=HOLD', { type: 'Datastores', status: '' }), '?type=Datastores');
});

test('buildSearch preserves unrelated params', () => {
  assert.equal(Filters.buildSearch('?debug=1', { type: 'Language', status: '' }), '?debug=1&type=Language');
  assert.equal(Filters.buildSearch('?debug=1&type=Language', Filters.reset()), '?debug=1');
  assert.equal(Filters.buildSearch('?type=Language&debug=1', { type: 'Datastores', status: '' }), '?type=Datastores&debug=1');
});

test('buildSearch encodes "Data Management" and round-trips', () => {
  const search = Filters.buildSearch('', { type: 'Data Management', status: 'ASSESS' });
  assert.ok(!search.includes(' '));
  assert.deepEqual(Filters.parseFilters(search), { type: 'Data Management', status: 'ASSESS' });
});

test('buildSearch round-trips every combination', () => {
  for (const type of ['', ...Filters.TYPE_OPTIONS]) {
    for (const status of ['', ...Filters.STATUS_OPTIONS]) {
      const filters = { type, status };
      assert.deepEqual(Filters.parseFilters(Filters.buildSearch('', filters)), filters);
    }
  }
});
