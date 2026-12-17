import { useLocale } from "./localeStore";
import english from "./ui-en.json";
import vietnamese from "./ui-vi.json";

function lookup(messages: Readonly<Record<string, string>>, source: string, values: unknown[]) {
  const message = Object.hasOwn(messages, source) ? messages[source] : source;
  return values.length ? message.replace(/\{(\d+)\}/g, (token, index) =>
    Number(index) < values.length ? String(values[Number(index)]) : token) : message;
}
const englishCopy = (text: string, ...values: unknown[]) => lookup(english, text, values);
const vietnameseCopy = (text: string, ...values: unknown[]) => lookup(vietnamese, text, values);

/** Resolve authored interface text when the active language changes. */
export function useUiCopy() {
  return useLocale() === "vi" ? vietnameseCopy : englishCopy;
}
