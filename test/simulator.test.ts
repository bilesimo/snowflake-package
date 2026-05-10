import { describe, expect, it } from "vitest";

import { decodeSnowflake, simulateSnowflakeCluster } from "../src/index.ts";

describe("simulateSnowflakeCluster", () => {
  it("avoids collisions for 2 datacenters x 2 machines at the same timestamp", () => {
    const result = simulateSnowflakeCluster({
      epochMs: 1_700_000_000_000,
      datacenters: 2,
      machinesPerDatacenter: 2,
      idsPerMachine: 64,
      mode: "synchronous",
    });

    expect(result.totalGenerators).toBe(4);
    expect(result.totalIdsGenerated).toBe(256);
    expect(result.collisionsFound).toBe(0);
    expect(result.errors).toEqual([]);
  });

  it("shows sequence progression during a high-throughput burst", () => {
    const result = simulateSnowflakeCluster({
      epochMs: 10_000,
      datacenters: 1,
      machinesPerDatacenter: 1,
      idsPerMachine: 5,
      mode: "bursty",
      sequenceBits: 2,
    });

    const nodeIds = result.nodeResults[0].ids;
    const decoded = nodeIds.map((id) =>
      decodeSnowflake(id, {
        epochMs: 10_000,
        datacenterId: 0,
        machineId: 0,
        sequenceBits: 2,
      }),
    );

    expect(decoded.map((item) => item.sequence)).toEqual([0, 1, 2, 3, 0]);
    expect(decoded[4].timestampMs).toBe(decoded[0].timestampMs + 1);
  });

  it("preserves uniqueness across machines even with the same timestamp and sequence progression", () => {
    const result = simulateSnowflakeCluster({
      epochMs: 50_000,
      datacenters: 1,
      machinesPerDatacenter: 4,
      idsPerMachine: 3,
      mode: "synchronous",
    });

    const firstIds = result.nodeResults.map((node) => node.ids[0]);
    const uniqueFirstIds = new Set(firstIds);

    expect(result.collisionsFound).toBe(0);
    expect(uniqueFirstIds.size).toBe(firstIds.length);
  });

  it("surfaces rollback failures according to the configured policy", () => {
    const result = simulateSnowflakeCluster({
      epochMs: 500,
      datacenters: 1,
      machinesPerDatacenter: 1,
      idsPerMachine: 3,
      mode: "rollback",
    });

    expect(result.totalIdsGenerated).toBe(1);
    expect(result.errors).toHaveLength(1);
    expect(result.nodeResults[0].generatedCount).toBe(1);
  });
});
