import type { ResolvedSnowflakeConfig } from "./config.js";
import { TimestampOverflowError } from "./errors.js";

export interface SnowflakeParts {
  timestampDeltaMs: number;
  datacenterId: number;
  machineId: number;
  sequence: number;
}

export interface SnowflakeBitLayout {
  readonly timestampBits: number;
  readonly datacenterBits: number;
  readonly machineBits: number;
  readonly sequenceBits: number;
  readonly timestampShift: number;
  readonly datacenterShift: number;
  readonly machineShift: number;
  readonly maxTimestampDeltaMs: number;
  readonly maxDatacenterId: number;
  readonly maxMachineId: number;
  readonly maxSequence: number;
}

export function createBitLayout(
  config: ResolvedSnowflakeConfig,
): SnowflakeBitLayout {
  return {
    timestampBits: config.timestampBits,
    datacenterBits: config.datacenterBits,
    machineBits: config.machineBits,
    sequenceBits: config.sequenceBits,
    timestampShift:
      config.datacenterBits + config.machineBits + config.sequenceBits,
    datacenterShift: config.machineBits + config.sequenceBits,
    machineShift: config.sequenceBits,
    maxTimestampDeltaMs: Number(maxValueForBits(config.timestampBits)),
    maxDatacenterId: Number(maxValueForBits(config.datacenterBits)),
    maxMachineId: Number(maxValueForBits(config.machineBits)),
    maxSequence: Number(maxValueForBits(config.sequenceBits)),
  };
}

export function maxValueForBits(bits: number): bigint {
  if (!Number.isInteger(bits) || bits < 0) {
    throw new RangeError(`bits must be a non-negative integer, received ${bits}.`);
  }

  return bits === 0 ? 0n : (1n << BigInt(bits)) - 1n;
}

export function packSnowflake(
  parts: SnowflakeParts,
  layout: SnowflakeBitLayout,
): bigint {
  const timestampDeltaMs = assertFieldInRange(
    "timestampDeltaMs",
    parts.timestampDeltaMs,
    layout.maxTimestampDeltaMs,
  );
  const datacenterId = assertFieldInRange(
    "datacenterId",
    parts.datacenterId,
    layout.maxDatacenterId,
  );
  const machineId = assertFieldInRange(
    "machineId",
    parts.machineId,
    layout.maxMachineId,
  );
  const sequence = assertFieldInRange(
    "sequence",
    parts.sequence,
    layout.maxSequence,
  );

  return (
    (BigInt(timestampDeltaMs) << BigInt(layout.timestampShift)) |
    (BigInt(datacenterId) << BigInt(layout.datacenterShift)) |
    (BigInt(machineId) << BigInt(layout.machineShift)) |
    BigInt(sequence)
  );
}

export function unpackSnowflake(
  id: bigint,
  layout: SnowflakeBitLayout,
): SnowflakeParts {
  if (id < 0n) {
    throw new RangeError("Snowflake IDs must be non-negative.");
  }

  return {
    timestampDeltaMs: Number(
      id >> BigInt(layout.timestampShift),
    ),
    datacenterId: Number(
      (id >> BigInt(layout.datacenterShift)) &
        maxValueForBits(layout.datacenterBits),
    ),
    machineId: Number(
      (id >> BigInt(layout.machineShift)) & maxValueForBits(layout.machineBits),
    ),
    sequence: Number(id & maxValueForBits(layout.sequenceBits)),
  };
}

function assertFieldInRange(
  fieldName: string,
  value: number,
  max: number,
): number {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${fieldName} must be a non-negative safe integer.`);
  }

  if (value > max) {
    if (fieldName === "timestampDeltaMs") {
      throw new TimestampOverflowError(value, max);
    }

    throw new RangeError(`${fieldName} must be less than or equal to ${max}.`);
  }

  return value;
}
