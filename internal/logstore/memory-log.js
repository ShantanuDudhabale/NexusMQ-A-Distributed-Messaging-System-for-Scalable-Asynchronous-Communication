
'use strict';

const {
    MAX_MESSAGE_BODY_SIZE
} = require('../protocol/messages');

const MAX_OFFSET = 0xFFFFFFFFFFFFFFFFn;

class MemoryLog {
    constructor() {
        // Stores messages using their BigInt offsets as keys.
        this.messages = new Map();

        // The next offset to assign.
        this.nextOffset = 0n;
    }

    append(message) {
        if (!Buffer.isBuffer(message)) {
            throw new TypeError('Message must be a Buffer');
        }

        if (message.length > MAX_MESSAGE_BODY_SIZE) {
            throw new RangeError(
                'Message exceeds maximum size of 256 KiB'
            );
        }

        if (this.nextOffset > MAX_OFFSET) {
            throw new RangeError('Message log has exhausted its offsets');
        }

        const offset = this.nextOffset;

        // Store an independent copy of the message.
        this.messages.set(offset, Buffer.from(message));

        this.nextOffset += 1n;

        return offset;
    }

    get(offset) {
        if (
            typeof offset !== 'bigint' ||
            offset < 0n ||
            offset > MAX_OFFSET
        ) {
            throw new RangeError('Invalid message offset');
        }

        const message = this.messages.get(offset);

        if (message === undefined) {
            return null;
        }

        // Return a copy so callers cannot modify stored data.
        return Buffer.from(message);
    }
}

module.exports = MemoryLog;
