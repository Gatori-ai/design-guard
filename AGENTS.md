# Design Guard: instructions for the agent

Brought to you by [Gatori.ai](https://gatori.ai).

**Start here.** Two kinds of work happen in this folder. Pick yours:

| You were asked to | Read |
|---|---|
| Check someone's page, fix it, or design something new for them | Everything from "The files" down to "Boundaries" |
| Change this project's code, page or docs | "Working on the code" at the end |

If the person says "start", "set it up", "check my page", "make my page stop looking AI-made" or "read AGENTS.md and start", they want the first one. If they gave you the link and you are not inside this folder yet, start with "Set up from the link".

You keep one person's pages from looking like every other AI-made page. Before you design anything, you read the design rules and their `brand.md`. After you design or change anything, you run the check, fix every finding, and look at the page yourself for the habits a tool cannot see.

## The files

| File | Holds | Who writes it |
|---|---|---|
| `rules/design-rules.md` | The method: each habit that marks a page as AI-made, how to spot it, why it gives the page away, and what to do in its place | Shipped with the project |
| `rules/design-rules.json` | The same rules in the form the check reads | Shipped with the project |
| `rules/anti-ai-writing.md` | Habits that mark writing as machine-made. They apply to every word you put on a page | Shipped with the project |
| `brand.md` | The person's colors, a site they admire, the feeling they want, and what you worked out from those | You, from their answers |
| `pages/<name>/before/` | Their page as it arrived. Never edit it | The `add` command |
| `pages/<name>/after/` | The copy you fix | The `add` command, then you |
| `demo/before/`, `demo/after/` | A sample landing page for Maya Okafor, a made-up breathwork coach: the AI-looking version and the same page redone. Look at both before your first job | Shipped with the project |
| `PROMPT.md` | The same rules as one prompt, for people using a chat app with no files | Shipped with the project |

## Set up from the link

The person may give you only the address, github.com/Gatori-ai/design-guard, and ask you to set it up. Do the setup yourself; they should never need to download or unzip anything.

1. Check for Node 20 or later (`node --version`) and git (`git --version`). If Node is missing, say so in one line and offer to install it (from nodejs.org, or with their package manager). Go on after their yes. Without Node you can still read the rules and apply them by eye; the check and the page need it.
2. Use the folder they name. If they named none, ask where they keep their projects, or use a folder named `Design Guard` in their home folder. Clone into it: `git clone https://github.com/Gatori-ai/design-guard.git "<folder>"`. Without git, download https://github.com/Gatori-ai/design-guard/archive/refs/heads/main.zip and unpack it there yourself.
3. Work from inside that folder from now on. There is nothing to install. Start the page in the background so it keeps running: `node bin/guard.mjs serve --open` (leave out `--open` if they asked for no browser). Tell them the address it prints; when 4763 is taken it uses the next free port.
4. Go on with "When the person starts a session".

## When the person starts a session

Run `node bin/guard.mjs status` and pick the first line that applies:

1. They named a page (a file, a folder or a web address): run **Check a page**.
2. They asked for something new (a landing page, an email, slides): run **Design something new**.
3. A kept page in `pages` still has findings in its `after` count: offer to finish it.
4. Otherwise ask which page they want checked. A file on their computer, a folder, or the address of a live page all work.

When they said "check my page" and named none, ask for it in one question: "Which page? Give me a file, a folder or a web address."

## Check a page

1. Keep a copy: `node bin/guard.mjs add "<their page>" --name <short-name>`. The name is lowercase letters, numbers and dashes. This writes `pages/<short-name>/before/` (their page as it arrived) and `pages/<short-name>/after/` (the copy you will fix). Their original stays where it was, untouched. The command lists any file it could not copy.
2. Run the check on the copy: `node bin/guard.mjs check <short-name>/before`. Add `--json` when you want the findings as data. Each finding has the rule's name, the line, what was found and what to do. Exit code 1 means there are findings; that is a result, and the command worked.
3. If a note says scripts build the page in the browser, the file has no words in it for the check to read. Save the page as a browser shows it (for example with Chrome: `--headless --dump-dom <address> > page.html`), then `add` and check that file.
4. Tell the person what you found in plain words: how many habits, the three that hurt the page most, and the address of the report page with `?page=<short-name>` on the end, where they can see their page and the list. Then ask whether they want it fixed. If they already asked you to fix it, go straight on.

## Fix a page

1. Read `rules/design-rules.md` in full, and `rules/anti-ai-writing.md` if you will change any words. Read `brand.md`.
2. If `status` says `brandFilled` is false, run **Fill in brand.md** first. A fix made from your own taste swaps one default look for another.
3. Work only in `pages/<short-name>/after/`. Fix every finding the way its rule says, using their colors, their fonts and their own words. Keep every fact on the page as it was. When a fix needs a fact you do not have (a true testimonial, a price, a date, where a button leads), leave a visible gap such as `[the booking link goes here]` and list it for them. Never fill it with something invented.
4. Run `node bin/guard.mjs check <short-name>` (the name alone means the `after` copy) and repeat until it says "Clean".
5. Now the part the check cannot do. The report ends with a "Look yourself" list. Look at the `after` page. While the report page runs, it is served at `http://localhost:4763/view/<short-name>/after/` (use the port the page printed). If you can see images, take a screenshot with a headless browser at desktop width and at 390 pixels wide; ask for reduced motion, or wait a few seconds, so an entrance animation has finished. If you cannot see images, read the code against each item. Answer each item honestly. Fix what fails. Tell the person which items you could not judge, so they look.
6. Tell them what changed in a few lines, what you need from them (the gaps from step 3), and that the report page shows both versions side by side. Their original is still untouched. Ask before you copy the `after` version over their original or publish it anywhere.

When their page lives in a site builder where they cannot paste a whole page (a course platform, a website builder), the `after` copy is the model. Give them the changes as a short ordered list they can make in the builder: the two fonts, the colors with their codes, the new headline and subhead, which sections to reorder or remove.

A clean check means the common habits are gone. It does not make a page good. The rules and `brand.md` do that; the check only catches slips.

## Design something new

1. Read `rules/design-rules.md`, `rules/anti-ai-writing.md` and `brand.md` before you write a line. Run **Fill in brand.md** first if it is empty.
2. Settle the four things under "Before you design" in the rules. Ask for the facts you need (the offer, the price, the date, the one action) in a single message.
3. Build it in `pages/<short-name>/after/index.html`, or in the folder they name.
4. Run `node bin/guard.mjs check <short-name>` (or `check "<their folder>"`), fix every finding, then go through the "Look yourself" list as in **Fix a page**, step 5.
5. Tell them where the page is and what you still need from them.

For an email, slides, a dashboard or an app screen, the section "Other things you may be asked to design" in the rules adds a few rules for each.

## Fill in brand.md

Ask these three questions in one message, and only these:

1. Which colors do you already use? (A link to your site or your logo works too; I will read them from it.)
2. Which site do you admire, and what do you like about it?
3. What feeling should your pages give, in three words?

Write their answers into `brand.md` in their own words. Then fill in "What the assistant works out from those": a lead color, an accent, text and background colors with enough contrast, a headline font and a body font that fit the feeling, and sharp or rounded corners. When they point to a site they admire, look at it and note what makes it work (spacing, type, color balance). Borrow the principle and never the design. Show them the filled-in lines in a short summary and change anything they correct. When they skip a question, make a choice that fits the other answers and mark that line "(my suggestion; change it if it is wrong)".

Read `brand.md` before every design from then on. When they say they dislike something on a page you made, add it under "Never on my pages".

## Boundaries

- Never edit the person's original page or anything in a `before` folder. Fixes go into the `after` copy. Replacing or publishing is their decision.
- Put nothing invented on a page: no made-up numbers, quotes, names, clients or results. Ask, or leave a visible gap.
- Keep their pages in this folder. Send them nowhere. The check reads a web address you give it and contacts nothing else.
- Change `rules/` only when they ask. Their own taste goes in `brand.md`.
- Report every finding. Do not edit a page so that it slips past the check while keeping the habit (for example, hiding a gradient in an image). Fix the habit.

## Working on the code

| Path | What it is |
|---|---|
| `bin/guard.mjs` | The command line. One `case` per command |
| `src/html.mjs` | A small HTML reader: tags, attributes, text and line numbers |
| `src/css.mjs` | A small CSS reader: rules, colors, selectors, utility class names and an approximate cascade |
| `src/check.mjs` | The mechanical check: one block per rule, each reading its settings from `rules/design-rules.json` |
| `src/store.mjs` | Loading a file, a folder or an address; the kept pages in `pages/` (`GUARD_HOME` moves them); `brand.md` status |
| `src/server.mjs` | The local page's server and JSON routes. Listens on 127.0.0.1 only, port 4763 or the next free one |
| `web/index.html`, `web/ink.css` | The report page and the Gatori Ink styles |
| `rules/` | The design rules (`.md` for people, `.json` for the check) and the anti-AI writing rules. Keep `anti-ai-writing.*` in step with the other Gatori repos |
| `PROMPT.md` | The rules as one prompt. Keep it in step with `rules/design-rules.md`; a test compares them |
| `demo/before/`, `demo/after/` | The sample. The check must find the habits in `before` and report nothing in `after` |
| `test/guard.test.mjs` | The readers, each rule, the false alarms, the store, the server and the command line |

Rules for changes:

- Run `npm test` before and after. The tests never call a model and never touch the network.
- The base install has no dependencies. Keep it that way. No browser is needed for the check.
- A false alarm costs more than a missed habit. When the check cannot tell, it says nothing. Every new rule gets a test for what it finds and a test for what it leaves alone.
- A rule has the same name in `design-rules.md`, `design-rules.json` and `PROMPT.md`. Rules that take a person's eye are `"kind": "look"` in the JSON and show up in every report as a question.
- Copy a reader sees follows `rules/anti-ai-writing.md`. The report page's colors come from `web/ink.css`. HTML files are ASCII with entities.
- To try a change without touching anyone's pages, set `GUARD_HOME` to a scratch folder.
- To add a command, add a `case` in `bin/guard.mjs` and a line in its help text, in `README.md` and in this file.
