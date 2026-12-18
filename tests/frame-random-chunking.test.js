
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { encodeFrame } = require(
    '../internal/protocol/frame'
);

const FrameDecoder = require(
    '../internal/protocol/frame-decoder'
);

// Generates repeatable pseudo-random chunk sizes.
function createRandomGenerator() {
    let seed = 12345;

    return function random(max) {
        seed = (seed * 1664525 + 1013904223) >>> 0;

        return (seed % max) + 1;
    };
}

test('FrameDecoder handles 100 frames with random chunk sizes', () => {

    // Step 1: Create 100 original frames.
    const originalFrames = [];

    for (let i = 0; i < 100; i++) {
        originalFrames.push({
            type: 1,
            body: Buffer.from(`Message number ${i}`)
        });
    }

    // Step 2: Encode all 100 frames.
    const encodedFrames = originalFrames.map(frame =>
        encodeFrame(frame)
    );

    // Step 3: Combine all encoded frames into one byte stream.
    const completeStream = Buffer.concat(encodedFrames);

    // Step 4: Create a decoder.
    const decoder = new FrameDecoder();

    // Store all decoded frames here.
    const decodedFrames = [];

    // Step 5: Divide the stream into random-sized chunks.
    const random = createRandomGenerator();

    let position = 0;

    while (position < completeStream.length) {

        // Generate a chunk size between 1 and 20 bytes.
        const chunkSize = random(20);

        const chunk = completeStream.subarray(
            position,
            position + chunkSize
        );

        // Give the chunk to our decoder.
        const decoded = decoder.push(chunk);

        // Collect any complete frames.
        decodedFrames.push(...decoded);

        position += chunk.length;
    }

    // Step 6: Tell the decoder that no more data is coming.
    decoder.end();

    // Step 7: Verify that all 100 frames were reconstructed.
    assert.equal(decodedFrames.length, 100);

    // Step 8: Verify every reconstructed frame.
    for (let i = 0; i < originalFrames.length; i++) {
        assert.equal(
            decodedFrames[i].type,
            originalFrames[i].type
        );

        assert.deepEqual(
            decodedFrames[i].body,
            originalFrames[i].body
        );
    }
});
