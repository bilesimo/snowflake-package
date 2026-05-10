import { describe, expect, it } from "vitest";

import * as publicApi from "../src/index.ts";

describe("package bootstrap", () => {
  it("loads the public entrypoint", () => {
    expect(publicApi).toBeTypeOf("object");
  });
});
