// Lightweight in-memory Server-Sent Events (SSE) hub for instant Vendor & Customer push notifications

const clientsByUser = new Map(); // userId (string) -> Set<express.Response>

export const registerSseClient = (userId, res) => {
  const key = String(userId);
  if (!clientsByUser.has(key)) {
    clientsByUser.set(key, new Set());
  }
  const set = clientsByUser.get(key);
  set.add(res);

  // Keep mobile / WebView SSE connections alive cleanly
  const heartbeat = setInterval(() => {
    try {
      res.write(': keepalive\n\n');
    } catch {
      clearInterval(heartbeat);
    }
  }, 20000);

  res.on('close', () => {
    clearInterval(heartbeat);
    const group = clientsByUser.get(key);
    if (group) {
      group.delete(res);
      if (group.size === 0) {
        clientsByUser.delete(key);
      }
    }
  });
};

export const pushOrderEventToUser = (userId, eventName, data) => {
  if (!userId) return;
  const key = String(userId);
  const group = clientsByUser.get(key);
  if (!group || group.size === 0) return;

  const payload = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of group) {
    try {
      res.write(payload);
    } catch {
      // Closed stream cleanup handled on 'close'
    }
  }
};
