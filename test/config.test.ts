import { describe, expect, it } from "vitest";

import {
  DEFAULT_DATACENTER_BITS,
  DEFAULT_MACHINE_BITS,
  DEFAULT_SEQUENCE_BITS,
  InvalidConfigError,
  resolveSnowflakeConfig,
} from "../src/index.ts";

describe("resolveSnowflakeConfig", () => {
  it("applies the default Snowflake bit widths", () => {
    expect(
      resolveSnowflakeConfig({
        epochMs: 1_288_834_974_657,
        datacenterId: 1,
        machineId: 7,
      }),
    ).toEqual({
      epochMs: 1_288_834_974_657,
      datacenterId: 1,
      machineId: 7,
      datacenterBits: DEFAULT_DATACENTER_BITS,
      machineBits: DEFAULT_MACHINE_BITS,
      sequenceBits: DEFAULT_SEQUENCE_BITS,
      timestampBits: 41,
    });
  });

  it("rejects negative epoch values", () => {
    expect(() =>
      resolveSnowflakeConfig({
        epochMs: -1,
        datacenterId: 0,
        machineId: 0,
      }),
    ).toThrow(InvalidConfigError);
  });

  it("rejects ids that do not fit inside the configured bit width", () => {
    expect(() =>
      resolveSnowflakeConfig({
        epochMs: 0,
        datacenterId: 4,
        machineId: 0,
        datacenterBits: 2,
      }),
    ).toThrow(/datacenterId must be less than or equal to 3/);
  });

  it("rejects bit layouts with no timestamp capacity", () => {
    expect(() =>
      resolveSnowflakeConfig({
        epochMs: 0,
        datacenterId: 0,
        machineId: 0,
        datacenterBits: 21,
        machineBits: 21,
        sequenceBits: 21,
      }),
    ).toThrow(InvalidConfigError);
  });
});
