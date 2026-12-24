export interface UploadResult {
  filename: string;
  total_records: number;
  allowed_count: number;
  blocked_count: number;
  matched_features_count: number;
  is_insufficient: boolean;
  message: string;
}

/** Error text from a FastAPI response, whatever its body looks like */
export async function readJson<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(typeof body?.detail === 'string' ? body.detail : `Request failed (${res.status})`);
  return body as T;
}

export async function uploadDataset(file: File): Promise<UploadResult> {
  const form = new FormData();
  form.append('file', file);
  return readJson<UploadResult>(await fetch('/api/dataset/upload', { method: 'POST', body: form }));
}

export const errorText = (err: unknown) => (err instanceof Error ? err.message : String(err));
