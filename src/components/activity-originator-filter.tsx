import { ActivityOriginator } from "@/lib/activity";

const ORIGINATOR_OPTIONS: { value: ActivityOriginator; label: string }[] = [
  { value: "user", label: "User" },
  { value: "system", label: "System" },
  { value: "bot", label: "Bot" },
];

interface ActivityOriginatorFilterProps {
  selectedOriginators: ActivityOriginator[];
  onChange: (nextSelection: ActivityOriginator[]) => void;
}

export function ActivityOriginatorFilter({
  selectedOriginators,
  onChange,
}: ActivityOriginatorFilterProps) {
  const toggleOriginator = (originator: ActivityOriginator) => {
    const nextSelection = selectedOriginators.includes(originator)
      ? selectedOriginators.filter((item) => item !== originator)
      : [...selectedOriginators, originator];

    const orderedSelection = ORIGINATOR_OPTIONS.filter((option) =>
      nextSelection.includes(option.value)
    ).map((option) => option.value);

    onChange(orderedSelection);
  };

  return (
    <div className="flex items-center gap-3">
      {ORIGINATOR_OPTIONS.map((option) => (
        <label key={option.value} className="flex items-center gap-2 text-xs text-white/70">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-white/20 bg-white/5 text-indigo-500"
            checked={selectedOriginators.includes(option.value)}
            onChange={() => toggleOriginator(option.value)}
          />
          <span>{option.label}</span>
        </label>
      ))}
    </div>
  );
}
