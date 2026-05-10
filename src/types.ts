export interface DecodedSnowflake {
  id: bigint;
  timestampMs: number;
  timestampDeltaMs: number;
  datacenterId: number;
  machineId: number;
  sequence: number;
}
