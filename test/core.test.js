const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../www/js/core.js');
const v1 = require('./fixtures/v1-state.json');
const v2 = require('./fixtures/v2-state.json');

test('dates', () => {
  assert.equal(C.addDays('2026-02-27', 2), '2026-03-01');
  assert.equal(C.daysLeft(C.todayISO()), 0);
  assert.equal(C.daysLeft(C.addDays(C.todayISO(), 3)), 3);
  assert.equal(C.daysLeft(''), null);
  assert.equal(C.fmtTime('18:30'), '6:30 pm');
  assert.equal(C.fmtTime('09:00'), '9 am');
});

test('durations keep the existing dot-as-colon behaviour', () => {
  assert.equal(C.parseDur('3:45'), 225);
  assert.equal(C.parseDur('2.30'), 150);
  assert.equal(C.parseDur('4'), 240);
  assert.equal(C.fmtDur(225), '3:45');
  assert.equal(C.fmtDur(0), '');
});

test('a performance lasts as long as its timed songs together', () => {
  const p = { songs: [{ dur: 225 }, { dur: 150 }, { dur: 0 }, {}] };
  assert.equal(C.perfDur(p), 375);
  assert.equal(C.fmtDur(C.perfDur(p)), '6:15');
  assert.equal(C.perfDur({ songs: [] }), 0);
  assert.equal(C.perfDur({ songs: [{ dur: 'x' }, { dur: 60 }] }), 60);
});

test('money and phone', () => {
  assert.equal(C.money(150000), '₹1,50,000');
  assert.equal(C.num('₹45,000'), 45000);
  assert.equal(C.waNumber('98765 43210'), '919876543210');
  assert.equal(C.waNumber('098765 43210'), '919876543210');
  assert.equal(C.waNumber('+44 7700 900123'), '447700900123');
});

test('song progress and totals', () => {
  assert.equal(C.nextIdx({ steps: {} }), 0);
  assert.equal(C.nextIdx({ steps: { final: true, edit: true } }), 2);
  assert.equal(C.nextIdx({ steps: { final: true, edit: true, choreo: true, teach: true, practice: true } }), 5);
  assert.deepEqual(
    C.totals({ charges: [{ amount: 45000 }, { amount: 3500 }], payments: [{ amount: 15000 }] }),
    { total: 48500, paid: 15000, bal: 33500 }
  );
});

test('normalize: empty, v1 migration, v2 kept', () => {
  const e = C.normalize(null);
  assert.equal(e.v, 2);
  assert.deepEqual(e.clients, []);
  assert.equal(e.settings.lang, 'hinglish');

  const a = C.normalize(v1);
  assert.equal(a.settings.templates.update, v1.settings.templates.full);
  assert.equal('finalize' in a.settings.templates, false);

  const b = C.normalize(v2);
  assert.equal(b.clients[0].name, 'Priya & Arjun');
  assert.equal(b.clients[0].charges[0].amount, 45000);
  assert.equal(b.clients[0].performances[0].songs[0].steps.edit, true);
  assert.equal(b.settings.templates.update, 'Custom {client}');
  assert.equal(b.updatedAt, 1762560000000);
});

test('backups: old and new markers restore, junk is rejected', () => {
  assert.equal(C.parseBackup('{"app":"taal","clients":[]}').clients.length, 0);
  assert.equal(C.parseBackup('{"app":"ark-studios","clients":[{"name":"A"}]}').clients[0].name, 'A');
  assert.throws(() => C.parseBackup('hello'), /not-a-backup/);
  assert.throws(() => C.parseBackup('{"clients":"x"}'), /not-a-backup/);
  assert.throws(() => C.parseBackup(''), /not-a-backup/);
  assert.equal(C.backupFileName('2026-11-08'), 'ark-studios-backup-2026-11-08.json');
});

test('next step labels', () => {
  const s = steps => ({ steps });
  assert.equal(C.nextStepKey(s({})), 'final');
  assert.equal(C.nextStepLabel(s({ final: true, edit: true, choreo: true })), 'Teach next');
  assert.equal(C.nextStepDoneLabel(s({ final: true, edit: true, choreo: true })), 'Taught');
  const ready = s({ final: true, edit: true, choreo: true, teach: true, practice: true });
  assert.equal(C.nextStepKey(ready), null);
  assert.equal(C.nextStepLabel(ready), 'Ready');
  assert.equal(C.nextStepDoneLabel(ready), null);
});

test('index.html imports every core helper', () => {
  const html = require('node:fs').readFileSync('www/index.html', 'utf8');
  const imported = new Set(/const \{([^}]+)\}=window\.TaalCore;/.exec(html)[1].split(',').map(x => x.trim()));
  for (const name of Object.keys(C)) assert.ok(imported.has(name), `${name} is exported by core.js but not imported in index.html`);
});

