
'use strict';

const net = require('node:net');

const FrameDecoder = require('../internal/protocol/frame-decoder');

const {
    encodeFrame
} = require('../internal/protocol/frame');

const {
    MESSAGE_TYPES,
    encodeProduceBody,
    decodeProduceOkBody,
    decodeErrorBody
} = require('../internal/protocol/messages');

const HOST = '127.0.0.1';
const PORT = 9092;

// Read the message from the command line.
// Use a default message when no argument is provided.
const messageText =
    process.argv.slice(2).join(' ') || 'Hello NexusMQ';

const message = Buffer.from(messageText, 'utf8');

function startProducer() {
    const socket = net.createConnection({
        host: HOST,
        port: PORT
    });

    // Each TCP connection needs its own frame decoder.
    const decoder = new FrameDecoder();

    let responseReceived = false;

    socket.setTimeout(5000);

    socket.on('connect', () => {
        console.log(`Connected to NexusMQ at ${HOST}:${PORT}`);

        try {
            // 1. Encode the message body.
            const body = encodeProduceBody(message);

            // 2. Create the PRODUCE frame.
            const frame = {
                type: MESSAGE_TYPES.PRODUCE,
                body
            };

            // 3. Encode the complete frame.
            const request = encodeFrame(frame);

            // 4. Send the request to the broker.
            socket.write(request);

            console.log(`Sent message: ${messageText}`);
        } catch (error) {
            console.error('Failed to send message:', error.message);
            socket.destroy();
            process.exitCode = 1;
        }
    });

    socket.on('data', (chunk) => {
        try {
            // Decode incoming TCP bytes into complete frames.
            const frames = decoder.push(chunk);

            for (const frame of frames) {
                switch (frame.type) {
                    case MESSAGE_TYPES.PRODUCE_OK: {
                        // Decode the offset assigned by the broker.
                        const offset = decodeProduceOkBody(frame.body);

                        console.log('Message stored successfully!');
                        console.log(`Assigned offset: ${offset}`);

                        responseReceived = true;

                        // Close our side of the connection gracefully.
                        socket.end();
                        break;
                    }

                    case MESSAGE_TYPES.ERROR: {
                        const error = decodeErrorBody(frame.body);

                        console.error(
                            `Broker error ${error.code}: ${error.message}`
                        );

                        responseReceived = true;
                        process.exitCode = 1;
                        socket.end();
                        break;
                    }

                    default:
                        throw new Error(
                            `Unexpected response type: ${frame.type}`
                        );
                }
            }
        } catch (error) {
            console.error('Failed to process broker response:', error.message);
            process.exitCode = 1;
            socket.destroy();
        }
    });

    socket.on('timeout', () => {
        console.error('Connection timed out waiting for broker response.');
        process.exitCode = 1;
        socket.destroy();
    });

    socket.on('end', () => {
        try {
            decoder.end();
        } catch (error) {
            console.error('Incomplete response frame:', error.message);
            process.exitCode = 1;
        }

        if (!responseReceived) {
            console.error('Broker closed the connection without a response.');
            process.exitCode = 1;
        }
    });

    socket.on('error', (error) => {
        console.error('Producer connection error:', error.message);
        process.exitCode = 1;
    });

    socket.on('close', () => {
        console.log('Producer connection closed.');
    });
}

startProducer();
