
# NexusMQ Storage Contract

Every storage implementation must provide the following operations.

## 1. append(message)
- Accepts a Buffer.
- Stores the message.
- Returns its assigned offset as a BigInt.
- Must not modify the caller's original Buffer.

## 2. get(offset)
- Accepts a BigInt offset.
- Returns the message as a Buffer.
- Returns null if the offset does not exist.
- Must not expose the internal stored Buffer.

## 3. fetch(offset, maxMessages)
- Accepts a starting BigInt offset and a positive integer limit.
- Returns messages starting from the requested offset.
- Each result contains an offset and a Buffer.
- Returns an empty array if no messages are available.

## Implementations
- MemoryLog: stores messages in RAM.
- DiskLog: will store messages on disk in a future phase.
