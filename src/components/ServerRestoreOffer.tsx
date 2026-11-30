import { useEffect, useRef, useState } from 'react';
import { useAccountState } from '../account';
import { downloadServerBackup, keptPassword, runRestoreOffer, serverBackupEnabled, type ServerBackup } from '../backup/server';
import { errorDetails, errorKind } from '../backup/server/logic';
import { t } from '../i18n';
import { formatDateTime } from '../i18n/format';
import { BackupScreen, type ServerRestoreJob } from './BackupScreen';
import { dialog } from './Dialog';
import { serverBackupErrorText } from './ServerBackupSection';

function askRestore(backup: ServerBackup): Promise<boolean> {
  return dialog.confirm({
    title: t('serverBackup.offerTitle'),
    message: t('serverBackup.offerBody', {
      date: formatDateTime(new Date(backup.createdAt)),
      device: backup.deviceLabel ?? '–',
    }),
    confirmText: t('serverBackup.restore'),
    cancelText: t('serverBackup.offerLater'),
  });
}

/**
 * The restore offer (docs/server-backup.md › Restore offer after sign-in; src/backup/server/offer.ts): whenever `ready`
 * is true after a fresh sign-in to an account with a backup worth offering, asks once; "Restore" downloads it and
 * returns it as the import screen's job. A result that comes back after `ready` went false is dropped without
 * counting as asked, and asked again the next time `ready` is true. Used by the browser and by setup's account screen.
 */
export function useServerRestoreOffer(ready: boolean, onSettled?: (settled: boolean) => void): [ServerRestoreJob | null, () => void] {
  const account = useAccountState();
  const userId = account.status === 'signedIn' ? account.user.id : null;
  const [job, setJob] = useState<ServerRestoreJob | null>(null);
  const settledRef = useRef(onSettled);
  useEffect(() => {
    settledRef.current = onSettled;
  }, [onSettled]);

  useEffect(() => {
    // No account or no server backups: there is nothing to offer, so nothing to wait for.
    if (!serverBackupEnabled || !userId) return settledRef.current?.(true);
    settledRef.current?.(false);
    if (!ready) return;
    let live = true;
    void (async () => {
      const { outcome, backup } = await runRestoreOffer(() => live, askRestore);
      // Settled for whoever waits on it (the "Help me get to know you" offer, `INTRO-39`): answered "Not now", nothing
      // to offer, or this install's own backup. "Restore" restarts the app with what the backup holds; a dropped or
      // busy run is asked again.
      if (live && (outcome === 'none' || outcome === 'own' || outcome === 'declined')) settledRef.current?.(true);
      // The user said "Restore": go on even if something came in front meanwhile (the import screen opens over it).
      if (outcome !== 'accepted' || !backup) return;
      try {
        setJob({ file: await downloadServerBackup(backup), keptPassword: keptPassword() });
      } catch (error) {
        const kind = errorKind(error);
        if (kind !== 'cancelled') dialog.alert(t('serverBackup.restoreFailedTitle'), serverBackupErrorText(kind), undefined, errorDetails(error));
      }
    })();
    return () => {
      live = false;
    };
  }, [ready, userId]);

  return [job, () => setJob(null)];
}

/**
 * The browser's restore offer. `ready`: nothing else is in front (no lock, no Settings, no intro, no running task).
 */
export function ServerRestoreOffer({
  ready,
  appLock,
  onSettled,
}: {
  ready: boolean;
  appLock: boolean;
  /** Whether the offer after a sign-in is settled (true also without an account). */
  onSettled?: (settled: boolean) => void;
}) {
  const [job, close] = useServerRestoreOffer(ready, onSettled);
  return <BackupScreen job={job} appLock={appLock} onClose={close} />;
}
