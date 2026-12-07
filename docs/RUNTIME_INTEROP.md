# Resolver startup crash, 2026-12-07

Production Forge logs reported `TypeError: out_namespaceObject is not a constructor`
at `src/resolvers/index.js:7:18`, including invocation
`775af6c7-3e8a-4fe8-b489-4a79265546ab` at 12:46:42.877 UTC.

The app declares `"type": "module"`. `@forge/resolver` 1.8.0 is CommonJS and
exports its class as `exports.default`. Forge CLI 16.1.0's backend bundler
(`@forge/bundler` 7.4.0, Webpack 5.109.2) preserves the namespace object for
the default import in this ESM app. Calling `new` on that object crashes
before a resolver can dispatch. This was a Webpack interop failure, not esbuild.

Normalizing the import with `ResolverModule.default ?? ResolverModule` accepts
both the namespace and direct-class forms. No triage behavior changes.

Audit: `@forge/api` 4.3.0 exposes `asUser` on both its namespace and default API
object; `route` is a named export. Both work in the actual bundle. The actions
entry contains no imported constructors. `@forge/bridge` 5.17.0 and
`@forge/react` 11.17.0 are frontend dependencies, outside the crashing entry.
No production dependency versions, manifest scopes, app ID, or Node 24 runtime
settings needed changing.

The original 37 tests passed because they never imported the resolver entry.
The new `test/bundle.test.js` uses Forge's backend bundler, loads both generated
CommonJS entry bundles, and invokes both resolver definitions and all three
actions. The Forge packages are real; only host API responses and unused runtime
wrapper artifacts are stubbed. The checks include `route` validation, Jira and
Confluence reads, a label update, comment posting, and read-back verification.

Before the source fix, the five bundle tests had **3 passes and 2 failures**;
both resolver tests threw the exact production error. After the fix, **5/5 pass**.
Run `npm run test:bundle` alone, or `npm test` to include all regression tests.

Verification: `npm test` passed **42/42**, and official `forge lint -e production`
reported no issues. `forge deploy -e production` deployed **2.2.0** successfully
on 2026-12-07 (deployment record: 12:54:11.431 UTC). Both Jira and Confluence
installations on `contexttriage.atlassian.net` remained **Up-to-date**.
The live browser panel was not rechecked in this CLI session.
