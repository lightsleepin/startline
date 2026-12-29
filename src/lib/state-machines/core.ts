/**
 * Zero-dependency typed finite state machine core for Startline.
 * Shared safely across Cloudflare Workers API routes and React client components
 * with zero runtime bloat (NBR wire-byte budget friendly).
 */

export class InvalidStateTransitionError<State extends string = string> extends Error {
  readonly machine: string;
  readonly from: State;
  readonly to: State;
  readonly allowed: readonly State[];

  constructor(machine: string, from: State, to: State, allowed: readonly State[]) {
    const allowedText = allowed.length > 0 ? allowed.join(", ") : "none (terminal state)";
    super(
      `Invalid ${machine} transition: "${from}" -> "${to}". Allowed next states: ${allowedText}.`
    );
    this.name = "InvalidStateTransitionError";
    this.machine = machine;
    this.from = from;
    this.to = to;
    this.allowed = allowed;
  }
}

export interface StateMachineConfig<State extends string> {
  readonly name: string;
  readonly initial: State;
  readonly transitions: Record<State, readonly State[]>;
}

export interface StateMachine<State extends string> {
  readonly name: string;
  readonly initial: State;
  readonly transitions: Readonly<Record<State, readonly State[]>>;
  readonly states: readonly State[];
  canTransition(from: State, to: State): boolean;
  assertTransition(from: State, to: State): State;
  nextStates(from: State): readonly State[];
  isTerminal(state: State): boolean;
}

export function createStateMachine<State extends string>(
  config: StateMachineConfig<State>
): StateMachine<State> {
  const states = Object.keys(config.transitions) as State[];

  return {
    name: config.name,
    initial: config.initial,
    transitions: config.transitions,
    states,

    canTransition(from: State, to: State): boolean {
      const allowed = config.transitions[from];
      return Array.isArray(allowed) && allowed.includes(to);
    },

    assertTransition(from: State, to: State): State {
      const allowed = config.transitions[from] ?? [];
      if (!allowed.includes(to)) {
        throw new InvalidStateTransitionError(config.name, from, to, allowed);
      }
      return to;
    },

    nextStates(from: State): readonly State[] {
      return config.transitions[from] ?? [];
    },

    isTerminal(state: State): boolean {
      return (config.transitions[state] ?? []).length === 0;
    },
  };
}
