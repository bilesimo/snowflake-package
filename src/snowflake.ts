import { SystemClock, type Clock } from "./clock.js";
import {
  resolveSnowflakeConfig,
  type ResolvedSnowflakeConfig,
  type SnowflakeConfig,
} from "./config.js";
import { ClockMovedBackwardsError } from "./errors.js";
import {
  createBitLayout,
  packSnowflake,
  type SnowflakeBitLayout,
} from "./layout.js";

export class SnowflakeGenerator {
  readonly config: ResolvedSnowflakeConfig;
  readonly layout: SnowflakeBitLayout;

  private readonly clock: Clock;
  private lastTimestampMs = -1;
  private sequence = 0;

  constructor(config: SnowflakeConfig, clock: Clock = new SystemClock()) {
    this.config = resolveSnowflakeConfig(config);
    this.layout = createBitLayout(this.config);
    this.clock = clock;
  }

  nextId(): bigint {
    let timestampMs = this.clock.now();

    if (timestampMs < this.lastTimestampMs) {
      throw new ClockMovedBackwardsError(this.lastTimestampMs, timestampMs);
    }

    if (timestampMs === this.lastTimestampMs) {
      this.sequence += 1;

      if (this.sequence > this.layout.maxSequence) {
        timestampMs = this.waitForNextMillisecond(this.lastTimestampMs);
        this.sequence = 0;
      }
    } else {
      this.sequence = 0;
    }

    this.lastTimestampMs = timestampMs;

    return packSnowflake(
      {
        timestampDeltaMs: timestampMs - this.config.epochMs,
        datacenterId: this.config.datacenterId,
        machineId: this.config.machineId,
        sequence: this.sequence,
      },
      this.layout,
    );
  }

  private waitForNextMillisecond(previousTimestampMs: number): number {
    let timestampMs = this.clock.now();

    while (timestampMs <= previousTimestampMs) {
      timestampMs = this.clock.now();
    }

    return timestampMs;
  }
}
