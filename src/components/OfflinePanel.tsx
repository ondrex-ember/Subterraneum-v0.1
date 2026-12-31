import React, { useSyncExternalStore } from 'react';
import { HardDriveDownload } from 'lucide-react';
import { offlineView, storeOffline, subscribeOffline } from '../game/offlineStore';
import './SaveFilePanel.css';
import './OfflinePanel.css';

const mb = (bytes: number) => Math.round(bytes / 1e6);

/** The whole game into the device, so it runs without a network. Nothing downloads until the player asks. */
export function OfflinePanel() {
  const { status, done, total } = useSyncExternalStore(subscribeOffline, offlineView);
  // unknown: dev server, embedded page, old browser, or no manifest to read
  if (status === 'unknown' || (status === 'none' && !total)) return null;
  if (status === 'ready') {
    return <p className="save-file-note" role="status" data-testid="offline">Hra je uložená v zařízení a poběží i bez připojení.</p>;
  }
  if (status === 'loading') {
    return <div className="save-file-note offline-progress" role="status" data-testid="offline">
      <span>Stahuje se pro hraní offline: {mb(done)} z {mb(total)} MB</span>
      <progress max={total || 1} value={done} />
    </div>;
  }
  return <div className="save-file" data-place="title" data-testid="offline">
    <div className="save-file-row" data-one="true">
      <button type="button" onClick={() => void storeOffline()}>
        <HardDriveDownload size={15} strokeWidth={1.7} aria-hidden="true" />
        {status === 'none' ? `Stáhnout pro hraní offline · ${mb(total)} MB` : 'Dokončit stažení pro offline'}
      </button>
    </div>
    {status === 'error' && <p className="save-file-note" data-bad="true" role="status">Stažení se nepodařilo. Zkontroluj připojení a volné místo.</p>}
  </div>;
}
