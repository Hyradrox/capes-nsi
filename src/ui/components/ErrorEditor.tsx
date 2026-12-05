import { useId, useState } from 'react';
import { ERROR_CAUSES } from '../../config';
import { updateError } from '../../db/repo';
import type { ErrorCause, ErrorEntry } from '../../types';
import { causeLabel } from '../format';

/** Qualifier une erreur du journal : cause et note (enregistrées à chaque modification). */
export function ErrorEditor({ entry, intro }: { entry: ErrorEntry; intro: string }) {
  const id = useId();
  const [current, setCurrent] = useState(entry);
  const [note, setNote] = useState(entry.note ?? '');
  const [saved, setSaved] = useState('');

  const save = async (changes: Partial<ErrorEntry>) => {
    setCurrent(await updateError(current, changes));
    setSaved('Enregistré.');
    setTimeout(() => setSaved(''), 1500);
  };

  return (
    <div className="error-editor">
      <p className="small">{intro}</p>
      <div className="field-row">
        <div className="field">
          <label htmlFor={`${id}-cause`}>Type d’erreur</label>
          <select id={`${id}-cause`} value={current.cause} onChange={(e) => save({ cause: e.target.value as ErrorCause })}>
            {ERROR_CAUSES.map((c) => (
              <option key={c} value={c}>
                {causeLabel(c)}
              </option>
            ))}
          </select>
        </div>
        <div className="field field-grow">
          <label htmlFor={`${id}-note`}>Note</label>
          <input
            id={`${id}-note`}
            type="text"
            maxLength={500}
            placeholder="Ce que je dois retenir (facultatif)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onBlur={() => note.trim() !== (current.note ?? '') && save({ note: note.trim() })}
          />
        </div>
      </div>
      <span className="muted small" aria-live="polite">
        {saved}
      </span>
    </div>
  );
}