test('v1.2 settings defaults', () => {
  const s = C.blank().settings;
  assert.deepEqual(s.reminders, { rehearsal: false, leadMins: 60, digest: false, digestTime: '09:00' });
  assert.notEqual(s.reminders, C.blank().settings.reminders);
  assert.equal(s.lastAutoBackupAt, 0);
  assert.equal(s.lastSharedBackupAt, 0);
  assert.equal(s.backupNudgeSnoozedUntil, 0);
  assert.deepEqual(C.LEAD_CHOICES, [30, 60, 120]);
});

test('normalize repairs reminder settings', () => {
  const r = rem => C.normalize({ clients: [], settings: { reminders: rem } }).settings.reminders;
  const def = { rehearsal: false, leadMins: 60, digest: false, digestTime: '09:00' };
  assert.deepEqual(r(undefined), def);
  assert.deepEqual(r({ rehearsal: true, leadMins: 120 }), { ...def, rehearsal: true, leadMins: 120 });
  assert.deepEqual(r({ rehearsal: 'yes', leadMins: 45, digest: true, digestTime: '9am' }), { ...def, digest: true });
  assert.deepEqual(C.normalize(v2).settings.reminders, def);
});

test('receipt uses the chosen payment, else the latest', () => {
  const c = { payments: [{ id: 'a', date: '2026-11-01' }, { id: 'b', date: '2026-11-05' }, { id: 'c', date: '2026-11-05' }] };
  assert.equal(C.receiptPayment(c, 'a').id, 'a');
  assert.equal(C.receiptPayment(c).id, 'c');
  assert.equal(C.receiptPayment(c, 'gone').id, 'c');
  assert.equal(C.receiptPayment({ payments: [] }), null);
});

test('custom functions: typed-in ones come back once each, A to Z, built-ins left out', () => {
  const known = ['Sangeet', 'Haldi', 'Other'];
  const clients = [
    { performances: [{ type: 'Sangeet' }, { type: 'engagement' }, { type: '  ' }, {}] },
    { performances: [{ type: 'Anniversary' }, { type: 'Engagement' }, { type: 'other' }] },
    { performances: [] }, {}
  ];
  assert.deepEqual(C.customFuncs(clients, known), ['Anniversary', 'engagement']);
  assert.deepEqual(C.customFuncs([], known), []);
});

test('rehearsal items name the songs a rehearsal is for', () => {
  const c = { performances: [
    { id: 'p1', title: 'Cousins group', songs: [{ id: 's1', title: 'London Thumakda' }, { id: 's2', title: 'Kala Chashma' }] },
    { id: 'p2', title: 'Couple dance', songs: [{ id: 's3', title: 'Tum Se Hi' }] }] };
  assert.deepEqual(C.rehItems(c, { perfIds: ['p1', 'p2'], songIds: ['s2', 's1'] }), ['Cousins group: London Thumakda, Kala Chashma', 'Couple dance']);
  assert.deepEqual(C.rehItems(c, { perfIds: ['p2', 'gone'] }), ['Couple dance']);
  assert.deepEqual(C.rehItems(c, { perfIds: [] }), []);
});

test('next rehearsal for a song: its own, its whole performance or everything, not other songs only', () => {
  const day = n => C.addDays(C.todayISO(), n);
  const p = { id: 'p1', songs: [{ id: 's1' }, { id: 's2' }] }, s1 = p.songs[0];
  const reh = (id, n, perfIds, songIds, status = 'planned') => ({ id, date: day(n), time: '18:00', perfIds, songIds, status });
  const at = (...rs) => C.nextRehFor({ performances: [p], rehearsals: rs }, p, s1);
  assert.equal(at(), null);
  assert.equal(at(reh('a', 2, ['p1'], ['s2'])), null, 'only for another song');
  assert.equal(at(reh('a', 2, ['p9'], [])), null, 'another performance');
  assert.equal(at(reh('a', -1, ['p1'], ['s1'])), null, 'already past');
  assert.equal(at(reh('a', 2, ['p1'], ['s1'], 'cancelled')), null);
  assert.equal(at(reh('a', 3, ['p1'], ['s1']), reh('b', 2, [], [])).id, 'b', 'earliest, and an all-performances one counts');
  assert.equal(at(reh('a', 2, ['p1'], [])).id, 'a', 'whole performance');
  assert.equal(at(reh('a', 2, ['p1'], ['s1', 's2'])).id, 'a');
  const named = (...rs) => C.nextRehFor({ performances: [p], rehearsals: rs }, p, s1, true);
  assert.equal(named(reh('a', 2, [], [])), null, 'a rehearsal of everything is not named');
  assert.equal(named(reh('a', 3, ['p1'], []), reh('b', 2, [], [])).id, 'a');
});

test('normalize keeps the songs a rehearsal is for, and gives older ones none', () => {
  const st = C.normalize({ clients: [{ id: 'c', name: 'X', performances: [], rehearsals: [{ id: 'r1', perfIds: ['p1'], songIds: ['s1'] }, { id: 'r2' }] }] });
  assert.deepEqual(st.clients[0].rehearsals.map(r => r.songIds), [['s1'], []]);
});

