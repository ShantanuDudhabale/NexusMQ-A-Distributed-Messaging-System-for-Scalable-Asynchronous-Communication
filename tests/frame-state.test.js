
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const FrameDecoder = require(
    '../internal/protocol/frame-decoder'
);

const { encodeFrame } = require(
    '../internal/protocol/frame'
);

test('FrameDecoder state transitions correctly', () => {
    const decoder = new FrameDecoder();

    // Initially, nothing has arrived.
    assert.equal(decoder.state, 'idle');

    // Send only 2 bytes of the 4-byte header.
    decoder.push(Buffer.from([0x00, 0x00]));

    assert.equal(decoder.state, 'header');

    // Complete the header and send part of the payload.
    decoder.push(
        Buffer.from([0x00, 0x06, 0x01, 0x48, 0x45])
    );

    assert.equal(decoder.state, 'body');

    // Send the remaining payload bytes.
    decoder.push(
        Buffer.from([0x4C, 0x4C, 0x4F])
    );

    // The complete frame has been consumed.
    assert.equal(decoder.state, 'idle');
});
