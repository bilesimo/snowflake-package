import { describe, expect, it } from "vitest";

import {
  TimestampOverflowError,
  createBitLayout,
  maxValueForBits,
  packSnowflake,
  resolveSnowflakeConfig,
  unpackSnowflake,
} from "../src/index.ts";

describe("layout helpers", () => {
  it("computes the expected max value for a bit count", () => {
    expect(maxValueForBits(0)).toBe(0n);
    expect(maxValueForBits(5)).toBe(31n);
    expect(maxValueForBits(12)).toBe(4095n);
  });

  it("packs and unpacks a Snowflake payload", () => {
    const layout = createBitLayout(
      resolveSnowflakeConfig({
        epochMs: 1_288_834_974_657,
        datacenterId: 31,
        machineId: 31,
      }),
    );

    const id = packSnowflake(
      {
        timestampDeltaMs: 12_345,
        datacenterId: 31,
        machineId: 31,
        sequence: 4_095,
      },
      layout,
    );

    expect(unpackSnowflake(id, layout)).toEqual({
      timestampDeltaMs: 12_345,
      datacenterId: 31,
      machineId: 31,
      sequence: 4_095,
    });
  });

  it("rejects timestamp values that exceed the layout capacity", () => {
    const layout = createBitLayout(
      resolveSnowflakeConfig({
        epochMs: 0,
        datacenterId: 0,
        machineId: 0,
        datacenterBits: 20,
        machineBits: 20,
        sequenceBits: 20,
      }),
    );

    expect(() =>
      packSnowflake(
        {
          timestampDeltaMs: layout.maxTimestampDeltaMs + 1,
          datacenterId: 0,
          machineId: 0,
          sequence: 0,
        },
        layout,
      ),
    ).toThrow(TimestampOverflowError);
  });

  it("rejects runtime fields that exceed the configured maximum", () => {
    const layout = createBitLayout(
      resolveSnowflakeConfig({
        epochMs: 0,
        datacenterId: 0,
        machineId: 0,
      }),
    );

    expect(() =>
      packSnowflake(
        {
          timestampDeltaMs: 0,
          datacenterId: 32,
          machineId: 0,
          sequence: 0,
        },
        layout,
      ),
    ).toThrow(/datacenterId must be less than or equal to 31/);
  });
});
