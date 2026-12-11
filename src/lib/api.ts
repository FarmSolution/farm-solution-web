const API_URL = process.env.API_URL ?? "http://localhost:8000/api";

export type User = {
  id: number;
  name: string;
  email: string;
  email_verified_at: string | null;
  current_farm_id: number | null;
  created_at: string;
  updated_at: string;
};

export type Farm = {
  id: number;
  name: string;
  timezone: string;
  description: string | null;
};

export type IssuedToken = {
  token: string;
  user: User;
};

export type FieldErrors = Record<string, string[]>;

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public errors: FieldErrors = {},
  ) {
    super(message);
  }

  firstError(): string {
    return Object.values(this.errors)[0]?.[0] ?? this.message;
  }
}

type Options = {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  token?: string;
};

export async function api<T>(path: string, { method = "GET", body, token }: Options = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    throw new ApiError(0, "We couldn't reach FarmSolution. Check your connection and try again.");
  }

  if (response.status === 204) return undefined as T;

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(
      response.status,
      data?.message ?? "Something went wrong. Try again in a moment.",
      data?.errors ?? {},
    );
  }

  return data as T;
}
