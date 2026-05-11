import type { Clock } from "./clock.js";
import { InvalidConfigError } from "./errors.js";
import { decodeSnowflake } from "./decoder.js";
import { SnowflakeGenerator } from "./snowflake.js";

export type SimulationMode =
  | "synchronous"
  | "bursty"
  | "staggered"
  | "rollback";

export interface SnowflakeSimulationConfig {
  epochMs: number;
  datacenters: number;
  machinesPerDatacenter: number;
  idsPerMachine: number;
  mode?: SimulationMode;
  baseTimestampMs?: number;
  datacenterBits?: number;
  machineBits?: number;
  sequenceBits?: number;
}

export interface SnowflakeSimulationNodeResult {
  datacenterId: number;
  machineId: number;
  generatedCount: number;
  ids: bigint[];
  orderingViolations: number;
  error?: Error;
}

export interface SnowflakeSimulationResult {
  totalIdsGenerated: number;
  totalGenerators: number;
  collisionsFound: number;
  orderingViolations: number;
  perNodeGenerationCounts: Array<{
    datacenterId: number;
    machineId: number;
    count: number;
  }>;
  maxTimestampSkewMs: number;
  nodeResults: SnowflakeSimulationNodeResult[];
  errors: Array<{
    datacenterId: number;
    machineId: number;
    error: Error;
  }>;
}

export function simulateSnowflakeCluster(
  config: SnowflakeSimulationConfig,
): SnowflakeSimulationResult {
  validateSimulationConfig(config);

  const mode = config.mode ?? "synchronous";
  const baseTimestampMs = config.baseTimestampMs ?? config.epochMs + 1_000;
  const ids = new Set<bigint>();
  const decodedTimestamps: number[] = [];
  const nodeResults: SnowflakeSimulationNodeResult[] = [];
  const errors: SnowflakeSimulationResult["errors"] = [];
  let collisionsFound = 0;
  let orderingViolations = 0;

  for (let datacenterId = 0; datacenterId < config.datacenters; datacenterId += 1) {
    for (let machineId = 0; machineId < config.machinesPerDatacenter; machineId += 1) {
      const clock = createSimulationClock(
        mode,
        baseTimestampMs,
        config.sequenceBits ?? 12,
      );
      const generatorConfig = {
        epochMs: config.epochMs,
        datacenterId,
        machineId,
      };
      const generator = new SnowflakeGenerator(
        {
          ...generatorConfig,
          ...(config.datacenterBits !== undefined
            ? { datacenterBits: config.datacenterBits }
            : {}),
          ...(config.machineBits !== undefined
            ? { machineBits: config.machineBits }
            : {}),
          ...(config.sequenceBits !== undefined
            ? { sequenceBits: config.sequenceBits }
            : {}),
        },
        clock,
      );

      const generatedIds: bigint[] = [];
      let nodeOrderingViolations = 0;
      let lastGeneratedId: bigint | undefined;

      try {
        for (let index = 0; index < config.idsPerMachine; index += 1) {
          const id = generator.nextId();

          if (lastGeneratedId !== undefined && lastGeneratedId >= id) {
            nodeOrderingViolations += 1;
          }

          generatedIds.push(id);
          lastGeneratedId = id;

          if (ids.has(id)) {
            collisionsFound += 1;
          } else {
            ids.add(id);
          }

          decodedTimestamps.push(
            decodeSnowflake(id, generator.config).timestampMs,
          );
        }
      } catch (error) {
        const simulationError =
          error instanceof Error ? error : new Error(String(error));

        errors.push({
          datacenterId,
          machineId,
          error: simulationError,
        });

        nodeResults.push({
          datacenterId,
          machineId,
          generatedCount: generatedIds.length,
          ids: generatedIds,
          orderingViolations: nodeOrderingViolations,
          error: simulationError,
        });

        orderingViolations += nodeOrderingViolations;
        continue;
      }

      nodeResults.push({
        datacenterId,
        machineId,
        generatedCount: generatedIds.length,
        ids: generatedIds,
        orderingViolations: nodeOrderingViolations,
      });

      orderingViolations += nodeOrderingViolations;
    }
  }

  return {
    totalIdsGenerated: nodeResults.reduce(
      (sum, result) => sum + result.generatedCount,
      0,
    ),
    totalGenerators: config.datacenters * config.machinesPerDatacenter,
    collisionsFound,
    orderingViolations,
    perNodeGenerationCounts: nodeResults.map((result) => ({
      datacenterId: result.datacenterId,
      machineId: result.machineId,
      count: result.generatedCount,
    })),
    maxTimestampSkewMs: calculateTimestampSkew(decodedTimestamps),
    nodeResults,
    errors,
  };
}

