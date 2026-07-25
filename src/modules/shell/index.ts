export * from "./team-types";

export const SHELL_MODULE = "shell" as const;

export interface ShellNavItem {
  id: string;
  label: string;
  href: string;
}
