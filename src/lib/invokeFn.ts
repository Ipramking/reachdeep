import { supabase } from "@/integrations/supabase/client";

/**
 * Wrapper around supabase.functions.invoke that extracts the actual error
 * message from the function's JSON response body instead of the generic
 * "Edge Function returned a non-2xx status code".
 */
export async function invokeFn<T = any>(
  name: string,
  body?: Record<string, any>
): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, { body });

  if (error) {
    // Try to read the actual error JSON from the function's Response body
    let detail = "";
    const ctxBody: any = (error as any).context?.body;
    try {
      if (ctxBody && typeof ctxBody.getReader === "function") {
        const reader = ctxBody.getReader();
        const decoder = new TextDecoder();
        let text = "";
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          text += decoder.decode(value);
        }
        const parsed = JSON.parse(text);
        detail = parsed?.error || "";
      } else if (ctxBody?.error) {
        detail = ctxBody.error;
      }
    } catch {
      /* ignore parse errors and fall back to generic message */
    }
    throw new Error(detail || error.message || "Function call failed");
  }

  if (data?.error) throw new Error(data.error);
  return data as T;
}
