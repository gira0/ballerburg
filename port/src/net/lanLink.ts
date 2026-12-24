// The page's connection to the relay in a network match (P8.6ac): connects again when it breaks, for as long as the
// relay keeps the seat. It knows nothing of the match; web/lan.html decides what to say after each new connection.

import { HOLD_MS, QUIET_MS } from './protocol.js';

export interface LinkHandlers {
  /** Connected. `again` is false the first time only. */
  open(again: boolean): void;
  message(data: string): void;
  /** The connection broke; a new one is being tried. */
  lost(): void;
  /** The connection is over for good. */
  ended(): void;
  /** Whether a broken connection is worth trying again. */
  wanted(): boolean;
}

const RETRY_MS = 1000;

export class LanLink {
  private socket: WebSocket | undefined;
  private opened = false;
  private finished = false;
  private brokenAt: number | undefined;
  private heardAt = 0;

  constructor(private readonly url: string, private readonly on: LinkHandlers, private readonly holdMs = HOLD_MS) {
    this.connect();
  }

  get online(): boolean {
    return this.socket?.readyState === WebSocket.OPEN;
  }

  send(data: string): void {
    if (this.online) this.socket!.send(data);
  }

  /** Call now and then: a dead network does not close a socket, but a living relay is never quiet for long. */
  check(): void {
    if (this.online && performance.now() - this.heardAt > QUIET_MS) this.broken(this.socket!);
  }

  /** Ends the connection for good. */
  close(): void {
    if (this.finished) return;
    this.finished = true;
    this.socket?.close();
    this.on.ended();
  }

  private connect(): void {
    if (this.finished) return;
    const socket = new WebSocket(this.url);
    this.socket = socket;
    this.heardAt = performance.now();
    socket.onopen = () => {
      if (socket !== this.socket) return;
      const again = this.opened;
      this.opened = true;
      this.brokenAt = undefined;
      this.heardAt = performance.now();
      this.on.open(again);
    };
    socket.onmessage = (event) => {
      if (socket !== this.socket) return;
      this.heardAt = performance.now();
      this.on.message(String(event.data));
    };
    socket.onclose = () => this.broken(socket);
  }

  private broken(socket: WebSocket): void {
    if (this.finished || socket !== this.socket) return;
    this.socket = undefined;
    socket.close();
    this.brokenAt ??= performance.now();
    if (!this.on.wanted() || performance.now() - this.brokenAt > this.holdMs) return this.close();
    this.on.lost();
    setTimeout(() => this.connect(), RETRY_MS);
  }
}
