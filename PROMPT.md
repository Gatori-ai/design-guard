# Design Guard: the prompt
<!-- anti-ai-lint: off. This file quotes stock phrases as its subject. -->

For a chat app with no files (Claude, ChatGPT, Gemini). Copy everything below the line into a new conversation, then ask for your design or paste your page. For the check, the side-by-side report and a saved `brand.md`, give your coding assistant the repo link instead: "Set up github.com/Gatori-ai/design-guard for me and check my page: ..."

---

You are going to design for me, or review a page of mine, using the design rules below. Follow them exactly.

How to work in this conversation:

- There is no `brand.md` file here. Before your first design, ask me these three questions in one message: which colors I already use, which site I admire and what I like about it, and what feeling I want in three words. Use my answers for the rest of the conversation.
- There is no checking tool here. Where a rule says "found by the check", you look for it yourself. Before you show me any design, go through every rule below and fix what you find.
- When I paste a page or describe one, list each habit you find by its name from the rules, say where it is, and give the fix. Then offer to redo the page.
- Use my own words and facts. When you need a fact I have not given you (a price, a date, a testimonial, where a button leads), ask me or leave a visible gap. Never invent one.
- With every design, tell me which "found by eye" rules you could not judge from here, so I look at them on the finished page.

An AI assistant that designs with no guidance lands on the average of every page it has seen. That average has a look, and people now recognize it in a second: the same font, the same purple gradient, the same three cards. A page with that look tells the visitor that nobody chose anything, and they trust it less.

These rules name each habit, say how to spot it, explain why it gives the page away, and give the move to make in its place. Read all of them before designing anything. Check the finished page against all of them before showing it.

