export type Family = 'fire' | 'water' | 'earth' | 'wind' | 'dragon';
export type EffectType = 'instant' | 'permanent' | 'active';
export type Phase = 'hunting' | 'action' | 'resolution' | 'finished';
export type PlayerColor = 'purple' | 'green' | 'black' | 'gray';
export type GameStatus = 'waiting' | 'in-progress' | 'finished';


export type DescToken = string | { sprite: string };

export interface CardEffect {
    type: EffectType;
    description: DescToken[];
    descriptionKo?: DescToken[];
}

export interface Card {
    id: number;
    name: string;
    nameKo?: string;
    family: Family;
    cost: number;
    effects: CardEffect[];
    imagePath: string;
    ruleNote?: CardRuleNote;
}

export interface StoneCount {
    red: number;    // stone-1, worth 1
    blue: number;   // stone-3, worth 3
    purple: number; // stone-6, worth 6
}

export function totalStoneCount(s: StoneCount) {
    return s.red + s.blue + s.purple;
}

export function totalStoneValue(s: StoneCount) {
    return s.red + s.blue * 3 + s.purple * 6;
}

export interface Player {
    id: string;
    username: string;
    avatarId?: string;
    color: PlayerColor;
    score: number;
    stones: StoneCount;
    /** Cards the player has summoned to their area */
    summonedCards: Card[];
    /** Cards in the player's discard pile */
    discardedCards: Card[];
    hand: Card[];               // actual cards for self; empty [] for opponents
    handCount: number;          // total hand size (use this for opponents)
    blockedSummonCardIds?: number[];
    /** Card IDs whose active effect has already been triggered this resolution phase */
    activeEffectsUsed: number[];
    /** Per-stone-type bonus to base value (from permanent effects like Water Giant) */
    stoneValueBonus: StoneCount;
    /** Stone type remappings from permanent effects (e.g. Hae-tae swaps blue ↔ purple) */
    stoneOverrides: Array<{ from: string; countsAs: string }>;
    /** Flat cost reduction applied to all cards (e.g. Pegasus) */
    costReductionAll: number;
    /** Per-family cost reduction (e.g. Hippogriff for wind) */
    costReductionByFamily: Partial<Record<Family, number>>;
    isFirstPlayer: boolean;
    isCurrentTurn: boolean;
    isReady: boolean;   // true when player has clicked "Ready" in the lobby
}

export interface FamilyZone {
    family: Family;
    cards: Card[];
}

export interface InteractionPayload {
	interactionId?: string;
	canCancel?: boolean;
    type: 'target' | 'card' | 'cards' | 'choice' | 'discardThenSummon' | 'stoneOverflow' | 'genieActivation';
    forUserId: string;
    cardId: number;
    context: Record<string, unknown>;
}

export interface GameState {
    timer?: ValeTimer;
    round: number | null;
    phase: Phase | '';
    activePlayerId: string | null;
    /** Index into players[] for the first-player token holder this round */
    firstPlayerIndex: number;
    /** Ordered userId list for the snake-draft hunt; huntPicksDone tracks progress */
    huntPickOrder: string[];
    huntPicksDone: number;
    players: Player[];
    boardZones: FamilyZone[];
    /** cardId → userId of who claimed the card (board markers placed during hunting) */
    boardMarkers: Record<number, string>;
    drawPileCount: number;
    discardPileCount: number;
    /** Non-null when a card effect is waiting for player input */
    pendingInteraction: InteractionPayload | null;
}
import type { CardRuleNote } from '../data/ruleNotes';
import type { GameTimerTiming } from '../../../components/GameTimer';

export type ValeTimer = GameTimerTiming & { userId: string; opponent: boolean };

