
'use strict';

const {
    MESSAGE_TYPES,
    decodeProduceBody,
    encodeProduceOkBody,
    decodeFetchBody,
    encodeFetchOkBody
} = require('../protocol/messages');

const { MAX_FRAME_SIZE } = require('../protocol/frame');

function createRequestHandler({ log }) {
    if (
        !log ||
        typeof log.append !== 'function' ||
        typeof log.fetch !== 'function'
    ) {
        throw new TypeError('A valid log instance is required');
    }

    return function handleRequest(frame) {
        if (
            !frame ||
            !Number.isInteger(frame.type) ||
            !Buffer.isBuffer(frame.body)
        ) {
            throw new TypeError('Invalid request frame');
        }

        switch (frame.type) {

            // =====================================
            // PRODUCE
            // =====================================

            case MESSAGE_TYPES.PRODUCE: {
                // Decode the producer's message.
                const message = decodeProduceBody(frame.body);

                // Store the message and obtain its offset.
                const offset = log.append(message);

                // Encode the assigned offset.
                const body = encodeProduceOkBody(offset);

                return {
                    type: MESSAGE_TYPES.PRODUCE_OK,
                    body
                };
            }

            // =====================================
            // FETCH
            // =====================================

            case MESSAGE_TYPES.FETCH: {
                // Decode the consumer's FETCH request.
                const { offset, maxBytes } =
                    decodeFetchBody(frame.body);

                // Four bytes are required for the message count.
                if (maxBytes < 4) {
                    throw new RangeError(
                        'maxBytes must be at least 4'
                    );
                }

                // Reject offsets beyond the end of the log.
                if (offset > log.nextOffset) {
                    throw new RangeError('Offset out of range');
                }

                // Retrieve available messages.
                let records = [];

                if (offset < log.nextOffset) {
                    const remaining = log.nextOffset - offset;

                    if (
                        remaining >
                        BigInt(Number.MAX_SAFE_INTEGER)
                    ) {
                        throw new RangeError(
                            'Too many messages to fetch at once'
                        );
                    }

                    records = log.fetch(
                        offset,
                        Number(remaining)
                    );
                }

                // Select messages within the byte budget.
                const selected = [];

                // FETCH_OK begins with a 4-byte message count.
                let responseSize = 4;

                for (const record of records) {
                    // 8 bytes offset + 4 bytes body length
                    // + actual message body.
                    const recordSize =
                        12 + record.message.length;

                    // Never exceed the protocol frame limit.
                    if (
                        responseSize + recordSize >
                        MAX_FRAME_SIZE - 1
                    ) {
                        break;
                    }

                    // Respect maxBytes.
                    // The first record is allowed even if it
                    // exceeds maxBytes, provided it fits the
                    // maximum protocol frame size.
                    if (
                        responseSize + recordSize > maxBytes &&
                        selected.length > 0
                    ) {
                        break;
                    }

                    selected.push({
                        offset: record.offset,
                        body: record.message
                    });

                    responseSize += recordSize;
                }

                // Encode selected records into FETCH_OK.
                const body = encodeFetchOkBody(selected);

                return {
                    type: MESSAGE_TYPES.FETCH_OK,
                    body
                };
            }

            // =====================================
            // UNSUPPORTED REQUEST
            // =====================================

            default:
                throw new Error(
                    `Unsupported message type: ${frame.type}`
                );
        }
    };
}

module.exports = createRequestHandler;
