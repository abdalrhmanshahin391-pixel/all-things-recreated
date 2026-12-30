// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - tanstackStart, viteReact, tailwindcss, tsConfigPaths, nitro (build-only using cloudflare as a default target),
//     componentTagger (dev-only), VITE_* env injection, @ path alias, React/TanStack dedupe,
//     error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { mcpPlugin } from "@lovable.dev/mcp-js/stacks/tanstack/vite";
import { loadEnv } from "vite";
import path from "node:path";

// Windows: Vite hands plugins config.root with forward slashes, but mcp-js compares it
// against path.resolve() output (backslashes) and throws. Normalize root for that plugin only.
function windowsSafeMcpPlugin() {
  const plugin = mcpPlugin();
  if (process.platform !== "win32") return plugin;
  const original = plugin.configResolved;
  if (typeof original !== "function") return plugin;
  plugin.configResolved = function (config) {
    const patched = new Proxy(config, {
      get: (target, key, receiver) =>
        key === "root" ? path.resolve(target.root) : Reflect.get(target, key, receiver),
    });
    return original.call(this, patched);
  };
  return plugin;
}

// Vercel only (it sets VERCEL while building): a look at every page without Lovable. The Lovable build
// takes none of this.
// - mcp-js imports "cloudflare:workers", which exists only on Cloudflare, and the build stops there.
//   The package copes without it, so it gets an empty one.
// - The server also reads the project's public address and key at run time, not only while building.
function vercelOnly() {
  if (!process.env["VERCEL"]) return { plugins: [], nitro: undefined };
  const id = "\0no-cloudflare-workers";
  const environment = Object.fromEntries(
    ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_PROJECT_ID"]
      .filter((key) => process.env[key])
      .map((key) => [key, process.env[key] as string]),
  );
  return {
    plugins: [
      {
        name: "no-cloudflare-workers",
        enforce: "pre" as const,
        resolveId: (source: string) => (source === "cloudflare:workers" ? id : undefined),
        load: (source: string) => (source === id ? "export const env = undefined;" : undefined),
      },
    ],
    // The option is Nitro's own; the wrapper passes it on but does not list it in its types.
    nitro: { vercel: { functions: { environment } } } as { preset?: string },
  };
}

// Load non-VITE_ env vars into process.env for server routes (never into the client bundle).
Object.assign(process.env, loadEnv(process.env["NODE_ENV"] ?? "development", process.cwd(), ""));

const vercel = vercelOnly();

export default defineConfig({
  ...(vercel.nitro ? { nitro: vercel.nitro } : {}),
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  plugins: [windowsSafeMcpPlugin(), ...vercel.plugins],
  // rehype-katex ships its own nested copy of katex; without deduping, the
  // mhchem extension (\ce{...} chemistry) would be loaded into a different
  // instance than the one that renders the math.
  vite: {
    resolve: {
      dedupe: ["katex"],
      alias: [
        { find: "entities/lib/decode.js", replacement: path.resolve(process.cwd(), "node_modules/entities/lib/decode.js") },
        { find: "entities/lib/encode.js", replacement: path.resolve(process.cwd(), "node_modules/entities/lib/encode.js") },
        // Exact match only: parse5 imports "entities/decode" from its own
        // nested entities v6 copy, which must not be rewritten to v4.5.0.
        { find: /^entities$/, replacement: path.resolve(process.cwd(), "node_modules/entities") },
      ],

    },
  },
});

