import { describe, expect, it } from "vitest";

import {
  ClockMovedBackwardsError,
  SnowflakeGenerator,
  createBitLayout,
  resolveSnowflakeConfig,
  unpackSnowflake,
  type Clock,
} from "../src/index.ts";

class FakeClock implements Clock {
  private index = 0;

  constructor(private readonly timestamps: number[]) {}

  now(): number {
    const value =
      this.timestamps[this.index] ?? this.timestamps[this.timestamps.length - 1];

    this.index += 1;

    return value;
  }
}

describe("SnowflakeGenerator", () => {
  it("generates the first id with sequence zero", () => {
    const generator = new SnowflakeGenerator(
      {
        epochMs: 1_700_000_000_000,
        datacenterId: 1,
        machineId: 7,
      },
      new FakeClock([1_700_000_000_123]),
    );

    const layout = createBitLayout(generator.config);

    expect(unpackSnowflake(generator.nextId(), layout)).toEqual({
      timestampDeltaMs: 123,
      datacenterId: 1,
      machineId: 7,
      sequence: 0,
    });
  });

  it("increments the sequence inside the same millisecond", () => {
    const generator = new SnowflakeGenerator(
      {
        epochMs: 10_000,
        datacenterId: 2,
        machineId: 3,
      },
      new FakeClock([10_500, 10_500]),
    );

    const layout = createBitLayout(generator.config);
    const first = unpackSnowflake(generator.nextId(), layout);
    const second = unpackSnowflake(generator.nextId(), layout);

    expect(first.sequence).toBe(0);
    expect(second.sequence).toBe(1);
    expect(second.timestampDeltaMs).toBe(first.timestampDeltaMs);
  });

  it("produces strictly increasing ids under monotonic clock behavior", () => {
    const generator = new SnowflakeGenerator(
      {
        epochMs: 50_000,
        datacenterId: 4,
        machineId: 9,
      },
      new FakeClock([50_010, 50_010, 50_011, 50_012]),
    );

    const ids = [
      generator.nextId(),
      generator.nextId(),
      generator.nextId(),
      generator.nextId(),
    ];

    expect(ids[0] < ids[1]).toBe(true);
    expect(ids[1] < ids[2]).toBe(true);
    expect(ids[2] < ids[3]).toBe(true);
  });

  it("uses the same layout as a separately resolved config", () => {
    const resolvedConfig = resolveSnowflakeConfig({
      epochMs: 0,
      datacenterId: 1,
      machineId: 1,
    });
    const generator = new SnowflakeGenerator(resolvedConfig, new FakeClock([5]));

    expect(generator.layout).toEqual(createBitLayout(resolvedConfig));
  });

  it("resets the sequence when the clock moves to the next millisecond", () => {
    const generator = new SnowflakeGenerator(
      {
        epochMs: 2_000,
        datacenterId: 1,
        machineId: 1,
      },
      new FakeClock([2_100, 2_100, 2_101]),
    );

    const layout = createBitLayout(generator.config);
    const first = unpackSnowflake(generator.nextId(), layout);
    const second = unpackSnowflake(generator.nextId(), layout);
    const third = unpackSnowflake(generator.nextId(), layout);

    expect(first.sequence).toBe(0);
    expect(second.sequence).toBe(1);
    expect(third.sequence).toBe(0);
    expect(third.timestampDeltaMs).toBe(first.timestampDeltaMs + 1);
  });

  it("waits for the next millisecond when the sequence overflows", () => {
    const generator = new SnowflakeGenerator(
      {
        epochMs: 10_000,
        datacenterId: 0,
        machineId: 0,
        sequenceBits: 1,
      },
      new FakeClock([10_500, 10_500, 10_500, 10_500, 10_501]),
    );

    const layout = createBitLayout(generator.config);
    const first = unpackSnowflake(generator.nextId(), layout);
    const second = unpackSnowflake(generator.nextId(), layout);
    const third = unpackSnowflake(generator.nextId(), layout);

    expect(first).toMatchObject({ timestampDeltaMs: 500, sequence: 0 });
    expect(second).toMatchObject({ timestampDeltaMs: 500, sequence: 1 });
    expect(third).toMatchObject({ timestampDeltaMs: 501, sequence: 0 });
  });

  it("throws when the clock moves backwards", () => {
    const generator = new SnowflakeGenerator(
      {
        epochMs: 100,
        datacenterId: 0,
        machineId: 0,
      },
      new FakeClock([500, 499]),
    );

    generator.nextId();

    expect(() => generator.nextId()).toThrow(ClockMovedBackwardsError);
  });
});
