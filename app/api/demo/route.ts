import { DemoFailure, generate, requestSchema } from "./model";

// Short, per-instance burst guard. The provider also enforces the account quota.
const recent: { client: string; time: number }[] = [];
function allowed(client: string) {
  const now = Date.now();
  while (recent.length && recent[0].time <= now - 60_000) recent.shift();
  if (recent.length >= 9 || recent.filter((item) => item.client === client).length >= 5)
    return false;
  recent.push({ client, time: now });
  return true;
}

// Only the nine prewritten note/language combinations are shared across visitors.
const samples = new Map<string, { expires: number; value: ReturnType<typeof generate> }>();

function reply(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

async function readInput(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const bytes = new Uint8Array(1024);
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (size + value.length > bytes.length) {
      await reader.cancel();
      return null;
    }
    bytes.set(value, size);
    size += value.length;
  }
  return JSON.parse(new TextDecoder().decode(bytes.subarray(0, size)));
}

export async function POST(request: Request) {
  const headers = request.headers;
  const origin = headers.get("origin");
  const site = headers.get("sec-fetch-site");
  const protocol = process.env.VERCEL ? "https:" : new URL(request.url).protocol;
  if ((site && site !== "same-origin") || origin !== `${protocol}//${headers.get("host")}`)
    return reply({ error: "Open the demo on this site to continue." }, 403);
  if (headers.get("content-type")?.split(";")[0] !== "application/json")
    return reply({ error: "Expected JSON." }, 415);

  const parsed = requestSchema.safeParse(await readInput(request).catch(() => null));
  if (!parsed.success) return reply({ error: "Choose a valid demo scenario." }, 400);
  const key = process.env.GROQ_API_KEY;
  if (!key) return reply({ error: "AI is temporarily unavailable." }, 503);
  const input = parsed.data;
  const id = input.kind === "clinical" ? `${input.note}-${input.language}` : null;
  try {
    const cached = id && samples.get(id);
    if (cached && cached.expires > Date.now()) return reply(await cached.value);
    if (!allowed(headers.get("x-vercel-forwarded-for") || "local"))
      throw new DemoFailure(429);
    const value = generate(input, key);
    if (id) {
      samples.set(id, { value, expires: Date.now() + 3_600_000 });
      value.catch(() => samples.delete(id));
    }
    return reply(await value);
  } catch (error) {
    if (error instanceof DemoFailure && error.status === 429)
      return reply({ error: "The demo has reached its request limit. Please try again later." }, 429);
    return reply({ error: "The model could not complete this request. Please try again." }, 502);
  }
}
