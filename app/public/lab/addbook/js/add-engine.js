'use strict';
// Tinct · adding your own book (PDF or EPUB): the engine shared by Add a book's reader
// (reader.js, which reads PDFs) and the library's "Your own book" pop-up on My shelf
// (library_2/add-to-tinct.js), so a file is kept, confirmed, named and saved to the
// account the same way wherever it is chosen. Needs tinct-api.js (window.TinctAI) and,
// for EPUBs, epub.js (window.TinctEpub). No page UI here: messages go to `notify`.
(function (global) {
  const STORE_PREFIX = 'tinct-addbook:';
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(STORE_PREFIX + k)) } catch { return null } },
    set(k, v) { try { localStorage.setItem(STORE_PREFIX + k, JSON.stringify(v)) } catch {} },
    del(k) { try { localStorage.removeItem(STORE_PREFIX + k) } catch {} },
  };
  const quiet = () => {};

  /* ---------- Your books ---------- */
  // Files are kept in this browser (IndexedDB), tagged with the Tinct account that opened
  // them so a different reader on the same browser does not see them. Signed in, each is
  // also kept privately in that account (below, `cloud`) so it opens on other devices.
  const owner = () => global.TinctAI?.session().userId || 'guest';
  // The old margin reader's EPUB marks/cards use hash-only keys. A fresh signed-in
  // writer can prove ownership; existing unclaimed or foreign records cannot be
  // attributed merely because the same file was opened by this account.
  const legacyEpubAnnotations = {
    needsReview(hex) {
      if (!/^[0-9a-f]{24}$/.test(String(hex))) return false;
      try {
        const s = global.localStorage, keys = this.keys(hex);
        if (['marks', 'cards'].some(kind => {
          const rows = JSON.parse(s.getItem(keys.guest(kind)) || '[]');
          return Array.isArray(rows) && rows.length;
        })) return true;
        const raw = this.rawCopy(s, keys);
        if (!raw || !raw.marks.length && !raw.cards.length) return false;
        const claim = s.getItem(keys.claim);
        return !claim || claim === keys.id && !this.proven(s, keys);
      } catch { return false }
    },
    keys(hex) {
      const id = accountId();
      return { id, claim: STORE_PREFIX + 'legacy-epub-owner:' + hex,
        backup: STORE_PREFIX + 'legacy-epub-annotations:' + id + ':' + hex,
        marks: STORE_PREFIX + 'hl:epub:' + hex, cards: STORE_PREFIX + 'cards:epub:' + hex,
        guest: kind => STORE_PREFIX + 'static-epub-guest-' + kind + ':' + hex,
        scoped: kind => STORE_PREFIX + 'static-epub-' + kind + ':' + id + ':' + hex };
    },
    rawCopy(s, keys) {
      try {
        const marks = JSON.parse(s.getItem(keys.marks) || '[]');
        const cards = JSON.parse(s.getItem(keys.cards) || '[]');
        return Array.isArray(marks) && Array.isArray(cards) ? { marks, cards } : null;
      } catch { return null }
    },
    proven(s, keys) {
      if (s.getItem(keys.claim) !== keys.id) return false;
      const raw = this.rawCopy(s, keys);
      try {
        const backup = JSON.parse(s.getItem(keys.backup) || 'null');
        return !!raw && backup && Array.isArray(backup.marks) && Array.isArray(backup.cards)
          && JSON.stringify(raw) === JSON.stringify(backup);
      } catch { return false }
    },
    target(s, keys, kind) {
      if (!keys.id) return keys.guest(kind);
      if (s.getItem(keys.scoped(kind)) !== null) return keys.scoped(kind);
      const claim = s.getItem(keys.claim);
      if (this.proven(s, keys)) return keys[kind];
      if (claim || s.getItem(keys.marks) !== null || s.getItem(keys.cards) !== null) return keys.scoped(kind);
      return keys[kind];
    },
    get(key) {
      const found = /^(hl|cards):epub:([0-9a-f]{24})$/.exec(key);
      if (!found) return null;
      try {
        const s = global.localStorage, keys = this.keys(found[2]), kind = found[1] === 'hl' ? 'marks' : 'cards';
        const target = this.target(s, keys, kind);
        if (target === keys.scoped(kind) && this.proven(s, keys)) {
          const raw = JSON.parse(s.getItem(keys[kind]) || '[]'), scoped = JSON.parse(s.getItem(target) || '[]');
          if (Array.isArray(raw) && Array.isArray(scoped)) {
            const rows = new Map();
            for (const row of [...raw, ...scoped]) rows.set(typeof row?.id === 'string' ? row.id : JSON.stringify(row), row);
            return [...rows.values()];
          }
        }
        return JSON.parse(s.getItem(target) || 'null');
      } catch { return null }
    },
    set(key, value) {
      const found = /^(hl|cards):epub:([0-9a-f]{24})$/.exec(key);
      if (!found || !Array.isArray(value)) return;
      try {
        const s = global.localStorage, keys = this.keys(found[2]), kind = found[1] === 'hl' ? 'marks' : 'cards';
        const target = this.target(s, keys, kind);
        if (target !== keys[kind]) { s.setItem(target, JSON.stringify(value)); return }
        // Claim first; a partial write leaves a mismatch and prevents later
        // deletion/adoption until the complete exact copy is available again.
        if (s.getItem(keys.claim) === null) {
          s.setItem(keys.backup, JSON.stringify({ marks: [], cards: [] }));
          s.setItem(keys.claim, keys.id);
        }
        const copy = this.rawCopy(s, keys);
        if (!copy || !this.proven(s, keys)) { s.setItem(keys.scoped(kind), JSON.stringify(value)); return }
        copy[kind] = value;
        s.setItem(keys.backup, JSON.stringify(copy));
        s.setItem(keys[kind], JSON.stringify(value));
      } catch { /* blocked storage keeps existing records */ }
    },
  };
  const library = {
    open() { return new Promise((res, rej) => { const r = indexedDB.open('tinct-addbook', 1); r.onupgradeneeded = () => r.result.createObjectStore('books', { keyPath: 'key' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) }) },
    async tx(mode, fn) { const db = await this.open(); return new Promise((res, rej) => { const t = db.transaction('books', mode); const out = fn(t.objectStore('books')); t.oncomplete = () => res(out?.result ?? out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error) }) },
    async put(rec) { try { await this.tx('readwrite', s => s.put(rec)); return true } catch { return false } },
    async get(key, expectedOwner = owner()) { try { const rec = await this.tx('readonly', s => s.get(key)); return rec && rec.owner === expectedOwner ? rec : null } catch { return null } },
    async remove(key, expectedOwner = owner()) {
      let removed = false;
      try {
        await this.tx('readwrite', s => {
          const request = s.get(key);
          request.onsuccess = () => {
            if (owner() === expectedOwner && request.result?.owner === expectedOwner) { s.delete(key); removed = true }
          };
          return request;
        });
        return removed;
      } catch { return false }
    },
    async list() {
      try { const all = await this.tx('readonly', s => s.getAll()); return (all || []).filter(r => r.owner === owner()).map(({ bytes, edition, ...r }) => r).sort((a, b) => (b.openedAt || 0) - (a.openedAt || 0)) }
      catch { return [] }
    },
    // Read and write in one transaction, so concurrent patches (title, cloud id) both land.
    async touch(key, patch) { try { await this.tx('readwrite', s => { const r = s.get(key); r.onsuccess = () => { const rec = r.result; if (rec && rec.owner === owner()) s.put(Object.assign(rec, patch)) } }) } catch {} },
  };
  // The account's copies (/api/user-books via TinctAI.books), keyed like the local records:
  // kind + ':' + the first 24 hex digits of the file's SHA-256.
  const cloud = {
    owner: null, records: new Map(), busy: new Set(),
    keyOf: b => b.type + ':' + String(b.sha256 || '').slice(0, 24),
    usable: () => !!global.TinctAI?.session().token,
    mine() { if (this.owner !== owner()) { this.owner = owner(); this.records = new Map() } return this.records },
    get(key) { return this.mine().get(key) || null },
    async refresh() {
      if (!this.usable()) return false;
      const startingOwner = owner(), startingToken = global.TinctAI.session().token;
      try {
        const list = await global.TinctAI.books.list();
        if (owner() !== startingOwner || global.TinctAI?.session().token !== startingToken) return false;
        const m = this.mine(); m.clear(); for (const b of list) if (b.sha256) m.set(this.keyOf(b), b); return true;
      }
      catch { return false }
    },
  };
  // Saves a private copy to the account in the background; quiet on reopen retries.
  async function saveToAccount(key, file, meta, { quiet: silent = false, notify = quiet } = {}) {
    if (!cloud.usable() || cloud.busy.has(key)) return;
    const known = cloud.get(key);
    // Already in the account: its cover goes too when the account copy has none (copies saved before covers were kept).
    if (known) { await library.touch(key, { cloudId: known.id }); await covers.save(key); return }
    if (file.size > global.TinctAI.books.maxBytes) { if (!silent) notify('Kept on this device only: files over 50 MB are not saved to your account.'); return }
    cloud.busy.add(key);
    try {
      const book = await global.TinctAI.books.upload(file, Object.assign({ rights: store.get('rights:' + accountId()) }, meta));
      if (book?.sha256) cloud.get(key) || cloud.mine().set(cloud.keyOf(book), book);
      await library.touch(key, { cloudId: book?.id || null });
      if (!silent) notify('Saved to your account.');
      await covers.save(key);
    } catch (e) {
      // Not saved: the copy is sent again on the book's next open. Said in the words the reader already knows.
      const why = e?.code === 'account_full' ? 'Kept on this device only: your account’s storage for books is full.'
        : e?.code === 'file_too_large' || e?.status === 413 ? 'Kept on this device only: files over 50 MB are not saved to your account.'
        : e?.code === 'offline' ? 'No connection. Check your internet and try again.'
        : e?.code === 'signed_out' || e?.status === 401 ? 'Your Tinct sign-in has expired. Sign in again on tinct.app, then try again.'
        // Any other refusal (service busy, rate-limited, a type the account does not take): the PDF
        // stays on this device and is sent again on its next open (reader.js openStored).
        : meta?.kind === 'pdf' ? 'Kept on this device only: it could not be saved to your account. It will be saved the next time you open it.'
        : null;
      if (!silent && why) notify(why);
    } finally { cloud.busy.delete(key) }
  }
  // The account copy's cover: a small copy of the book's own picture (WebP, else JPEG; 400 px on its
  // long side, under 60 KB), kept with the file (/api/user-books/covers/<hex>, the owner only) so the
  // reader's other devices show the real cover before the book is opened there (src/lab/userBook/
  // ownCovers.ts reads it). Sent once the account copy exists and has none; quiet, and sent on a later
  // open when it could not be now.
  const COVER_DATA = /^data:image\/(jpeg|png|webp);base64,/;
  const canvasBlob = (c, type, quality) => new Promise(res => { try { c.toBlob(res, type, quality) } catch { res(null) } });
  const covers = {
    side: 400, maxBytes: 60 * 1024, busy: new Set(),
    // The kept picture (a data: URL) as the small copy; null where this browser cannot draw it.
    async blob(url) {
      if (!COVER_DATA.test(url) || typeof createImageBitmap !== 'function') return null;
      const raw = atob(url.slice(url.indexOf(',') + 1)), bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      let bmp; try { bmp = await createImageBitmap(new Blob([bytes], { type: url.slice(5, url.indexOf(';')) })) } catch { return null }
      try {
        let scale = Math.min(1, covers.side / Math.max(bmp.width, bmp.height));
        for (let round = 0; round < 4; round++, scale *= 0.8) {
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(bmp.width * scale)); c.height = Math.max(1, Math.round(bmp.height * scale));
          const g = c.getContext('2d'); if (!g) return null;
          g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
          for (const [type, quality] of [['image/webp', 0.8], ['image/jpeg', 0.8], ['image/jpeg', 0.65]]) {
            const out = await canvasBlob(c, type, quality);
            if (out && out.type === type && out.size <= covers.maxBytes) return out;
          }
        }
        return null;
      } finally { bmp.close?.() }
    },
    // Send this book's cover when its account copy has none. Resolves true when it was stored.
    async save(key) {
      const remote = cloud.get(key);
      if (!remote || remote.cover || !cloud.usable() || typeof global.TinctAI?.books?.putCover !== 'function' || covers.busy.has(key)) return false;
      const rec = await library.get(key);
      // A full-size cover only (coverV 2), never the old 180 px thumbnail.
      if (!rec || !COVER_DATA.test(String(rec.cover || '')) || !(Number(rec.coverV) >= 2)) return false;
      covers.busy.add(key);
      try {
        const image = await covers.blob(rec.cover).catch(() => null);
        if (!image) return false;
        remote.cover = await global.TinctAI.books.putCover(key.slice(key.indexOf(':') + 1), image) || true;
        return true;
      } catch { return false }
      finally { covers.busy.delete(key) }
    },
  };
  // Every book on the shelf: this device's, plus the account's copies not yet on it.
  async function shelf() {
    const local = await library.list();
    const here = new Set(local.map(r => r.key));
    const out = local.map(r => Object.assign(r, { cloud: !!(r.cloudId || cloud.get(r.key)), local: true }));
    for (const [key, b] of cloud.mine()) {
      if (here.has(key)) continue;
      out.push({ key, kind: b.type, name: b.name, title: b.title || b.name || 'Untitled', author: b.author || '', size: b.size, addedAt: Date.parse(b.createdAt) || 0, cloud: true, local: false });
    }
    return out.sort((a, b) => (b.openedAt || b.addedAt || 0) - (a.openedAt || a.addedAt || 0));
  }
  // Removes a book from this device and from the account.
  /*
   * Everything this device keeps for one own book besides its file (Anders, 20 Oct 2026; the privacy notice says they go
   * with it): its place, highlights, margin cards and answers, chats, primers, catch-ups, printed page numbers, its view,
   * and any library snapshot naming it. Keys are matched by the book's own 24-hex-digit id, so no other book's can match.
   * The same rule as the library's delete (lab/library_2 forgetOwnBookHere). -> the number of keys removed
   */
  const SNAPSHOT_KEYS = /^tinct:(library-2-table:|lab-library-boot$|library-2-first-paint$)/;
  function forgetBookHere(hex, storages = [global.localStorage, global.sessionStorage], { preserveHashOnly = false } = {}) {
    hex = String(hex || '').replace(/^(epub|pdf):/, '');
    if (!/^[0-9a-f]{24}$/.test(hex)) return 0;
    let gone = 0;
    for (const s of storages) {
      try {
        if (!s) continue;
        // The React reader's highlights share one array across books/accounts.
        // Delete its projection only when the owner marker and exact owner backup
        // agree; a failed account switch must never attribute another person's
        // same-hash marks to the account being deleted.
        const ownerId = accountId(), bookId = 'userbook-' + hex;
        const legacyClaim = 'tinct-addbook:legacy-epub-owner:' + hex;
        const legacyBackup = 'tinct-addbook:legacy-epub-annotations:' + ownerId + ':' + hex;
        const legacyMarks = 'tinct-addbook:hl:epub:' + hex, legacyCards = 'tinct-addbook:cards:epub:' + hex;
        const claimedByOwner = !!ownerId && s.getItem(legacyClaim) === ownerId;
        // Hash-only static annotations may belong to a different browser user.
        // Remove them only when both raw arrays exactly match this account's
        // claim backup. An incomplete write keeps the claim and backup in place
        // so a later account cannot treat the raw records as unassigned.
        let legacyRawProven = false;
        if (claimedByOwner) try {
          const rawMarks = s.getItem(legacyMarks), rawCards = s.getItem(legacyCards);
          if (rawMarks === null && rawCards === null) legacyRawProven = true;
          else {
            const backup = JSON.parse(s.getItem(legacyBackup) || 'null');
            legacyRawProven = !!backup && Array.isArray(backup.marks) && Array.isArray(backup.cards)
              && (rawMarks === null || JSON.stringify(JSON.parse(rawMarks)) === JSON.stringify(backup.marks))
              && (rawCards === null || JSON.stringify(JSON.parse(rawCards)) === JSON.stringify(backup.cards));
          }
        } catch { legacyRawProven = false }
        if (legacyRawProven) for (const key of [legacyMarks, legacyCards]) try { s.removeItem(key) } catch { /* keep owner claim if raw remains */ }
        const preserveLegacyClaim = claimedByOwner && (s.getItem(legacyMarks) !== null || s.getItem(legacyCards) !== null);
        const marksMarker = 'tinct-addbook:text-marks-owner:' + hex;
        if (ownerId && s.getItem(marksMarker) === ownerId) {
          const backup = s.getItem('tinct-addbook:text-marks-local:' + ownerId + ':' + hex);
          try {
            const all = JSON.parse(s.getItem('tinct-lab-highlights') || '[]');
            if (backup !== null && Array.isArray(all) && backup === JSON.stringify(all.filter(mark => mark?.bookId === bookId))) {
              s.setItem('tinct-lab-highlights', JSON.stringify(all.filter(mark => mark?.bookId !== bookId)));
            }
          } catch { /* uncertain ownership or blocked storage: preserve marks */ }
        }
        const marksStillClaimed = ownerId && s.getItem(marksMarker) === ownerId && (() => {
          const raw = s.getItem('tinct-lab-highlights');
          if (raw === null) return false;
          try { const rows = JSON.parse(raw); return !Array.isArray(rows) || rows.some(mark => mark?.bookId === bookId) } catch { return true }
        })();
        const keys = []; for (let i = 0; i < s.length; i++) { const k = s.key(i); if (k) keys.push(k) }
        const chatKey = 'tinct:chat-history:userbook-' + hex;
        const chatMarker = 'tinct-addbook:text-cards-owner:' + hex;
        if (ownerId && s.getItem(chatMarker) === ownerId && s.getItem(chatKey) !== null) try {
          const raw = JSON.parse(s.getItem(chatKey));
          const canonical = keys.filter(k => k === 'tinct-addbook:text-cards-canonical:' + ownerId + ':' + hex
            || k.startsWith('tinct-addbook:text-cards-canonical:' + ownerId + ':' + hex + ':'));
          if (Array.isArray(raw) && raw.length && canonical.some(k => {
            try {
              const copy = JSON.parse(s.getItem(k) || 'null');
              const known = new Set(Array.isArray(copy?.conversations) ? copy.conversations.map(row => JSON.stringify(row)) : []);
              return raw.every(row => known.has(JSON.stringify(row)));
            } catch { return false }
          })) { s.removeItem(chatKey); if (s.getItem(chatKey) === null) gone++ }
        } catch { /* malformed or ambiguous hash-only chat remains claimed */ }
        const chatStillClaimed = ownerId && s.getItem(chatMarker) === ownerId && s.getItem(chatKey) !== null;
        for (const k of keys) {
          if (k === chatKey || k === legacyMarks || k === legacyCards) continue; // Only proven hash-only projections are removed above.
          if (preserveLegacyClaim && (k === legacyClaim || k === legacyBackup || k === 'tinct-addbook:legacy-epub-migrated:' + ownerId + ':' + hex)) continue;
          if (marksStillClaimed && (k === marksMarker || k === 'tinct-addbook:text-marks-local:' + ownerId + ':' + hex || k === 'tinct-addbook:text-marks-previous:' + ownerId + ':' + hex)) continue;
          if (chatStillClaimed && (k === chatMarker || k === 'tinct-addbook:text-cards-adopted:' + ownerId + ':' + hex || k === 'tinct-addbook:text-cards-canonical:' + ownerId + ':' + hex || k.startsWith('tinct-addbook:text-cards-canonical:' + ownerId + ':' + hex + ':'))) continue;
          const scoped = /^tinct-addbook:text-(?:marks|cards)-(?:local|sync|adopted|previous|quarantine|canonical):([^:]+):([0-9a-f]{24})(?::[0-9a-f]{32})?$/.exec(k);
          if (scoped && scoped[2] === hex && (!ownerId || scoped[1] !== ownerId)) continue;
          const pdfScoped = /^tinct-addbook:pdf-original-(?:marks|cards|talk):([^:]+):[0-9a-f]{32}:([0-9a-f]{24})$/.exec(k);
          if (pdfScoped && pdfScoped[2] === hex && (!ownerId || pdfScoped[1] !== ownerId)) continue;
          if ((k === 'tinct-addbook:text-marks-unassigned:' + hex || k === 'tinct-addbook:text-cards-unassigned:' + hex)) continue;
          if (k === 'tinct-addbook:text-cards-owner:' + hex && (!ownerId || s.getItem(k) !== ownerId)) continue;
          const legacy = /^tinct-addbook:legacy-epub-(?:annotations|migrated|backup-quarantine):([^:]+):([0-9a-f]{24})$/.exec(k);
          if (legacy && legacy[2] === hex && (!ownerId || legacy[1] !== ownerId)) continue;
          if (k === 'tinct-addbook:legacy-epub-owner:' + hex && (!ownerId || s.getItem(k) !== ownerId)) continue;
          if (k === 'tinct-addbook:text-marks-owner:' + hex && (!ownerId || s.getItem(k) !== ownerId)) continue;
          const tableOwner = /^tinct:library-2-table:([^:]+)$/.exec(k);
          if (tableOwner && (!ownerId || tableOwner[1] !== ownerId)) continue;
          const staticScoped = /^tinct-addbook:static-epub-(?:marks|cards):([^:]+):([0-9a-f]{24})$/.exec(k);
          if (staticScoped && staticScoped[2] === hex && (!ownerId || staticScoped[1] !== ownerId)) continue;
          if (/^tinct-addbook:static-epub-guest-(?:marks|cards):[0-9a-f]{24}$/.test(k) && ownerId) continue;
          // A cloud-only delete may share these 24 hash digits with another
          // account's local file. Only current-owner evidence can be cleared.
          if (preserveHashOnly && !(ownerId && ((scoped && scoped[1] === ownerId)
            || (pdfScoped && pdfScoped[1] === ownerId) || (legacy && legacy[1] === ownerId)
            || (staticScoped && staticScoped[1] === ownerId)
            || ((k === legacyClaim || k === marksMarker || k === chatMarker) && s.getItem(k) === ownerId)))) continue;
          const mine = (k.startsWith(STORE_PREFIX) || k.startsWith('tinct:')) && k.includes(hex);
          const names = !mine && SNAPSHOT_KEYS.test(k) && String(s.getItem(k) || '').includes(hex);
          if (mine || names) { s.removeItem(k); gone++ }
        }
      } catch { /* blocked storage: nothing kept to forget */ }
    }
    return gone;
  }
  async function removeBook(key, { notify = quiet } = {}) {
    const deletingOwner = owner(), deletingAccount = accountId(), deletingToken = global.TinctAI?.session()?.token || null;
    const active = () => owner() === deletingOwner && accountId() === deletingAccount
      && (global.TinctAI?.session()?.token || null) === deletingToken;
    const rec = await library.get(key, deletingOwner);
    if (!active()) return false;
    const id = rec?.cloudId || cloud.get(key)?.id;
    const ownedCloud = cloud.mine();
    let removedLocal = false;
    if (rec) {
      removedLocal = (await library.remove(key, deletingOwner)) !== false;
      if (!active()) return false;
    }
    if (removedLocal) {
      store.del('place:' + key.replace(/^epub:/, ''));
      // A scan's text being recognised: the account deletes the job with the book; this device forgets it.
      store.del('ocr:' + key.slice(key.indexOf(':') + 1));
    }
    // And every other key this device keeps for it (highlights, cards, chats, primers, its place).
    forgetBookHere(key, undefined, { preserveHashOnly: !removedLocal });
    if (!id) return true;
    if (!active()) return false;
    try { await global.TinctAI.books.remove(id); if (!active()) return false; ownedCloud.delete(key); return true }
    catch { notify('Removed from this device, but not from your account. Try again.'); return false }
  }

  /* ---------- Adding a file ---------- */
  // Opening your own file needs a Tinct account. The rights confirmation is asked once per
  // account, before its first file opens; the key sits under tinct-addbook:, so signing out
  // clears it with the rest. RIGHTS_VERSION names this wording: a confirmation of an earlier
  // wording is asked again, and each upload records which wording was confirmed, and when.
  const RIGHTS_COPY = "I have the right to add this file and to read and listen to it in Tinct, including with its AI features. I'm responsible for what I upload and share (Terms §4).";
  const RIGHTS_VERSION = '2026-10-08.2';
  const accountId = () => global.TinctAI?.session().userId || null;
  const rightsConfirmed = () => store.get('rights:' + accountId())?.v === RIGHTS_VERSION;
  const confirmRights = () => store.set('rights:' + accountId(), { at: new Date().toISOString(), v: RIGHTS_VERSION });
  const kindOf = file => /\.epub$/i.test(file.name) || file.type === 'application/epub+zip' ? 'epub' : /\.pdf$/i.test(file.name) || file.type === 'application/pdf' ? 'pdf' : null;
  // What the file's own bytes say it is: some Android file managers and cloud apps hand over an
  // EPUB as application/octet-stream (or with no type and no extension), and Windows may give no
  // type, so the bytes decide when they can: %PDF in the first kilobyte is a PDF; a ZIP whose
  // first entry is the EPUB "mimetype" file (or that holds META-INF/container.xml) is an EPUB.
  const latin1 = (bytes, from, to) => { let out = ''; for (let i = Math.max(0, from); i < Math.min(bytes.length, to); i++) out += String.fromCharCode(bytes[i]); return out };
  const isZip = bytes => bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
  function sniffKind(bytes) {
    if (latin1(bytes, 0, 1024).includes('%PDF')) return 'pdf';
    if (!isZip(bytes) || bytes.length < 30) return null;
    const nameLength = bytes[26] | (bytes[27] << 8), extraLength = bytes[28] | (bytes[29] << 8);
    if (latin1(bytes, 30, 30 + nameLength) !== 'mimetype') return null;
    const at = 30 + nameLength + extraLength;
    return latin1(bytes, at, at + 20) === 'application/epub+zip' ? 'epub' : null;
  }
  /** An EPUB whose first entry is not "mimetype": its central directory (at the end) names META-INF/container.xml. */
  const zipHoldsEpub = bytes => isZip(bytes) && latin1(bytes, bytes.length - 256 * 1024, bytes.length).includes('META-INF/container.xml');
  const FILE_UNREADABLE = 'This file could not be read from this device. If it is stored in the cloud, download it first, then choose it again.';
  const FILE_FAILED = 'This file could not be opened. Choose another file.';
  async function digest(bytes) {
    try { const h = await crypto.subtle.digest('SHA-256', bytes); return [...new Uint8Array(h)].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('') }
    catch { return String(bytes.byteLength) }
  }
  const MAX_BYTES = 300 * 1024 * 1024;
  // A PDF is opened once before it is kept, so a damaged or password-locked file is refused in
  // the pop-up (with the reader's own words) and never lands on My shelf as a book that cannot
  // open. pdf.js is the viewer's own (vendor/pdfjs beside this script), loaded on first use
  // where the page has not loaded it.
  const PDF_LOCKED = 'This PDF is password-protected, so it cannot be opened here.';
  const PDF_BROKEN = 'This file could not be opened as a PDF. Choose another file.';
  const engineSrc = global.document?.currentScript?.src || '';
  let pdfjsLoading = null;
  function pdfjs() {
    if (global.pdfjsLib) return Promise.resolve(global.pdfjsLib);
    if (!engineSrc) return Promise.resolve(null);
    pdfjsLoading ??= new Promise(resolve => {
      const script = document.createElement('script');
      script.src = new URL('../vendor/pdfjs/pdf.min.js', engineSrc).href;
      script.onload = () => resolve(global.pdfjsLib || null);
      script.onerror = () => resolve(null);
      document.head.append(script);
    }).then(lib => {
      if (!lib) { pdfjsLoading = null; return null }
      if (!lib.GlobalWorkerOptions.workerSrc) lib.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.js', engineSrc).href;
      return lib;
    });
    return pdfjsLoading;
  }
  /** Why a PDF cannot be opened (the reader-facing message), or null when it opens (or cannot be checked here). */
  async function pdfProblem(bytes) {
    if (!String.fromCharCode(...bytes.subarray(0, 1024)).includes('%PDF')) return PDF_BROKEN;
    const lib = await pdfjs();
    if (!lib) return null;
    let doc = null;
    try { doc = await lib.getDocument({ data: bytes.slice(), isEvalSupported: false, isOffscreenCanvasSupported: false }).promise; await doc.getPage(1); return null }
    catch (e) { return e?.name === 'PasswordException' ? PDF_LOCKED : PDF_BROKEN }
    finally { try { doc?.destroy() } catch {} }
  }
  // As reader.js names a file it opens.
  const nameTitle = name => String(name || '').replace(/\.(pdf|epub)$/i, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim() || String(name || '');
  /** A chosen file read for keeping: {kind, bytes, key}, or {error} with the reader-facing message. */
  // The kind: the bytes first, then the name or type (as before); a ZIP with neither is read whole and
  // looked at again. Never throws: a file the device cannot hand over (a cloud file not downloaded)
  // and anything unexpected end in the reader-facing message.
  async function readFile(file) {
    if (!file) return { error: 'Choose a PDF or EPUB file.' };
    try {
      let head;
      try { head = new Uint8Array(await file.slice(0, 4096).arrayBuffer()) } catch { return { error: FILE_UNREADABLE } }
      let kind = sniffKind(head) || kindOf(file);
      if (!kind && !isZip(head)) return { error: 'Choose a PDF or EPUB file.' };
      if (file.size > MAX_BYTES) return { error: 'That file is larger than 300 MB, too big to open here.' };
      let bytes;
      try { bytes = new Uint8Array(await file.arrayBuffer()) } catch { return { error: FILE_UNREADABLE } }
      if (!kind) kind = zipHoldsEpub(bytes) ? 'epub' : null;
      if (!kind) return { error: 'Choose a PDF or EPUB file.' };
      if (kind === 'pdf') { const problem = await pdfProblem(bytes); if (problem) return { error: problem } }
      return { kind, bytes, key: kind + ':' + await digest(bytes) };
    } catch {
      return { error: FILE_FAILED };
    }
  }
  /** Keep the file in this browser, opened now. Resolves true when it is kept. */
  async function keepFile(file, { kind, bytes, key }, title = nameTitle(file.name)) {
    const now = Date.now(), startingOwner = owner();
    const existing = await library.get(key, startingOwner);
    if (owner() !== startingOwner) return false;
    // Reimporting the same bytes must not erase proof that this copy was
    // already in the account. Offline reimports otherwise survive a later
    // account deletion as if they were never-synced local files.
    const saved = existing?.owner === startingOwner && existing?.key === key && existing?.kind === kind
      && typeof existing.cloudId === 'string' && existing.cloudId ? { cloudId: existing.cloudId } : {};
    return library.put({ key, kind, name: file.name, size: file.size, title: existing?.title || title, author: existing?.author || '', owner: startingOwner, addedAt: existing?.addedAt || now, openedAt: now, bytes: bytes.slice().buffer, ...saved });
  }
  // Waiting for the account copy before leaving the page is bounded: a slow upload finishes on the next open.
  const ACCOUNT_COPY_WAIT_MS = 10000;
  /**
   * An EPUB kept on this device, ready for the Tinct reader: refuse what it cannot open (DRM,
   * not an EPUB: throws with the reader-facing message), name the book and keep its full-size
   * cover on the record, and send the account copy (bounded). Resolves the reader's URL.
   */
  async function prepareEpub(bytes, name, key, upload, { quiet: silent = false, notify = quiet } = {}) {
    let meta;
    try { meta = await global.TinctEpub.metadata(bytes, { fallbackTitle: name.replace(/\.epub$/i, '') }) }
    catch (e) { throw Object.assign(new Error(e?.code === 'drm' || e?.code === 'unsupported' || e?.code === 'bad_epub' || e?.code === 'not_zip' ? e.message : 'This file could not be opened as an EPUB. Choose another file.'), { code: e?.code || 'bad_epub' }) }
    const author = meta.authors.join(', ');
    // The cover at full size (coverV 2); a book kept with the old 180 px thumbnail is redrawn here, on its next open.
    await library.touch(key, { title: meta.title, author, coverV: 2, ...(meta.cover ? { cover: meta.cover, coverW: meta.coverWidth } : {}) });
    if (upload) await Promise.race([saveToAccount(key, upload, { kind: 'epub', name, title: meta.title, author }, { quiet: silent, notify }), new Promise(r => setTimeout(r, ACCOUNT_COPY_WAIT_MS))]);
    return { title: meta.title, author, href: epubHref(key) };
  }
  /**
   * Where a kept EPUB opens (Anders, 19 Oct 2026): on the desktop, Add a book's margin reader
   * (/lab/addbook/?userBook=<hex>, Margin view), unless the reader chose the Tinct reader on this device
   * ("Convert to Tinct typeset", epub-view:<hex>); on a phone, the Tinct reader (/reader?userBook=<hex>).
   * The rule of TinctReaderLayout.epubView (reader-layout.js) and app/src/lab/userBook/epubView.ts.
   */
  const epubHref = key => {
    const hex = encodeURIComponent(String(key).slice(String(key).indexOf(':') + 1));
    const margin = global.innerWidth >= 700 && store.get('epub-view:' + decodeURIComponent(hex)) !== 'text';
    return (margin ? '/lab/addbook/?userBook=' : '/reader?userBook=') + hex;
  };
  /**
   * A PDF kept on this device: where it opens (Add a book's PDF reader). The account copy is
   * sent from there, once the viewer's scan has read the document's own title and author
   * (reader.js openStored), so it is not named by the file name.
   */
  async function preparePdf(file, key) {
    // Bounded: a slow device opens the book named by its file, and the reader names it once its scan has read it.
    await Promise.race([namePdf(file, key).catch(() => {}), new Promise(r => setTimeout(r, 4000))]);
    return { href: pdfHref(key) };
  }
  // pdf-scan.js, the scan's own title rules (beside this script), loaded on first use.
  let scanLoading = null;
  function pdfScanScript() {
    if (global.TinctPdfScan) return Promise.resolve(global.TinctPdfScan);
    if (!engineSrc) return Promise.resolve(null);
    scanLoading ??= new Promise(resolve => {
      const script = document.createElement('script');
      script.src = new URL('pdf-scan.js' + new URL(engineSrc).search, engineSrc).href; // this engine's own version, never a stale copy
      script.onload = () => resolve(global.TinctPdfScan || null);
      script.onerror = () => { scanLoading = null; resolve(null) };
      document.head.append(script);
    });
    return scanLoading;
  }
  /** A title still the file name's default: the scan may replace it, never a title the reader typed or edited. */
  const defaultTitle = (rec, name) => {
    const bare = t => String(t || '').toLowerCase().replace(/\.(pdf|epub)$/i, '').replace(/\(\d+\)/g, '').replace(/[^\p{L}\p{N}]+/gu, '');
    return !(Number(rec?.metadataRev) > 0) && (!rec?.title || bare(rec.title) === bare(name));
  };
  /**
   * Name a just-kept PDF by its own title and author (pdf-scan.js titleOf: metadata, else the largest type on
   * the first pages, else the file name made readable), so My shelf, Reading now, the reader and the account
   * copy all show it from the moment it is added. Never replaces a title or author the reader gave it.
   */
  async function namePdf(file, key) {
    const [lib, scanApi] = await Promise.all([pdfjs(), pdfScanScript()]);
    if (!lib || !scanApi?.titleOf) return null;
    const rec = await library.get(key);
    if (!rec || !defaultTitle(rec, rec.name || file.name) && rec.author) return null;
    let doc = null, found = null;
    try {
      doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false, isOffscreenCanvasSupported: false }).promise;
      found = await scanApi.titleOf(doc, { fileName: file.name });
    } finally { try { doc?.destroy() } catch {} }
    if (!found) return null;
    const now = await library.get(key);
    if (!now) return null;
    const patch = {};
    if (found.title && found.title.length <= 200 && defaultTitle(now, now.name || file.name)) patch.title = found.title;
    if (found.author && found.author.length <= 200 && !now.author && !(Number(now.metadataRev) > 0)) patch.author = found.author;
    if (Object.keys(patch).length) await library.touch(key, patch);
    return patch;
  }
  /**
   * Where a kept PDF (or an account copy not yet on this device) opens: its own address in
   * Add a book's PDF reader, /lab/addbook/?userBook=<hex> (older ?open=<key> links still work).
   */
  const pdfHref = key => '/lab/addbook/?userBook=' + encodeURIComponent(String(key).slice(String(key).indexOf(':') + 1));

  global.TinctAddEngine = {
    store, owner, library, cloud, covers, saveToAccount, shelf, removeBook, forgetBookHere, legacyEpubAnnotations,
    RIGHTS_COPY, RIGHTS_VERSION, accountId, rightsConfirmed, confirmRights,
    kindOf, sniffKind, digest, MAX_BYTES, nameTitle, readFile, pdfProblem, keepFile, prepareEpub, preparePdf, namePdf, pdfHref, epubHref, ACCOUNT_COPY_WAIT_MS,
  };
})(window);
