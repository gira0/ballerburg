// The lobby of a waiting network room (P8.6ai): who is here, with which realm and team, and the player's own choice. The
// match starts when every seat is taken and everybody is ready.
import { CAMPAIGNS } from '../campaign/missions.js';
import { defaultChoice, encodeChoice, noFoes, parseChoice, type LanChoice } from '../net/choice.js';
import type { LobbyChoice } from '../net/protocol.js';

export interface LobbyRoom {
  readonly seat: number;
  /** One entry per seat, null for a free one. */
  readonly players: readonly (Partial<LobbyChoice> | null)[];
  readonly computers: number;
}

export interface Lobby {
  /** Shows the room, or with undefined nothing. */
  show(room: LobbyRoom | undefined): void;
}

/** What a seat plays with now. */
export const choiceOf = (player: Partial<LobbyChoice> | null | undefined, seat: number): LanChoice =>
  parseChoice(player?.choice) ?? defaultChoice(seat);

/** Why the player cannot be ready, or undefined. */
export function notReady({ players, computers }: LobbyRoom): string | undefined {
  if (players.includes(null)) return undefined; // somebody still to come can take another team
  return noFoes(players.map(choiceOf), computers) ? 'All players are in one team: somebody has to change.' : undefined;
}

/** `colours` and `names` are those of the castles on the page's map; `choose` tells the relay. */
export function mountLobby(
  panel: HTMLElement, colours: readonly string[], names: readonly string[], choose: (choice: string, ready: boolean) => void,
  myName: () => string | undefined = () => undefined,
): Lobby {
  const title = document.createElement('h2');
  title.textContent = 'Lobby';
  const list = document.createElement('ol');
  list.id = 'roster';
  const own = document.createElement('div');
  const select = (id: string, label: string, options: readonly string[]): HTMLSelectElement => {
    const box = document.createElement('select');
    box.id = id;
    options.forEach((text, i) => box.add(new Option(text, String(i))));
    const line = document.createElement('label');
    line.append(`${label} `, box);
    own.append(line, ' ');
    return box;
  };
  const realm = select('realm', 'Your realm', CAMPAIGNS), team = select('team', 'your team', ['1', '2', '3', '4']);
  const ready = document.createElement('button');
  ready.id = 'ready';
  ready.type = 'button';
  own.append(ready);
  const note = document.createElement('div');
  note.id = 'lobbyNote';
  panel.append(title, list, own, note);
  panel.hidden = true;
  let isReady = false;
  const tell = (): void => {
    const name = myName();
    choose(encodeChoice({ realm: Number(realm.value), team: Number(team.value), ...(name !== undefined && { name }) }), isReady);
  };
  for (const box of [realm, team]) {
    box.addEventListener('change', () => {
      isReady = false; // a new choice has to be confirmed
      tell();
    });
  }
  ready.addEventListener('click', () => {
    isReady = !isReady;
    tell();
  });

  return {
    show(room) {
      panel.hidden = room === undefined;
      if (!room) return;
      const me = room.players[room.seat];
      isReady = me?.ready ?? false;
      const mine = choiceOf(me, room.seat);
      realm.value = String(mine.realm);
      team.value = String(mine.team);
      list.replaceChildren(...room.players.map((p, seat) => {
        const line = document.createElement('li');
        line.style.color = colours[seat]!;
        const { realm: r, team: t, name } = choiceOf(p, seat);
        line.textContent = p === null ? `${names[seat]}: free`
          : `${names[seat]}${name === undefined ? '' : ` ${name}`}${seat === room.seat ? ' (you)' : ''}: ${CAMPAIGNS[r]}, team ${t + 1}${p.ready ? ', ready' : ''}`;
        return line;
      }), ...Array.from({ length: room.computers }, (_, i) => {
        const line = document.createElement('li');
        line.textContent = `${names[room.players.length + i]}: computer, on its own`;
        return line;
      }));
      const why = notReady(room);
      ready.textContent = isReady ? 'Not ready after all' : 'Ready';
      ready.disabled = !isReady && why !== undefined;
      note.textContent = why ?? (room.players.includes(null) ? 'Waiting for more players.' : 'The match starts when everybody is ready.');
    },
  };
}
