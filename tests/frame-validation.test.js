
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const FrameDecoder = require(
    '../internal/protocol/frame-decoder'
);

const {
    MAX_FRAME_SIZE
} = require('../internal/protocol/frame');

// Test 1: Reject a frame with zero payload length.
test('FrameDecoder rejects an empty frame', () => {
    const decoder = new FrameDecoder();

    const header = Buffer.alloc(4);

    header.writeUInt32BE(0, 0);

    assert.throws(
        () => decoder.push(header),
        { code: 'EMPTY_FRAME' }
    );
});

// Test 2: Reject a frame exceeding the maximum size.
test('FrameDecoder rejects an oversized frame', () => {
    const decoder = new FrameDecoder();

    const header = Buffer.alloc(4);

    header.writeUInt32BE(MAX_FRAME_SIZE + 1, 0);

    assert.throws(
        () => decoder.push(header),
        { code: 'FRAME_TOO_LARGE' }
    );
});

// Test 3: Reject a connection ending with an incomplete frame.
test('FrameDecoder rejects a truncated frame', () => {
    const decoder = new FrameDecoder();

    // Header says payload length is 6 bytes.
    const partialFrame = Buffer.from([
        0x00, 0x00, 0x00, 0x06,
        0x01, 0x48, 0x45
    ]);

    decoder.push(partialFrame);

    assert.throws(
        () => decoder.end(),
        { code: 'TRUNCATED_FRAME' }
    );
});