/* ---------- song lists ---------- */
const DEF = ['Bride', 'Groom', 'Couple', 'Family', 'Cousins', 'Sisters', 'Friends'];
test('song lists: new installs and older saves get the default lists', () => {
  for (const st of [C.normalize(null), C.normalize(v2), C.blank()]) {
    const ls = st.settings.songLists;
    assert.deepEqual(ls.map(l => l.name), DEF);
    assert.ok(ls.every(l => Array.isArray(l.songs) && l.songs.length === 0));
    assert.equal(new Set(ls.map(l => l.id)).size, DEF.length);
  }
  assert.deepEqual(C.normalize({ clients: [], settings: { songLists: [] } }).settings.songLists, [], 'an emptied library stays empty');
});

test('song lists: damaged entries are cleaned', () => {
  const ls = C.normalize({ clients: [], settings: { songLists: [
    { name: 'Groom', songs: [{ title: 'A', dur: 'x' }, null, { dur: -5 }, { title: 'B', artist: 'Film', dur: 200 }] }, 'junk', null, {}] } }).settings.songLists;
  assert.deepEqual(ls.map(l => l.name), ['Groom', 'List']);
  assert.deepEqual(ls[0].songs.map(({ id, ...x }) => x), [{ title: 'A', artist: '', dur: 0 }, { title: 'Song', artist: '', dur: 0 }, { title: 'B', artist: 'Film', dur: 200 }]);
  assert.ok(ls[0].id && ls[0].songs.every(x => x.id));
  assert.deepEqual(ls[1].songs, []);
  assert.deepEqual(C.normalize({ clients: [], settings: { songLists: 'x' } }).settings.songLists.map(l => l.name), DEF);
});

test('a performance keeps its picked list', () => {
  const st = C.normalize({ clients: [{ id: 'c', performances: [{ id: 'p1', songList: 'L1' }, { id: 'p2' }] }] });
  assert.equal(st.clients[0].performances[0].songList, 'L1');
  assert.equal(st.clients[0].performances[1].songList, '');
});

test('listFor guesses the list from the performance name', () => {
  const lists = DEF.map(name => ({ id: name.toLowerCase(), name, songs: [] }));
  const g = (title, songList) => (C.listFor(lists, { title, songList: songList || '' }) || {}).name || null;
  assert.equal(g('Bride entry'), 'Bride');
  assert.equal(g("Bride's sisters"), 'Sisters', 'the kind named last wins');
  assert.equal(g('Cousins group'), 'Cousins');
  assert.equal(g('Cousin dance'), 'Cousins');
  assert.equal(g('BRIDES'), 'Bride');
  assert.equal(g('Mom and Dad'), null);
  assert.equal(g('Bride entry', 'groom'), 'Groom', 'a picked list wins over the guess');
  assert.equal(g('Bride entry', 'deleted-list'), 'Bride', 'a deleted pick falls back to the guess');
  const both = [{ id: 'bg', name: 'Bride & Groom', songs: [] }, ...lists];
  assert.equal(C.listFor(both, { title: 'Bride entry' }).name, 'Bride', 'every word of a list name must be in the title');
  assert.equal(C.listFor(both, { title: 'Groom and bride dance' }).name, 'Bride & Groom');
  const twins = [{ id: 'a', name: 'Family', songs: [] }, { id: 'b', name: 'family', songs: [] }];
  assert.equal(C.listFor(twins, { title: 'Family dance' }).id, 'a', 'on a tie the earlier list wins');
  assert.equal(C.listFor([], { title: 'Bride entry' }), null);
});

test('songOptionsText numbers the songs with film and duration', () => {
  const list = { songs: [{ title: 'Kudmayi', artist: 'Rocky Aur Rani', dur: 220 }, { title: 'Sajna', artist: '', dur: 0 }, { title: 'X', artist: 'Y', dur: 0 }] };
  assert.equal(C.songOptionsText(list), '1. Kudmayi (Rocky Aur Rani) – 3:40\n2. Sajna\n3. X (Y)');
  assert.equal(C.songOptionsText({ songs: [] }), '—');
  assert.equal(C.songOptionsText(null), '—');
});

test('restoring a backup from before song lists keeps the lists already on the phone', () => {
  const mine = [{ id: 'L1', name: 'Groom', songs: [{ id: 's1', title: 'Kudmayi', artist: '', dur: 220 }] }];
  const older = C.fromBackup(v2, mine);
  assert.equal(older.clients[0].name, 'Priya & Arjun');
  assert.deepEqual(older.settings.songLists, mine, 'a backup that knows nothing of lists leaves them alone');
  const withLists = C.fromBackup({ clients: [], settings: { songLists: [{ id: 'B1', name: 'Bride', songs: [] }] } }, mine);
  assert.deepEqual(withLists.settings.songLists.map(l => l.id), ['B1'], 'a backup with lists brings its own');
  assert.deepEqual(C.fromBackup({ clients: [], settings: { songLists: [] } }, mine).settings.songLists, [], 'even an empty set');
});
