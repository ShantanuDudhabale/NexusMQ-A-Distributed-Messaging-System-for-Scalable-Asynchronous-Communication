
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
    encodeFetchOkBody,
    decodeFetchOkBody
} = require('../internal/protocol/messages');

test('FETCH_OK encodes and decodes multiple messages', () => {
    const messages = [
        {
            offset: 1n,
            body: Buffer.from('Welcome')
        },
        {
            offset: 2n,
            body: Buffer.from('How are you?')
        }
    ];

    const encoded = encodeFetchOkBody(messages);
    const decoded = decodeFetchOkBody(encoded);

    assert.equal(decoded.length, 2);

    assert.equal(decoded[0].offset, 1n);
    assert.deepEqual(decoded[0].body, Buffer.from('Welcome'));

    assert.equal(decoded[1].offset, 2n);
    assert.deepEqual(decoded[1].body, Buffer.from('How are you?'));
});

test('FETCH_OK supports an empty batch', () => {
    const encoded = encodeFetchOkBody([]);
    const decoded = decodeFetchOkBody(encoded);

    assert.deepEqual(decoded, []);
});

test('FETCH_OK rejects an invalid offset', () => {
    assert.throws(() => {
        encodeFetchOkBody([
            {
                offset: -1n,
                body: Buffer.from('Hello')
            }
        ]);
    });
});

test('FETCH_OK rejects non-Buffer message bodies', () => {
    assert.throws(() => {
        encodeFetchOkBody([
            {
                offset: 1n,
                body: 'Hello'
            }
        ]);
    });
});

test('FETCH_OK rejects an oversized message body', () => {
    assert.throws(() => {
        encodeFetchOkBody([
            {
                offset: 1n,
                body: Buffer.alloc(256 * 1024 + 1)
            }
        ]);
    });
});

test('FETCH_OK rejects incomplete message metadata', () => {
    const malformedBody = Buffer.alloc(4);

    malformedBody.writeUInt32BE(1, 0);

    assert.throws(() => {
        decodeFetchOkBody(malformedBody);
    });
});

test('FETCH_OK rejects unexpected trailing bytes', () => {
    const encoded = encodeFetchOkBody([]);
    const malformed = Buffer.concat([
        encoded,
        Buffer.from([0xFF])
    ]);

    assert.throws(() => {
        decodeFetchOkBody(malformed);
    });
});
