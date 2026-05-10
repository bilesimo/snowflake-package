import { InvalidConfigError } from "./errors.js";

export const TOTAL_SNOWFLAKE_BITS = 63;
export const DEFAULT_DATACENTER_BITS = 5;
export const DEFAULT_MACHINE_BITS = 5;
export const DEFAULT_SEQUENCE_BITS = 12;

export interface SnowflakeConfig {
  epochMs: number;
  datacenterId: number;
  machineId: number;
  datacenterBits?: number;
  machineBits?: number;
  sequenceBits?: number;
}

export interface ResolvedSnowflakeConfig {
  epochMs: number;
  datacenterId: number;
  machineId: number;
  datacenterBits: number;
  machineBits: number;
  sequenceBits: number;
  timestampBits: number;
}

export function resolveSnowflakeConfig(
  config: SnowflakeConfig,
): ResolvedSnowflakeConfig {
  const datacenterBits = validateBitCount(
    "datacenterBits",
    config.datacenterBits ?? DEFAULT_DATACENTER_BITS,
  );
  const machineBits = validateBitCount(
    "machineBits",
    config.machineBits ?? DEFAULT_MACHINE_BITS,
  );
  const sequenceBits = validateBitCount(
    "sequenceBits",
    config.sequenceBits ?? DEFAULT_SEQUENCE_BITS,
  );
  const timestampBits =
    TOTAL_SNOWFLAKE_BITS - datacenterBits - machineBits - sequenceBits;

  if (timestampBits <= 0) {
    throw new InvalidConfigError(
      `Configured bit widths leave no room for timestamps: ${datacenterBits} + ${machineBits} + ${sequenceBits} must be less than ${TOTAL_SNOWFLAKE_BITS}.`,
    );
  }

  const epochMs = validateSafeInteger("epochMs", config.epochMs, {
    min: 0,
  });
  const datacenterId = validateSafeInteger("datacenterId", config.datacenterId, {
    min: 0,
    max: maxSafeIntegerForBits(datacenterBits),
  });
  const machineId = validateSafeInteger("machineId", config.machineId, {
    min: 0,
    max: maxSafeIntegerForBits(machineBits),
  });

  return {
    epochMs,
    datacenterId,
    machineId,
    datacenterBits,
    machineBits,
    sequenceBits,
    timestampBits,
  };
}

function validateBitCount(fieldName: string, value: number): number {
  return validateSafeInteger(fieldName, value, { min: 0 });
}

function validateSafeInteger(
  fieldName: string,
  value: number,
  options: { min?: number; max?: number },
): number {
  if (!Number.isSafeInteger(value)) {
    throw new InvalidConfigError(`${fieldName} must be a safe integer.`);
  }

  if (options.min !== undefined && value < options.min) {
    throw new InvalidConfigError(
      `${fieldName} must be greater than or equal to ${options.min}.`,
    );
  }

  if (options.max !== undefined && value > options.max) {
    throw new InvalidConfigError(
      `${fieldName} must be less than or equal to ${options.max}.`,
    );
  }

  return value;
}

function maxSafeIntegerForBits(bits: number): number {
  return bits === 0 ? 0 : Number((1n << BigInt(bits)) - 1n);
}
