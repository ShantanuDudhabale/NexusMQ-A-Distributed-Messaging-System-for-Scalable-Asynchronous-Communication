
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const MemoryLog = require('../internal/logstore/memory-log');
const createRequestHandler = require('../internal/broker/request-handler');

const {
    MESSAGE_TYPES,
    encodeProduceBody,
    decodeProduceOkBody,
    encodeFetchBody,
    decodeFetchOkBody
} = require('../internal/protocol/messages');

// ------------------------------------
// PRODUCE tests
// ------------------------------------

test('should store a message and return its offset', () => {
    const log = new MemoryLog();
    const handleRequest = createRequestHandler({ log });

    const message = Buffer.from('Hello NexusMQ');

    const response = handleRequest({
        type: MESSAGE_TYPES.PRODUCE,
        body: encodeProduceBody(message)
    });

    assert.equal(response.type, MESSAGE_TYPES.PRODUCE_OK);

    const offset = decodeProduceOkBody(response.body);

    assert.equal(offset, 0n);
    assert.equal(log.get(0n).toString(), 'Hello NexusMQ');
});

test('should assign increasing offsets', () => {
    const log = new MemoryLog();
    const handleRequest = createRequestHandler({ log });

    const first = handleRequest({
        type: MESSAGE_TYPES.PRODUCE,
        body: encodeProduceBody(Buffer.from('First'))
    });

    const second = handleRequest({
        type: MESSAGE_TYPES.PRODUCE,
        body: encodeProduceBody(Buffer.from('Second'))
    });

    assert.equal(decodeProduceOkBody(first.body), 0n);
    assert.equal(decodeProduceOkBody(second.body), 1n);
});

// ------------------------------------
// FETCH tests
// ------------------------------------

test('should fetch messages starting from requested offset', () => {
    const log = new MemoryLog();

    log.append(Buffer.from('First'));
    log.append(Buffer.from('Second'));
    log.append(Buffer.from('Third'));

    const handleRequest = createRequestHandler({ log });

    const response = handleRequest({
        type: MESSAGE_TYPES.FETCH,
        body: encodeFetchBody({
            offset: 1n,
            maxBytes: 1024
        })
    });

    assert.equal(response.type, MESSAGE_TYPES.FETCH_OK);

    const records = decodeFetchOkBody(response.body);

    assert.deepEqual(
        records.map(record => record.offset),
        [1n, 2n]
    );

    assert.deepEqual(
        records.map(record => record.body.toString()),
        ['Second', 'Third']
    );
});

test('should return an empty batch when fetching from nextOffset', () => {
    const log = new MemoryLog();

    log.append(Buffer.from('First'));
    log.append(Buffer.from('Second'));

    const handleRequest = createRequestHandler({ log });

    const response = handleRequest({
        type: MESSAGE_TYPES.FETCH,
        body: encodeFetchBody({
            offset: 2n,
            maxBytes: 1024
        })
    });

    const records = decodeFetchOkBody(response.body);

    assert.deepEqual(records, []);
});

test('should reject an offset beyond nextOffset', () => {
    const log = new MemoryLog();

    log.append(Buffer.from('First'));

    const handleRequest = createRequestHandler({ log });

    assert.throws(() => {
        handleRequest({
            type: MESSAGE_TYPES.FETCH,
            body: encodeFetchBody({
                offset: 2n,
                maxBytes: 1024
            })
        });
    }, RangeError);
});

test('should respect the requested response byte budget', () => {
    const log = new MemoryLog();

    log.append(Buffer.from('A'));
    log.append(Buffer.from('B'));

    const handleRequest = createRequestHandler({ log });

    const response = handleRequest({
        type: MESSAGE_TYPES.FETCH,
        body: encodeFetchBody({
            offset: 0n,
            maxBytes: 17
        })
    });

    const records = decodeFetchOkBody(response.body);

    // 4 bytes count + 12 bytes metadata + 1 byte message.
    // Only one record fits in 17 bytes.
    assert.equal(records.length, 1);
    assert.equal(records[0].offset, 0n);
    assert.equal(records[0].body.toString(), 'A');
});

test('should return the first record even if it exceeds requested byte budget', () => {
    const log = new MemoryLog();

    log.append(Buffer.alloc(20, 'A'));

    const handleRequest = createRequestHandler({ log });

    const response = handleRequest({
        type: MESSAGE_TYPES.FETCH,
        body: encodeFetchBody({
            offset: 0n,
            maxBytes: 4
        })
    });

    const records = decodeFetchOkBody(response.body);

    assert.equal(records.length, 1);
    assert.equal(records[0].body.length, 20);
});
