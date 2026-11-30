import Phaser from 'phaser';
import type { Rect } from '../geometry/rect';
import type { ScreenLayout, StadiumLayout } from '../layout/screenLayout';
import { messagePanel, SPONSORS, type BoardMessage, type BoardPanel } from './adBoards';
import { apronStripes, cornerFlags } from './stadium';
import { THEME } from './theme';

/** What the boards show this frame, read from `AdBoards`. */
export interface BoardsView {
  readonly message: BoardMessage;
  readonly level: number;
  /** CSS pixels scrolled so far. */
  readonly scroll: number;
  readonly brightness: number;
}

type Side = 'top' | 'bottom' | 'left' | 'right';
const SIDES: readonly Side[] = ['top', 'bottom', 'left', 'right'];

interface Board {
  readonly tape: Phaser.GameObjects.TileSprite;
  readonly dots: Phaser.GameObjects.TileSprite;
}

interface Tape {
  readonly key: string;
  /** Length of one repeat of the tape, in texels. */
  readonly length: number;
}

/**
 * Draws the stadium around the arena (REQUIREMENTS §5.4) in canvas pixels:
 * the outer grass with the field's stripes continued, four LED boards and the
 * corner flags. Each board is a TileSprite over a tape texture (the sponsors,
 * or a message) that scrolls, with a fine dot grid on top for the LED look.
 * Tapes are painted once per layout and content, never per frame.
 *
 * Created before the world renderer, so it sits beneath it; it never overlaps
 * the arena anyway. It only reads the boards' state; it never changes it.
 */
export class StadiumRenderer {
  private readonly scene: Phaser.Scene;
  private readonly ground: Phaser.GameObjects.Graphics;
  private readonly overlay: Phaser.GameObjects.Graphics;
  private boards: Partial<Record<Side, Board>> = {};
  private stadium: StadiumLayout | null = null;
  private arenaRect: Rect = { x: 0, y: 0, width: 0, height: 0 };
  private pixelRatio = 1;
  /** Tape textures for the current layout, by content (`sponsors`, `goal`, `foul`, `level-3`). */
  private readonly tapes = new Map<string, Tape>();
  private dotsKey = '';
  private version = 0;

  constructor(scene: Phaser.Scene, layout: ScreenLayout) {
    this.scene = scene;
    this.ground = scene.add.graphics();
    this.overlay = scene.add.graphics();
    this.applyLayout(layout);
  }

  /** Whether the stadium is shown in the current layout. */
  get visible(): boolean {
    return this.stadium !== null;
  }

  applyLayout(layout: ScreenLayout): void {
    this.stadium = layout.stadium;
    this.arenaRect = layout.arenaRect;
    this.pixelRatio = layout.pixelRatio;
    this.destroyBoards();
    this.ground.clear();
    this.overlay.clear();
    if (this.stadium === null) return;

    this.version++;
    this.dotsKey = this.paintDots();
    this.drawGround(this.stadium);
    for (const side of SIDES) {
      const rect = this.stadium.boards[side];
      const vertical = side === 'left' || side === 'right';
      const length = vertical ? rect.height : rect.width;
      const thickness = vertical ? rect.width : rect.height;
      const make = (key: string) => {
        const sprite = this.scene.add
          .tileSprite(rect.x + rect.width / 2, rect.y + rect.height / 2, length, thickness, key)
          .setOrigin(0.5, 0.5);
        // Side boards run along the field: the left one reads bottom to top, the right one top to bottom.
        if (side === 'left') sprite.setRotation(-Math.PI / 2);
        if (side === 'right') sprite.setRotation(Math.PI / 2);
        // Keep the boards beneath the flags and the boards' edges, wherever they are created.
        this.scene.children.moveBelow(sprite, this.overlay);
        return sprite;
      };
      this.boards[side] = { tape: make(this.tapeFor('sponsors', 0).key), dots: make(this.dotsKey) };
    }
  }

