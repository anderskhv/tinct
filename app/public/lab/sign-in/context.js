// Sign-in names why you are here (approved S1/S3 mockups and the paste flow's 03, 5 Nov 2026). Arriving
// from /byob (returnTo …own=file|paste, the Preparing page or the library): with a chosen file, "Sign in or join to
// add your book" and the file itself; with pasted text, "Sign in or join to add your text" and the text by its
// title. Both are read from this browser's handoff without taking them, so the Preparing page still adds
// them after sign-in. A file also carries the rights line ("By continuing you confirm you may read this
// file."). Anything else keeps "Sign in or join Tinct". (Since 9 Nov 2026 every title says "or join": a new reader gets an account the same way.)
import { noteRightsGiven, peekHandoffEntry, peekPasteHandoff } from '/lab/addbook/js/file-handoff.js';
import { paperCoverUrl } from '/lab/book-cover.js';

const root = document.getElementById('tinct-lab-sign-in');
const title = root?.querySelector('[data-signin-title]');
const copy = root?.querySelector('[data-signin-copy]');
const chip = root?.querySelector('[data-signin-file]');
const rights = root?.querySelector('[data-signin-rights]');

function ownFromReturnTo() {
  try {
    const value = new URLSearchParams(location.search).get('returnTo') || '';
    return new URL(value, location.origin).searchParams.get('own');
  } catch { return null }
}

function titleFromName(name) {
  return String(name || '').replace(/\.[a-z0-9]{1,5}$/i, '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/^./, c => c.toUpperCase()) || 'Your book';
}

function showChip(name, coverUrl) {
  if (!chip) return;
  chip.querySelector('b').textContent = name;
  const img = chip.querySelector('img');
  if (coverUrl) img.src = coverUrl; else img.remove();
  copy.hidden = true;
  chip.hidden = false;
}

/**
 * The line that says what adding confirms. It counts only once the reader signs in under it: a page that passes
 * straight through (signed in elsewhere already) has shown nobody anything, and then the file's own question is asked.
 */
function sayRights(at, paste = false) {
  if (!rights) return;
  rights.hidden = false;
  const given = () => { if (root.dataset.ready === 'true' && rights.getClientRects().length) void noteRightsGiven(at, paste) };
  root.addEventListener('submit', given, true);
  root.addEventListener('click', event => { if (event.target.closest?.('[data-oauth]')) given() }, true);
}

async function apply() {
  if (!root || !title || !copy) return;
  const own = ownFromReturnTo();
  if (own === 'paste') {
    copy.hidden = false;
    title.textContent = 'Sign in or join to add your text';
    copy.textContent = 'Your text opens in Tinct as soon as you are in.';
    const draft = await peekPasteHandoff();
    // A link alone (9 Nov 2026): named by its site until the article is imported after sign-in.
    let host = '';
    try { host = draft?.url ? new URL(draft.url).hostname.replace(/^www\./, '') : '' } catch { host = '' }
    if (host) { title.textContent = 'Sign in or join to add this article'; copy.textContent = 'Tinct imports it and opens it as soon as you are in.' }
    // A link to a PDF or EPUB: named and confirmed as a chosen file is.
    if (draft?.file) {
      title.textContent = 'Sign in or join to add your book';
      copy.textContent = 'Your book opens as soon as you are in.';
      sayRights(draft.at, true);
      showChip(draft.file, paperCoverUrl(titleFromName(draft.file), '', /\.epub$/i.test(draft.file) ? 'EPUB' : 'PDF'));
      return;
    }
    const name = draft?.title || (host ? `Article from ${host}` : 'Pasted text');
    if (draft) showChip(name, paperCoverUrl(name, draft.author || '', ''));
    return;
  }
  if (own !== 'file') return;
  copy.hidden = false;
  title.textContent = 'Sign in or join to add your book';
  copy.textContent = 'Your book opens as soon as you are in.';
  if (rights) rights.hidden = false;
  const entry = await peekHandoffEntry();
  const file = entry?.file;
  if (!file) return;
  sayRights(entry.at);
  const ext = (String(file.name).match(/\.([a-z0-9]{1,5})$/i)?.[1] || '').toUpperCase();
  // Several files kept together (bulk adding, 9 Nov 2026): they go to My shelf, the first named with the count.
  const more = (entry.files?.length || 1) - 1;
  if (more > 0) {
    title.textContent = 'Sign in or join to add your books';
    copy.textContent = 'Your books go to My shelf as soon as you are in.';
    if (rights) rights.textContent = 'Adding them confirms you may read these files.';
    const note = chip?.querySelector('span');
    if (note) note.textContent = 'Added to My shelf as soon as you are in';
  }
  showChip(more > 0 ? `${file.name} and ${more} more` : file.name || 'Your file', paperCoverUrl(titleFromName(file.name), '', ext));
}

void apply();
