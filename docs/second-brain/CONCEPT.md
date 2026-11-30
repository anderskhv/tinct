# Second brain: concept (30 Nov 2026)

A memory of how a reader reads, written for Claude, so that answers get better over time. It is not a report card. Anders's answers to the design questions are below. The first test was built by hand from his own account export and kept outside the repo.

## What it is for
- **Remember connections across books:** a Bible passage he linked to Frankenstein.
- **Answer "what did I learn about X"** from his own reading.
- **Know him as a reader,** to recommend books and ways to read ("how should I prepare for Ulysses?"), only when asked.
- **Never push advice or recommendations** unless asked.

## Rules
- **Written mainly for Claude.** An advanced setting could let readers see or export it.
- **Inputs:**
  - everything the reader typed: questions, notes, Talk;
  - highlights;
  - which features they use and on what;
  - reading time.
- **Only the essence.** The exact words stay in the notebook.
- **Books under about 10 minutes** are left out unless the reader typed something.
- **No grading and no score.** Long, many-round exchanges are recorded as "where you dug in", marking both interest and effort.
- **What the reader asks to have explained** is recorded as needs ("who is who", "where am I in time", "the structure of an argument"), never as weaknesses.
- **Never "you struggled with…".** It says what happened.

## Files
- `profile.md`: who is reading, recurring themes, how they read, what they ask to have explained, answer preferences.
- `threads.md`: connections across books, quoting the reader where they made the link.
- `books/*.md`: per book, where they dug in, their notes in essence, and open questions.

## Test (Anders, 30 Nov)
- **Source:** the admin account export (`/api/admin/export-user`). It covers Supabase, KV chat history and own-book cards.
- **How it was built:** by hand in a Claude session, with no API spend.
- **Success:** Anders chats with the files in context and likes what he sees.

## If it becomes a feature (not decided)
- **Rebuild:** per reader, on a schedule.
- **Use:** inject into the companion's context.
- **Privacy:** needs a privacy-policy line (what is derived, where it is stored, how to see and delete it), checked against `app/public/privacy.html`.
- **Cost:** generating it costs AI spend per reader, which is Anders's decision.

## The reader shapes the profile (Anders, 30 Nov)
In the first test, the reader corrected three things in one session: an overstated pattern (catch-ups happened mainly while listening), a voice that wasn't his, and a project only he could state. So conversation about the profile is part of the feature:
- **Two kinds of claim.** Each one is marked as either *in the reader's own words* or *inferred from reading data*. Own words outrank inferences; a conflicting inference is rewritten or removed.
- **A correction triggers a recheck.** "That's not me" or "I don't recall that" makes the AI check the data (count it), then fix the file, not only apologise in chat.
- **No silent edits.** The AI proposes a one-line change, the reader confirms, then it's saved. The reader can always ask "what does my profile say about me?".
- **A change log** with dates and undo.
- **Only the reader's own actions count.** App-generated events (such as background catch-up preparation) are filtered out, or the profile describes the app, not the reader.
