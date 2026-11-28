import React from 'react';
import { Users } from 'lucide-react';
import type { Peer } from '../utils/collab';

interface PresenceBarProps {
  peers: Peer[];
  connected: boolean;
  synced: boolean;
}

/**
 * Who else is in this document. A dot per editor, coloured by their awareness
 * state; the local editor is marked with a ring. Nothing here writes to the
 * document, so it cannot affect the E-003 convergence contract.
 */
const PresenceBar: React.FC<PresenceBarProps> = ({ peers, connected, synced }) => {
  if (peers.length === 0) return null;

  const label = !connected
    ? 'Bağlantı yok'
    : !synced
      ? 'Eşitleniyor...'
      : peers.length > 1
        ? `${peers.length} kişi düzenliyor`
        : 'Tek başına düzenliyorsun';

  return (
    <div
      className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
      title={label}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${connected ? (synced ? 'bg-emerald-500' : 'bg-amber-400 animate-pulse') : 'bg-slate-400'}`}
        aria-hidden="true"
      />
      <Users size={13} className="text-slate-400 dark:text-slate-500" aria-hidden="true" />
      <div className="flex items-center -space-x-1.5" aria-hidden="true">
        {peers.slice(0, 5).map((peer) => (
          <span
            key={peer.clientId}
            className="w-5 h-5 rounded-full border-2 border-white dark:border-slate-900 flex items-center justify-center text-[9px] font-black text-white"
            style={{ backgroundColor: peer.color }}
          >
            {peer.name.replace(/^Gezgin-/, '').slice(0, 2)}
          </span>
        ))}
        {peers.length > 5 && (
          <span className="w-5 h-5 rounded-full border-2 border-white dark:border-slate-900 bg-slate-500 text-[9px] font-black text-white flex items-center justify-center">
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
