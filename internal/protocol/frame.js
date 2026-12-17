
'use strict';

const HEADER_SIZE = 4;
const MAX_FRAME_SIZE = 1 << 20; // 1 MiB

const ERR_FRAME_TOO_LARGE = 'FRAME_TOO_LARGE';
const ERR_EMPTY_FRAME = 'EMPTY_FRAME';
const ERR_TRUNCATED_FRAME = 'TRUNCATED_FRAME';

/**
 * Converts a Frame object into a binary Buffer.
 *
 * Frame format:
 * [4-byte length][1-byte type][body]
 *
 * Length = type + body.
 */
function encodeFrame(frame) {
    // Validate the input.
    if (!frame || !Number.isInteger(frame.type) ||
        frame.type < 0 || frame.type > 255) {
        throw new TypeError('Frame type must be an integer between 0 and 255');
    }

    if (!Buffer.isBuffer(frame.body)) {
        throw new TypeError('Frame body must be a Buffer');
    }

    // Calculate the payload length.
    const length = 1 + frame.body.length;

    // Reject oversized frames before allocating the output buffer.
    if (length > MAX_FRAME_SIZE) {
        const error = new Error('Frame exceeds maximum size');
        error.code = ERR_FRAME_TOO_LARGE;
        throw error;
    }

    // Allocate space for header + type + body.
    const buffer = Buffer.alloc(HEADER_SIZE + length);

    // Write the payload length as a 4-byte big-endian integer.
    buffer.writeUInt32BE(length, 0);

    // Write the message type.
    buffer.writeUInt8(frame.type, HEADER_SIZE);

    // Copy the body after the type byte.
    frame.body.copy(buffer, HEADER_SIZE + 1);

    return buffer;
}

/**
 * Reads and validates the 4-byte frame header.
 */
function decodeHeader(buffer) {
    if (!Buffer.isBuffer(buffer)) {
        throw new TypeError('Input must be a Buffer');
    }

    if (buffer.length < HEADER_SIZE) {
        const error = new Error('Incomplete frame header');
        error.code = ERR_TRUNCATED_FRAME;
        throw error;
    }

    const length = buffer.readUInt32BE(0);

    if (length === 0) {
        const error = new Error('Frame contains no type byte');
        error.code = ERR_EMPTY_FRAME;
        throw error;
    }

    if (length > MAX_FRAME_SIZE) {
        const error = new Error('Frame exceeds maximum size');
        error.code = ERR_FRAME_TOO_LARGE;
        throw error;
    }

    return length;
}

/**
 * Reads the type and body using a validated payload length.
 */
function decodeBody(buffer, length) {
    if (!Buffer.isBuffer(buffer)) {
        throw new TypeError('Input must be a Buffer');
    }

    if (!Number.isInteger(length) || length < 1) {
        const error = new Error('Frame contains no type byte');
        error.code = ERR_EMPTY_FRAME;
        throw error;
    }

    if (length > MAX_FRAME_SIZE) {
        const error = new Error('Frame exceeds maximum size');
        error.code = ERR_FRAME_TOO_LARGE;
        throw error;
    }

    if (buffer.length < length) {
        const error = new Error('Incomplete frame body');
        error.code = ERR_TRUNCATED_FRAME;
        throw error;
    }

    const type = buffer.readUInt8(0);
    const body = buffer.subarray(1, length);

    return {
        type,
        body
    };
}

/**
 * Convenience function: decodes one complete frame.
 */
function decodeFrame(buffer) {
    const length = decodeHeader(buffer);

    if (buffer.length < HEADER_SIZE + length) {
        const error = new Error('Incomplete frame');
        error.code = ERR_TRUNCATED_FRAME;
        throw error;
    }

    const payload = buffer.subarray(HEADER_SIZE, HEADER_SIZE + length);

    return decodeBody(payload, length);
}

module.exports = {
    HEADER_SIZE,
    MAX_FRAME_SIZE,
    ERR_FRAME_TOO_LARGE,
    ERR_EMPTY_FRAME,
    ERR_TRUNCATED_FRAME,
    encodeFrame,
    decodeHeader,
    decodeBody,
    decodeFrame
};
