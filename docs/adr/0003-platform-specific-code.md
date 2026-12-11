# Platform-specific code lives in .android.tsx files

iPhone and Android share one codebase. Where they must differ, we use React Native's file suffixes instead of a platform layer: `Thing.tsx` is the default (iOS, and what TypeScript and Jest see), and `Thing.android.tsx` replaces it on Android behind the same props. Metro picks the file, so callers never check the platform.

1. Behaviour differs (another native API or flow): a `.android.tsx` file next to the default, sharing its props type.
2. One prop or style differs: an inline `Platform.OS` check with a one-line comment on why.
3. Never a platform check in `src/logic/` or `src/data/`.

`find src -name "*.android.*"` and `grep -rn Platform.OS` list every difference. We rejected a `src/platform/` service layer: with two differences it would be more code than the differences.
