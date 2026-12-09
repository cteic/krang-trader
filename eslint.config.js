import { createConfig } from "@cteic/eslint-config";

export default createConfig({
  tsconfigRootDir: import.meta.dirname,
  oversized: ["src/backtest.ts"],
});
