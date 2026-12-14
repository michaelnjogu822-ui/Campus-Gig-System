module.exports = async function handler(req, res) {
    const apiUrl = process.env.API_URL;
    if (!apiUrl) {
        res.statusCode = 503;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({
            error: "Campus Gig API is not configured. Set the API_URL Vercel environment variable."
        }));
        return;
    }

    const pathname = req.url || "/";
    const target = apiUrl.replace(/\/$/, "") + pathname;

    const headers = {};
    ["content-type", "accept", "cookie", "user-agent"].forEach(function (name) {
        if (req.headers[name]) {
            headers[name] = req.headers[name];
        }
    });

    let body = undefined;
    if (req.method !== "GET" && req.method !== "HEAD") {
        if (typeof req.body === "string") {
            body = req.body;
        } else if (req.body && typeof req.body === "object") {
            body = JSON.stringify(req.body);
        } else {
            const chunks = [];
            for await (const chunk of req) {
                chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
            }
            if (chunks.length > 0) {
                body = Buffer.concat(chunks);
            }
        }
    }

    try {
        const response = await fetch(target, {
            method: req.method,
            headers: headers,
            body: body
        });
        res.statusCode = response.status;
        response.headers.forEach(function (value, name) {
            if (
                name !== "transfer-encoding"
                && name !== "content-encoding"
                && name !== "content-length"
            ) {
                res.setHeader(name, value);
            }
        });
        res.end(await response.arrayBuffer().then(function (buffer) {
            return Buffer.from(buffer);
        }));
    } catch (error) {
        res.statusCode = 502;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ error: "Campus Gig API could not be reached." }));
    }
};
