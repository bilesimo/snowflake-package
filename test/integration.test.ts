import { describe, expect, it } from "vitest";

import { SnowflakeGenerator, decodeSnowflake } from "../src/index.ts";

describe("public API integration", () => {
  it("generates 100,000 unique ids from one generator", () => {
    let callCount = 0;
    const generator = new SnowflakeGenerator(
      {
        epochMs: 1_700_000_000_000,
        datacenterId: 1,
        machineId: 1,
      },
      {
        now: () => 1_700_000_000_000 + Math.floor(callCount++ / 4),
      },
    );

    const ids = Array.from({ length: 100_000 }, () => generator.nextId());
    const uniqueIds = new Set(ids);

    expect(uniqueIds.size).toBe(ids.length);
    expect(ids[0] < ids[ids.length - 1]).toBe(true);
  });

  it("decodes generated ids through the public entrypoint", () => {
    let callCount = 0;
    const config = {
      epochMs: 5_000,
      datacenterId: 3,
      machineId: 7,
    };
    const generator = new SnowflakeGenerator(config, {
      now: () => 5_100 + callCount++,
    });

    const ids = Array.from({ length: 20 }, () => generator.nextId());
    const decoded = ids
      .filter((_, index) => index % 5 === 0)
      .map((id) => decodeSnowflake(id, config));

    expect(decoded).toEqual([
      {
        id: ids[0],
        timestampMs: 5_100,
        timestampDeltaMs: 100,
        datacenterId: 3,
        machineId: 7,
        sequence: 0,
      },
      {
        id: ids[5],
        timestampMs: 5_105,
        timestampDeltaMs: 105,
        datacenterId: 3,
        machineId: 7,
        sequence: 0,
      },
      {
        id: ids[10],
        timestampMs: 5_110,
        timestampDeltaMs: 110,
        datacenterId: 3,
        machineId: 7,
        sequence: 0,
      },
      {
        id: ids[15],
        timestampMs: 5_115,
        timestampDeltaMs: 115,
        datacenterId: 3,
        machineId: 7,
        sequence: 0,
      },
    ]);
  });

  it("avoids collisions across multiple generators at the same timestamp", () => {
    const now = () => 2_000_000;
    const ids = new Set<bigint>();

    for (let machineId = 0; machineId < 8; machineId += 1) {
      const generator = new SnowflakeGenerator(
        {
          epochMs: 1_999_000,
          datacenterId: 2,
          machineId,
        },
        { now },
      );

      for (let index = 0; index < 32; index += 1) {
        ids.add(generator.nextId());
      }
    }

    expect(ids.size).toBe(8 * 32);
  });
});
