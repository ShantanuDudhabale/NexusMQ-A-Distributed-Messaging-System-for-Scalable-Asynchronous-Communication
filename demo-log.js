const MemoryLog = require('./internal/logstore/memory-log');

const log = new MemoryLog();

log.append(Buffer.from('Hello'));
log.append(Buffer.from('Welcome'));
log.append(Buffer.from('NexusMQ'));

for (let i = 0n; i < 3n; i++) {
    const message = log.get(i);

    console.log(
        `Offset ${i}: ${message.toString()}`
    );
}