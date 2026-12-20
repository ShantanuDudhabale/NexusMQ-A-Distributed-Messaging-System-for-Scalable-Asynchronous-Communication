
'use strict';

const net = require('node:net');
const FrameDecoder = require('../protocol/frame-decoder');

class TCPServer {
    constructor(options = {}) {
        this.host = options.host || '127.0.0.1';
        this.port = options.port || 9092;

        this.server = net.createServer((socket) => {
            this.handleConnection(socket);
        });
    }

    handleConnection(socket) {
        console.log(
            `Client connected: ${socket.remoteAddress}:${socket.remotePort}`
        );

        // Every connection gets its own decoder.
        const decoder = new FrameDecoder();

        socket.on('data', (chunk) => {
            try {
                const frames = decoder.push(chunk);

                for (const frame of frames) {
                    console.log('Received frame:', {
                        type: frame.type,
                        bodyLength: frame.body.length
                    });
                }
            } catch (error) {
                console.error('Protocol error:', error.message);

                socket.destroy();
            }
        });

        socket.on('end', () => {
            try {
                decoder.end();
                console.log('Client finished sending data');
            } catch (error) {
                console.error('Incomplete frame:', error.message);
            }
        });

        socket.on('close', () => {
            console.log('Client disconnected');
        });

        socket.on('error', (error) => {
            console.error('Socket error:', error.message);
        });
    }

    start() {
        return new Promise((resolve, reject) => {
            this.server.once('error', reject);

            this.server.listen(this.port, this.host, () => {
                this.server.removeListener('error', reject);

                console.log(
                    `NexusMQ listening on ${this.host}:${this.port}`
                );

                resolve();
            });
        });
    }

    close() {
        return new Promise((resolve, reject) => {
            this.server.close((error) => {
                if (error) {
                    reject(error);
                } else {
                    resolve();
                }
            });
        });
    }
}

module.exports = TCPServer;
