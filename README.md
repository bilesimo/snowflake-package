# snowflake-ts

TypeScript project for building a Snowflake-style ID generator from scratch, with:

- a reusable core library
- thorough automated tests
- an optional CLI surface for local validation
- a distributed simulator that proves uniqueness and ordering across multiple generators

The project is meant to make Chapter 7 concrete by implementing the full ID lifecycle:

- generate IDs
- decode IDs
- validate uniqueness
- validate ordering behavior
- simulate multiple machines/datacenters
- test edge cases such as sequence overflow and clock rollback

## Scope

Version 1 should include:

- 64-bit Snowflake ID generation using `bigint`
- configurable epoch
- configurable datacenter ID and machine ID
- per-millisecond sequence handling
- ID decoding utilities
- a simulator for many generator instances
- comprehensive tests for normal and edge-case behavior

## Core Questions This Project Should Answer

- Why is Snowflake preferable to auto-increment, UUID, and ticket servers for this use case?
- How does the bit layout guarantee uniqueness?
- How do multiple machines generate IDs without colliding?
- What happens when too many IDs are requested in one millisecond?
- What should happen if the system clock moves backwards?

## Suggested Project Structure

- `src/index.ts`: public exports
- `src/snowflake.ts`: core generator
- `src/layout.ts`: bit layout and masks
- `src/decoder.ts`: decode IDs into components
- `src/errors.ts`: domain-specific errors
- `src/clock.ts`: clock abstraction for testing
- `src/config.ts`: generator configuration validation
- `src/simulator.ts`: distributed simulation engine
- `src/cli.ts`: optional local CLI commands
- `test/`: unit, integration, and simulator tests
- `docs/implementation-plan.md`: detailed execution plan

See [docs/implementation-plan.md](/Users/bilesimo/Development/snowflake-ts/docs/implementation-plan.md) for the detailed implementation phases.
