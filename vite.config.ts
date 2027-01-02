import vinext from "vinext";
import { defineConfig } from "vite";
import hostingConfig from "./.openai/hosting.json";
import { readExecutionProfile } from "./scripts/execution-profile.mjs";
import { configureToolEnvironment } from "./scripts/tool-environment.mjs";
import { sites } from "./scripts/vite/sites-vite-plugin";
import { connectorPreview } from "./scripts/vite/connector-preview-plugin.mjs";

const SITE_CREATOR_PLACEHOLDER_DATABASE_ID =
  "00000000-0000-4000-8000-000000000000";

const { d1, r2 } = hostingConfig;
const productionDatabaseId = "3ca74536-ea5b-41b2-921d-dab854381c65";

// macOS Seatbelt blocks FSEvents, so Codex previews need polling for HMR.
const isCodexSeatbeltSandbox = process.env.CODEX_SANDBOX === "seatbelt";
const managedLinux = readExecutionProfile() === "managed-linux";

const localBindingConfig = {
  name: "aangan-stays",
  workers_dev: true,
  keep_vars: true,
  triggers: {crons: ["2-59/5 * * * *"]},
  ai: {binding: "AI"},
  ratelimits: [
    {name: "AUTH_LIMIT", namespace_id: "1101", simple: {limit: 20, period: 60 as const}},
    {name: "WRITE_LIMIT", namespace_id: "1102", simple: {limit: 60, period: 60 as const}},
  ],
  kv_namespaces: [{binding: "GUEST_IDS_KV", id: "7263ce8b7709475c828322d777e5159f"}, {binding: "CACHE_KV", id: "4e3ee6bf5c3a46c2ae689d3325e9e550"}],
  main: "./worker/index.ts",
  compatibility_flags: ["nodejs_compat"],
  d1_databases: d1
    ? [
        {
          binding: d1,
          database_name: "aangan-stays",
          database_id: productionDatabaseId || SITE_CREATOR_PLACEHOLDER_DATABASE_ID,
          migrations_dir: "./drizzle",
        },
      ]
    : [],
  r2_buckets: r2
    ? [
        {
          binding: r2,
          bucket_name: "site-creator-r2",
        },
      ]
    : [],
  env: {
    admin: {
      name: "aangan-stays-admin",
      workers_dev: true,
      // Admin pages make many database reads per request: run the worker next to the database (Singapore).
      placement: {region: "aws:ap-southeast-1"},
      triggers: {crons: ["*/5 * * * *"]},
      ai: {binding: "AI"},
      ratelimits: [
        {name: "AUTH_LIMIT", namespace_id: "1103", simple: {limit: 20, period: 60 as const}},
        {name: "WRITE_LIMIT", namespace_id: "1104", simple: {limit: 60, period: 60 as const}},
      ],
      kv_namespaces: [{binding: "GUEST_IDS_KV", id: "7263ce8b7709475c828322d777e5159f"}, {binding: "CACHE_KV", id: "4e3ee6bf5c3a46c2ae689d3325e9e550"}],
      d1_databases: d1
        ? [
            {
              binding: d1,
              database_name: "aangan-stays",
              database_id: productionDatabaseId || SITE_CREATOR_PLACEHOLDER_DATABASE_ID,
              migrations_dir: "./drizzle",
            },
          ]
        : [],
    },
  },
};

export default defineConfig(async ({ command }) => {
  configureToolEnvironment(process.cwd());

  // Wrangler snapshots its log path while the Cloudflare plugin is imported.
  const { cloudflare } = await import("@cloudflare/vite-plugin");

  return {
    define: { __GOMZO_BUILD__: JSON.stringify(Date.now().toString(36)) },
    server: {
      ...(managedLinux
        ? { host: "0.0.0.0", allowedHosts: ["terminal.local"] }
        : {}),
      ...(isCodexSeatbeltSandbox
        ? { watch: { useFsEvents: false, usePolling: true } }
        : {}),
    },
    plugins: [
      vinext(),
      sites({ mockAuth: !managedLinux }),
      connectorPreview(),
      cloudflare({
        viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] },
        inspectorPort: false,
        config: {
          ...localBindingConfig,
          ...(command === "serve" ? {ai: undefined} : {}),
          ...(command === "serve"
            ? {
                services: [
                  {
                    binding: "CONNECTORS",
                    service: "sites-connector-preview",
                    entrypoint: "ConnectorPreview",
                  },
                ],
              }
            : {}),
        },
        ...(command === "serve"
          ? {
              auxiliaryWorkers: [
                {
                  config: {
                    name: "sites-connector-preview",
                    main: "./scripts/connector-preview/worker.mjs",
                    compatibility_date: "2026-05-15",
                  },
                },
              ],
            }
          : {}),
      }),
    ],
  };
});
