import { describe, expect, it } from "vitest";

import {
  SnowflakeGenerator,
  decodeSnowflake,
  packSnowflake,
  resolveSnowflakeConfig,
  createBitLayout,
} from "../src/index.ts";

describe("decodeSnowflake", () => {
  it("decodes a packed snowflake into its original fields", () => {
    const config = resolveSnowflakeConfig({
      epochMs: 1_288_834_974_657,
      datacenterId: 9,
      machineId: 12,
    });
    const layout = createBitLayout(config);
    const id = packSnowflake(
      {
        timestampDeltaMs: 42_123,
        datacenterId: 9,
        machineId: 12,
        sequence: 17,
      },
      layout,
    );

    expect(decodeSnowflake(id, config)).toEqual({
      id,
      timestampMs: 1_288_835_016_780,
      timestampDeltaMs: 42_123,
      datacenterId: 9,
      machineId: 12,
      sequence: 17,
    });
  });

  it("round-trips a generated id through the public decoder", () => {
    const generator = new SnowflakeGenerator(
      {
        epochMs: 1_700_000_000_000,
        datacenterId: 3,
        machineId: 5,
      },
      {
        now: () => 1_700_000_000_250,
      },
    );

    const id = generator.nextId();

    expect(
      decodeSnowflake(id, {
        epochMs: 1_700_000_000_000,
        datacenterId: 3,
        machineId: 5,
      }),
    ).toEqual({
      id,
      timestampMs: 1_700_000_000_250,
      timestampDeltaMs: 250,
      datacenterId: 3,
      machineId: 5,
      sequence: 0,
    });
  });
});
