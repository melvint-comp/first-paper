# Add an office

First Paper reads each office's rules from one JSON file. The solver never changes. This guide is for a developer, or a careful volunteer who can edit JSON.

A new state needs data only. `tests/new-state.mjs` proves it: it adds a made-up state and runs the whole site in Chrome. A new goal, such as "get a library card", also needs a small change to question 2 in `app/main.mjs`, which offers only an ID card and a birth certificate.

## The four steps

1. Save the official pages you use, for example in `sources/`.
2. Write `offices/<office-id>.json`.
3. Add new papers to `offices/items.json`, and the office to `offices/journeys.json`.
4. Run the checks at the end of this page.

## 1. Papers: `offices/items.json`

```json
"ga_id_card": {"label": "Georgia ID card", "kind": "paper", "group": "photo", "hint": "Not expired"}
```

| Field | Meaning |
|---|---|
| `label` | What a visitor sees. Write it so it fits inside a sentence. |
| `kind` | `paper`, `fact` (something you know), `helper` (another person) or `situation`. A route that uses a helper or a situation is always shown as "it depends on". |
| `group` | The heading it appears under. The headings are in `journeys.json`. |
| `hint` | A condition, such as "From the last 90 days". |
| `short` | A shorter name for diagrams. |
| `acts` | For helpers: a phrase such as "a parent asks for the birth certificate". |
| `shape` | `card`, `certificate` or `booklet`, for papers that an office gives. |

If the same paper has different conditions at two offices, make two papers. Never let one tick mean two things.

## 2. The office: `offices/<office-id>.json`

```json
{
  "format": "first-paper-office/1",
  "id": "ex-id",
  "name": "Example State ID cards",
  "office": "Example State ID Office",
  "jurisdiction": "Example State",
  "network": "ex_id_cards",
  "scope": "Adults who live in Example State and want a first ID card.",
  "sources": {
    "page": {"title": "How to apply", "url": "https://example.com/id", "type": "official page",
             "dated": null, "checked": "2026-12-26", "saved": "ex_id.html"}
  },
  "notes": [{"text": "Photocopies are not accepted.", "source": "page", "quote": "No photocopies."}],
  "procedures": [
    {"id": "first", "label": "Apply for an ID card", "gives": ["ex_id_card"], "requires": [
      {"id": "birth", "label": "Birth certificate", "source": "page", "quote": "Bring a birth certificate.",
       "anyOf": ["ex_birth_certificate"]},
      {"id": "address", "label": "Two address papers, or a shelter letter", "source": "page", "quote": "Bring two papers.",
       "anyOf": ["shelter_letter", {"count": 2, "of": ["bank_statement", "utility_bill", "lease"]}]}
    ]}
  ]
}
```

**"And" and "or".** Every entry in `requires` is needed. Inside `anyOf`, one alternative is enough:

| Written as | Means |
|---|---|
| `"lease"` | This paper is enough. |
| `["expired_id", "utility_bill"]` | Both together. |
| `{"count": 2, "of": [...]}` | Any two of these. `count` can be 2 or 3. |

**Exceptions.** A different way to get the same paper is another entry in `procedures`. Examples: a parent asks, or someone leaving prison uses release papers.

**Sources.** Every requirement needs an exact `quote` and a `source`.

- `type` is `official page`, `official form`, `official flyer`, `official form, unofficial copy`, `regulation`, `regulation, unofficial copy`, or `law, unofficial copy`. An unofficial copy also needs `host`.
- `dated` is the date the source gives, or `null`. `checked` is the day you read it.
- Use `also` for more quotes that support the same requirement.

**Incomplete lists.** Do not guess what a list leaves out.

- `open`: the source says "such as" or "including", so other papers may count.
- `omits`: papers that are on the official list but not in First Paper.

**Conflicts.** When two official sources disagree, record both. Add `conflicts` to the procedure or the requirement:

```json
"conflicts": [{"id": "returned", "text": "One page says X. The form says Y.",
  "reading": "First Paper follows the form, because it is what the office asks you to send. Call the office first.",
  "evidence": [{"source": "page", "quote": "..."}, {"source": "form", "quote": "..."}]}]
```

Add `items` if the conflict matters only for some papers. The site shows the conflict whenever a route depends on it.

To choose a reading, use this order: law or regulation, the office's current form, the office's current web page, general state pages, flyers. Say why in `reading`. "It is newer" is not enough on its own: a later date does not make a page more authoritative. If you cannot tell which source is right, say so and tell people to ask the office.

**Unclear ways.** If you cannot tell whether a way is really open, set `"certainty": "unclear"`, with `why` and `evidence`. The solver never counts it as a route. The site lists it under "ask the office".

## 3. The journey: `offices/journeys.json`

- `issues`: which papers this office may give. A rule desk that claims to give anything else is refused.
- `places`: for a new state, its name, its birth certificate office and paper, and its ID card office and paper.
- `notFor`: papers that someone born there cannot have, so that they are never suggested.
- `always`: offices that matter for everyone, such as the passport office.

The order in `issues` sets each desk's local port. Add new offices at the end.

## 4. Test it

```
node tools/check-sources.mjs                                  # is every quote really in its saved page?
node --test tests/format.test.mjs tests/analyse.test.mjs      # format, routes, circles, conflicts, wording
node app/serve.mjs                                            # look at it: http://127.0.0.1:8301/
```

`tests/journey.mjs` and `tests/access.mjs` run the site in Chrome. They need the challenge's official repository as an argument.

The tests take the list of places from their own `journeysAll` in `tests/load.mjs`. Add your place there. Then add two tests of your own to `tests/analyse.test.mjs`: one person who has a route, and one who does not. Work out both answers by hand from the official pages first. A quote check shows that the words exist. It does not show that you understood them.

## What the solver promises

- If it shows a route, every step follows from the rules in the files.
- If it shows no route, there is none **in the rules in the files**. A missing rule can make that answer wrong.
- For rule changes, it tries every set of up to 3 requirements, smallest first. It says when nothing was found within 3. It never calls that the smallest possible change overall.
