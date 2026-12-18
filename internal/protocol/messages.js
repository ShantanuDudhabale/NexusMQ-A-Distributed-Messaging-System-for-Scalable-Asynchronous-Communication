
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
const MAX_MESSAGE_BODY_SIZE = 256 * 1024; // 256 KiB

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
        throw new Error('Message exceeds maximum size of 256 KiB');
    }

    return Buffer.from(message);
}

function decodeProduceBody(body) {
    if (!Buffer.isBuffer(body)) {
        throw new TypeError('Body must be a Buffer');
    }

    if (body.length > MAX_MESSAGE_BODY_SIZE) {
        throw new Error('Message exceeds maximum size of 256 KiB');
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


const MAX_FETCH_BYTES = MAX_FRAME_SIZE - 1;

function encodeFetchBody(request) {
    if (!request || typeof request !== 'object') {
        throw new TypeError('Request must be an object');
    }

    if (typeof request.offset !== 'bigint') {
        throw new TypeError('Offset must be a BigInt');
    }

    if (
        request.offset < 0n ||
        request.offset > 0xFFFFFFFFFFFFFFFFn
    ) {
        throw new RangeError('Offset is outside the uint64 range');
    }

    if (
        !Number.isInteger(request.maxBytes) ||
        request.maxBytes < 1 ||
        request.maxBytes > MAX_FETCH_BYTES
    ) {
        throw new RangeError('Invalid maxBytes');
    }

    const buffer = Buffer.alloc(12);

    buffer.writeBigUInt64BE(request.offset, 0);
    buffer.writeUInt32BE(request.maxBytes, 8);

    return buffer;
}

function decodeFetchBody(body) {
    if (!Buffer.isBuffer(body)) {
        throw new TypeError('Body must be a Buffer');
    }

    if (body.length !== 12) {
        throw new Error('Invalid FETCH body length');
    }

    return {
        offset: body.readBigUInt64BE(0),
        maxBytes: body.readUInt32BE(8)
    };
}


function encodeFetchOkBody(messages) {
    if (!Array.isArray(messages)) {
        throw new TypeError('Messages must be an array');
    }

    if (messages.length > 0xFFFFFFFF) {
        throw new RangeError('Too many messages');
    }

    const parts = [];

    // First 4 bytes: number of messages.
    const countBuffer = Buffer.alloc(4);
    countBuffer.writeUInt32BE(messages.length, 0);
    parts.push(countBuffer);

    for (const message of messages) {
        if (
            typeof message.offset !== 'bigint' ||
            message.offset < 0n ||
            message.offset > 0xFFFFFFFFFFFFFFFFn
        ) {
            throw new RangeError('Invalid message offset');
        }

        if (!Buffer.isBuffer(message.body)) {
            throw new TypeError('Message body must be a Buffer');
        }

        if (message.body.length > MAX_MESSAGE_BODY_SIZE) {
            throw new RangeError('Message exceeds maximum size of 256 KiB');
        }

        // 8 bytes: offset.
        // 4 bytes: message body length.
        const metadata = Buffer.alloc(12);

        metadata.writeBigUInt64BE(message.offset, 0);
        metadata.writeUInt32BE(message.body.length, 8);

        parts.push(metadata);
        parts.push(message.body);
    }

    const result = Buffer.concat(parts);

    // One byte is also needed for the outer frame's message type.
    if (result.length + 1 > MAX_FRAME_SIZE) {
        throw new RangeError('FETCH_OK exceeds maximum frame size');
    }

    return result;
}

function decodeFetchOkBody(body) {
    if (!Buffer.isBuffer(body)) {
        throw new TypeError('Body must be a Buffer');
    }

    if (body.length < 4) {
        throw new Error('Invalid FETCH_OK body');
    }

    const messageCount = body.readUInt32BE(0);

    const messages = [];
    let position = 4;

    for (let i = 0; i < messageCount; i++) {
        // Every record needs 12 metadata bytes.
        if (body.length - position < 12) {
            throw new Error('Incomplete FETCH_OK message metadata');
        }

        const offset = body.readBigUInt64BE(position);
        const messageLength = body.readUInt32BE(position + 8);

        position += 12;

        if (messageLength > MAX_MESSAGE_BODY_SIZE) {
            throw new Error('Message exceeds maximum size of 256 KiB');
        }

        // Check whether the complete message body is available.
        if (body.length - position < messageLength) {
            throw new Error('Incomplete FETCH_OK message body');
        }

        const messageBody = Buffer.from(
            body.subarray(position, position + messageLength)
        );

        messages.push({
            offset,
            body: messageBody
        });

        position += messageLength;
    }

    // Reject unexpected trailing bytes.
    if (position !== body.length) {
        throw new Error('Unexpected trailing bytes in FETCH_OK body');
    }

    return messages;
}


function encodeErrorBody(error) {
    if (
        !Number.isInteger(error.code) ||
        error.code < 0 ||
        error.code > 0xFFFF
    ) {
        throw new RangeError('Error code must be a uint16');
    }

    if (typeof error.message !== 'string') {
        throw new TypeError('Error message must be a string');
    }

    const messageBuffer = Buffer.from(error.message, 'utf8');

    // 2 bytes for code + message bytes.
    const totalLength = 2 + messageBuffer.length;

    // One additional byte is needed for the frame's message type.
    if (totalLength + 1 > MAX_FRAME_SIZE) {
        throw new RangeError('ERROR exceeds maximum frame size');
    }

    const buffer = Buffer.alloc(totalLength);

    buffer.writeUInt16BE(error.code, 0);
    messageBuffer.copy(buffer, 2);

    return buffer;
}


function decodeErrorBody(body) {
    if (!Buffer.isBuffer(body)) {
        throw new TypeError('Body must be a Buffer');
    }

    if (body.length < 2) {
        throw new Error('Invalid ERROR body');
    }

    const code = body.readUInt16BE(0);

    const message = body.subarray(2).toString('utf8');

    return {
        code,
        message
    };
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
    decodeProduceOkBody,
    encodeFetchBody,
    decodeFetchBody,
    encodeFetchOkBody,
    decodeFetchOkBody,
    encodeErrorBody,
    decodeErrorBody
};
