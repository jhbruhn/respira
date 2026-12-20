import { createServer, type ServerResponse } from "node:http";
import { networkInterfaces } from "node:os";
import { randomBytes } from "node:crypto";

export function addresses() {
  return [
    ...new Set(
      Object.values(networkInterfaces())
        .flat()
        .filter(
          (i) =>
            i?.family === "IPv4" &&
            !i.internal &&
            /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(i.address),
        )
        .map((i) => i!.address),
    ),
  ];
}

function respond(res: ServerResponse, status: number, body = "") {
  res.writeHead(status, {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy":
      "default-src 'self'; img-src blob:; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
  });
  res.end(body);
}

export function receivePhoto(ip: string, page: string) {
  if (!addresses().includes(ip)) throw Error("Select a private LAN address");
  const path = "/" + randomBytes(24).toString("hex");
  let host = "",
    busy = false,
    closed = false,
    photo: Uint8Array | null = null;
  const server = createServer(
    { requestTimeout: 30000, headersTimeout: 12000, maxHeaderSize: 4096 },
    (req, res) => {
      if (closed || photo || req.url !== path || req.headers.host !== host)
        return respond(res, 404);
      if (req.method === "GET") return respond(res, 200, page);
      const size = Number(req.headers["content-length"]);
      if (
        req.method !== "POST" ||
        req.headers.origin !== "http://" + host ||
        req.headers["content-type"] !== "image/jpeg" ||
        !(size >= 4 && size <= 6000000) ||
        busy
      )
        return respond(res, 400);
      busy = true;
      const chunks: Buffer[] = [];
      req.on("data", (chunk) => chunks.push(chunk));
      req.on("close", () => {
        busy = false;
      });
      req.on("end", () => {
        if (closed) return;
        const b = Buffer.concat(chunks);
        if (
          b.length !== size ||
          b.readUInt16BE(0) !== 0xffd8 ||
          b.readUInt16BE(size - 2) !== 0xffd9
        )
          return respond(res, 415);
        photo = new Uint8Array(b);
        server.close();
        respond(res, 200, "OK");
      });
    },
  );
  server.maxConnections = 6;
  const timer = setTimeout(close, 180000);
  function close() {
    if (closed) return;
    closed = true;
    photo = null;
    clearTimeout(timer);
    server.close();
    server.closeAllConnections();
  }
  const ready = new Promise<string>((resolve, reject) => {
    server.on("error", (err) => {
      close();
      reject(err);
    });
    server.once("close", () => reject(Error("Receiver stopped")));
    server.listen(0, ip, () => {
      const address = server.address();
      if (closed || !address || typeof address === "string") {
        server.close();
        reject(Error("Receiver unavailable"));
        return;
      }
      host = ip + ":" + address.port;
      resolve("http://" + host + path);
    });
  });
  return {
    ready,
    close,
    take() {
      if (closed) throw Error("Session expired");
      const result = photo;
      if (result) close();
      return result;
    },
  };
}
