import { MOODS, type MoodId } from "../domain/journal";

export function MoodSelector({
  value,
  onChange,
  label = "How are you feeling right now?",
}: {
  value?: MoodId;
  onChange(value: MoodId): void;
  label?: string;
}) {
  return (
    <div className="mood-options" role="group" aria-label={label}>
      {MOODS.map((mood) => (
        <button
          className="mood-button"
          type="button"
          key={mood.id}
          aria-pressed={value === mood.id}
          onClick={() => onChange(mood.id)}
        >
          <span aria-hidden="true">{mood.emoji}</span>{mood.label}
        </button>
      ))}
    </div>
  );
}
