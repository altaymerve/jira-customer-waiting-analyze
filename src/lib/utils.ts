import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Sınıf birleştirici (dev-starter ile aynı): koşullu sınıfları toplar, çakışan Tailwind sınıflarını sadeleştirir. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
