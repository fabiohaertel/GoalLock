import { describe, expect, it } from 'vitest';
import {
  AdBoards,
  BOARD_SCROLL_SPEED,
  FOUL_MESSAGE_SECONDS,
  GOAL_FLASH_DIM,
  GOAL_MESSAGE_SECONDS,
  messagePanel,
  SPONSORS,
} from '../../src/render/adBoards';

describe('AdBoards: the stadium LED boards (REQUIREMENTS §5.4)', () => {
  it('shows the fictional sponsors, scrolling steadily at 30 CSS pixels per second', () => {
    const boards = new AdBoards();
    expect(boards.message).toBe('sponsors');
    expect(boards.brightness).toBe(1);
    expect(BOARD_SCROLL_SPEED).toBe(30);
    boards.tick(2);
    expect(boards.scroll).toBeCloseTo(60, 9);
    expect(SPONSORS.map((s) => s.text)).toEqual([
      'GOAL LOCK',
      'CHALKLINE PAINTS',
      'MESHWORKS NETS',
      'GREENSIDE TURF',
      'WHISTLE COLA',
      'ORB & CO.',
    ]);
  });

  it('scrolls the same at any frame rate', () => {
    const coarse = new AdBoards();
    const fine = new AdBoards();
    coarse.tick(1);
    for (let i = 0; i < 100; i++) fine.tick(0.01);
    expect(fine.scroll).toBeCloseTo(coarse.scroll, 9);
  });

  it('shows "GOAL!" for 1.5 s, flashing four times per second, then the sponsors', () => {
    const boards = new AdBoards();
    boards.goal();
    expect(boards.message).toBe('goal');
    expect(boards.brightness).toBe(1);
    boards.tick(0.15); // second half of the first flash
    expect(boards.brightness).toBe(GOAL_FLASH_DIM);
    boards.tick(0.1); // first half of the second flash
    expect(boards.brightness).toBe(1);
    boards.tick(GOAL_MESSAGE_SECONDS - 0.3);
    expect(boards.message).toBe('goal');
    boards.tick(0.1);
    expect(boards.message).toBe('sponsors');
    expect(boards.brightness).toBe(1);
    expect(GOAL_MESSAGE_SECONDS).toBe(1.5);
  });

  it('shows "FOUL" for 1 s', () => {
    const boards = new AdBoards();
    boards.foul();
    expect(boards.message).toBe('foul');
    expect(boards.brightness).toBe(1);
    boards.tick(FOUL_MESSAGE_SECONDS - 0.01);
    expect(boards.message).toBe('foul');
    boards.tick(0.02);
    expect(boards.message).toBe('sponsors');
    expect(FOUL_MESSAGE_SECONDS).toBe(1);
  });

  it('shows "LEVEL N CLEAR" until cleared, however long it takes', () => {
    const boards = new AdBoards();
    boards.levelCleared(3);
    boards.tick(60);
    expect(boards.message).toBe('level');
    expect(boards.level).toBe(3);
    expect(messagePanel('level', boards.level).text).toBe('LEVEL 3 CLEAR');
    boards.clear();
    expect(boards.message).toBe('sponsors');
  });

  it('never replaces a message with one of lower priority (level > goal > foul)', () => {
    const boards = new AdBoards();
    boards.goal();
    boards.foul();
    expect(boards.message).toBe('goal');
    boards.levelCleared(2);
    boards.goal();
    boards.foul();
    expect(boards.message).toBe('level');

    const foulFirst = new AdBoards();
    foulFirst.foul();
    foulFirst.goal();
    expect(foulFirst.message).toBe('goal');
  });

  it('restarts a message when it happens again', () => {
    const boards = new AdBoards();
    boards.goal();
    boards.tick(1.4);
    boards.goal();
    boards.tick(1.4);
    expect(boards.message).toBe('goal');
  });

  it('accepts a lower-priority message once the higher one has ended', () => {
    const boards = new AdBoards();
    boards.goal();
    boards.tick(GOAL_MESSAGE_SECONDS);
    boards.foul();
    expect(boards.message).toBe('foul');
  });

  it('ignores zero or negative time', () => {
    const boards = new AdBoards();
    boards.foul();
    boards.tick(0);
    boards.tick(-5);
    expect(boards.message).toBe('foul');
    expect(boards.scroll).toBe(0);
  });

  it('labels the messages in English with distinct colors', () => {
    expect(messagePanel('goal', 1).text).toBe('GOAL!');
    expect(messagePanel('foul', 1).text).toBe('FOUL');
    const colors = new Set([messagePanel('goal', 1), messagePanel('foul', 1), messagePanel('level', 1)].map((p) => p.color));
    expect(colors.size).toBe(3);
  });
});
