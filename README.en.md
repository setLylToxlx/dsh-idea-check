# Check before building · dsh-idea-check

[中文](README.md) · [MIT License](LICENSE) · [Download v0.1.0](https://github.com/setLylToxlx/dsh-idea-check/releases/tag/v0.1.0)

Describe a planned DeepSeek Harness plugin and the one constraint that matters. The skill compares existing solutions, checks counterexamples and suggests one decision and a small test. Ask in English for an English response.

> Use dsh-idea-check to see if I need to build a skill manager that retains local edits during upgrades. Check the public catalogs and GitHub READMEs.

Install from GitHub with `dsh plugin --profile web add github:setLylToxlx/dsh-idea-check` or install the release archive with `dsh plugin --profile web add "$PWD/dsh-idea-check-0.1.0.tgz"` or use the headless profile. Desktop uses its own Plugins page. Alternatively, extract the standalone skill under `.dsh/skills/dsh-idea-check/` in your project. Choose one method. Use Node.js 22+ and the model configured in DSH.

The native tool dsh_idea_search downloads two public plugin catalogs (about 120 MiB uncompressed) on first use and matches terms locally. Its worker retains the index in memory for up to 15 minutes, stopping after five idle minutes. Optional verification fetches up to three public root README files from raw.githubusercontent.com. The model receives excerpts and source links. No candidate code runs. Missing evidence remains unknown. For offline matching, run `node scripts/search.mjs --file ./plugins.json '{"topics":["skill manager"],"features":["rollback"]}'`.

Remove the plugin through the same profile. Run `npm test` in a source checkout.
