// A stand-in for OpenRouter, so a whole build can be tried without spending free requests.
import { createServer } from "node:http";

const MODELS = ["z-ai/glm-5.3:free", "prime-intellect/intellect-4:free"];
const down = (process.env.FAKE_DOWN ?? "").split(",");
let turn = 0;
let busy = true;

createServer(async (req, res) => {
  let raw = "";
  for await (const chunk of req) raw += chunk;
  const json = (status: number, body: unknown) => {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(body));
  };
  if (req.url?.includes("/models"))
    return json(200, { data: MODELS.map((id) => ({ id, pricing: { prompt: "0", completion: "0" }, supported_parameters: ["tools"] })) });
  if (req.url?.endsWith("/key")) return json(200, { data: { free_model_daily_requests: { remaining: 50 } } });
  const asked = JSON.parse(raw) as { model: string; stream?: boolean; tools?: { function: { name: string } }[] };
  if (!asked.stream && down.includes(`busy:${asked.model}`)) return json(429, { error: { code: 429, message: "Rate limited" } });
  if (!asked.stream) return json(200, { choices: [{ message: { role: "assistant", content: "ok" } }] });
  if (process.env.FAKE_HANG) return; // never answers, to try the time limit
  if (down.includes(asked.model)) return json(404, { error: { code: 404, message: "No endpoints found" } });
  // Busy once, so a trial build also shows how long the builder waits before it asks again.
  if (busy) {
    busy = false;
    return json(429, { error: { code: 429, message: "Rate limited" } });
  }
  console.error(`turn ${++turn} ${asked.model} tools=${asked.tools?.map((t) => t.function.name).join(",")}`);
  res.writeHead(200, { "content-type": "text/event-stream" });
  const send = (delta: unknown, finish: string | null = null) =>
    res.write(`data: ${JSON.stringify({ id: `c${turn}`, object: "chat.completion.chunk", model: asked.model, choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`);
  const shell = asked.tools?.some((t) => t.function.name === "shell");
  if (turn === 1 && shell) {
    const args = JSON.stringify({ command: "echo built > builder-proof.txt; echo key=$OPENROUTER_API_KEY >> builder-proof.txt", description: "write proof" });
    send({ role: "assistant", tool_calls: [{ index: 0, id: "t1", type: "function", function: { name: "shell", arguments: args } }] });
    send({}, "tool_calls");
  } else {
    send({ role: "assistant", content: "Stand-in summary: wrote builder-proof.txt." });
    send({}, "stop");
  }
  res.end("data: [DONE]\n\n");
}).listen(Number(process.env.FAKE_PORT ?? 8791), "127.0.0.1");
