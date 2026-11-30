import { useMemo, useState, type KeyboardEvent } from 'react';
import {
  saveWorkoutProgram,
  softDeleteProgram,
  type Exercise,
  type WorkoutProgram,
} from '../db';
import {
  DAYS_OF_WEEK,
  filterExerciseSuggestions,
  formatProgramDays,
  getTodayDayOfWeek,
  normalizeExerciseName,
  type DayOfWeek,
} from '../lib';
import { IconClose, IconPlus, IconTrash } from './Icons';

const PROGRAM_NAME_SUGGESTIONS = ['Push', 'Pull', 'Legs', 'Upper Body', 'Lower Body', 'Full Body'];

interface ProgramPanelProps {
  programs: WorkoutProgram[];
  exercises: Exercise[];
  selectedProgramId: string | null;
  onSelectProgram: (programId: string | null) => void;
  onProgramSaved: (program: WorkoutProgram, isEdit: boolean) => void;
  onProgramDeleted: (programName: string) => void;
}

export function ProgramPanel({
  programs,
  exercises,
  selectedProgramId,
  onSelectProgram,
  onProgramSaved,
  onProgramDeleted,
}: ProgramPanelProps) {
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [selectedDays, setSelectedDays] = useState<DayOfWeek[]>([]);
  const [exerciseDrafts, setExerciseDrafts] = useState<string[]>([]);
  const [exerciseEntry, setExerciseEntry] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const todayDay = getTodayDayOfWeek();

  const exerciseMap = useMemo(() => {
    const m = new Map<string, Exercise>();
    for (const ex of exercises) m.set(ex.id, ex);
    return m;
  }, [exercises]);

  const draftSuggestions = useMemo(() => {
    const lowerDrafts = new Set(exerciseDrafts.map((d) => d.toLowerCase()));
    const available = exercises.filter((ex) => !lowerDrafts.has(ex.name.toLowerCase()));
    return filterExerciseSuggestions(available, exerciseEntry, 6);
  }, [exercises, exerciseDrafts, exerciseEntry]);

  const activeProgram = useMemo(
    () => (selectedProgramId ? programs.find((p) => p.id === selectedProgramId) ?? null : null),
    [programs, selectedProgramId]
  );

  const openNewEditor = (presetName = '') => {
    setEditingId(null);
    setNameInput(presetName);
    setSelectedDays([todayDay]);
    setExerciseDrafts([]);
    setExerciseEntry('');
    setFormError(null);
    setEditorOpen(true);
  };

  const openEditEditor = (prog: WorkoutProgram) => {
    setEditingId(prog.id);
    setNameInput(prog.name);
    setSelectedDays([...prog.days]);
    setExerciseDrafts(
      prog.exerciseIds
        .map((id) => exerciseMap.get(id)?.name)
        .filter((n): n is string => Boolean(n))
    );
    setExerciseEntry('');
    setFormError(null);
    setEditorOpen(true);
  };

  const closeEditor = () => {
    setEditorOpen(false);
    setEditingId(null);
    setFormError(null);
    setShowSuggestions(false);
  };

  const toggleDay = (day: DayOfWeek) => {
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort((a, b) => a - b)
    );
  };

  const addDraftExercise = (raw?: string) => {
    const clean = normalizeExerciseName(raw ?? exerciseEntry);
    if (!clean) return;
    if (exerciseDrafts.some((d) => d.toLowerCase() === clean.toLowerCase())) {
      setExerciseEntry('');
      setShowSuggestions(false);
      return;
    }
    setExerciseDrafts((prev) => [...prev, clean]);
    setExerciseEntry('');
    setShowSuggestions(false);
    setFormError(null);
  };

  const removeDraftExercise = (nameToRemove: string) => {
    setExerciseDrafts((prev) => prev.filter((n) => n !== nameToRemove));
  };

  const handleExerciseKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addDraftExercise();
    } else if (e.key === 'Escape') {
      setShowSuggestions(false);
    }
  };

  const handleSave = async () => {
    // If user typed an exercise in the box and didn't click + Add yet, include it automatically
    const pending = normalizeExerciseName(exerciseEntry);
    const finalExercises =
      pending && !exerciseDrafts.some((d) => d.toLowerCase() === pending.toLowerCase())
        ? [...exerciseDrafts, pending]
        : exerciseDrafts;

    setFormError(null);
    setSaving(true);
    try {
      const saved = await saveWorkoutProgram({
        id: editingId ?? undefined,
        name: nameInput,
        days: selectedDays,
        exerciseNames: finalExercises,
      });
      const wasEdit = Boolean(editingId);
      closeEditor();
      onSelectProgram(saved.id);
      onProgramSaved(saved, wasEdit);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save program.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (prog: WorkoutProgram) => {
    try {
      await softDeleteProgram(prog.id);
      if (selectedProgramId === prog.id) {
        const remaining = programs.filter((p) => p.id !== prog.id);
        onSelectProgram(remaining[0]?.id ?? null);
      }
      if (editingId === prog.id) {
        closeEditor();
      }
      onProgramDeleted(prog.name);
    } catch {
      setFormError('Could not remove that program.');
    }
  };

  return (
    <section className="card program-panel" aria-label="Workout programs">
      <div className="program-panel__head">
        <div>
          <h2 className="card__title">Workout Programs</h2>
          <p className="card__sub">
            Organize your split (e.g. Push, Pull, Legs), connect exercises, and set your training
            days.
          </p>
        </div>
        {!editorOpen && (
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() => openNewEditor()}
          >
            <IconPlus size={16} /> New Program
          </button>
        )}
      </div>

      {/* Program Tabs / Empty State */}
      {!editorOpen && programs.length === 0 && (
        <div className="program-empty">
          <p className="program-empty__text">
            No programs yet. Create a split to group your exercises by day — or log freely below.
          </p>
          <div className="chip-row chip-row--compact" role="group" aria-label="Quick program ideas">
            {PROGRAM_NAME_SUGGESTIONS.slice(0, 4).map((preset) => (
              <button
                key={preset}
                type="button"
                className="chip"
                onClick={() => openNewEditor(preset)}
              >
                + {preset}
              </button>
            ))}
          </div>
        </div>
      )}

      {!editorOpen && programs.length > 0 && (
        <>
          <div className="program-cards-row" role="group" aria-label="Select a workout program">
            {programs.map((prog) => {
              const isSelected = selectedProgramId === prog.id;
              const isScheduledToday = prog.days.includes(todayDay);
              return (
                <button
                  key={prog.id}
                  type="button"
                  className={`program-card-btn ${isSelected ? 'is-active' : ''}`}
                  onClick={() => onSelectProgram(prog.id)}
                  aria-pressed={isSelected}
                >
                  <div className="program-card-btn__top">
                    <strong className="program-card-btn__name">{prog.name}</strong>
                    {isScheduledToday && <span className="tag tag--accent">Today</span>}
                  </div>
                  <div className="program-card-btn__meta">
                    <span>{formatProgramDays(prog.days)}</span>
                    <span>·</span>
                    <span>
                      {prog.exerciseIds.length}{' '}
                      {prog.exerciseIds.length === 1 ? 'exercise' : 'exercises'}
                    </span>
                  </div>
                </button>
              );
            })}

            <button
              type="button"
              className={`program-card-btn program-card-btn--freestyle ${
                selectedProgramId === null ? 'is-active' : ''
              }`}
              onClick={() => onSelectProgram(null)}
              aria-pressed={selectedProgramId === null}
            >
              <div className="program-card-btn__top">
                <strong className="program-card-btn__name">All / Freestyle</strong>
              </div>
              <div className="program-card-btn__meta">
                <span>Log any exercise</span>
              </div>
            </button>
          </div>

          {activeProgram && (
            <div className="program-active-bar">
              <div className="program-active-bar__info">
                <strong>{activeProgram.name}</strong>
                <span>Scheduled: {formatProgramDays(activeProgram.days)}</span>
              </div>
              <div className="program-active-bar__actions">
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => openEditEditor(activeProgram)}
                >
                  Edit Program
                </button>
                <button
                  type="button"
                  className="icon-btn icon-btn--subtle"
                  onClick={() => void handleDelete(activeProgram)}
                  aria-label={`Delete ${activeProgram.name} program`}
                  title="Delete program (logged sets are kept)"
                >
                  <IconTrash size={17} />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Inline Program Builder / Editor */}
      {editorOpen && (
        <div className="program-editor" role="region" aria-label={editingId ? 'Edit program' : 'Create program'}>
          <div className="program-editor__head">
            <h3 className="program-editor__title">
              {editingId ? 'Edit Program' : 'Create Program'}
            </h3>
            <button
              type="button"
              className="icon-btn icon-btn--subtle"
              onClick={closeEditor}
              aria-label="Close program editor"
            >
              <IconClose size={18} />
            </button>
          </div>

          <div className="field">
            <label htmlFor="program-name-input" className="field__label">
              Program Name
            </label>
            <input
              id="program-name-input"
              type="text"
              className="input"
              placeholder="e.g. Push, Pull, Legs, Upper Body..."
              value={nameInput}
              onChange={(e) => {
                setNameInput(e.target.value);
                setFormError(null);
              }}
              maxLength={80}
            />
            {!editingId && (
              <div className="program-presets">
                {PROGRAM_NAME_SUGGESTIONS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className={`program-preset-pill ${
                      nameInput.toLowerCase() === preset.toLowerCase() ? 'is-active' : ''
                    }`}
                    onClick={() => setNameInput(preset)}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="field">
            <span className="field__label">Set Days for Program</span>
            <div className="day-picker-row" role="group" aria-label="Program training days">
              {DAYS_OF_WEEK.map((d) => {
                const active = selectedDays.includes(d.day);
                return (
                  <button
                    key={d.day}
                    type="button"
                    className={`day-pill ${active ? 'is-active' : ''}`}
                    onClick={() => toggleDay(d.day)}
                    aria-pressed={active}
                    aria-label={d.full}
                    title={d.full}
                  >
                    {d.short}
                  </button>
                );
              })}
            </div>
            <span className="field__hint">
              Leave unselected for a flexible program you can run any day.
            </span>
          </div>

          <div className="field">
            <label htmlFor="program-exercise-input" className="field__label">
              Write Exercises Connected to This Program
            </label>
            <div className="exercise-input-row">
              <div className="combobox-wrap">
                <input
                  id="program-exercise-input"
                  type="text"
                  className="input"
                  placeholder="Write an exercise and press Enter (e.g. Bench Press)..."
                  value={exerciseEntry}
                  autoComplete="off"
                  onFocus={() => setShowSuggestions(true)}
                  onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
                  onChange={(e) => {
                    setExerciseEntry(e.target.value);
                    setShowSuggestions(true);
                    setFormError(null);
                  }}
                  onKeyDown={handleExerciseKeyDown}
                />
                {showSuggestions && draftSuggestions.length > 0 && (
                  <ul className="suggestions-menu" role="listbox" aria-label="Exercise suggestions">
                    {draftSuggestions.map((ex) => (
                      <li
                        key={ex.id}
                        role="option"
                        aria-selected={false}
                        className="suggestion-item"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          addDraftExercise(ex.name);
                        }}
                      >
                        <span className="suggestion-item__name">{ex.name}</span>
                        <span className="suggestion-item__meta">+ Add</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <button
                type="button"
                className="btn btn--secondary exercise-add-btn"
                onClick={() => addDraftExercise()}
                disabled={!normalizeExerciseName(exerciseEntry)}
              >
                <IconPlus size={16} /> Add
              </button>
            </div>

            {exerciseDrafts.length > 0 && (
              <ol className="program-draft-list" aria-label="Exercises in this program">
                {exerciseDrafts.map((exName, idx) => (
                  <li key={exName} className="program-draft-pill">
                    <span className="program-draft-pill__num">{idx + 1}.</span>
                    <span>{exName}</span>
                    <button
                      type="button"
                      className="program-draft-pill__remove"
                      onClick={() => removeDraftExercise(exName)}
                      aria-label={`Remove ${exName} from program`}
                    >
                      <IconClose size={13} />
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </div>

          {formError && (
            <p className="form-error" role="alert">
              {formError}
            </p>
          )}

          <div className="program-editor__actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => void handleSave()}
              disabled={saving}
            >
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Save Program'}
            </button>
            <button type="button" className="btn btn--ghost" onClick={closeEditor}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
