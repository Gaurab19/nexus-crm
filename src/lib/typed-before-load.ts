import { useCallback } from "react";

type TextControl = HTMLInputElement | HTMLTextAreaElement;

/**
 * A page can be typed into before its JavaScript arrives. React doesn't know about that text, and would erase it at the
 * next change. Give this `ref` to an input whose value is React state, and the state starts with what is already there.
 */
export function useTypedBeforeLoad(setValue: (value: string) => void) {
  return useCallback((node: TextControl | null) => {
    if (node?.value) setValue(node.value);
  }, [setValue]);
}
