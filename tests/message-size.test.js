
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
    MAX_MESSAGE_BODY_SIZE,
    encodeProduceBody,
    decodeProduceBody
} = require('../internal/protocol/messages');

test('Accepts a message exactly at the 256 KiB limit', () => {
    const message = Buffer.alloc(MAX_MESSAGE_BODY_SIZE);

    const encoded = encodeProduceBody(message);
    const decoded = decodeProduceBody(encoded);

    assert.equal(decoded.length, 256 * 1024);
});

test('Rejects a message larger than 256 KiB during encoding', () => {
    const message = Buffer.alloc(MAX_MESSAGE_BODY_SIZE + 1);

    assert.throws(
        () => encodeProduceBody(message),
        /256 KiB/
    );
});

test('Rejects a message larger than 256 KiB during decoding', () => {
    const message = Buffer.alloc(MAX_MESSAGE_BODY_SIZE + 1);

    assert.throws(
        () => decodeProduceBody(message),
        /256 KiB/
    );
});
