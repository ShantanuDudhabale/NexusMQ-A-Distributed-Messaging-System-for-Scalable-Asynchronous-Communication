
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const MemoryLog = require('../internal/logstore/memory-log');
const createRequestHandler = require('../internal/broker/request-handler');

const {
    MESSAGE_TYPES,
    encodeProduceBody,
    decodeProduceOkBody
} = require('../internal/protocol/messages');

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
