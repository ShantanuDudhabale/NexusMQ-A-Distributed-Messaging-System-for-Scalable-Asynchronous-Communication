# NexusMQ — Architectural Decisions

## 1. Protocol Framing

- Use length-prefixed binary framing over TCP.
- The frame header is 4 bytes.
- The length field is an unsigned 32-bit big-endian integer.
- Length counts the type byte plus the body, not the header.
- Minimum valid frame length is 1 byte.
- Maximum frame size is 1 MiB (1 << 20).

## 2. Frame Reading

- Separate frame reading into ReadHeader and ReadBody.
- ReadFrame is a convenience wrapper around both functions.
- ReadHeader validates the length before any body allocation.
- ReadBody reads exactly the announced number of bytes.

Trade-off:
A slightly larger API in exchange for independent header and
body deadlines in the TCP connection handler.

## 3. Oversized Frames

- Reject oversized frames immediately.
- Never allocate memory based on an unvalidated length.
- Close the connection rather than skipping the oversized payload.
- If possible, send a best-effort protocol error before closing.

Reason:
Skipping an oversized payload can cause excessive resource usage
and makes stream synchronization difficult to trust.

## 4. Message Size

- Maximum individual message size: 256 KiB.
- Maximum complete frame size: 1 MiB.
- Fetch responses must respect both byte and message-count limits,
  including protocol overhead.

## 5. Log and Offset Semantics

- Offsets are assigned sequentially.
- Advance nextOffset only after a successful append.
- Reading at the current end offset returns an empty result.
- Negative offsets and offsets greater than the current end
  return errors.
- Protect Read and NextOffset with synchronization.

## 6. Memory Ownership

- Copy message data when appending.
- Return copies when reading.
- Do not expose internal mutable log storage.

## 7. API and Error Handling

- Use a typed OffsetError for invalid offsets.
- Use ErrClosed when operating on a closed log.
- Preserve meaningful I/O errors where possible.
