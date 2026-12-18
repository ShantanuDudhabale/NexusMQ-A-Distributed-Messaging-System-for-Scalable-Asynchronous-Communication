
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
    encodeErrorBody,
    decodeErrorBody
} = require('../internal/protocol/messages');

// Test 1: ERROR body round trip.
test('ERROR encodes and decodes an error correctly', () => {
    const error = {
        code: 1,
        message: 'Invalid FETCH request'
    };

    const encoded = encodeErrorBody(error);
    const decoded = decodeErrorBody(encoded);

    assert.deepEqual(decoded, error);
});

// Test 2: ERROR supports an empty message.
test('ERROR supports an empty error message', () => {
    const error = {
        code: 2,
        message: ''
    };

    const encoded = encodeErrorBody(error);
    const decoded = decodeErrorBody(encoded);

    assert.deepEqual(decoded, error);
});

// Test 3: ERROR rejects an invalid error code.
test('ERROR rejects an invalid error code', () => {
    assert.throws(() => {
        encodeErrorBody({
            code: -1,
            message: 'Invalid request'
        });
    });
});

// Test 4: ERROR rejects non-string messages.
test('ERROR rejects non-string error messages', () => {
    assert.throws(() => {
        encodeErrorBody({
            code: 1,
            message: 123
        });
    });
});

// Test 5: ERROR rejects an incomplete body.
test('ERROR rejects an incomplete body', () => {
    assert.throws(() => {
        decodeErrorBody(Buffer.from([0x00]));
    });
});
