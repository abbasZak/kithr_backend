// Thrown by services when a request can't be fulfilled for an expected reason.
// The error handler in server.js turns it into a response with this status.
export class HttpError extends Error {
    constructor(statusCode, message) {
        super(message);
        this.name = 'HttpError';
        this.statusCode = statusCode;
    }
}
