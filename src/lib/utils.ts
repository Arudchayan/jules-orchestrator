import * as React from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function isTypingInInput(_e?: KeyboardEvent | React.KeyboardEvent): boolean {
  const activeElement = document.activeElement;
  if (!activeElement) return false;

  const tagName = activeElement.tagName;
  const isInputOrTextarea = tagName === "INPUT" || tagName === "TEXTAREA";
  const isContentEditable = (activeElement as HTMLElement).isContentEditable;

  return isInputOrTextarea || isContentEditable;
}
