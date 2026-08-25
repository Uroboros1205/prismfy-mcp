export type SearchRequest = {
  query: string;
  engines?: string[];
  language?: string;
  timeRange?: "day" | "week" | "month" | "year";
  domain?: string;
  page?: number;
};

export type SearchResult = {
  title: string;
  url: string;
  content: string;
  engine: string;
};

type SearchResponse = {
  results: SearchResult[];
  cached: boolean;
  query: string;
  meta: {
    taskId: string | null;
    durationMs: number | null;
    engines: string[];
    page: number;
    language: string;
    timeRange: string | null;
    domain: string | null;
  };
};

export type Quota = {
  tier: string;
  used: number;
  remaining: number;
  total: number;
  expiresAt: string;
};

export class PrismfyClient {
  constructor(
    private readonly apiKey = process.env.PRISMFY_API_KEY,
    private readonly baseUrl = process.env.PRISMFY_API_BASE_URL ?? "https://api.prismfy.io",
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async search(request: SearchRequest): Promise<SearchResponse> {
    const response = await this.fetchImpl(`${this.baseUrl}/v1/search`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({
        query: request.query,
        engines: request.engines ?? ["brave", "yahoo"],
        language: request.language ?? "en",
        page: request.page ?? 1,
        ...(request.timeRange ? { timeRange: request.timeRange } : {}),
        ...(request.domain ? { domain: request.domain } : {}),
      }),
    });
    await this.throwOnError(response, "search");
    return response.json() as Promise<SearchResponse>;
  }

  async quota(): Promise<Quota> {
    const response = await this.fetchImpl(`${this.baseUrl}/v1/user/me`, { headers: this.headers() });
    await this.throwOnError(response, "quota");
    const data = (await response.json()) as { tier: string; quota: Omit<Quota, "tier"> };
    return { tier: data.tier, ...data.quota };
  }

  private headers(): HeadersInit {
    if (!this.apiKey) {
      throw new Error("Prismfy is not configured. Set PRISMFY_API_KEY before starting this MCP server.");
    }
    return { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" };
  }

  private async throwOnError(response: Response, operation: string): Promise<void> {
    if (response.ok) return;
    const body = await response.json().catch(() => ({})) as { code?: string };
    const detail = body.code ? ` (${body.code})` : "";
    throw new Error(`Prismfy ${operation} failed with HTTP ${response.status}${detail}.`);
  }
}
