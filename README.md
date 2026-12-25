# First Paper

Some offices ask for a paper that only another office can give. Georgia's birth records office asks for photo ID. Georgia's ID card office asks for a birth certificate or something similar. Each page looks reasonable alone. The circle shows only when you read them together.

First Paper reads several offices' published rules. You tick the kinds of papers you have, and it finds a route, or shows where the rules go round in a circle and what might open them.

**Try it: https://melvint-comp.github.io/first-paper/** No account or AI key is needed.

**Unofficial.** This is not a government service and does not give legal advice. It covers ID cards and birth certificates in Georgia and Illinois, for adults born in one of those states. "No route found" means that none was found in the rules listed here. It never means that there is no way.

## How it works

1. You tick the kinds of papers you have. They stay in the page.
2. After you agree, the guide's agent asks each office's *rule desk* one fixed question. Each desk is its own agentic website, with its own manifest, network and read-only action.
3. The page checks every desk's reply as data, and refuses anything malformed or outside that desk's subject.
4. A small solver works out the answer in exact code. No AI model decides anything.

The site follows the [open agentic web specification](https://github.com/cognizant-ai-labs/agentic-web), MVP Profile 0.3. Any other site may ask a desk for its rules.

**Who runs the desks:** this project runs all of them. The offices do not, and no other organization takes part yet.

**With no AI key,** a fixed script plays the part of the model, so the agent network runs without one. You can add your own key for an OpenAI-compatible service. It stays in the page's memory and goes only to the address you type.

## Privacy and safety

- It asks only for kinds of papers. It never asks for names, numbers, dates or copies.
- Ticked papers are not sent to the desks and are not stored. A test checks that two visitors with different papers send identical requests.
- Desk replies are treated as untrusted. Tests cover script links, markup, planted instructions, and a desk that tries to replace another desk's rule.
- If a desk cannot be reached or is refused, the answer is "no answer yet", never "no route".

## Run it yourself

You need Node 24 and a current browser. There is nothing to install.

```
node app/serve.mjs                              # http://127.0.0.1:8301/, with the desks on the next five ports
node app/build.mjs out https://example.com/fp   # static files for one public address
```

## Test it

```
node --test                          # solver, rule format, answers
node tests/random.mjs 1 7000         # solver against an exhaustive checker
```

The tests below run the site in Chrome. They need a local copy of the [official repository](https://github.com/cognizant-ai-labs/agentic-web), here called `R`, for its Chrome driver. Set `CHROME` if your Chrome is not in the usual Windows place. Run them one after another.

```
node tests/journey.mjs "$R"          # the whole site
node tests/public-layout.mjs "$R"    # the published layout, forced reload, no service worker
node tests/slow-network.mjs "$R"     # a slow connection, and changes made while desks answer
node tests/one-address.mjs "$R"      # sites side by side on one address
node tests/access.mjs "$R"           # keyboard, screen sizes, contrast, names, motion
node tests/new-state.mjs "$R"        # a new state added with data only
node tests/faults.mjs "$R"           # plants faults, and expects the tests to notice
```

`tools/check-sources.mjs <folder>` checks that every quote is still in its source. The official pages are not copied here. Save them first, under the names given in `offices/*.json`.

## What is here

| Folder | What is in it |
|---|---|
| `offices/` | The rules: one JSON file for each office, with exact quotes, sources and dates |
| `src/` | Solver, rule checking, answers and wording |
| `app/` | The website, the desks, the build and a local server |
| `runtime/` | The challenge's official agent engine, trimmed. **Not written by this project.** See [NOTICE](runtime/NOTICE.md) |
| `tests/`, `tools/` | All tests, and the quote checker |
| `docs/` | [Add an office](docs/adding-an-office.md): the rule format, step by step |

## Known limits

- **The rules may contain errors.** They were read on 25 and 26 December 2026 and can change. No caseworker, lawyer or office has checked them. A matching quote shows that the words exist, not that we read them the way an office does.
- Some regulations, a law and one state form are cited from unofficial copies. They are labelled.
- Some official lists are open ("such as"), and some official sources disagree. The site shows where.
- Not covered: people born abroad, adopted people, renewals, REAL ID, other states, county offices and costs.
- No real AI model has been tested with it.
- The accessibility checks are automatic and basic. No screen reader user has tested it.

Found a wrong rule? Please open an issue with a link to the official source. Do not include personal details.

## Licence

[Apache-2.0](LICENSE). The files in `runtime/` come from the official repository under the same licence. The fonts in `app/fonts/`, Besley and Public Sans, are under the SIL Open Font License, included beside them.
