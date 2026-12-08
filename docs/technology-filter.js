// Pure filter logic for the Type / Status header dropdowns: allowed values,
// normalisation of untrusted values (e.g. from the URL), query-string
// round-trip and matching. Shared by the browser and the tests.
(function (root, factory) {
  var mapping = (typeof module === "object" && module.exports)
    ? require("./technology-mapping.js")
    : root.TechnologyMapping;
  var filter = factory(mapping);
  if (typeof module === "object" && module.exports) {
    module.exports = filter;
  } else {
    root.TechnologyFilter = filter;
  }
}(typeof self !== "undefined" ? self : this, function (mapping) {
  // Value of a filter that is not restricted ("All types" / "All statuses").
  var ALL = "";

  var TYPE_OPTIONS = mapping.TYPE_ORDER.slice();
  var STATUS_OPTIONS = Object.keys(mapping.STATUSES);

  function normalizeValue(value, options) {
    if (typeof value !== "string") return ALL;
    return options.indexOf(value) === -1 ? ALL : value;
  }

  function normalizeFilters(filters) {
    var source = filters || {};
    return {
      type: normalizeValue(source.type, TYPE_OPTIONS),
      status: normalizeValue(source.status, STATUS_OPTIONS)
    };
  }

  function parseQuery(search) {
    var params = new URLSearchParams(typeof search === "string" ? search : "");
    return normalizeFilters({
      type: params.get("type"),
      status: params.get("status")
    });
  }

  function toQuery(filters) {
    var normalized = normalizeFilters(filters);
    var params = new URLSearchParams();
    if (normalized.type !== ALL) params.set("type", normalized.type);
    if (normalized.status !== ALL) params.set("status", normalized.status);
    return params.toString();
  }

  function isActive(filters) {
    var normalized = normalizeFilters(filters);
    return normalized.type !== ALL || normalized.status !== ALL;
  }

  // AND of both filters. `row` only needs `type` and `status`.
  function matches(row, filters) {
    var normalized = normalizeFilters(filters);
    if (normalized.type !== ALL && row.type !== normalized.type) return false;
    if (normalized.status !== ALL && row.status !== normalized.status) return false;
    return true;
  }

  function countMatches(rows, filters) {
    var normalized = normalizeFilters(filters);
    return rows.filter(function (row) {
      return matches(row, normalized);
    }).length;
  }

  return {
    ALL: ALL,
    TYPE_OPTIONS: TYPE_OPTIONS,
    STATUS_OPTIONS: STATUS_OPTIONS,
    normalizeFilters: normalizeFilters,
    parseQuery: parseQuery,
    toQuery: toQuery,
    isActive: isActive,
    matches: matches,
    countMatches: countMatches
  };
}));
