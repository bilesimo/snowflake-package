import { simulateSnowflakeCluster } from "../src/index.ts";

const result = simulateSnowflakeCluster({
  epochMs: 1_700_000_000_000,
  datacenters: 2,
  machinesPerDatacenter: 2,
  idsPerMachine: 16,
  mode: "synchronous",
});

console.log("Simulation summary:", {
  totalIdsGenerated: result.totalIdsGenerated,
  totalGenerators: result.totalGenerators,
  collisionsFound: result.collisionsFound,
  orderingViolations: result.orderingViolations,
  maxTimestampSkewMs: result.maxTimestampSkewMs,
});

console.log("Per-node counts:", result.perNodeGenerationCounts);
