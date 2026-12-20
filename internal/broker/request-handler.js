
'use strict';

const {
    MESSAGE_TYPES,
    decodeProduceBody,
    encodeProduceOkBody
} = require('../protocol/messages');

function createRequestHandler({ log }) {
    if (!log || typeof log.append !== 'function') {
        throw new TypeError('A valid log instance is required');
    }

    return function handleRequest(frame) {
        if (!frame || !Number.isInteger(frame.type) ||
            !Buffer.isBuffer(frame.body)) {
            throw new TypeError('Invalid request frame');
        }

        switch (frame.type) {
            case MESSAGE_TYPES.PRODUCE: {
                // 1. Decode the producer's message.
                const message = decodeProduceBody(frame.body);

                // 2. Store it and obtain its assigned offset.
                const offset = log.append(message);

                // 3. Encode the offset into the response body.
                const body = encodeProduceOkBody(offset);

                // 4. Return a response frame.
                return {
                    type: MESSAGE_TYPES.PRODUCE_OK,
                    body
                };
            }

            default:
                throw new Error(
                    `Unsupported message type: ${frame.type}`
                );
        }
    };
}

module.exports = createRequestHandler;
