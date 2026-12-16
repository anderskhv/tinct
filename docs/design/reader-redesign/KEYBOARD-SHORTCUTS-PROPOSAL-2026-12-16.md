# Keyboard shortcuts in the new reader: proposal (16 Dec 2026)

## Decision (Anders, 16 Dec 2026): keep it small

Anders likes what exists. The one gap is a quick way to reach **Chat, Talk, Explain and Note**. Everything else starts with a mouse selection anyway.

What that needs:

| Action | Key | Status |
|---|---|---|
| Chat, open and close | **C** (nothing selected, not typing) | **New for everyone.** Today C works only for readers who switched on the hidden command palette |
| Talk, start and end | **T** (nothing selected, not typing) | **New for everyone**, like C. Starting Talk asks for the microphone as the button does; T again or Esc ends the call |
| Explain the selected text | **⌥E** (Alt+E on Windows) | Exists in the new reader's selection bar. Alt is needed because typing a letter over a selection starts Ask |
| Note on the selected text | **N** | Exists |
| Close chat or a card | **Esc** | Exists |

Build:

1. **C toggles Chat, T toggles Talk.** Two guarded bindings in `LabApp.tsx`'s window keydown, calling `handleChat` / the chat's close and `handleTalk` / `endCall`. It is ignored in fields, with text selected, or with a panel or dialog open (the same guard as page turns), and only on desktop and tablet layouts. When the palette is on, it must not fire twice.
2. **Show the keys.** The Chat and Talk tooltips read "Chat  C" and "Talk  T"; the selection bar already shows ⌥E and N in its tooltips (`bar.keyHint`).
3. **A check** in `check-new-reader-*`: C opens and closes Chat; T starts and ends Talk (microphone stubbed); C or T typed in the Ask field, chat field or note editor types a "c"; ⌥E and N act on a selection.

About half a day of work; safe to ship while the new reader is still off by default.

The fuller proposal below is kept for reference, not planned.

---


Status: proposal for Anders. Nothing built. Builds on `spec/INTERACTION.md` § 4 (R-029 to R-040) and the existing desktop command palette.

## What exists today

- **Everyone gets a few keys:**
  - page turns (← → Space PageUp PageDown);
  - Ctrl/Cmd+F (Contents with search);
  - Ctrl/Cmd+Z (undo a highlight or note);
  - Escape on most cards and panels.
