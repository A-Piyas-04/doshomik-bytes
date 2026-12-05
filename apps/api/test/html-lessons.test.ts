import { describe, expect, it } from 'vitest';
import { call, createUser, useTestApp, type TestUser } from './helpers';

// HTML learn items (migrations 010 and 012): an interactive, diagram or board item is a
// self-contained HTML page, given only on the single item, never in lists.

const ctx = useTestApp();

async function ok(user: TestUser, method: string, url: string, payload?: object) {
  const result = await call(ctx.app, user, method, url, payload);
  expect(result.status, `${method} ${url}: ${JSON.stringify(result.body)}`).toBeLessThan(300);
  return result.body;
}

const PAGE = '<!doctype html><html><body><input type="range" id="w"><output for="w"></output></body></html>';

describe('HTML learn items', () => {
  it('need their page, carry it only on the single item, and pay XP like a lesson', async () => {
    const admin = await createUser(ctx.app, 'boss', { role: 'admin' });
    const ali = await createUser(ctx.app, 'ali');
    await ok(admin, 'POST', '/v1/admin/topics', { name: 'Neural networks' });

    const missing = await call(ctx.app, admin, 'POST', '/v1/admin/learn-items', { topic: 'neural-networks', title: 'Build a neuron', kind: 'interactive' });
    expect(missing.status).toBe(400);
    const misplaced = await call(ctx.app, admin, 'POST', '/v1/admin/learn-items', { topic: 'neural-networks', title: 'A note', kind: 'text', body: 'Hi', html: PAGE });
    expect(misplaced.status).toBe(400);

    const created = await ok(admin, 'POST', '/v1/admin/learn-items', {
      topic: 'neural-networks',
      title: 'Build a neuron',
      kind: 'interactive',
      body: 'Move the sliders and watch the output.',
      html: PAGE,
    });
    expect(created).toMatchObject({ kind: 'interactive', html: PAGE, media: null });
    await ok(admin, 'PUT', `/v1/admin/learn-items/${created.id}/status`, { status: 'published' });

    const list = await ok(ali, 'GET', '/v1/learn-items');
    expect(list.items).toHaveLength(1);
    expect(list.items[0]).toMatchObject({ kind: 'interactive', title: 'Build a neuron' });
    expect(list.items[0]).not.toHaveProperty('html');

    const one = await ok(ali, 'GET', `/v1/learn-items/${created.id}`);
    expect(one).toMatchObject({ kind: 'interactive', html: PAGE, body: 'Move the sliders and watch the output.', completed_by_me: false });

    expect((await ok(ali, 'PUT', `/v1/learn-items/${created.id}/complete`)).xp).toMatchObject({ awarded: 10 });

    // Changing the kind without the page breaks the rule the database keeps.
    expect((await call(ctx.app, admin, 'PATCH', `/v1/admin/learn-items/${created.id}`, { html: null })).status).toBe(400);
  });

  it('take diagrams the same way, which can turn into a note only by dropping the page', async () => {
    const admin = await createUser(ctx.app, 'boss', { role: 'admin' });
    await ok(admin, 'POST', '/v1/admin/topics', { name: 'Gradient descent' });

    const bare = await call(ctx.app, admin, 'POST', '/v1/admin/learn-items', { topic: 'gradient-descent', title: 'The training loop', kind: 'diagram' });
    expect(bare.status).toBe(400);

    const diagram = await ok(admin, 'POST', '/v1/admin/learn-items', {
      topic: 'gradient-descent',
      title: 'The training loop',
      kind: 'diagram',
      body: 'Five steps, repeated until the loss stops falling.',
      html: PAGE,
    });
    expect(diagram).toMatchObject({ kind: 'diagram', html: PAGE, media: null });

    expect((await call(ctx.app, admin, 'PATCH', `/v1/admin/learn-items/${diagram.id}`, { kind: 'text' })).status).toBe(400);
    expect(await ok(admin, 'PATCH', `/v1/admin/learn-items/${diagram.id}`, { kind: 'text', html: null })).toMatchObject({ kind: 'text', html: null });
  });

  it('take boards, and a note becomes a board in place, keeping its id and who finished it', async () => {
    const admin = await createUser(ctx.app, 'boss', { role: 'admin' });
    const ali = await createUser(ctx.app, 'ali');
    await ok(admin, 'POST', '/v1/admin/topics', { name: 'Softmax' });

    const bare = await call(ctx.app, admin, 'POST', '/v1/admin/learn-items', { topic: 'softmax', title: 'Softmax, step by step', kind: 'board' });
    expect(bare.status).toBe(400);

    const note = await ok(admin, 'POST', '/v1/admin/learn-items', { topic: 'softmax', title: 'Softmax, step by step', kind: 'text', body: 'Raise e to each score.' });
    await ok(admin, 'PUT', `/v1/admin/learn-items/${note.id}/status`, { status: 'published' });
    await ok(ali, 'PUT', `/v1/learn-items/${note.id}/complete`);

    // Turning it into a board needs the page in the same change.
    expect((await call(ctx.app, admin, 'PATCH', `/v1/admin/learn-items/${note.id}`, { kind: 'board' })).status).toBe(400);
    const board = await ok(admin, 'PATCH', `/v1/admin/learn-items/${note.id}`, { kind: 'board', html: PAGE, body: 'Three scores become three chances.' });
    expect(board).toMatchObject({ id: note.id, kind: 'board', html: PAGE });

    const seen = await ok(ali, 'GET', `/v1/learn-items/${note.id}`);
    expect(seen).toMatchObject({ kind: 'board', html: PAGE, completed_by_me: true });
    const list = await ok(ali, 'GET', '/v1/learn-items');
    expect(list.items[0]).toMatchObject({ kind: 'board' });
    expect(list.items[0]).not.toHaveProperty('html');
  });
});
