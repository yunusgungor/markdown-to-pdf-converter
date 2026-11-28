import React from 'react';
import { Users } from 'lucide-react';
import type { Peer } from '../utils/collab';

interface PresenceBarProps {
  peers: Peer[];
  connected: boolean;
  synced: boolean;
}

/**
 * Who else is in this document: a plate with initials in squares, the sync
 * state read out as a word. Nothing here writes to the document, so it cannot
 * affect the E-003 convergence contract.
 */
const PresenceBar: React.FC<PresenceBarProps> = ({ peers, connected, synced }) => {
  if (peers.length === 0) return null;

  const label = !connected
    ? 'Bağlantı yok'
    : !synced
      ? 'Eşitleniyor…'
      : peers.length > 1
        ? `${peers.length} kişi düzenliyor`
        : 'Tek başına düzenliyorsun';

  return (
    <div
      className="flex items-center gap-3 border-2 border-ink bg-plate px-3 py-1.5 text-ink shadow-[4px_4px_0_var(--color-paper-3)]"
      title={label}
    >
      <Users size={13} className="text-muted" aria-hidden="true" />
      <span className="t-label">{label}</span>
      <div className="flex items-center gap-1" aria-hidden="true">
        {peers.slice(0, 5).map((peer) => (
          <span
            key={peer.clientId}
            className="flex h-5 w-5 items-center justify-center font-mono text-[10px] font-medium text-white"
            style={{ backgroundColor: peer.color }}
          >
            {peer.name.replace(/^Gezgin-/, '').slice(0, 2)}
          </span>
        ))}
        {peers.length > 5 && (
          <span className="flex h-5 w-5 items-center justify-center bg-ink font-mono text-[10px] font-medium text-paper">
            +{peers.length - 5}
          </span>
        )}
      </div>
      <span className="sr-only" role="status" aria-live="polite">
        {label}
      </span>
    </div>
  );
};

export default PresenceBar;
