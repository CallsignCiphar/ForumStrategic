import net from "node:net";

export class ScanUnavailable extends Error {}
/** INSTREAM keeps private bytes on the internal scanner connection, with no third-party upload. */
export async function scanDocument(bytes: Buffer): Promise<"clean" | "infected"> {
  const host = process.env.CLAMD_HOST;
  if (!host) throw new ScanUnavailable("Document scanning is not configured.");
  const port = Number(process.env.CLAMD_PORT || 3310);
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host, port });
    let reply = "", settled = false;
    const finish = (error?: Error, result?: "clean" | "infected") => {
      if (settled) return;
      settled = true; socket.destroy();
      if (error) reject(error); else resolve(result!);
    };
    socket.setTimeout(30_000, () => finish(new ScanUnavailable("Document scanner timed out.")));
    socket.on("error", () => finish(new ScanUnavailable("Document scanner is unavailable.")));
    socket.on("data", data => {
      reply += data.toString("utf8");
      if (reply.length > 4096) finish(new ScanUnavailable("Invalid scanner response."));
    });
    socket.on("end", () => {
      const records = reply.split("\0").map(r => r.trim()).filter(Boolean);
      if (records.some(r => /^stream: .+ FOUND$/.test(r))) finish(undefined, "infected");
      else if (records.length === 1 && records[0] === "stream: OK") finish(undefined, "clean");
      else finish(new ScanUnavailable("The scanner could not complete its checks."));
    });
    socket.on("close", () => { if (!settled) finish(new ScanUnavailable("The scanner connection closed early.")); });
    socket.on("connect", async () => {
      const send = (chunk: Buffer) => new Promise<void>((done, fail) => socket.write(chunk, e => e ? fail(e) : done()));
      try {
        await send(Buffer.from("zINSTREAM\0"));
        for (let start = 0; start < bytes.length && !settled; start += 64 * 1024) {
          const chunk = bytes.subarray(start, start + 64 * 1024), length = Buffer.alloc(4);
          length.writeUInt32BE(chunk.length); await send(length); await send(chunk);
        }
        if (!settled) await send(Buffer.alloc(4));
      } catch { finish(new ScanUnavailable("The scanner connection was interrupted.")); }
    });
  });
}
