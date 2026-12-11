<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/banner-night.png">
    <img src="assets/banner.png" alt="Design Guard. The design rules your AI reads first, and a check for every page it makes. Brought to you by Gatori.ai" width="100%">
  </picture>
</p>

Design Guard keeps your pages from looking like every other AI-made page. It gives your AI assistant a list of design rules to read before it designs anything, and a check that scans a finished page and names each AI-looking habit it finds: the default font, the purple gradient, the three identical cards, the emoji icons, the stock headline. Each finding comes with the line it sits on and what to do in its place.

It works on landing pages, sales pages, course pages, link pages and any other web page, whether it sits on your computer or is already live.

<p align="center"><img src="assets/demo.png" alt="The Design Guard page showing a sample landing page for Maya Okafor, a made-up breathwork coach. On the left, the before version with a purple gradient and 16 habits to fix. On the right, the after version in her own colors, marked clean." width="100%"></p>

| If you are | Start with |
|---|---|
| A person who wants better-looking pages | [Quick start](#quick-start) |
| An AI agent asked to check or design a page | [AGENTS.md](AGENTS.md) |
| An AI agent asked to change this project | [AGENTS.md, "Working on the code"](AGENTS.md#working-on-the-code) |

## Quick start

**Give your assistant the link.** Open Claude Code, Codex, Cursor or any AI assistant that can run commands, and say:

> Set up github.com/Gatori-ai/design-guard for me and check my page: ...

Give it a file, a folder or a web address. Your assistant puts the folder on your computer, checks your page, and opens a report with a sample on it and your page beside it. It tells you what it found. Say "fix it" and it asks you three short questions about your taste, then fixes a copy of your page and shows you the two versions side by side. Your original page stays as it was. Nothing to download or unzip.

**Using a chat app with no files?** Copy [PROMPT.md](PROMPT.md) into a new conversation in Claude, ChatGPT or Gemini, then ask for your design or paste your page. You get the same rules, without the check and the side-by-side report.

## What it catches

The check reads your page's code and finds these with no browser and no AI involved:

1. **The default font.** Inter, Roboto, Arial or the system font on everything.
2. **The purple-to-blue gradient.** The most common color choice on AI-made pages.
3. **Gradient headline text.**
4. **Emoji as icons.** A rocket on the button, check marks down the list.
5. **Everything centered.**
6. **Three identical cards.**
7. **Rounded corners and soft shadows on everything.**
8. **Glass blur panels.**
9. **Stock hero phrases.** "Unlock your potential" and its cousins.
10. **The hover grow.**
11. **Small body text.**
12. **Faint text.** Gray on white that nobody can read.
13. **A small label above every headline.**
14. **The long bullet list.**
15. **Stand-in proof.** Five stars from "Sarah M.".
16. **Buttons that go nowhere.**

Nine more habits take a pair of eyes: the stock section order, a palette with no color in charge, a subhead that repeats the headline, invented proof, a page never opened on a phone. Every report lists them as questions, and your assistant answers each one by looking at the page.

All 25, with how to spot each one, why it gives a page away and what to do in its place, are in [rules/design-rules.md](rules/design-rules.md). It is written in plain language. Read it once and you will see these habits everywhere.

## Your taste, written down once

The first time your assistant designs or fixes something, it asks three questions: which colors you already use, which site you admire, and what feeling you want in three words. It writes your answers into [brand.md](brand.md) and reads that file before every design from then on, so each page starts from your taste. Change any line whenever you like.

## Commands

```
node bin/guard.mjs serve --open       the page (your assistant starts it for you)
node bin/guard.mjs check <page>       name every habit in a page, with the line and the fix
node bin/guard.mjs add <page>         keep a before copy and an after copy to fix
node bin/guard.mjs status             your kept pages and what is left to fix, as JSON
```

`<page>` is an HTML file, a folder, or an address that starts with http. Try it on the sample: `node bin/guard.mjs check demo/before` finds 16 habits, and `node bin/guard.mjs check demo/after` comes back clean.

## What is in the folder

```
AGENTS.md        how an AI agent checks, fixes and designs pages here
PROMPT.md        the rules as one prompt for any chat app
brand.md         your colors, a site you admire, the feeling you want
rules/           the design rules and the anti-AI writing rules
demo/            a sample page, before and after
pages/           your pages (git ignores this folder)
bin/, src/, web/ the command line, the check, the report page
test/            npm test
```

Your pages stay on your computer. The check contacts the web address you give it and nothing else. Nothing is sent anywhere except to the AI assistant you already use.

## What it cannot do

The check reads code. It cannot see a picture, judge whether a layout is beautiful, or know whether a testimonial is true. A page built entirely by scripts in the browser has to be saved first, and your assistant knows how. A clean check means the common habits are gone. Good design still comes from the rules, your taste and a person looking at the page.

## Part of a larger system

Design Guard is one of the free tools from Gatori, each one a part of a business run with an AI assistant. [Idea Tester](https://github.com/Gatori-ai/idea-tester) tests the offer before you build its page. [Embed Anywhere](https://github.com/Gatori-ai/embed-anywhere) puts the finished page on your site. More at [gatori.ai](https://gatori.ai).

MIT license.
