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
      {ORIGINATOR_OPTIONS.map((option) => {
        const id = `activity-originator-${option.value}`;
        const checked = selectedOriginators.includes(option.value);
        return (
          <label
            key={option.value}
            htmlFor={id}
            className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-1 py-1 text-xs text-muted-foreground has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
          >
            <input
              id={id}
              type="checkbox"
              className="h-5 w-5 shrink-0 rounded border-border bg-muted/50 text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              checked={checked}
              onChange={() => toggleOriginator(option.value)}
            />
            <span>{option.label}</span>
          </label>
        );
      })}
    </fieldset>
  );
}
