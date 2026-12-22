
'use strict';

const TCPServer = require('../internal/broker/tcp-server');

async function main() {
    const broker = new TCPServer({
        host: '127.0.0.1',
        port: 9092
    });

    try {
        await broker.start();
    } catch (error) {
        console.error('Failed to start NexusMQ:', error);
        process.exitCode = 1;
    }
}

main();
