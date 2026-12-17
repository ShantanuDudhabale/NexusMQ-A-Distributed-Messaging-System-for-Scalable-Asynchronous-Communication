
'use strict';

const {
    HEADER_SIZE,
    MAX_FRAME_SIZE,
    decodeFrame
} = require('./frame');

class FrameDecoder {
    constructor() {
        // Stores bytes that have not yet formed complete frames.
        this.pending = Buffer.alloc(0);

        // Once a protocol error occurs, this decoder cannot be reused.
        this.failed = false;
        this.ended = false;
    }


    get state() {
        // No bytes are waiting to be processed.
        if (this.pending.length === 0) {
            return 'idle';
        }

        // We have received only part of the 4-byte header.
        if (this.pending.length < HEADER_SIZE) {
            return 'header';
        }

        // We have a complete header, but the complete
        // frame has not arrived yet.
        return 'body';
    }


    /**
     * Accepts an incoming TCP chunk and returns all complete frames.
     */
    push(chunk) {
        if (this.failed) {
            throw new Error('FrameDecoder is in a failed state');
        }

        if (this.ended) {
            throw new Error('FrameDecoder has already ended');
        }

        if (!Buffer.isBuffer(chunk)) {
            throw new TypeError('Chunk must be a Buffer');
        }

        // Empty chunks contain no new data.
        if (chunk.length === 0) {
            return [];
        }

        // Append incoming bytes to previously incomplete data.
        this.pending = Buffer.concat([
            this.pending,
            chunk
        ]);

        const frames = [];

        try {
            // Continue extracting while enough bytes are available.
            while (this.pending.length >= HEADER_SIZE) {

                // Read the announced payload length.
                const length = this.pending.readUInt32BE(0);

                // A valid frame must contain at least a type byte.
                if (length === 0) {
                    const error = new Error('Empty frame');
                    error.code = 'EMPTY_FRAME';
                    throw error;
                }

                // Reject oversized frames before waiting for their body.
                if (length > MAX_FRAME_SIZE) {
                    const error = new Error('Frame too large');
                    error.code = 'FRAME_TOO_LARGE';
                    throw error;
                }

                // Total frame size includes the 4-byte header.
                const totalFrameSize = HEADER_SIZE + length;

                // We have an incomplete frame.
                // Keep the bytes and wait for another TCP chunk.
                if (this.pending.length < totalFrameSize) {
                    break;
                }

                // Extract exactly one complete frame.
                const frameBuffer = this.pending.subarray(
                    0,
                    totalFrameSize
                );

                // Decode the extracted frame.
                const frame = decodeFrame(frameBuffer);

                frames.push(frame);

                // Remove the consumed frame.
                // Copy the remaining bytes to avoid retaining the old buffer.
                this.pending = Buffer.from(
                    this.pending.subarray(totalFrameSize)
                );
            }

            return frames;

        } catch (error) {
            this.failed = true;
            this.pending = Buffer.alloc(0);
            throw error;
        }
    }

    /**
     * Call when the TCP connection has ended.
     * Detects incomplete frames.
     */
    end() {
        if (this.failed) {
            throw new Error('FrameDecoder is in a failed state');
        }

        if (this.ended) {
            throw new Error('FrameDecoder has already ended');
        }

        this.ended = true;

        if (this.pending.length > 0) {
            const error = new Error(
                'Connection ended with an incomplete frame'
            );
            error.code = 'TRUNCATED_FRAME';

            this.pending = Buffer.alloc(0);

            throw error;
        }

        return [];
    }
}

module.exports = FrameDecoder;
