
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const MemoryLog = require('../internal/logstore/memory-log');

test('MemoryLog assigns sequential offsets', () => {
    const log = new MemoryLog();

    const offset1 = log.append(Buffer.from('Hello'));
    const offset2 = log.append(Buffer.from('Welcome'));
    const offset3 = log.append(Buffer.from('NexusMQ'));

    assert.equal(offset1, 0n);
    assert.equal(offset2, 1n);
    assert.equal(offset3, 2n);
});

test('MemoryLog retrieves a message by offset', () => {
    const log = new MemoryLog();

    log.append(Buffer.from('Hello'));
    log.append(Buffer.from('Welcome'));

    const message = log.get(1n);

    assert.equal(message.toString(), 'Welcome');
});

test('MemoryLog returns null for a missing offset', () => {
    const log = new MemoryLog();

    assert.equal(log.get(100n), null);
});

test('MemoryLog rejects non-Buffer messages', () => {
    const log = new MemoryLog();

    assert.throws(() => {
        log.append('Hello');
    }, TypeError);
});

test('MemoryLog rejects messages larger than 256 KiB', () => {
    const log = new MemoryLog();

    assert.throws(() => {
        log.append(Buffer.alloc(256 * 1024 + 1));
    }, RangeError);
});

test('MemoryLog protects stored messages from modification', () => {
    const log = new MemoryLog();

    const original = Buffer.from('Hello');

    log.append(original);

    // Modify the original Buffer.
    original[0] = 0x58;

    // Stored message should remain unchanged.
    assert.equal(log.get(0n).toString(), 'Hello');

    // Modify the retrieved Buffer.
    const retrieved = log.get(0n);
    retrieved[0] = 0x59;

    // Stored message should still remain unchanged.
    assert.equal(log.get(0n).toString(), 'Hello');
});
