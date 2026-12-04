// Type / Status filters of the radar page. Pure logic (matching, counting and
// URL query handling), shared by the browser (window.TechnologyFilter) and the
// tests. The page applies the result by dimming the already drawn blips.
(function (root, factory) {
  var mapping = (typeof module === "object" && module.exports)
    ? require("./technology-mapping.js")
    : root.TechnologyMapping;
  var technologyFilter = factory(mapping);
  if (typeof module === "object" && module.exports) {
    module.exports = technologyFilter;
  } else {
    root.TechnologyFilter = technologyFilter;
  }
}(typeof self !== "undefined" ? self : this, function (mapping) {
  // The empty string means "All" (All types / All statuses).
  var ALL = "";
  var TYPE_PARAM = "type";
  var STATUS_PARAM = "status";

  var TYPE_OPTIONS = mapping.TYPE_ORDER.slice();
  var STATUS_OPTIONS = Object.keys(mapping.STATUSES);

  var DEFAULT_FILTERS = Object.freeze({ type: ALL, status: ALL });

  // A value is kept only when it is exactly one of the known options
  // (case-sensitive); anything else, including non-strings, means "All".
  function known(value, options) {
    return typeof value === "string" && options.indexOf(value) !== -1 ? value : ALL;
  }

  function normalizeFilters(filters) {
    var source = filters && typeof filters === "object" ? filters : {};
    return {
      type: known(source.type, TYPE_OPTIONS),
      status: known(source.status, STATUS_OPTIONS)
    };
  }

  function isActive(filters) {
    var normalized = normalizeFilters(filters);
    return normalized.type !== ALL || normalized.status !== ALL;
  }

  // Both filters must match (AND); a filter set to "All" matches everything.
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

  // Reads ?type=…&status=… from a query string (with or without the leading
  // "?"). Unknown values are ignored, each parameter on its own.
  function parseQuery(search) {
    var params = new URLSearchParams(typeof search === "string" ? search : "");
    return normalizeFilters({
      type: params.get(TYPE_PARAM),
      status: params.get(STATUS_PARAM)
    });
  }

  // Returns the query string (with a leading "?", or "" when empty) for the
  // filters, keeping the unrelated parameters of existingSearch. Filters set to
  // "All" are left out.
  function buildQuery(filters, existingSearch) {
    var normalized = normalizeFilters(filters);
    var params = new URLSearchParams(typeof existingSearch === "string" ? existingSearch : "");
    params.delete(TYPE_PARAM);
    params.delete(STATUS_PARAM);
    if (normalized.type !== ALL) params.set(TYPE_PARAM, normalized.type);
    if (normalized.status !== ALL) params.set(STATUS_PARAM, normalized.status);
    var query = params.toString();
    return query ? "?" + query : "";
  }

  return {
    ALL: ALL,
    TYPE_OPTIONS: TYPE_OPTIONS,
    STATUS_OPTIONS: STATUS_OPTIONS,
    DEFAULT_FILTERS: DEFAULT_FILTERS,
    normalizeFilters: normalizeFilters,
    isActive: isActive,
    matches: matches,
    countMatches: countMatches,
    parseQuery: parseQuery,
    buildQuery: buildQuery
  };
}));
