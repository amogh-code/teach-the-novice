# Teach the Novice

Ira thinks 1/2 + 1/3 is 2/5. You can see why, because you can see inside her head. Show her the right examples and change her mind before the test.

**[Start here](https://amogh-code.github.io/teach-the-novice/)**, or go [straight to the lesson](https://amogh-code.github.io/teach-the-novice/play.html). There is a page on [what's in it](https://amogh-code.github.io/teach-the-novice/product.html), one on [why she exists and what she can't do](https://amogh-code.github.io/teach-the-novice/about.html), and one on [how she thinks](https://amogh-code.github.io/teach-the-novice/made.html).

![Ira's head, full of ideas about 1/2 + 1/3](public/shots/open.jpg)

Eight pupils, eight subjects: borrowing, numbers below zero, fractions, what comes first, percentages, finding x, squaring brackets, and how steep a curve is. Everything runs in the browser. There is no language model and no server.

On a phone you tap, swipe and draw your mark on her sum with a finger. On a laptop the number keys pick, Enter goes on, and the arrow keys walk through the ideas in her head.

## How she thinks

Working a sum is a chain of small decisions: which column to borrow from, what to do with the bottoms, which sign to keep. The procedure is ordinary code that stops at each decision and asks (`src/engine/subject.ts`).

For every decision, the engine generates the short rules a person could be using, from a small grammar of things to see, things to do and "if" tests. Rules that always give the same result are merged, and each one is checked against the right answer. The wrong ideas are not a hand-written list. They are what is left over (`src/engine/space.ts`). Four of the eight subjects also have a few thoughts added by hand, because the grammar can't build them. Fractions has none.

What she believes is a chance for each rule (`src/engine/mind.ts`):

- An example you show speaks against every rule that doesn't fit it.
- That evidence fades overnight, so old ideas grow back. Meeting something again on another day makes it last longer.
- She holds one rule at a time and keeps it until something contradicts it.
- If you write something wrong, she learns that too.

The bubbles are a few hundred complete ways of working, drawn from those chances and grouped by the answers they give (`src/engine/head.ts`). When two ideas both fit what you just showed, she asks which one you meant.

## Checked against real mistakes

VanLehn (1985) listed 78 different mistakes seen in the subtraction work of 1,147 pupils. The engine holds a rule with the same meaning for 52 of them, and each gives the same wrong answer as the report's example. Those 52 cover 484 of the 541 times a mistake was recorded. `npm test` checks this.

The list of things she can notice about a column comes from the same report, so this shows what the engine can represent. It is not an independent prediction. How fast she forgets and how hard each example hits were set by hand.

## Run it

```bash
npm install
npm run dev      # play with it
npm test         # answer keys, wording, a week of lessons, the 78 mistakes
npm run build
npx tsx tools/peek.ts fractions      # every rule in a subject, most likely first
npx tsx tools/lessons.ts fractions   # what different kinds of teacher achieve
npx tsx tools/start.ts               # makes the data behind the pictures on the pages
node tools/pictures.mjs              # plays the lesson and takes every screenshot (needs npm run dev and Playwright)
node tests/pages.mjs                 # opens every page at six sizes and looks for trouble (same)
```

## Not tested

Nobody has tested whether teaching her helps you learn, or compared a week with her to a week with a real pupil. The pages were tried in desktop Chrome at laptop, tablet and phone sizes, by mouse, by keyboard and with simulated touch. Not yet on a real phone, in Safari or in Firefox.

## Sources

- VanLehn, _Arithmetic Procedures are Induced from Examples_, 1985. https://apps.dtic.mil/sti/pdfs/ADA169361.pdf
- Goodman, Tenenbaum, Feldman and Griffiths, _A rational analysis of rule-based concept learning_, 2008. https://pubmed.ncbi.nlm.nih.gov/21635333/
- Bonawitz, Denison, Gopnik and Griffiths, _Win-Stay, Lose-Sample_, 2014. https://cocosci.dreamhosters.com/Liz/BonawitzWSLS.pdf
- Siegler and Pyke, _Developmental and individual differences in understanding of fractions_, 2013. https://pmc.ncbi.nlm.nih.gov/articles/PMC4103412
- Chen and Rao, _When Two Plus Two Is Not Equal to Four_, 2007. https://carlsonschool.umn.edu/sites/carlsonschool.umn.edu/files/2024-06/Chen%20and%20Rao%202007.pdf
- Booth, Barbieri, Eyer and Paré-Blagoev, _Persistent and Pernicious Errors in Algebraic Problem Solving_, 2014. https://files.eric.ed.gov/fulltext/EJ1059995.pdf
- Kobayashi, _Learning by Preparing-to-Teach and Teaching: A Meta-Analysis_, 2019. https://pmc.ncbi.nlm.nih.gov/articles/PMC6336728

MIT licence. Built by Amogh Sai Krishnan. [All my cool projects](https://amogh-code.github.io/)
