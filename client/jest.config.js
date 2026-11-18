const { transform } = require("jest-expo/jest-preset");
const scriptPattern = "\\.[jt]sx?$";
const [babelJest, babelOptions] = transform[scriptPattern];

module.exports = {
  preset: "jest-expo",
  setupFilesAfterEnv: ["<rootDir>/tests/setup.ts"],
  moduleNameMapper: { "^@/(.*)$": "<rootDir>/src/$1" },
  testMatch: ["<rootDir>/tests/**/*.test.ts?(x)"],
  transform: {
    ...transform,
    [scriptPattern]: [babelJest, {
      ...babelOptions,
      caller: { ...babelOptions.caller, preserveEnvVars: true },
    }],
  },
};
