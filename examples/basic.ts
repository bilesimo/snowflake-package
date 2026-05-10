import { SnowflakeGenerator, decodeSnowflake } from "../src/index.ts";

const generator = new SnowflakeGenerator({
  epochMs: 1_288_834_974_657,
  datacenterId: 1,
  machineId: 7,
});

const id = generator.nextId();
const decoded = decodeSnowflake(id, {
  epochMs: 1_288_834_974_657,
  datacenterId: 1,
  machineId: 7,
});

console.log("Generated ID:", id.toString());
console.log("Decoded fields:", decoded);
