
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
    MESSAGE_TYPES,
    encodeProduceBody,
    decodeProduceBody,
    encodeProduceOkBody,
    decodeProduceOkBody
} = require('../internal/protocol/messages');

test('Message types have correct values', () => {
    assert.equal(MESSAGE_TYPES.PRODUCE, 1);
    assert.equal(MESSAGE_TYPES.PRODUCE_OK, 2);
    assert.equal(MESSAGE_TYPES.FETCH, 3);
    assert.equal(MESSAGE_TYPES.FETCH_OK, 4);
    assert.equal(MESSAGE_TYPES.ERROR, 255);
});

test('PRODUCE body encoding and decoding', () => {
    const original = Buffer.from('Hello NexusMQ');

    const encoded = encodeProduceBody(original);
    const decoded = decodeProduceBody(encoded);

    assert.deepEqual(decoded, original);
});

test('PRODUCE supports an empty message', () => {
    const original = Buffer.alloc(0);

    const encoded = encodeProduceBody(original);
    const decoded = decodeProduceBody(encoded);

    assert.deepEqual(decoded, original);
});

test('PRODUCE rejects non-Buffer input', () => {
    assert.throws(
        () => encodeProduceBody('Hello'),
        TypeError
    );
});

test('PRODUCE_OK encodes and decodes an offset', () => {
    const originalOffset = 100n;

    const encoded = encodeProduceOkBody(originalOffset);
    const decoded = decodeProduceOkBody(encoded);

    assert.equal(decoded, originalOffset);
});

test('PRODUCE_OK supports large uint64 offsets', () => {
    const originalOffset = 18446744073709551615n;

    const encoded = encodeProduceOkBody(originalOffset);
    const decoded = decodeProduceOkBody(encoded);

    assert.equal(decoded, originalOffset);
});

test('PRODUCE_OK rejects negative offsets', () => {
    assert.throws(
        () => encodeProduceOkBody(-1n),
        RangeError
    );
});

test('PRODUCE_OK rejects incorrectly sized bodies', () => {
    assert.throws(
        () => decodeProduceOkBody(Buffer.alloc(4)),
        /Invalid PRODUCE_OK body length/
    );
});
