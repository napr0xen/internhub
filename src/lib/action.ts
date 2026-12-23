import { AppError } from "./errors.ts";

export type FormState = { error?: string; ok?: string; fields?: Record<string, string> };
export type FormAction = (state: FormState, data: FormData) => Promise<FormState>;

/** Turns expected failures into form state. Redirects and real bugs propagate. */
export async function run(work: () => Promise<string | void>): Promise<FormState> {
  try {
    return { ok: (await work()) || undefined };
  } catch (error) {
    if (error instanceof AppError) return { error: error.message, fields: error.fields };
    throw error;
  }
}

export const field = (data: FormData, name: string) => {
  const value = data.get(name);
  return typeof value === "string" ? value : "";
};
export const upload = (data: FormData, name: string) => {
  const value = data.get(name);
  return value instanceof File && value.size ? value : null;
};
