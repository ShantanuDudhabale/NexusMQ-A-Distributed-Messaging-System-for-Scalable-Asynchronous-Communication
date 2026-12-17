
'use strict';

const { MAX_FRAME_SIZE } = require('./frame');

// Message type identifiers
const MESSAGE_TYPES = Object.freeze({
    PRODUCE: 1,
    PRODUCE_OK: 2,
    FETCH: 3,
    FETCH_OK: 4,
    ERROR: 255
});

// An outer frame uses 1 byte for its message type.
// The remaining bytes are available for the message body.
const MAX_MESSAGE_BODY_SIZE = MAX_FRAME_SIZE - 1;

const OFFSET_SIZE = 8;

/**
 * PRODUCE
 *
 * Body format:
 * [message data]
 *
 * The outer frame already tells us the body length.
 */
function encodeProduceBody(message) {
    if (!Buffer.isBuffer(message)) {
        throw new TypeError('Message must be a Buffer');
    }

    if (message.length > MAX_MESSAGE_BODY_SIZE) {
        throw new Error('Message exceeds maximum frame size');
    }

    return Buffer.from(message);
}

function decodeProduceBody(body) {
    if (!Buffer.isBuffer(body)) {
        throw new TypeError('Body must be a Buffer');
    }

    if (body.length > MAX_MESSAGE_BODY_SIZE) {
        throw new Error('Message exceeds maximum frame size');
    }

    // Return an independent copy.
    return Buffer.from(body);
}

/**
 * PRODUCE_OK
 *
 * Body format:
 * [8-byte unsigned offset]
 */
function encodeProduceOkBody(offset) {
    if (typeof offset !== 'bigint') {
        throw new TypeError('Offset must be a BigInt');
    }

    if (offset < 0n || offset > 0xFFFFFFFFFFFFFFFFn) {
        throw new RangeError('Offset is outside the uint64 range');
    }

    const buffer = Buffer.alloc(OFFSET_SIZE);

    buffer.writeBigUInt64BE(offset, 0);

    return buffer;
}

function decodeProduceOkBody(body) {
    if (!Buffer.isBuffer(body)) {
        throw new TypeError('Body must be a Buffer');
    }

    if (body.length !== OFFSET_SIZE) {
        throw new Error('Invalid PRODUCE_OK body length');
    }

    return body.readBigUInt64BE(0);
}

module.exports = {
    MESSAGE_TYPES,
    MAX_MESSAGE_BODY_SIZE,
    encodeProduceBody,
    decodeProduceBody,
    encodeProduceOkBody,
    decodeProduceOkBody
};
