import { createContext, use } from "react";

/** What was done, or else something the person has to know. */
export type ToastTone = "success" | "neutral";

export type ShowToast = (text: string, tone?: ToastTone) => void;

export const ToastContext = createContext<ShowToast | null>(null);

/** Says in one line what a person has just done. */
export function useToast(): ShowToast {
  const showToast = use(ToastContext);
  if (showToast === null) throw new Error("useToast needs a ToastProvider");
  return showToast;
}
