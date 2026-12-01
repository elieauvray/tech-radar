// Type / Status filters of the radar page. Pure logic, shared by the browser
// and the tests: which technologies match, how the filters are read from and
// written to the URL query string (?type=Datastores&status=HOLD).
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("./technology-mapping.js"));
  } else {
    root.TechnologyFilters = factory(root.TechnologyMapping);
  }
}(typeof self !== "undefined" ? self : this, function (TechnologyMapping) {
  // value of a filter that lets everything through ("All types" / "All statuses")
  var ALL = "";

  var TYPE_OPTIONS = TechnologyMapping.TYPE_ORDER.slice();
  var STATUS_OPTIONS = Object.keys(TechnologyMapping.STATUSES);

  // Only exact, case-sensitive known values are accepted.
  function knownValue(options, value) {
    return typeof value === "string" && options.indexOf(value) !== -1 ? value : ALL;
  }

  function reset() {
    return { type: ALL, status: ALL };
  }

  // Reads the filters from a query string such as "?type=Datastores&status=HOLD".
  // Unknown values, and a missing or non-string `search`, give "All".
  function parseFilters(search) {
    if (typeof search !== "string") return reset();
    var params = new URLSearchParams(search);
    return {
      type: knownValue(TYPE_OPTIONS, params.get("type")),
      status: knownValue(STATUS_OPTIONS, params.get("status"))
    };
  }

  // Returns the query string ("?a=b", or "" when empty) obtained by setting or
  // removing only `type` and `status` in `currentSearch`; other params are kept.
  function buildSearch(currentSearch, filters) {
    var params = new URLSearchParams(typeof currentSearch === "string" ? currentSearch : "");
    var current = filters || reset();
    ["type", "status"].forEach(function (key) {
      if (current[key]) {
        params.set(key, current[key]);
      } else {
        params.delete(key);
      }
    });
    var query = params.toString();
    return query ? "?" + query : "";
  }

  function isActive(filters) {
    return Boolean(filters) && (filters.type !== ALL || filters.status !== ALL);
  }

  // item = { type, status }; both filters must match (AND).
  function matches(filters, item) {
    var current = filters || reset();
    if (current.type !== ALL && item.type !== current.type) return false;
    if (current.status !== ALL && item.status !== current.status) return false;
    return true;
  }

  // items = [{ type, status }, ...]
  function countMatching(filters, items) {
    return items.filter(function (item) {
      return matches(filters, item);
    }).length;
  }

  return {
    ALL: ALL,
    TYPE_OPTIONS: TYPE_OPTIONS,
    STATUS_OPTIONS: STATUS_OPTIONS,
    parseFilters: parseFilters,
    buildSearch: buildSearch,
    isActive: isActive,
    matches: matches,
    countMatching: countMatching,
    reset: reset
  };
}));
