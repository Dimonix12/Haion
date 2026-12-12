import { defineConfig } from "@trigger.dev/sdk";

// O Trigger.dev é o único agendador e executor de trabalhos longos (seção 18).
// TRIGGER_PROJECT_REF vem do projeto criado no Trigger.dev ("proj_..."); não é segredo.
export default defineConfig({
  project: process.env.TRIGGER_PROJECT_REF ?? "proj_definir",
  dirs: ["./src/trigger"],
  runtime: "node",
  maxDuration: 300,
  retries: {
    enabledInDev: false,
    default: { maxAttempts: 3, factor: 2, minTimeoutInMs: 2_000, maxTimeoutInMs: 30_000, randomize: true },
  },
});
