// Collaborative document session (E-003 — docs/experiments/E-003.md).
//
// One room = one Markdown document. The room id is the secret: an unguessable
// token the sharer puts in the URL. There is no account layer by design.
//
// The important detail is `replaceText`: the textarea gives us a whole new
// string on every keystroke, and setting `ytext` to the whole string would
// destroy concurrent edits from the other side. So we apply the smallest
// prefix/suffix diff instead — the case E-003 calls
// `minimal-diff-both-sides`.

import * as Y from 'yjs';
import YProvider from 'y-partyserver/provider';

export interface Peer {
  clientId: number;
  name: string;
  color: string;
}

const COLORS = [
  '#6366f1',
  '#ec4899',
  '#f59e0b',
  '#10b981',
  '#06b6d4',
  '#8b5cf6',
  '#ef4444',
  '#84cc16',
];

const pickColor = (seed: number) => COLORS[Math.abs(seed) % COLORS.length];

const randomName = () => {
  const n = Math.floor(Math.random() * 900) + 100;
  return `Gezgin-${n}`;
};

/** A url-safe token: 32 hex chars from the CSPRNG. Unguessable by design. */
export const newRoomId = (): string => {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
};

/** The room id from `#d=<id>` (hash keeps it out of server logs/referrers). */
export const readRoomFromHash = (): string | null => {
  const m = /(?:^|[#&])d=([A-Za-z0-9_-]{16,64})/.exec(window.location.hash);
  return m ? m[1] : null;
};

export const writeRoomToHash = (room: string): void => {
  const next = `#d=${room}`;
  if (window.location.hash !== next) {
    window.history.replaceState(null, '', window.location.pathname + next);
  }
};

/**
 * Apply `next` to `ytext` as the minimal single-region edit.
 *
 * A whole-string assignment (`ytext.delete(0, len); insert(next)`) would look
 * correct locally and lose the other client's concurrent typing — exactly the
 * defect E-003's control arm measures.
 */
export const replaceText = (ytext: Y.Text, prev: string, next: string): void => {
  if (prev === next) return;

  let start = 0;
  const max = Math.min(prev.length, next.length);
  while (start < max && prev[start] === next[start]) start++;

  let end = 0;
  while (
    end < max - start &&
    prev[prev.length - 1 - end] === next[next.length - 1 - end]
  ) {
    end++;
  }

  const deleteCount = prev.length - start - end;
  const insertText = next.slice(start, next.length - end);

  if (deleteCount > 0) ytext.delete(start, deleteCount);
  if (insertText) ytext.insert(start, insertText);
};

export interface CollabSession {
  doc: Y.Doc;
  ytext: Y.Text;
  provider: YProvider;
  self: Peer;
  destroy: () => void;
}

export interface CollabCallbacks {
  /** Fired when the shared text changes (local or remote). */
  onText: (text: string) => void;
  /** Fired when the peer list changes. */
  onPeers: (peers: Peer[]) => void;
  /** Fired when the socket connects/disconnects. */
  onStatus: (connected: boolean, synced: boolean) => void;
}

/**
 * Join a room. `host` is the worker host without a scheme, e.g.
 * `mdupdf-collab.you.workers.dev`. `seed` is the local content to contribute
 * when the room is brand new (never overwrites an existing room's text).
 */
export const joinRoom = (
  host: string,
  room: string,
  seed: string,
  callbacks: CollabCallbacks
): CollabSession => {
  const doc = new Y.Doc();
  const ytext = doc.getText('md');

  const self: Peer = {
    clientId: doc.clientID,
    name: randomName(),
    color: pickColor(doc.clientID),
  };

  const provider = new YProvider(host, room, doc, {
    party: 'main',
    connect: true,
  });

  const { awareness } = provider;

  const localField = 'user';
  awareness.setLocalStateField(localField, {
    name: self.name,
    color: self.color,
  });

  const publishPeers = () => {
    const peers: Peer[] = [];
    awareness.getStates().forEach((state, clientId) => {
      const user = (state as Record<string, { name?: string; color?: string }>)[
        localField
      ];
      if (!user) return;
      peers.push({
        clientId,
        name: user.name || `Gezgin-${clientId % 1000}`,
        color: user.color || pickColor(clientId),
      });
    });
    peers.sort((a, b) => a.clientId - b.clientId);
    callbacks.onPeers(peers);
  };

  // Seed a brand-new room once the initial sync settles: only if the shared
  // document is still empty. Writing before sync would race the server state
  // and could duplicate the seed across clients.
  let seeded = false;
  const seedIfEmpty = () => {
    if (seeded || !seed) return;
    if (!provider.synced) return;
    if (ytext.length > 0) {
      seeded = true;
      return;
    }
    seeded = true;
    ytext.insert(0, seed);
    callbacks.onText(seed);
  };

  const emitText = () => {
    callbacks.onText(ytext.toString());
  };

  const onAwareness = () => publishPeers();
  const onSync = (isSynced: boolean) => {
    callbacks.onStatus(true, isSynced);
    if (isSynced) seedIfEmpty();
  };
  const onStatusEvent = (event: { status: string }) => {
    callbacks.onStatus(event.status === 'connected', provider.synced);
  };

  ytext.observe(emitText);
  awareness.on('change', onAwareness);
  provider.on('sync', onSync);
  provider.on('status', onStatusEvent as never);

  callbacks.onStatus(provider.wsconnected, provider.synced);
  publishPeers();
  emitText();

  return {
    doc,
    ytext,
    provider,
    self,
    destroy: () => {
      ytext.unobserve(emitText);
      awareness.off('change', onAwareness);
      provider.off('sync', onSync);
      provider.off('status', onStatusEvent as never);
      provider.destroy();
      doc.destroy();
    },
  };
};

/**
 * The collaboration worker host, without a scheme.
 *
 * Baked in rather than required as build config: the worker URL is public and
 * carries no secret (the room id is the credential), and leaving it unset would
 * silently disable sharing on every deploy that forgot to set it. Override with
 * `VITE_COLLAB_HOST` to point at your own deployment, and set it to `off` to
 * disable collaboration entirely.
 */
const DEFAULT_COLLAB_HOST = 'mdupdf-collab.gigl.workers.dev';

export const collabHost = (): string | null => {
  const configured = import.meta.env.VITE_COLLAB_HOST;
  if (typeof configured === 'string') {
    const value = configured.trim();
    if (value === 'off') return null;
    if (value) return value;
  }
  return DEFAULT_COLLAB_HOST;
};
