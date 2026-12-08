# Motivation

At [Zalando](http://zalando.de), we maintain a [public Tech
Radar](http://zalando.github.io/tech-radar/) to help our engineering teams
align on technology choices. It is based on the [pioneering work
by ThoughtWorks](https://www.thoughtworks.com/radar).

This repository contains the code to generate the visualization:
[`radar.js`](/docs/radar.js) (based on [d3.js v7](https://d3js.org)).
Feel free to use and adapt it for your own purposes.

> [!NOTE]
> Since v0.12, we're using d3.js v7. See [related PR](https://github.com/zalando/tech-radar/pull/197/files)
> if you need to apply changes in your fork.

## Usage

1. include `d3.js` and `radar.js`:

```html
<script src="https://d3js.org/d3.v7.min.js"></script>
<script src="https://zalando.github.io/tech-radar/release/radar-0.12.js"></script>
```

2. insert an empty `svg` tag:

```html
<svg id="radar"></svg>
```

3. configure the radar visualization:

```js
radar_visualization({
  repo_url: "https://github.com/zalando/tech-radar",
  svg_id: "radar",
  width: 1450,
  height: 1000,
  scale: 1.0,
  colors: {
    background: "#fff",
    grid: "#bbb",
    inactive: "#ddd"
  },
  // Some font families might lead to font size issues
  // Arial, Helvetica, or Source Sans Pro seem to work well though
  font_family: "Arial, Helvetica",
  title: "My Radar",
  // Optional: show a logo image instead of the text title. `title` is then
  // used as the image's accessible label. `title_suffix` is drawn after the logo.
  // title_logo: { url: "images/my-logo.svg", width: 198, height: 39 },
  // title_suffix: "Tech Radar",
  // Optional: vertical space between the title header and the radar (default 40).
  // header_gap: 40,
  // Optional: gradient band behind the title. `width` defaults to reaching the
  // right edge of the radar; set `title_banner: null` to disable the band.
  // title_banner: { height: 51, from: "#000000", to: "#e9041e", text_color: "#fff" },
  // Optional: blurred glow behind the title instead of a banner (disabled by
  // default; set `title_banner: null` too, as the banner wins when both are set).
  // It starts away from the logo,
  // so the logo is not blurred. `width` defaults to reaching the right edge.
  // title_blur: { color: "#6046ff", radius: 12, height: 51, text_color: "#fff" },
  quadrants: [
    { name: "Bottom Right" },
    { name: "Bottom Left" },
    { name: "Top Left" },
    { name: "Top Right" }
  ],
  rings: [
    { name: "INNER",  color: "#5ba300" },
    { name: "SECOND", color: "#009eb0" },
    { name: "THIRD",  color: "#c7ba00" },
    { name: "OUTER",  color: "#e09b96" }
  ],
  print_layout: true,
  links_in_new_tabs: true,
  // Optional: function(entry, event) called when a blip or its legend entry is clicked.
  // on_entry_click: function (entry) { console.log(entry.id, entry.label); },
  // Optional: function(entry) returning true for entries to dim (see below).
  // is_dimmed: function (entry) { return entry.ring === 3; },
  entries: [
   {
      label: "Some Entry",
      quadrant: 3,          // 0,1,2,3 (counting clockwise, starting from bottom right)
      ring: 2,              // 0,1,2,3 (starting from inside)
      moved: -1             // -1 = moved out (triangle pointing down)
                            //  0 = not moved (circle)
                            //  1 = moved in  (triangle pointing up)
                            //  2 = new       (star)
   },
    // ...
  ]
});
```

Entries are positioned automatically so that they don't overlap. The "scale" parameter can help
in adjusting the size of the radar.

`radar_visualization()` returns a handle with one method, `set_dimmed(fn)`. Entries
for which `is_dimmed(entry)` (or the `fn` passed later to `set_dimmed`) returns true
fade to 15% opacity and become inert: no click, no hover bubble, and their legend
links leave the tab order. `set_dimmed(fn)` re-applies the new predicate in place,
without redrawing, so blips never move. Pass `null` to clear the dimming.

As a working example, you can check out `docs/index.html` &mdash; the source of our [public Tech
Radar](http://zalando.github.io/tech-radar/).

## Architecture

The radar entries are stored in a PostgreSQL `technologies` table
(`number`, `title`, `description`, `type`, `status`, `trend`). A small
Express server (`server/`) serves the front end in `docs/` and exposes
`GET /api/technologies`, which returns every technology ordered by `number`.
Query parameters are ignored.
`docs/index.html` builds the radar from that endpoint; the mapping from
`type` / `status` / `trend` to quadrant / ring / moved lives in
`docs/technology-mapping.js`. `docs/config.json` only holds the radar `date`.

`POST /api/technologies` adds a technology from the page's "Add a technology"
form. The JSON body holds `title` (1–60 characters), `description` (1–280
characters), `type`, `status` and `trend` (one of the values in
`docs/technology-mapping.js`). `number` is never accepted from the client: the
database assigns the next one. A valid request returns `201` with the created
row; an invalid one returns `400` with `{ "errors": { "<field>": "<message>" } }`.
The rules live in `docs/technology-validation.js`, which both the server and
the browser load, so client-side and server-side checks are identical.
Clicking a blip or a legend entry opens an overlay with the technology's details.
The overlay has a "Delete" button that, after a confirmation, calls
`DELETE /api/technologies/:number`. The server removes the technology and moves
every technology numbered after it down by one, in a single transaction, so
numbers stay contiguous; the page then reloads the radar. The endpoint returns
`204` on success, `400` when `:number` is not a positive integer and `404` when
no technology has that number.

- `db/migrations/` holds the SQL schema; `node db/migrate.js` runs it and is safe to run more than once.
- `node db/seed.js` loads `db/seed-data.json`, but only into a fresh table (no rows and no number ever issued), so redeploys never duplicate data. Numbers are reused after a delete (later technologies shift down), but the seed never runs again once the table has been used, even if every technology is deleted.

### Filters

The Type and Status dropdowns in the header dim the technologies that do not
match (both filters combine with AND), using the data already loaded from
`GET /api/technologies`. A "Showing N of M technologies" counter sits under the
dropdowns, and a "Reset" link appears while a filter is active. The selection is
kept in the URL as `?type=Datastores&status=HOLD` (updated with `replaceState`),
and unknown values are ignored on load. The logic lives in
`docs/technology-filter.js`.

### Look and feel

The "Theme" button at the bottom left of the page switches between the
`upsun` look (the default, also used when nothing valid is saved) and the
`societe-generale` look. The choice is saved in the browser's `localStorage` (`radar-theme`) and restored on
the next visit. The radar's colours are set inline by d3, so each theme is a set
of options for `radar_visualization()` defined in `docs/theme-switcher.js`
(`colors`, `font_family`, `ring_colors`, `title_banner`, `title_blur`, `title`,
`title_logo` and `title_suffix`). Both themes draw a logo in the header followed
by the `title_suffix` text: `docs/images/societe-generale-logo.svg` and the
Upsun mark in `docs/images/upsun-logo.svg` (drawn in white to read on the dark
background). The Société Générale theme puts the text on a gradient banner; the
Upsun theme has no banner and draws a purple blur behind the text instead, kept
away from the logo so that the logo stays sharp. Each theme has its own `title`, which is the
logo's accessible label; `colors` may also hold the optional `text`, `date` and
`tooltip` keys. The page around the radar is restyled by `docs/theme-upsun.css`,
whose rules are all scoped under `html[data-theme="upsun"]`. To add a theme, add
its name to `THEMES` and its options to `RADAR_OPTIONS` in
`docs/theme-switcher.js`, then add a stylesheet scoped by its `data-theme`
value. The Upsun palette is an approximation of upsun.com.

## Deployment

### Deploying on Upsun

The repository ships an Upsun configuration in `.upsun/config.yaml`: a Node.js application running the Express server, a PostgreSQL service exposed through the `database` relationship, and a deploy hook that runs the migration and then the seed. To deploy it, create a project and push:

```
upsun project:create
upsun push
```

Alternatively, connect the GitHub repository to your Upsun project so that every push is deployed automatically.

## Local Development

1. install dependencies:

```
npm install
```

2. point `DATABASE_URL` at a PostgreSQL database (create it first, e.g. with `createdb techradar`):

```
export DATABASE_URL=postgres://user:password@localhost:5432/techradar
```

3. create the schema and load the seed data (both commands are safe to re-run):

```
npm run migrate
npm run seed
```

4. start the server (set `PORT` to change the default port):

```
npm start
```

5. open the radar in your browser:

```
http://localhost:3000/
```

Run the tests and the linter with:

```
npm test
npm run lint
```

## License

```
The MIT License (MIT)

Copyright (c) 2017-2025 Zalando SE

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```
