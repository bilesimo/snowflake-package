import {
  resolveSnowflakeConfig,
  type ResolvedSnowflakeConfig,
  type SnowflakeConfig,
} from "./config.js";
import { createBitLayout, unpackSnowflake } from "./layout.js";
import type { DecodedSnowflake } from "./types.js";

export function decodeSnowflake(
  id: bigint,
  config: SnowflakeConfig | ResolvedSnowflakeConfig,
): DecodedSnowflake {
  const resolvedConfig = resolveSnowflakeConfig(config);
  const parts = unpackSnowflake(id, createBitLayout(resolvedConfig));

  return {
    id,
    timestampMs: resolvedConfig.epochMs + parts.timestampDeltaMs,
    timestampDeltaMs: parts.timestampDeltaMs,
    datacenterId: parts.datacenterId,
    machineId: parts.machineId,
    sequence: parts.sequence,
  };
}