function calculateTimestampSkew(decodedTimestamps: number[]): number {
  if (decodedTimestamps.length === 0) {
    return 0;
  }

  let minTimestamp = decodedTimestamps[0]!;
  let maxTimestamp = decodedTimestamps[0]!;

  for (const timestampMs of decodedTimestamps) {
    if (timestampMs < minTimestamp) {
      minTimestamp = timestampMs;
    }

    if (timestampMs > maxTimestamp) {
      maxTimestamp = timestampMs;
    }
  }

  return maxTimestamp - minTimestamp;
}

function createSimulationClock(
  mode: SimulationMode,
  baseTimestampMs: number,
  sequenceBits: number,
): Clock {
  switch (mode) {
    case "bursty":
      return new BurstyClock(baseTimestampMs, sequenceBits);
    case "staggered":
      return new StaggeredClock(baseTimestampMs);
    case "rollback":
      return new RollbackClock(baseTimestampMs);
    case "synchronous":
    default:
      return new SequenceAwareClock(baseTimestampMs, sequenceBits);
  }
}

function validateSimulationConfig(config: SnowflakeSimulationConfig): void {
  assertNonNegativeSafeInteger("epochMs", config.epochMs);
  assertNonNegativeSafeInteger("datacenters", config.datacenters);
  assertNonNegativeSafeInteger(
    "machinesPerDatacenter",
    config.machinesPerDatacenter,
  );
  assertNonNegativeSafeInteger("idsPerMachine", config.idsPerMachine);

  if (config.baseTimestampMs !== undefined) {
    assertNonNegativeSafeInteger("baseTimestampMs", config.baseTimestampMs);
  }
}

function assertNonNegativeSafeInteger(fieldName: string, value: number): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new InvalidConfigError(
      `${fieldName} must be a non-negative safe integer.`,
    );
  }
}

class SequenceAwareClock implements Clock {
  private callCount = 0n;
  private readonly callsPerTimestamp: bigint;

  constructor(
    private readonly baseTimestampMs: number,
    sequenceBits: number,
  ) {
    this.callsPerTimestamp = (1n << BigInt(sequenceBits)) + 1n;
  }

  now(): number {
    const timestampMs =
      this.baseTimestampMs + Number(this.callCount / this.callsPerTimestamp);

    this.callCount += 1n;
    return timestampMs;
  }
}

class StaggeredClock implements Clock {
  private callCount = 0;

  constructor(private readonly baseTimestampMs: number) {}

  now(): number {
    const timestampMs = this.baseTimestampMs + this.callCount;
    this.callCount += 1;
    return timestampMs;
  }
}

class BurstyClock implements Clock {
  private callCount = 0n;
  private readonly callsPerTimestamp: bigint;

  constructor(
    private readonly baseTimestampMs: number,
    sequenceBits: number,
  ) {
    this.callsPerTimestamp = (1n << BigInt(sequenceBits)) + 1n;
  }

  now(): number {
    const timestampMs =
      this.baseTimestampMs +
      Number(this.callCount / this.callsPerTimestamp);

    this.callCount += 1n;
    return timestampMs;
  }
}

class RollbackClock implements Clock {
  private callCount = 0;

  constructor(private readonly baseTimestampMs: number) {}

  now(): number {
    const timestampMs =
      this.callCount === 0 ? this.baseTimestampMs : this.baseTimestampMs - 1;

    this.callCount += 1;
    return timestampMs;
  }
}
