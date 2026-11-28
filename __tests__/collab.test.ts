import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import React from 'react';
import * as Y from 'yjs';
import { replaceText, newRoomId, readRoomFromHash } from '../utils/collab';

// --- Collaboration provider fake -------------------------------------------
// The worker and the provider protocol are proven by the live two-client run
// and by bench_collab.mjs. What is faked here is only the socket, so the React
// wiring (room effect, echo guard, share button) can be tested in jsdom — that
// is the part that would loop forever or drop an edit if wired wrong.
const fakeProviders: unknown[] = [];

vi.mock('y-partyserver/provider', () => ({
  default: class {
    awareness = {
      states: new Map<number, unknown>(),
      getStates() {
        return this.states;
      },
      setLocalStateField(key: string, value: unknown) {
        this.states.set(1, { [key]: value });
      },
      on() {},
      off() {},
    };
    synced = true;
    wsconnected = true;
    constructor() {
      fakeProviders.push(this);
    }
    on() {}
    off() {}
    destroy() {}
  },
}));

import App from '../App';


/**
 * Mirrors the E-003 bench in vitest form. The bench is the primary witness;
 * these tests keep the same guarantee running in CI.
 */
const concurrent = (a: (t: Y.Text) => void, b: (t: Y.Text) => void) => {
  const docA = new Y.Doc();
  docA.clientID = 1;
  docA.getText('md').insert(0, 'shared\n');

  const docB = new Y.Doc();
  Y.applyUpdate(docB, Y.encodeStateAsUpdate(docA));
  docB.clientID = 2;

  a(docA.getText('md'));
  b(docB.getText('md'));

  const ua = Y.encodeStateAsUpdate(docA);
  const ub = Y.encodeStateAsUpdate(docB);
  Y.applyUpdate(docB, ua);
  Y.applyUpdate(docA, ub);

  return [docA.getText('md').toString(), docB.getText('md').toString()] as const;
};

describe('replaceText', () => {
  it('applies an insertion as the minimal diff', () => {
    const doc = new Y.Doc();
    const t = doc.getText('md');
    t.insert(0, 'hello world');

    replaceText(t, 'hello world', 'hello brave world');

    expect(t.toString()).toBe('hello brave world');
  });

  it('applies a deletion without touching the neighbours', () => {
    const doc = new Y.Doc();
    const t = doc.getText('md');
    t.insert(0, 'hello brave world');

    replaceText(t, 'hello brave world', 'hello world');

    expect(t.toString()).toBe('hello world');
  });

  it('is a no-op when the text is unchanged', () => {
    const doc = new Y.Doc();
    const t = doc.getText('md');
    t.insert(0, 'same');
    const before = Y.encodeStateVector(doc);

    replaceText(t, 'same', 'same');

    expect(t.toString()).toBe('same');
    expect(Y.encodeStateVector(doc)).toEqual(before);
  });

  it('keeps a concurrent edit when both sides type at once', () => {
    const [a, b] = concurrent(
      (t) => replaceText(t, 'shared\n', 'shared\n[A]'),
      (t) => replaceText(t, 'shared\n', '[B]shared\n')
    );

    expect(a).toBe(b);
    expect(a).toContain('[A]');
    expect(a).toContain('[B]');
  });

  it('does not lose the other side when the whole string is replaced', () => {
    // The naive path (delete-all + insert) is what the control arm measures.
    // Here we prove the real path keeps both edits.
    const [a, b] = concurrent(
      (t) => replaceText(t, 'shared\n', 'completely different A\n'),
      (t) => t.insert(t.length, 'B-tail')
    );

    expect(a).toBe(b);
    expect(a).toContain('completely different A');
    expect(a).toContain('B-tail');
  });
});

describe('room ids', () => {
  it('are 32 hex characters and differ every call', () => {
    const one = newRoomId();
    const two = newRoomId();

    expect(one).toMatch(/^[0-9a-f]{32}$/);
    expect(one).not.toBe(two);
  });

  it('are read back from the url hash', () => {
    window.history.replaceState(null, '', '/#d=abcdef0123456789abcdef0123456789');

    expect(readRoomFromHash()).toBe('abcdef0123456789abcdef0123456789');
  });

  it('ignore a hash without a room id', () => {
    window.history.replaceState(null, '', '/#other=1');

    expect(readRoomFromHash()).toBeNull();
  });
});

describe('App collaboration wiring', () => {
  const ROOM_HASH = '/#d=abcdef0123456789abcdef0123456789';

  const typeIntoEditor = (value: string) => {
    const textarea = screen.getByLabelText(
      'Markdown içerik düzenleyici'
    ) as HTMLTextAreaElement;
    const setter = Object.getOwnPropertyDescriptor(
      window.HTMLTextAreaElement.prototype,
      'value'
    )?.set;
    act(() => {
      setter?.call(textarea, value);
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
    });
    return textarea;
  };

  beforeEach(() => {
    localStorage.clear();
    fakeProviders.length = 0;
    window.history.replaceState(null, '', '/');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('does not open a session for a local document', () => {
    render(React.createElement(App));

    expect(fakeProviders).toHaveLength(0);
  });

  it('opens a session when the url carries a room id', () => {
    window.history.replaceState(null, '', ROOM_HASH);

    render(React.createElement(App));

    expect(fakeProviders).toHaveLength(1);
  });

  it('keeps typed text in the editor', () => {
    window.history.replaceState(null, '', ROOM_HASH);
    render(React.createElement(App));

    const textarea = typeIntoEditor('# selam');

    expect(textarea.value).toBe('# selam');
  });

  it('creates and copies a room when sharing a local document', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    render(React.createElement(App));

    const share = screen.getByLabelText(/Belgeyi paylaş/);
    await act(async () => {
      share.click();
    });

    expect(window.location.hash).toMatch(/^#d=[0-9a-f]{32}$/);
    expect(writeText).toHaveBeenCalledOnce();
  });
});