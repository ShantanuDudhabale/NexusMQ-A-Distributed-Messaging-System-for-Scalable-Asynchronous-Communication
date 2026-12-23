
'use strict';

const net = require('node:net');

const FrameDecoder = require('../internal/protocol/frame-decoder');

const {
    MESSAGE_TYPES,
    encodeFetchBody,
    decodeFetchOkBody,
    decodeErrorBody
} = require('../internal/protocol/messages');

const { encodeFrame } = require('../internal/protocol/frame');

const HOST = '127.0.0.1';
const PORT = 9092;

const DEFAULT_MAX_BYTES = 64 * 1024;
const MAX_OFFSET = 0xFFFFFFFFFFFFFFFFn;

function parseOffset(value) {
    if (!/^\d+$/.test(value)) {
        throw new Error('Offset must be a non-negative integer');
    }

    const offset = BigInt(value);

    if (offset > MAX_OFFSET) {
        throw new Error('Offset exceeds the maximum uint64 value');
    }

    return offset;
}

function main() {
    const offsetArgument = process.argv[2] ?? '0';

    let offset;

    try {
        offset = parseOffset(offsetArgument);
    } catch (error) {
        console.error('Invalid offset:', error.message);
        process.exitCode = 1;
        return;
    }

    const socket = net.createConnection({
        host: HOST,
        port: PORT
    });

    const decoder = new FrameDecoder();

    let responseReceived = false;

    socket.setTimeout(5000);

    socket.on('connect', () => {
        console.log(`Connected to NexusMQ at ${HOST}:${PORT}`);
        console.log(`Fetching messages from offset ${offset}`);

        const requestBody = encodeFetchBody({
            offset,
            maxBytes: DEFAULT_MAX_BYTES
        });

        const requestFrame = encodeFrame({
            type: MESSAGE_TYPES.FETCH,
            body: requestBody
        });

        socket.write(requestFrame);
    });

    socket.on('data', (chunk) => {
        try {
            const frames = decoder.push(chunk);

            for (const frame of frames) {
                if (responseReceived) {
                    throw new Error('Unexpected additional response');
                }

                responseReceived = true;

                switch (frame.type) {
                    case MESSAGE_TYPES.FETCH_OK: {
                        const records = decodeFetchOkBody(frame.body);

                        console.log(`\nReceived ${records.length} message(s):\n`);

                        if (records.length === 0) {
                            console.log('No messages available.');
                        }

                        for (const record of records) {
                            console.log(`Offset: ${record.offset}`);
                            console.log(`Message: ${record.body.toString('utf8')}`);
                            console.log('------------------------------');
                        }

                        break;
                    }

                    case MESSAGE_TYPES.ERROR: {
                        const error = decodeErrorBody(frame.body);

                        throw new Error(
                            `Broker error ${error.code}: ${error.message}`
                        );
                    }

                    default:
                        throw new Error(
                            `Unexpected response type: ${frame.type}`
                        );
                }

                socket.end();
            }
        } catch (error) {
            console.error('Consumer error:', error.message);
            socket.destroy();
        }
    });

    socket.on('timeout', () => {
        console.error('Connection timed out.');
        socket.destroy();
    });

    socket.on('error', (error) => {
        console.error('Connection error:', error.message);
    });

    socket.on('end', () => {
        try {
            decoder.end();
        } catch (error) {
            console.error('Incomplete response:', error.message);
        }
    });

    socket.on('close', () => {
        if (!responseReceived) {
            console.error('Connection closed before receiving a response.');
        }

        console.log('\nConsumer disconnected.');
    });
}

main();
