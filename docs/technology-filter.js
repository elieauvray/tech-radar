// Type / Status filters of the radar page. Pure logic, shared by the browser
// (window.TechnologyFilter) and the tests. The page only toggles a CSS class
// on the already-drawn SVG, so the filters never move a blip.
(function (root, factory) {
  var mapping = typeof module === "object" && module.exports
    ? require("./technology-mapping.js")
    : root.TechnologyMapping;
  var filter = factory(mapping);
  if (typeof module === "object" && module.exports) {
    module.exports = filter;
  } else {
    root.TechnologyFilter = filter;
  }
}(typeof self !== "undefined" ? self : this, function (mapping) {
  // The "All" value of both dropdowns.
  var ALL = "";
  var TYPE_PARAM = "type";
  var STATUS_PARAM = "status";

  var TYPE_OPTIONS = mapping.TYPE_ORDER.slice();
  var STATUS_OPTIONS = Object.keys(mapping.STATUSES);

  function hasOwn(object, key) {
    return Object.prototype.hasOwnProperty.call(object, key);
  }

  // Keeps a value only when it is exactly one of the known keys (case-sensitive).
  function normalizeValue(value, table) {
    return typeof value === "string" && hasOwn(table, value) ? value : ALL;
  }

  // Unknown, empty or non-string values become "All", each filter on its own.
  function normalizeFilters(filters) {
    filters = filters || {};
    return {
      type: normalizeValue(filters.type, mapping.TYPES),
      status: normalizeValue(filters.status, mapping.STATUSES)
    };
  }

  // Reads ?type=…&status=… from a query string (with or without the leading "?").
  function parseFilters(search) {
    var params = new URLSearchParams(typeof search === "string" ? search : "");
    return normalizeFilters({
      type: params.get(TYPE_PARAM),
      status: params.get(STATUS_PARAM)
    });
  }

  // The query string for the filters ("?type=…", "" when none is active).
  // Other parameters of existingSearch are kept; "All" removes its parameter.
  function serializeFilters(filters, existingSearch) {
    var normalized = normalizeFilters(filters);
    var params = new URLSearchParams(typeof existingSearch === "string" ? existingSearch : "");
    params.delete(TYPE_PARAM);
    params.delete(STATUS_PARAM);
    if (normalized.type !== ALL) params.set(TYPE_PARAM, normalized.type);
    if (normalized.status !== ALL) params.set(STATUS_PARAM, normalized.status);
    var query = params.toString();
    return query ? "?" + query : "";
  }

  function isActive(filters) {
    var normalized = normalizeFilters(filters);
    return normalized.type !== ALL || normalized.status !== ALL;
  }

  // item has a `type` and a `status`; both filters must match, "All" matches anything.
  function matches(item, filters) {
    var normalized = normalizeFilters(filters);
    return (normalized.type === ALL || item.type === normalized.type)
      && (normalized.status === ALL || item.status === normalized.status);
  }

  function countMatches(rows, filters) {
    return rows.filter(function (row) {
      return matches(row, filters);
    }).length;
  }

  function summaryText(shown, total) {
    return "Showing " + shown + " of " + total + " technologies";
  }

  return {
    ALL: ALL,
    TYPE_OPTIONS: TYPE_OPTIONS,
    STATUS_OPTIONS: STATUS_OPTIONS,
    normalizeFilters: normalizeFilters,
    parseFilters: parseFilters,
    serializeFilters: serializeFilters,
    isActive: isActive,
    matches: matches,
    countMatches: countMatches,
    summaryText: summaryText
  };
}));
