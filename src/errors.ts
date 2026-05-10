export class InvalidConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidConfigError";
  }
}

export class ClockMovedBackwardsError extends Error {
  readonly previousTimestampMs: number;
  readonly currentTimestampMs: number;
  readonly rollbackMs: number;

  constructor(previousTimestampMs: number, currentTimestampMs: number) {
    const rollbackMs = previousTimestampMs - currentTimestampMs;

    super(
      `Clock moved backwards by ${rollbackMs}ms (from ${previousTimestampMs} to ${currentTimestampMs}).`,
    );

    this.name = "ClockMovedBackwardsError";
    this.previousTimestampMs = previousTimestampMs;
    this.currentTimestampMs = currentTimestampMs;
    this.rollbackMs = rollbackMs;
  }
}

export class TimestampOverflowError extends Error {
  readonly timestampDeltaMs: number;
  readonly maxTimestampDeltaMs: number;

  constructor(timestampDeltaMs: number, maxTimestampDeltaMs: number) {
    super(
      `Timestamp delta ${timestampDeltaMs} exceeds the configured maximum ${maxTimestampDeltaMs}.`,
    );

    this.name = "TimestampOverflowError";
    this.timestampDeltaMs = timestampDeltaMs;
    this.maxTimestampDeltaMs = maxTimestampDeltaMs;
  }
}
