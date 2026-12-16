# NexusMQ — System Guarantees

These are the intended guarantees of NexusMQ.
They must be verified through implementation and tests.

## Protocol

- Invalid frame lengths are rejected.
- No body allocation occurs before length validation.
- Truncated headers and bodies are reported as errors.
- Multiple frames can be read sequentially from one TCP stream.

## Message Log

- Every successfully appended message receives a unique,
  sequential offset.
- Failed appends do not advance nextOffset.
- Concurrent operations must not corrupt log state.
- Callers cannot mutate stored messages through shared slices.

## Fetching

- Reading at the end offset returns no messages without error.
- Invalid offsets return meaningful errors.
- Fetch responses respect configured byte and message-count limits.

## Resource Safety

- Frame sizes are bounded.
- Oversized frames are rejected.
- Network connections will use deadlines.

## Current Limitations

- The initial log is in-memory.
- Messages are not durable across broker restarts.
- Replication and fault tolerance are not implemented yet.
