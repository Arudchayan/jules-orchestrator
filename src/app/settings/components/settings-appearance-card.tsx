"use client";

import type { KeyboardEvent } from "react";
import { Check, Monitor, Moon, Sun } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export type ThemeChoice = "dark" | "light" | "system";

const themeOptions: Array<{ value: ThemeChoice; icon: typeof Moon; label: string }> = [
  { value: "dark", icon: Moon, label: "Dark" },
  { value: "light", icon: Sun, label: "Light" },
  { value: "system", icon: Monitor, label: "System" },
];

export function SettingsAppearanceCard(props: {
  theme: ThemeChoice;
  onThemeChange: (next: ThemeChoice) => void;
  onThemePickerKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
}) {
  const { theme, onThemeChange, onThemePickerKeyDown } = props;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
            <Sun className="h-5 w-5 text-primary" />
          </div>
          Appearance
        </CardTitle>
        <CardDescription>Customize the look and feel</CardDescription>
      </CardHeader>
      <CardContent>
        <div
          className="grid gap-3 sm:grid-cols-3"
          role="radiogroup"
          aria-label="Select a theme"
          onKeyDown={onThemePickerKeyDown}
        >
          {themeOptions.map(({ value, icon: Icon, label }) => {
            const selected = theme === value;

            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() => onThemeChange(value)}
                className={`group flex flex-1 flex-col items-center gap-2 rounded-xl border p-4 transition-all hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                  selected ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border"
                }`}
              >
                <div className="relative">
                  <Icon
                    className={`h-5 w-5 transition-colors ${
                      selected
                        ? "text-primary"
                        : "text-muted-foreground group-hover:text-foreground"
                    }`}
                  />
                  {selected ? (
                    <div className="absolute -right-1.5 -top-1.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-primary animate-in zoom-in duration-200">
                      <Check className="h-2 w-2 text-primary-foreground" />
                    </div>
                  ) : null}
                </div>
                <span
                  className={`text-sm transition-colors ${
                    selected
                      ? "font-medium text-primary"
                      : "text-muted-foreground group-hover:text-foreground"
                  }`}
                >
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
