import { useRef, useState, type ChangeEvent } from 'react';
import {
  deleteAllData,
  exportBackup,
  importBackupJson,
  updateSettings,
  type UserSettings,
} from '../db';
import type { WeightUnit } from '../lib';
import {
  IconCheck,
  IconDownload,
  IconTrash,
  IconUpload,
} from '../components/Icons';

interface SettingsPageProps {
  settings: UserSettings;
}

export function SettingsPage({ settings }: SettingsPageProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleUnitChange = async (unit: WeightUnit) => {
    await updateSettings({ unit });
    setStatus({ type: 'success', text: `Weight unit switched to ${unit.toUpperCase()}.` });
  };

  const handleGoalChange = async (weeklyGoal: number) => {
    await updateSettings({ weeklyGoal });
    setStatus({
      type: 'success',
      text: `Weekly goal set to ${weeklyGoal} ${weeklyGoal === 1 ? 'day' : 'days'} per week.`,
    });
  };

  const handleExport = async () => {
    setBusy(true);
    setStatus(null);
    try {
      const backup = await exportBackup();
      const json = JSON.stringify(backup, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const dateStr = new Date().toISOString().slice(0, 10);
      const a = document.createElement('a');
      a.href = url;
      a.download = `spottr-backup-${dateStr}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatus({
        type: 'success',
        text: 'Backup file downloaded.',
      });
    } catch {
      setStatus({
        type: 'error',
        text: 'Could not export backup. Please try again.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setStatus(null);
    try {
      const text = await file.text();
      const summary = await importBackupJson(text);
      setStatus({
        type: 'success',
        text: `Backup restored (${summary.setsMerged} sets, ${summary.programsMerged} programs merged).`,
      });
    } catch (err) {
      setStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to restore backup file.',
      });
    } finally {
      setBusy(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleResetAll = async () => {
    setBusy(true);
    try {
      await deleteAllData();
      setConfirmReset(false);
      setStatus({
        type: 'success',
        text: 'All workout data cleared.',
      });
    } catch {
      setStatus({
        type: 'error',
        text: 'Could not clear data.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="tracker-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">Preferences and workout backup.</p>
        </div>
      </div>

      {status && (
        <div
          className={`banner ${status.type === 'error' ? 'banner--error' : 'banner--success'}`}
          role={status.type === 'error' ? 'alert' : 'status'}
          aria-live="polite"
        >
          <div className="banner__inline">
            {status.type === 'success' && <IconCheck size={18} />}
            <span>{status.text}</span>
          </div>
        </div>
      )}

      <div className="settings-grid">
        {/* Preferences */}
        <section className="card" aria-label="Preferences">
          <div className="card__head">
            <h2 className="card__title">Preferences</h2>
          </div>

          <div className="setting-row">
            <div>
              <strong className="setting-row__title">Weight Unit</strong>
              <p className="setting-row__desc">Display weights in kg or lb.</p>
            </div>
            <div className="segmented" role="group" aria-label="Weight unit">
              <button
                type="button"
                className={`segmented__btn ${settings.unit === 'kg' ? 'is-active' : ''}`}
                onClick={() => handleUnitChange('kg')}
                aria-pressed={settings.unit === 'kg'}
              >
                kg
              </button>
              <button
                type="button"
                className={`segmented__btn ${settings.unit === 'lb' ? 'is-active' : ''}`}
                onClick={() => handleUnitChange('lb')}
                aria-pressed={settings.unit === 'lb'}
              >
                lb
              </button>
            </div>
          </div>

          <div className="setting-row setting-row--stack">
            <div>
              <strong className="setting-row__title">Weekly Goal</strong>
              <p className="setting-row__desc">Target training days per week.</p>
            </div>
            <div className="goal-picker" role="group" aria-label="Weekly workout goal in days">
              {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`goal-pill ${settings.weeklyGoal === n ? 'is-active' : ''}`}
                  onClick={() => handleGoalChange(n)}
                  aria-pressed={settings.weeklyGoal === n}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Data & Backup */}
        <section className="card" aria-label="Backup and data">
          <div className="card__head">
            <div>
              <h2 className="card__title">Backup &amp; Data</h2>
              <p className="card__sub">
                {settings.lastBackupAt
                  ? `Last backup: ${new Date(settings.lastBackupAt).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}`
                  : 'No backup exported yet.'}
              </p>
            </div>
          </div>

          <div className="backup-actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={handleExport}
              disabled={busy}
            >
              <IconDownload size={17} />
              Export Backup
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="sr-only"
              id="import-backup-input"
            />
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => fileInputRef.current?.click()}
              disabled={busy}
            >
              <IconUpload size={17} />
              Restore Backup
            </button>
          </div>

          <p className="storage-note" style={{ marginTop: 18 }}>
            Your workouts are saved on this device. Export a backup before clearing browser data or
            switching devices.
          </p>

          <div className="danger-zone">
            {!confirmReset ? (
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => setConfirmReset(true)}
              >
                <IconTrash size={15} /> Reset All Data
              </button>
            ) : (
              <div className="danger-confirm">
                <span>Erase all workouts and programs on this device?</span>
                <div className="danger-confirm__btns">
                  <button
                    type="button"
                    className="btn btn--danger btn--sm"
                    onClick={handleResetAll}
                    disabled={busy}
                  >
                    Yes, Erase
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => setConfirmReset(false)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
