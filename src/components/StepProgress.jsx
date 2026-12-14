import { STEP_KEYS, stepStates, stepStrings } from './stepMode';

const MARKS = { done: '✓', failed: '!', review: '●', active: '', pending: '' };

// Compact 4-step strip (Mesh / Conditions / Run / Visualize) for v2 task cards.
export default function StepProgress({ sim, language }) {
  const t = stepStrings[language] || stepStrings.en;
  const states = stepStates(sim);
  return (
    <ol className="step-strip" aria-label="steps">
      {STEP_KEYS.map((k, i) => (
        <li key={k} className={`step-strip-item step-strip-item--${states[k]}`}>
          <span className="step-strip-dot">
            {states[k] === 'active' ? <span className="step-spinner" /> : (MARKS[states[k]] || i + 1)}
          </span>
          <span className="step-strip-label">{t.stepLabels[k]}</span>
        </li>
      ))}
    </ol>
  );
}