  /** Updates the boards and the waving flags for this frame. */
  draw(view: BoardsView, time: number): void {
    const stadium = this.stadium;
    if (stadium === null) return;
    const tape = this.tapeFor(view.message, view.level);
    for (const side of SIDES) {
      const board = this.boards[side];
      if (board === undefined) continue;
      if (board.tape.texture.key !== tape.key) board.tape.setTexture(tape.key);
      board.tape.tileScaleY = board.tape.height / board.tape.texture.getSourceImage().height;
      // Messages stand still so they are easy to read; the sponsors scroll.
      const scroll = view.message === 'sponsors' ? (view.scroll * this.pixelRatio) % tape.length : 0;
      board.tape.tilePositionX = side === 'bottom' || side === 'right' ? -scroll : scroll;
      board.tape.setAlpha(view.brightness);
    }

    const o = this.overlay;
    o.clear();
    o.lineStyle(this.pixelRatio, THEME.boardEdge, 1);
    for (const side of SIDES) {
      const r = stadium.boards[side];
      o.strokeRect(r.x, r.y, r.width, r.height);
    }
    for (const flag of cornerFlags(this.arenaRect, stadium.apronWidth, time)) {
      o.fillStyle(THEME.cornerFlag, 1);
      o.fillTriangle(
        flag.flag[0]?.x ?? 0,
        flag.flag[0]?.y ?? 0,
        flag.flag[1]?.x ?? 0,
        flag.flag[1]?.y ?? 0,
        flag.flag[2]?.x ?? 0,
        flag.flag[2]?.y ?? 0,
      );
      o.fillStyle(THEME.cornerFlagPole, 1);
      o.fillCircle(flag.pole.x, flag.pole.y, flag.poleRadius);
    }
  }

  /** Outer grass with the field's stripes continued, and the dark backing of the boards. */
  private drawGround(stadium: StadiumLayout): void {
    const g = this.ground;
    for (const stripe of apronStripes(stadium.apron, this.arenaRect)) {
      g.fillStyle(stripe.shade === 'light' ? THEME.apronLight : THEME.apronDark, 1);
      g.fillRect(stripe.x, stadium.apron.y, stripe.width, stadium.apron.height);
    }
    g.fillStyle(THEME.boardBacking, 1);
    for (const side of SIDES) {
      const r = stadium.boards[side];
      g.fillRect(r.x, r.y, r.width, r.height);
    }
  }

  /** The tape for a message, painted on first use for the current layout. */
  private tapeFor(message: BoardMessage, level: number): Tape {
    const content = message === 'level' ? `level-${String(level)}` : message;
    const cached = this.tapes.get(content);
    if (cached !== undefined) return cached;
    const panels = message === 'sponsors' ? SPONSORS : [messagePanel(message, level)];
    const tape = this.paintTape(`stadium-tape-${String(this.version)}-${content}`, panels);
    this.tapes.set(content, tape);
    return tape;
  }

  /** Paints the panels side by side into a texture as tall as a board. */
  private paintTape(key: string, panels: readonly BoardPanel[]): Tape {
    const height = Math.max(1, Math.round(this.stadium?.boardThickness ?? 16));
    const fontSize = Math.round(height * 0.62);
    const font = `800 ${String(fontSize)}px ${THEME.fontFamily}`;
    const padding = height * 1.25;

    const measure = document.createElement('canvas').getContext('2d');
    if (measure !== null) measure.font = font;
    const widths = panels.map((p) => Math.ceil((measure?.measureText(p.text).width ?? p.text.length * fontSize) + 2 * padding));
    const length = Math.max(1, widths.reduce((sum, w) => sum + w, 0));

    const texture = this.scene.textures.createCanvas(key, length, height);
    if (texture === null) return { key, length };
    const ctx = texture.getContext();
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let x = 0;
    panels.forEach((panel, i) => {
      const width = widths[i] ?? 0;
      ctx.fillStyle = panel.background;
      ctx.fillRect(x, 0, width, height);
      ctx.fillStyle = panel.color;
      ctx.fillText(panel.text, x + width / 2, height / 2 + 1);
      // A thin dark seam between panels.
      ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
      ctx.fillRect(x + width - 1, 0, 1, height);
      x += width;
    });
    texture.refresh();
    return { key, length };
  }

  /** A tiny tile with dark edges: repeated over a board it forms the LED dot grid. */
  private paintDots(): string {
    const key = `stadium-led-${String(this.version)}`;
    // Three CSS pixels per LED cell: fine enough to read as LEDs, coarse enough to keep the text legible.
    const cell = Math.max(3, Math.round(3 * this.pixelRatio));
    const texture = this.scene.textures.createCanvas(key, cell, cell);
    if (texture === null) return key;
    const ctx = texture.getContext();
    ctx.clearRect(0, 0, cell, cell);
    ctx.fillStyle = `rgba(0, 0, 0, ${String(THEME.ledGridAlpha)})`;
    ctx.fillRect(cell - 1, 0, 1, cell);
    ctx.fillRect(0, cell - 1, cell, 1);
    texture.refresh();
    return key;
  }

  /** Removes the boards and their textures (on a layout change). */
  private destroyBoards(): void {
    for (const side of SIDES) {
      const board = this.boards[side];
      board?.tape.destroy();
      board?.dots.destroy();
    }
    this.boards = {};
    for (const tape of this.tapes.values()) this.scene.textures.remove(tape.key);
    this.tapes.clear();
    if (this.dotsKey !== '') this.scene.textures.remove(this.dotsKey);
    this.dotsKey = '';
  }
}
