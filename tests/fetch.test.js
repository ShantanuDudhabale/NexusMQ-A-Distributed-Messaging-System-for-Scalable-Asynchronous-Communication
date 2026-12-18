
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
    encodeFetchBody,
    decodeFetchBody
} = require('../internal/protocol/messages');

test('FETCH request round trip', () => {
    const request = {
        offset: 100n,
        maxBytes: 1024
    };

    const encoded = encodeFetchBody(request);
    const decoded = decodeFetchBody(encoded);

    assert.deepEqual(decoded, request);
});

test('FETCH rejects a negative offset', () => {
    assert.throws(
        () => encodeFetchBody({
            offset: -1n,
            maxBytes: 1024
        }),
        RangeError
    );
});

test('FETCH rejects an invalid maxBytes', () => {
    assert.throws(
        () => encodeFetchBody({
            offset: 100n,
            maxBytes: 0
        }),
        RangeError
    );
});

test('FETCH rejects an incorrectly sized body', () => {
    assert.throws(
        () => decodeFetchBody(Buffer.alloc(10))
    );
});
