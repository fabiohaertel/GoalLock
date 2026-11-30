/** What the LED boards show (REQUIREMENTS §5.4). */
export type BoardMessage = 'sponsors' | 'goal' | 'foul' | 'level';

/** One panel of a board: a sponsor or a message, with its colors (CSS colors). */
export interface BoardPanel {
  readonly text: string;
  readonly background: string;
  readonly color: string;
}

/** Fictional sponsors shown on the boards (REQUIREMENTS §5.4). No real brand is shown or imitated. */
export const SPONSORS: readonly BoardPanel[] = Object.freeze([
  { text: 'GOAL LOCK', background: '#0b0e17', color: '#ffd166' },
  { text: 'CHALKLINE PAINTS', background: '#f4f6f2', color: '#1d3557' },
  { text: 'MESHWORKS NETS', background: '#1d3557', color: '#f4f6f2' },
  { text: 'GREENSIDE TURF', background: '#2a7a3b', color: '#ffffff' },
  { text: 'WHISTLE COLA', background: '#c1121f', color: '#ffffff' },
  { text: 'ORB & CO.', background: '#ff8c1a', color: '#16181c' },
]);

/** Boards scroll at this speed, in CSS pixels per second. */
export const BOARD_SCROLL_SPEED = 30;
/** How long "GOAL!" stays on the boards, in seconds. */
export const GOAL_MESSAGE_SECONDS = 1.5;
/** How long "FOUL" stays on the boards, in seconds. */
export const FOUL_MESSAGE_SECONDS = 1;
/** "GOAL!" flashes this many times per second... */
export const GOAL_FLASH_HZ = 4;
/** ...between full brightness and this. */
export const GOAL_FLASH_DIM = 0.55;

const PRIORITY: Readonly<Record<BoardMessage, number>> = { sponsors: 0, foul: 1, goal: 2, level: 3 };

/** The panels a message repeats along the boards. */
export function messagePanel(message: Exclude<BoardMessage, 'sponsors'>, level: number): BoardPanel {
  switch (message) {
    case 'goal':
      return { text: 'GOAL!', background: '#16181c', color: '#ffd166' };
    case 'foul':
      return { text: 'FOUL', background: '#16181c', color: '#ff4d5e' };
    case 'level':
      return { text: `LEVEL ${String(level)} CLEAR`, background: '#16181c', color: '#7ee787' };
  }
}

/**
 * State of the stadium's LED boards (REQUIREMENTS §5.4): sponsors scrolling
 * slowly, replaced on every board by "GOAL!", "FOUL" or "LEVEL N CLEAR" when
 * those happen. Higher-priority messages are never replaced by lower ones.
 * Purely visual and driven by elapsed time.
 */
export class AdBoards {
  private elapsed = 0;
  private current: BoardMessage = 'sponsors';
  /** Seconds the current goal or foul message has been shown. */
  private messageTime = 0;
  private clearedLevel = 0;

  tick(seconds: number): void {
    if (!(seconds > 0)) return;
    this.elapsed += seconds;
    if (this.current === 'goal' || this.current === 'foul') {
      this.messageTime += seconds;
      const duration = this.current === 'goal' ? GOAL_MESSAGE_SECONDS : FOUL_MESSAGE_SECONDS;
      if (this.messageTime >= duration) this.current = 'sponsors';
    }
  }

  /** A wall captured at least one orb. */
  goal(): void {
    this.show('goal');
  }

  /** A foul was committed. */
  foul(): void {
    this.show('foul');
  }

  /** `level` was cleared: shown until `clear()`. */
  levelCleared(level: number): void {
    this.clearedLevel = level;
    this.show('level');
  }

  /** Back to the sponsors (restart, next level). */
  clear(): void {
    this.current = 'sponsors';
    this.messageTime = 0;
  }

  get message(): BoardMessage {
    return this.current;
  }

  /** The level of the "LEVEL N CLEAR" message. */
  get level(): number {
    return this.clearedLevel;
  }

  /** How far the boards have scrolled, in CSS pixels. Grows steadily with time. */
  get scroll(): number {
    return this.elapsed * BOARD_SCROLL_SPEED;
  }

  /** Brightness of the boards in (0, 1]: "GOAL!" flashes, everything else is fully lit. */
  get brightness(): number {
    if (this.current !== 'goal') return 1;
    const phase = (this.messageTime * GOAL_FLASH_HZ) % 1;
    return phase < 0.5 ? 1 : GOAL_FLASH_DIM;
  }

  private show(message: BoardMessage): void {
    if (PRIORITY[message] < PRIORITY[this.current]) return;
    this.current = message;
    this.messageTime = 0;
  }
}
