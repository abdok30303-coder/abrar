# AI review loop (200 rounds)

Owner request, 11 Dec 2026: run 200 review rounds with the AI panel, turn every
note into a real code change, test it, and keep going without stopping.

## Rules of a round

1. Pick the next AI in rotation: ChatGPT, Gemini, Claude, Arena, Perplexity, Muse.
2. Send it the current state of one area of Abrar plus one focused question.
3. Take the notes that hold up, and change the code.
4. Run `sh tools/run-tests.sh` (all tests must pass) and rebuild the bundle if
   `app/js/build.js` changed.
5. Record the round in `ledger.tsv`: round, AI, area, what the AI said, what changed,
   commit, test result.

## Ledger

`ledger.tsv` is the counter. The first line is the header. One row per round, and
nothing is deleted, so the count is `tail -n +2 ledger.tsv | wc -l`.

The work happens on branch `ai-rounds/loop`. `main` is never touched.

## Where the rounds came from

Rounds 1-7 and 12-14 were the loop's own agenda. **Rounds 8-10 came from the owner's
priorities, not from the AI's**: he asked for anything seen in Chrome to be checked against
the TV's own Chromium 76 (round 10), and pointed the loop at package size, first open of each
screen, and stability (rounds 8-9). Round 11 and 13 are owner decisions relayed through main.
The `ai` column names who did the review, so the ledger reads as a record of who said what;
this note is the record of who chose the subject.