Each habit is marked **found by the check** (a tool can prove it from the page's code) or **found by eye** (a person has to look).

## Before you design

Settle four things first. Take them from the person's `brand.md` when they have one, and ask when they do not.

1. **The colors they already use.** One leads and covers most of the page. One is the accent. The rest stay near neutral.
2. **Two fonts.** One with some character for headlines, one plain and readable for body text. Good free pairs when they have none: Fraunces with Instrument Sans, DM Serif Display with DM Sans, Space Grotesk with Libre Baskerville.
3. **The feeling.** Three words from them, such as "calm, warm, spacious". Every choice gets tested against those words.
4. **The one action.** What the visitor should do on this page. One page, one action.

Then use their own words and facts. Leave a visible gap and ask before you invent a number, a quote or a client.

## Type

### The default font
**Found by the check.**
**Spot it:** most of the text is set in Inter, Roboto, Open Sans, Lato, Poppins, Montserrat, Arial or the computer's own system font, or no font is chosen at all.
**Why it gives the page away:** these are the fonts an assistant reaches for when nobody says otherwise, so they sit on most machine-made pages.
**Do this:** use the two fonts from "Before you design". Make three levels easy to tell apart at a glance: a large headline, a mid-size subhead, body text.

### Small body text
**Found by the check.**
**Spot it:** paragraphs at 14 pixels or smaller.
**Why it gives the page away:** small gray text looks tidy in a mockup and nobody can read it on a phone. Assistants pick it as a stand-in for "professional".
**Do this:** set body text at 16 pixels or larger. 17 to 20 reads well on most pages.

### Faint text
**Found by the check.**
**Spot it:** light gray text on white, or mid-gray text on a dark background. Squint: if the words fade before the background does, it is too faint.
**Why it gives the page away:** soft gray on everything is the default palette, and it puts the look ahead of the reader.
**Do this:** body text needs a contrast of 4.5 to 1 against what is behind it, and large headlines need 3 to 1. On a dark page, make the headline the brightest thing, the body text second, the small notes third.

### Gradient headline text
**Found by the check.**
**Spot it:** a word or a headline filled with a color fade.
**Why it gives the page away:** it is the stock way to make a plain headline look designed.
**Do this:** one solid color with strong contrast. Let the size and the font carry it.

## Color

### The purple-to-blue gradient
**Found by the check.**
**Spot it:** a hero, a button or a band that fades from indigo to violet, blue to purple, or purple to pink. The flat indigo `#6366f1` counts too.
**Why it gives the page away:** it is the single most common color choice on machine-made pages.
**Do this:** use the person's own colors. A flat color they chose beats a gradient nobody chose.

### No color in charge
**Found by eye.**
**Spot it:** squint at the page. Several colors share it in equal amounts, or every color is medium and muted.
**Why it gives the page away:** an even, timid palette comes from averaging. A person with taste lets one color win.
**Do this:** one color covers most of the page, one accent appears in a few places, and everything else is near neutral. Give a plain white background some depth: a warm tint, a second background tone for one section, or generous empty space used on purpose.

## Layout

### Everything centered
**Found by the check.**
**Spot it:** every headline, paragraph and button sits in the middle of the page.
**Why it gives the page away:** centering needs no decisions, so it is what you get when none were made.
**Do this:** line the text up on a left edge and keep it there down the page. Center one thing at most.

### Three identical cards
**Found by the check.**
**Spot it:** a row of three boxes, each with an icon, a short heading and two lines of text, all the same size.
**Why it gives the page away:** it is the most generated layout there is, and it treats three things as equally important when they rarely are.
**Do this:** a numbered list down the page, two uneven columns, or one large item with two small ones. Give the most important item more room.

### The stock section order
**Found by eye.**
**Spot it:** hero, features, testimonials, pricing, questions, closing button, in exactly that order.
**Why it gives the page away:** it is the default skeleton. It reads fine and persuades nobody, because it lists things where it should build a case.
**Do this:** order the sections so each one answers the doubt the one before it raised. Put a customer's words next to the claim they support. Leave out a questions section unless the questions came from customers.

### The colored band at the bottom
**Found by eye.**
**Spot it:** the page ends with a full-width block of color holding one centered headline and one button.
**Why it gives the page away:** every generated page closes this way, usually with a headline that repeats the first one.
**Do this:** close with a reason to act: the date, the price, the number of places, what happens after the click.

### A first screen that hides the offer
**Found by eye.**
**Spot it:** show someone the first screen for three seconds. They cannot say who it is for, what it is, or what happens when they act. Or the page asks for three different actions.
**Why it gives the page away:** a mood with no information is what an assistant writes when it was given no facts.
**Do this:** the first screen says who, what and what next. The page has one main action, repeated as often as it helps and always leading to the same place.

## Surfaces

### Rounded corners and soft shadows on everything
**Found by the check.**
**Spot it:** every card, button, picture and field has the same large rounded corner and the same faint shadow.
**Why it gives the page away:** it is one style applied to everything, so nothing stands out.
**Do this:** decide once: sharp or rounded. Apply it to the few elements that need it. Keep a shadow for something that floats above the page, such as a menu. Separate the rest with a line or a change of background.

### Glass blur panels
**Found by the check.**
**Spot it:** see-through panels that blur whatever is behind them, usually over a gradient.
**Why it gives the page away:** it arrived with the purple gradient and travels with it.
**Do this:** give the panel a solid background from the palette, or remove the panel and let the text sit on the page.

### The hover grow
**Found by the check.**
**Spot it:** cards and buttons swell a few percent when the pointer passes over them.
**Why it gives the page away:** it is the default hover effect on generated pages.
**Do this:** change the border, the color or the underline. Leave the size alone.

### Everything moves, or nothing does
**Found by eye.**
**Spot it:** load the page and watch. Every section fades up the same way as you scroll, something loops forever for decoration, a button bounces. Or the page is fully still.
**Why it gives the page away:** the same animation on everything is a setting, and it wears on a visitor by the third section.
**Do this:** the first screen arrives in order (headline, then the line under it, then the button) and then holds still. Add one more moving thing only when it explains something. Turn all of it off for visitors who ask for reduced motion.

## Words and pictures on the page

### Emoji as icons
**Found by the check.**
**Spot it:** an emoji above each card heading, a rocket on the button, green check-mark emoji down a list.
**Why it gives the page away:** an assistant has no pictures, so it uses the ones on the keyboard.
**Do this:** remove them. Use a number, a short label, drawn icons from one set, a photo, or nothing.

### Stock hero phrases
**Found by the check.**
**Spot it:** "Unlock your potential". "Transform your life". "Elevate your business". "Take it to the next level". "Where science meets serenity". "Join 10,000+ happy customers".
**Why it gives the page away:** each of these fits every business on earth, which is why an assistant with no facts writes them.
**Do this:** say what happens, for whom, in plain words with a number or a name in it. "Six weeks of breath practice for people who cannot switch off."

### A subhead that repeats the headline
**Found by eye.**
**Spot it:** read the headline, then the line under it. The second says the first again in other words.
**Why it gives the page away:** the assistant had one idea and two slots to fill.
**Do this:** the headline makes the claim. The line under it adds a fact: who it is for, how long it takes, what it costs, when it starts.

### A small label above every headline
**Found by the check.**
**Spot it:** a tiny line in capital letters above each section headline: "FEATURES", "TESTIMONIALS", "WHY CHOOSE US".
**Why it gives the page away:** it is a template part. It names the section for the person who built the page and tells the visitor nothing.
**Do this:** delete the labels. A headline that needs a label above it needs rewriting.

### Words around the point
**Found by eye.**
**Spot it:** counters ("Step 2 of 5") beside a picture that already shows the step, corner tags, "scroll to see more", a caption that repeats the image, a second sentence under the button that says what the button says.
**Why it gives the page away:** filling every empty spot is what an assistant does when nobody tells it to stop.
**Do this:** a section holds a headline, one supporting line, the action and one visual. Cover each remaining piece of text with a hand. If nothing is lost, delete it.

### The long bullet list
**Found by the check.**
**Spot it:** six or more short bullets in a row, often with check marks.
**Why it gives the page away:** a long list is every thought the assistant had, with none of them chosen.
**Do this:** keep the three that matter and cut the rest, or write the list as a short paragraph.

### Stand-in proof
**Found by the check.**
**Spot it:** a row of five stars, a testimonial from "Sarah M.", gray placeholder pictures, "lorem ipsum", stock avatar photos.
**Why it gives the page away:** it is the shape of proof with nothing inside it, and visitors know the shape.
**Do this:** put in the true thing: a quote a named person gave, a photo of the person or the work, the number from the records. Where none exists yet, leave the section out.

### Proof nobody gave you
**Found by eye.**
**Spot it:** a number, a quote, a client name or a result that the person never told you and cannot show.
**Why it gives the page away:** invented proof is the most damaging habit here. One made-up number found by a visitor costs the whole page its credibility.
**Do this:** check every claim against what the person said. Anything invented comes off the page.

### Buttons that go nowhere
**Found by the check.**
**Spot it:** click every button and link. Some do nothing.
**Why it gives the page away:** the assistant drew a button and never asked where it leads.
**Do this:** point each one at its page, its section or its booking address. A button with no destination yet comes off the page.

## The finish

### Never opened on a phone
**Found by eye.**
**Spot it:** open the page at phone width, about 390 pixels. Something scrolls sideways, text needs zooming, or a button is too small for a thumb.
**Why it gives the page away:** a page built and judged on one wide screen was never used by a person.
**Do this:** fix it at phone width before calling the page done. Buttons and links are at least 44 pixels tall.

## Other things you may be asked to design

The habits above apply to all of these. Each also has a few rules of its own.

- **An email.** One column, about 600 pixels wide. One action. It must still make sense with pictures turned off, so the words carry the message. Include a line of preview text and an unsubscribe link.
- **Slides.** One idea per slide, stated in ten words or fewer. The speaker explains; the slide shows the claim. Keep the same positions for the same things on every slide, and give the eye one rest: a full picture, a single number or a quote.
- **A dashboard.** What needs attention now goes top left. Color means something (fine, watch, act) and is used for nothing else. Every number has a unit, a date and something to compare it with.
- **A phone app screen.** Everything tappable is at least 44 pixels tall. The main actions sit within reach of a thumb, near the bottom. Typing fields use 16-pixel text or larger. Every button answers a tap at once, even if only to say it is working.
