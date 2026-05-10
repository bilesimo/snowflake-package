# snowflake-ts

TypeScript Snowflake ID generator built around `bigint`, deterministic tests, and a small public API.

## Features

- 64-bit Snowflake ID generation with configurable epoch, datacenter ID, and machine ID
- explicit config validation and domain-specific errors
- decode helpers to recover timestamp, node, and sequence fields
- deterministic cluster simulator for collision and ordering checks
- `pnpm`-based build, test, and example scripts

## Requirements

- Node.js `>=20`
- `pnpm`
- ESM consumers

## Install

The build/export layout is publish-ready, but a few release details still need to be decided before publishing to npm:

- choose and add a real license file
- add repository/homepage/bugs metadata once the canonical remote is final
- confirm that `snowflake-ts` is the final package name you want to publish

Until then, the primary install path is local development:

```bash
pnpm install
pnpm check
```

## Quick Start

```ts
import { SnowflakeGenerator, decodeSnowflake } from "snowflake-ts";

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

console.log(id.toString());
console.log(decoded);
```

The decoded shape is:

```ts
interface DecodedSnowflake {
  id: bigint;
  timestampMs: number;
  timestampDeltaMs: number;
  datacenterId: number;
  machineId: number;
  sequence: number;
}
```

## Public API

### `SnowflakeGenerator`

```ts
const generator = new SnowflakeGenerator({
  epochMs: 1_700_000_000_000,
  datacenterId: 2,
  machineId: 4,
});

const id = generator.nextId();
```

Behavior:

- same millisecond: increments sequence
- next millisecond: resets sequence to `0`
- sequence overflow: waits until the clock advances
- clock rollback: throws `ClockMovedBackwardsError`

### `decodeSnowflake`

```ts
const decoded = decodeSnowflake(id, {
  epochMs: 1_700_000_000_000,
  datacenterId: 2,
  machineId: 4,
});
```

### `simulateSnowflakeCluster`

```ts
const result = simulateSnowflakeCluster({
  epochMs: 1_700_000_000_000,
  datacenters: 2,
  machinesPerDatacenter: 2,
  idsPerMachine: 1000,
  mode: "synchronous",
});
```

Supported simulator modes:

- `synchronous`
- `bursty`
- `staggered`
- `rollback`

## Examples

Runnable examples live in [examples/basic.ts](/Users/bilesimo/Development/snowflake-ts/examples/basic.ts) and [examples/simulator.ts](/Users/bilesimo/Development/snowflake-ts/examples/simulator.ts).

They import from the package name, so the example scripts build `dist/` first and then execute against the package export surface.

```bash
pnpm example:basic
pnpm example:simulator
```

## Development

```bash
pnpm build
pnpm test
pnpm check
```

Test coverage currently includes:

- config validation
- bit layout packing and unpacking
- generator monotonicity and overflow behavior
- decoder round-trips
- public API integration scenarios
- simulator invariants across multiple nodes
