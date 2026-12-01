// Pure filtering logic for the Type / Status dropdowns of the radar header.
// No DOM access: shared by the browser and the unit tests.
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
  // Value of the "All types" / "All statuses" options.
  var ALL = "";

  var TYPE_VALUES = mapping.TYPE_ORDER.slice();
  var STATUS_VALUES = Object.keys(mapping.STATUSES);

  function hasOwn(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
  }

  // Keeps a value only when it is an exact match of a known value.
  function known(values, value) {
    return typeof value === "string" && values.indexOf(value) !== -1 ? value : ALL;
  }

  function normalizeFilters(obj) {
    var source = obj && typeof obj === "object" ? obj : {};
    return {
      type: known(TYPE_VALUES, hasOwn(source, "type") ? source.type : ALL),
      status: known(STATUS_VALUES, hasOwn(source, "status") ? source.status : ALL)
    };
  }

  // Accepts a query string with or without the leading "?".
  function parseFilters(search) {
    var params = new URLSearchParams(typeof search === "string" ? search : "");
    return normalizeFilters({
      type: params.get("type"),
      status: params.get("status")
    });
  }

  // Only the active filters are serialised, e.g. "type=Datastores&status=HOLD".
  function toQueryString(filters) {
    var normalized = normalizeFilters(filters);
    var params = new URLSearchParams();
    if (normalized.type !== ALL) params.set("type", normalized.type);
    if (normalized.status !== ALL) params.set("status", normalized.status);
    return params.toString();
  }

  function matches(row, filters) {
    var normalized = normalizeFilters(filters);
    var typeOk = normalized.type === ALL || row.type === normalized.type;
    var statusOk = normalized.status === ALL || row.status === normalized.status;
    return typeOk && statusOk;
  }

  function filterRows(rows, filters) {
    var normalized = normalizeFilters(filters);
    return rows.filter(function (row) {
      return matches(row, normalized);
    });
  }

  function countMatching(rows, filters) {
    return filterRows(rows, filters).length;
  }

  function isActive(filters) {
    var normalized = normalizeFilters(filters);
    return normalized.type !== ALL || normalized.status !== ALL;
  }

  function summaryText(shown, total) {
    return "Showing " + shown + " of " + total + " technologies";
  }

  return {
    ALL: ALL,
    TYPE_VALUES: TYPE_VALUES,
    STATUS_VALUES: STATUS_VALUES,
    normalizeFilters: normalizeFilters,
    parseFilters: parseFilters,
    toQueryString: toQueryString,
    matches: matches,
    filterRows: filterRows,
    countMatching: countMatching,
    isActive: isActive,
    summaryText: summaryText
  };
}));
