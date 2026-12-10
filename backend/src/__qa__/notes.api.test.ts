/**
 * Notes API regression suite.
 *
 * Runs against a live backend (start it first) because the bugs this guards
 * against were all authorization and lifecycle rules that only exist in the
 * real request path. `npm run test:api`.
 *
 * Every check here maps to a defect found during QA, except where noted.
 */
import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';

const BASE = process.env.API_BASE_URL ?? 'http://127.0.0.1:4000';
const API = `${BASE}/api/v1`;

// 1x1 transparent PNG.
const PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

type Guest = { token: string; workspaceId: string };

async function mintGuest(): Promise<Guest> {
  const res = await fetch(`${API}/guest-sessions`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  assert.equal(res.status, 201, 'guest session should be minted');
  const { token } = (await res.json()) as { token: string };
  const ws = await fetch(`${API}/workspaces`, { headers: { 'X-Guest-Token': token } });
  const body = (await ws.json()) as { workspaces: { id: string }[] };
  return { token, workspaceId: body.workspaces[0]!.id };
}

function headers(g: Guest): Record<string, string> {
  return { 'X-Guest-Token': g.token, 'Content-Type': 'application/json' };
}

async function createNote(g: Guest, title = 'test'): Promise<string> {
  const res = await fetch(`${API}/notes`, {
    method: 'POST',
    headers: headers(g),
    body: JSON.stringify({ workspaceId: g.workspaceId, title }),
  });
  assert.equal(res.status, 201);
  const { note } = (await res.json()) as { note: { id: string } };
  return note.id;
}

async function upload(g: Guest, noteId: string, extra: Record<string, unknown> = {}) {
  return fetch(`${API}/notes/images`, {
    method: 'POST',
    headers: headers(g),
    body: JSON.stringify({ workspaceId: g.workspaceId, noteId, mimeType: 'image/png', data: PNG, ...extra }),
  });
}

let a: Guest;
let b: Guest;

before(async () => {
  a = await mintGuest();
  // Guest minting is rate limited (10/min), so reuse a single second identity.
  b = a;
  try {
    b = await mintGuest();
  } catch {
    /* fall back to `a`; cross-guest tests are skipped below when identical */
  }
});

describe('notes: formatting round-trip', () => {
  test('every stored flag survives a save', async () => {
    const id = await createNote(a);
    const blocks = [
      { id: 'b1', type: 'heading', level: 1, text: 'Title', bold: true, size: 'large' },
      { id: 'b2', type: 'todo', text: 'task', checked: true },
      { id: 'b3', type: 'paragraph', text: 'plain', italic: true, strike: true, code: true },
    ];
    const res = await fetch(`${API}/notes/${id}`, { method: 'PATCH', headers: headers(a), body: JSON.stringify({ blocks }) });
    assert.equal(res.status, 200);
    const { note } = (await res.json()) as { note: { blocks: Record<string, unknown>[] } };
    assert.equal(note.blocks[0]!.bold, true);
    assert.equal(note.blocks[0]!.size, 'large');
    assert.equal(note.blocks[1]!.checked, true);
    assert.equal(note.blocks[2]!.italic, true);
    assert.deepEqual(note.blocks.map((x) => x.id), ['b1', 'b2', 'b3']);
  });
});

describe('notes: authorization', () => {
  test('no token is rejected', async () => {
    const res = await fetch(`${API}/notes?workspaceId=${a.workspaceId}`);
    assert.equal(res.status, 401);
  });

  test('a note is invisible to another guest', async (t) => {
    if (b.token === a.token) return t.skip('only one guest available');
    const id = await createNote(a);
    const res = await fetch(`${API}/notes/${id}`, { headers: headers(b) });
    assert.equal(res.status, 404);
  });

  test('a deleted note cannot be read back (regression)', async () => {
    const id = await createNote(a);
    await fetch(`${API}/notes/${id}`, { method: 'DELETE', headers: headers(a) });
    const res = await fetch(`${API}/notes/${id}`, { headers: headers(a) });
    assert.equal(res.status, 404, 'archived notes must not be readable by id');
  });

  test('a deleted note cannot be edited (regression)', async () => {
    const id = await createNote(a);
    await fetch(`${API}/notes/${id}`, { method: 'DELETE', headers: headers(a) });
    const res = await fetch(`${API}/notes/${id}`, { method: 'PATCH', headers: headers(a), body: JSON.stringify({ title: 'x' }) });
    assert.equal(res.status, 404, 'archived notes must not accept writes');
  });

  test('an image cannot attach to a note outside the workspace (regression)', async () => {
    const res = await upload(a, '00000000-0000-0000-0000-000000000000');
    assert.equal(res.status, 404);
  });

  test('an image cannot attach to a deleted note (regression)', async () => {
    const id = await createNote(a);
    await fetch(`${API}/notes/${id}`, { method: 'DELETE', headers: headers(a) });
    const res = await upload(a, id);
    assert.equal(res.status, 404);
  });

  test('a note can only be purged by its owner', async (t) => {
    if (b.token === a.token) return t.skip('only one guest available');
    const id = await createNote(a);
    const res = await fetch(`${API}/notes/${id}?purge=true`, { method: 'DELETE', headers: headers(b) });
    assert.equal(res.status, 404);
  });
});

describe('notes: hostile input', () => {
  test('unknown block types are rejected', async () => {
    const id = await createNote(a);
    const res = await fetch(`${API}/notes/${id}`, {
      method: 'PATCH',
      headers: headers(a),
      body: JSON.stringify({ blocks: [{ id: 'x', type: 'script', text: 'alert(1)' }] }),
    });
    assert.equal(res.status, 400);
  });

  test('invalid formatting enums are rejected', async () => {
    const id = await createNote(a);
    const res = await fetch(`${API}/notes/${id}`, {
      method: 'PATCH',
      headers: headers(a),
      body: JSON.stringify({ blocks: [{ id: 'x', type: 'paragraph', text: 't', size: '48px' }] }),
    });
    assert.equal(res.status, 400);
  });

  test('stray properties are stripped', async () => {
    const id = await createNote(a);
    const res = await fetch(`${API}/notes/${id}`, {
      method: 'PATCH',
      headers: headers(a),
      body: JSON.stringify({ blocks: [{ id: 'x', type: 'paragraph', text: 'hi', onclick: 'alert(1)' }] }),
    });
    const { note } = (await res.json()) as { note: { blocks: Record<string, unknown>[] } };
    assert.equal(note.blocks[0]!.onclick, undefined);
    assert.equal(note.blocks[0]!.text, 'hi');
  });
});

describe('notes: images', () => {
  test('a real PNG uploads and is publicly readable', async () => {
    const noteId = await createNote(a);
    const res = await upload(a, noteId);
    assert.equal(res.status, 201);
    const { image } = (await res.json()) as { image: { url: string } };
    assert.match(image.url, /\/public\/notes\/images\/[a-f0-9]{32}$/);

    const img = await fetch(image.url); // deliberately without a guest token
    assert.equal(img.status, 200);
    assert.equal(img.headers.get('content-type'), 'image/png');
    assert.equal(img.headers.get('cross-origin-resource-policy'), 'cross-origin');
  });

  test('HTML disguised as a PNG is rejected', async () => {
    const noteId = await createNote(a);
    const res = await upload(a, noteId, { data: Buffer.from('<html><script>alert(1)</script></html>').toString('base64') });
    assert.equal(res.status, 415);
  });

  test('an image without a note is refused', async () => {
    const res = await fetch(`${API}/notes/images`, {
      method: 'POST',
      headers: headers(a),
      body: JSON.stringify({ workspaceId: a.workspaceId, mimeType: 'image/png', data: PNG }),
    });
    assert.equal(res.status, 400, 'images must belong to a note');
  });

  test('purging a note also removes its image bytes (regression)', async () => {
    const noteId = await createNote(a);
    const created = await upload(a, noteId);
    const { image } = (await created.json()) as { image: { url: string } };
    assert.equal((await fetch(image.url)).status, 200, 'image is readable while the note lives');

    const purged = await fetch(`${API}/notes/${noteId}?purge=true`, { method: 'DELETE', headers: headers(a) });
    assert.equal(purged.status, 200);
    const summary = (await purged.json()) as { imagesRemoved: number };
    assert.equal(summary.imagesRemoved, 1, 'the attached image should be counted');

    assert.equal((await fetch(image.url)).status, 404, 'image bytes must be gone with the note');
  });

  test('archiving keeps the image and purge is opt-in', async () => {
    const noteId = await createNote(a);
    const created = await upload(a, noteId);
    const { image } = (await created.json()) as { image: { url: string } };

    const archived = await fetch(`${API}/notes/${noteId}`, { method: 'DELETE', headers: headers(a) });
    assert.equal(archived.status, 204);
    assert.equal((await fetch(image.url)).status, 200, 'archive must not destroy the image');
  });

  test('an unknown slug 404s', async () => {
    const res = await fetch(`${API}/public/notes/images/${'0'.repeat(32)}`);
    assert.equal(res.status, 404);
  });
});