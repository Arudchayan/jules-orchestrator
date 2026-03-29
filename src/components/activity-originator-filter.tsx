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
    <fieldset className="flex items-center gap-3 border-none p-0 m-0">
      <legend className="sr-only">Filter by originator</legend>
      {ORIGINATOR_OPTIONS.map((option) => (
        <label key={option.value} className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-border bg-muted/50 text-primary focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 focus:ring-offset-slate-900"
            checked={selectedOriginators.includes(option.value)}
            onChange={() => toggleOriginator(option.value)}
          />
          <span>{option.label}</span>
        </label>
      ))}
    </fieldset>
  );
}
