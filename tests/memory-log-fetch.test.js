
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const MemoryLog = require('../internal/logstore/memory-log');

test('fetch returns multiple messages from requested offset', async () => {
    const log = new MemoryLog();

    log.append(Buffer.from('A'));
    log.append(Buffer.from('B'));
    log.append(Buffer.from('C'));
    log.append(Buffer.from('D'));

    const result = await log.fetch(1n, 2);

    assert.equal(result.length, 2);
    assert.equal(result[0].offset, 1n);
    assert.equal(result[1].offset, 2n);

    assert.deepEqual(result[0].message, Buffer.from('B'));
    assert.deepEqual(result[1].message, Buffer.from('C'));
});

test('fetch returns remaining messages when fewer are available', async () => {
    const log = new MemoryLog();

    log.append(Buffer.from('A'));
    log.append(Buffer.from('B'));

    const result = await log.fetch(1n, 10);

    assert.equal(result.length, 1);
    assert.deepEqual(result[0].message, Buffer.from('B'));
});

test('fetch returns empty array at next offset', async () => {
    const log = new MemoryLog();

    log.append(Buffer.from('A'));
    log.append(Buffer.from('B'));

    const result = await log.fetch(2n, 5);

    assert.deepEqual(result, []);
});

test('fetch rejects offset greater than next offset', async () => {
    const log = new MemoryLog();

    log.append(Buffer.from('A'));

    await assert.rejects(
        log.fetch(2n, 5),
        RangeError
    );
});

test('fetch rejects invalid maxMessages', async () => {
    const log = new MemoryLog();

    log.append(Buffer.from('A'));

    await assert.rejects(
        log.fetch(0n, 0),
        RangeError
    );
});

test('modifying fetched message does not modify stored message', async () => {
    const log = new MemoryLog();

    log.append(Buffer.from('original'));

    const result = await log.fetch(0n, 1);

    result[0].message.fill(0);

    assert.deepEqual(
        log.get(0n),
        Buffer.from('original')
    );
});