- **Selection bar:** Alt+E Explain, Alt+A Ask, Alt+H Highlight, N Note. Typing any letter starts Ask with that letter.
- **Single-letter commands exist but almost nobody can use them.** They live in the desktop command palette (`app/public/omarchy/experience.js`):
  - c chat, t talk, p play/pause, r return to reading;
  - j/k page, ] [ chapter, i contents, e Book settings;
  - o original, m modern English, x Compare, b switch book;
  - l library, s Aa, v Audio settings, a profile, f full screen.

  The palette only turns on for readers who opted in (Omarchy or a desktop theme). On a fresh profile `?`, Ctrl/Cmd+K and the letters do nothing (Q-S1-09).
- **Escape is handled separately in each component.** Nothing enforces R-036's order (speed tray → More → card → panel → selection).
- **No help.** A reader cannot find out which keys exist.

## Proposal

### Principles

1. **One key map for everyone on desktop and tablet with a keyboard.** No opt-in. The palette and the keys read the same map, so they never disagree.
2. **Keep the palette's letters** (R-032). People who already use them lose nothing.
3. **Letters never fire while typing, while text is selected, or while a dialog is open.** The existing guard does this; a selection keeps its own keys.
4. **Single letters can be switched off.** WCAG 2.1.4 requires character-key shortcuts to be switchable off; the switch already exists as storage (`tinct:letter-shortcuts:v1`) and gets a visible toggle.
5. **Show the key where the action lives.** Tooltips name the key ("Contents  I"), so people learn by using the reader, not by reading a manual.

### The key map

| Group | Key | Action | Notes |
|---|---|---|---|
| Reading | → Space PageDown, also J | Next page | J new for everyone |
| | ← Shift+Space PageUp, also K | Previous page | Shift+Space new |
| | ] / [ | Next / previous chapter | |
| | I | Contents | |
| | / or Ctrl/Cmd+F | Search | `/` new |
| | R | Back to my place (after a jump) | |
| Listening | P | Play / pause narration | |
| | , / . | Slower / faster | New; only while narration is on |
| Ask | C | Chat | |
| | T | Talk | |
| | U | Catch me up | New |
| | G | Primer for this chapter | New ("guide") |
| Selection (text selected) | Alt+E / Alt+S / Alt+D | Explain / Simplify / Define | Alt+S and Alt+D new |
| | Alt+A or start typing | Ask | |
| | Alt+H / N | Highlight / Note | |
| | Ctrl/Cmd+C | Copy | |
| View | 1 / 2 / 3 | Margin / Two-page / Compare | New |
| | X | Compare on / off | Kept from the palette |
| | O / M | Original / Modern English | |
| | + / − | Text size | New; bare keys, so browser zoom (Ctrl +/−) is untouched |
| | D | Dark / light theme | New |
| | F | Full screen | |
| Panels | S | Appearance (Aa) | |
| | E / V | Book settings / Audio settings | |
| | B / L / A | Switch book / Library / Profile | |
| General | ? | Keyboard shortcuts | New for everyone |
| | Ctrl/Cmd+K | Command palette | New for everyone |
| | Esc | Close the top-most thing | In R-036 order |
| | Ctrl/Cmd+Z | Undo | |

New letters (U, G, D, 1–3, /, + −, , .) were checked against the palette's letters and the selection keys; none collide.

### Where it shows in the interface

1. **The shortcuts sheet (`?`).** A panel in the new reader's panel frame (`NrPanelFrame`: focus trap, Escape, focus returns). It shows the groups above in two columns, keys as `<kbd>` in system UI, and sentence case. At the foot is the toggle "Single-letter shortcuts" (on by default). Title in Playfair: "Keyboard shortcuts".
2. **t menu.** On desktop, a last row "Keyboard shortcuts", with `?` on the right. It is the way in for anyone who never presses `?`.
3. **Tooltips.** Header buttons (contents, edition, play, Aa, t), the selection bar and the ribbon show their key after the label, as the selection bar already does (`bar.keyHint`). Each button also gets `aria-keyshortcuts`.
4. **Settings → Advanced.** The same "Single-letter shortcuts" toggle, so it can be found where people look for settings.
5. **No tours and no pop-up tips.** Tooltips do the teaching.

Phones without a keyboard see none of this; the t-menu row shows only on desktop and tablet layouts.

## Implementation plan

| Slice | What | Files |
|---|---|---|
| K1 Key map | A pure module listing every binding: key, group, label, guard (needs narration, needs selection, desktop only), action id. Unit tests for collisions and guards | `app/src/lab/newReader/keys/keymap.ts` (new), test beside it |
| K2 Dispatcher and Escape stack | One `window` keydown listener (`useNrShortcuts`) that maps action ids to the handlers that already exist: `goNext`/`goPrev`, `goToChapter`, `setTocOpen`, `handleBarListen`, `listen.setSpeed`, `handleChat`, `handleTalk`, `handleSuperMenuSelect`, `openChapterNotes('primer')`, `chooseSharedDesktopLayout`, `updatePrefs`, `toggleFullscreen`. A small Escape stack that cards and panels register with, enforcing R-036. Replaces the scattered page-turn and Escape listeners in `LabApp.tsx` | `LabApp.tsx`, `newReader/keys/useNrShortcuts.ts`, `newReader/keys/escapeStack.ts` |
| K3 Palette on the same map | `experience.js` reads its command list from the key map, and the opt-in is removed for the new reader (Ctrl/Cmd+K for everyone) | `app/public/omarchy/experience.js`, `LabApp.tsx:8140` |
| K4 Interface | Shortcuts sheet, t-menu row, tooltips with keys and `aria-keyshortcuts`, Advanced toggle, Danish strings | `newReader/panels/NrShortcuts.tsx` (new), `NrTMenu.tsx`, `NrHeader.tsx`, `NrSettings.tsx`, i18n |
| K5 Checks | `check-new-reader-keys.mjs`: each binding fires its action; nothing fires in the Ask field, chat field or note editor, or with text selected; Escape closes in R-036 order; the toggle turns letters off. Added to verify's `new-reader` job and, after the switch, to deploy | `app/scripts/`, `verify.yml` |

**Order:** K1 → K2 → K4 → K3 → K5. The checks are written with each slice. K1 and K2 change behaviour only behind the new-reader switch. They can ship while the switch is off, and before or alongside the switch-over (see `SWITCH-OVER-PLAN-2026-12-16.md`).

**Risks:**

- Bare letters fire by accident for someone who clicks and types. The guards and the toggle cover this.
- Escape stack changes can regress card closing. The K5 Escape-order check guards it.
- Changing page-turn handling touches reading position. Run `npm test` and the position checks unchanged.

## Questions for Anders

1. **Single letters on by default** (my pick, with the toggle), or off until switched on?
2. **G for the primer and D for Dark:** fine, or other letters?
3. **Before or after the switch-over:** ship this before the new reader becomes the default, or after the watch period?
