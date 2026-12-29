/**
 * Explicit discriminated-union UI state machines for Startline's 4 core interactive flows:
 * 10. Passwordless OTP Login Flow (authOtpReducer)
 * 11. 3-Step Event Checkout Flow (checkoutReducer)
 * 12. Runner Hub Lookup, Unlock & BIB Transfer Flow (runnerHubReducer)
 * 13. Offline BIB Expo Check-In & Sync PWA (expoReducer)
 *
 * Designed for React useReducer so impossible UI states cannot compile or render.
 */

// ============================================================================
// 10. Passwordless OTP Login Flow
// ============================================================================

export type AuthRole = "runner" | "organizer";

export type AuthOtpState =
  | {
      phase: "entering_email";
      role: AuthRole;
      email: string;
      name: string;
      error: string | null;
    }
  | {
      phase: "requesting_otp";
      role: AuthRole;
      email: string;
      name: string;
    }
  | {
      phase: "entering_otp";
      role: AuthRole;
      email: string;
      name: string;
      code: string;
      devCode: string | null;
      error: string | null;
    }
  | {
      phase: "verifying_otp";
      role: AuthRole;
      email: string;
      name: string;
      code: string;
      devCode: string | null;
    }
  | {
      phase: "authenticated";
      role: AuthRole;
      email: string;
    };

export type AuthOtpEvent =
  | { type: "SET_ROLE"; role: AuthRole }
  | { type: "SET_EMAIL"; email: string }
  | { type: "SET_NAME"; name: string }
  | { type: "SUBMIT_EMAIL" }
  | { type: "OTP_SENT"; devCode: string | null }
  | { type: "REQUEST_FAILED"; error: string }
  | { type: "SET_CODE"; code: string }
  | { type: "SUBMIT_OTP" }
  | { type: "VERIFY_SUCCEEDED" }
  | { type: "VERIFY_FAILED"; error: string }
  | { type: "CHANGE_EMAIL" };

export const initialAuthOtpState: AuthOtpState = {
  phase: "entering_email",
  role: "runner",
  email: "",
  name: "",
  error: null,
};

export function authOtpReducer(state: AuthOtpState, event: AuthOtpEvent): AuthOtpState {
  switch (event.type) {
    case "SET_ROLE":
      if (state.phase === "requesting_otp" || state.phase === "verifying_otp") return state;
      return { ...state, role: event.role };

    case "SET_EMAIL":
      if (state.phase !== "entering_email") return state;
      return { ...state, email: event.email, error: null };

    case "SET_NAME":
      if (state.phase !== "entering_email") return state;
      return { ...state, name: event.name };

    case "SUBMIT_EMAIL":
      if (state.phase !== "entering_email") return state;
      return {
        phase: "requesting_otp",
        role: state.role,
        email: state.email,
        name: state.name,
      };

    case "OTP_SENT":
      if (state.phase !== "requesting_otp") return state;
      return {
        phase: "entering_otp",
        role: state.role,
        email: state.email,
        name: state.name,
        code: "",
        devCode: event.devCode,
        error: null,
      };

    case "REQUEST_FAILED":
      if (state.phase !== "requesting_otp") return state;
      return {
        phase: "entering_email",
        role: state.role,
        email: state.email,
        name: state.name,
        error: event.error,
      };

    case "SET_CODE":
      if (state.phase !== "entering_otp") return state;
      return { ...state, code: event.code.replace(/\D/g, "").slice(0, 6), error: null };

    case "SUBMIT_OTP":
      if (state.phase !== "entering_otp") return state;
      return {
        phase: "verifying_otp",
        role: state.role,
        email: state.email,
        name: state.name,
        code: state.code,
        devCode: state.devCode,
      };

    case "VERIFY_SUCCEEDED":
      if (state.phase !== "verifying_otp") return state;
      return {
        phase: "authenticated",
        role: state.role,
        email: state.email,
      };

    case "VERIFY_FAILED":
      if (state.phase !== "verifying_otp") return state;
      return {
        phase: "entering_otp",
        role: state.role,
        email: state.email,
        name: state.name,
        code: state.code,
        devCode: state.devCode,
        error: event.error,
      };

    case "CHANGE_EMAIL":
      if (state.phase !== "entering_otp") return state;
      return {
        phase: "entering_email",
        role: state.role,
        email: state.email,
        name: state.name,
        error: null,
      };
  }
}

// ============================================================================
// 11. 3-Step Event Checkout Flow
// ============================================================================

export interface CheckoutConfirmation {
  orderNumber: string;
  registrationCode: string;
  mode: string;
  totalPaise: number;
}

export type CheckoutFlowState =
  | { phase: "selecting_category"; error: string | null }
  | { phase: "entering_details"; error: string | null }
  | { phase: "submitting_hold" }
  | { phase: "confirmed"; confirmation: CheckoutConfirmation };

export type CheckoutFlowEvent =
  | { type: "PROCEED_TO_DETAILS" }
  | { type: "BACK_TO_CATEGORY" }
  | { type: "SUBMIT_HOLD" }
  | { type: "HOLD_CONFIRMED"; confirmation: CheckoutConfirmation }
  | { type: "HOLD_FAILED"; error: string };

export const initialCheckoutFlowState: CheckoutFlowState = {
  phase: "selecting_category",
  error: null,
};

export function checkoutFlowReducer(
  state: CheckoutFlowState,
  event: CheckoutFlowEvent
): CheckoutFlowState {
  switch (event.type) {
    case "PROCEED_TO_DETAILS":
      if (state.phase !== "selecting_category") return state;
      return { phase: "entering_details", error: null };

    case "BACK_TO_CATEGORY":
      if (state.phase !== "entering_details") return state;
      return { phase: "selecting_category", error: null };

    case "SUBMIT_HOLD":
      if (state.phase !== "entering_details") return state;
      return { phase: "submitting_hold" };

    case "HOLD_CONFIRMED":
      if (state.phase !== "submitting_hold") return state;
      return { phase: "confirmed", confirmation: event.confirmation };

    case "HOLD_FAILED":
      if (state.phase !== "submitting_hold") return state;
      return { phase: "entering_details", error: event.error };
  }
}

export function checkoutStepNumber(state: CheckoutFlowState): 1 | 2 | 3 {
  if (state.phase === "selecting_category") return 1;
  if (state.phase === "confirmed") return 3;
  return 2;
}

// ============================================================================
// 12. Runner Hub Lookup, Unlock & BIB Transfer Flow
// ============================================================================

export interface RunnerLookupResult {
  registrationCode: string;
  eventTitle: string;
  maskedEmail: string;
}

export type RunnerHubState =
  | { phase: "idle"; error: string | null }
  | { phase: "searching" }
  | { phase: "locked_preview"; result: RunnerLookupResult }
  | { phase: "unlocked"; result: RunnerLookupResult; transferError: string | null }
  | { phase: "transferring"; result: RunnerLookupResult }
  | {
      phase: "transferred";
      result: RunnerLookupResult;
      newRegistrationCode: string;
      message: string;
    };

export type RunnerHubEvent =
  | { type: "START_SEARCH" }
  | { type: "SEARCH_FOUND"; result: RunnerLookupResult }
  | { type: "SEARCH_FAILED"; error: string }
  | { type: "UNLOCK_PASS" }
  | { type: "START_TRANSFER" }
  | { type: "TRANSFER_SUCCEEDED"; newRegistrationCode: string; message: string }
  | { type: "TRANSFER_FAILED"; error: string };

export const initialRunnerHubState: RunnerHubState = {
  phase: "idle",
  error: null,
};

export function runnerHubReducer(state: RunnerHubState, event: RunnerHubEvent): RunnerHubState {
  switch (event.type) {
    case "START_SEARCH":
      return { phase: "searching" };

    case "SEARCH_FOUND":
      if (state.phase !== "searching") return state;
      return { phase: "locked_preview", result: event.result };

    case "SEARCH_FAILED":
      if (state.phase !== "searching") return state;
      return { phase: "idle", error: event.error };

    case "UNLOCK_PASS":
      if (state.phase !== "locked_preview") return state;
      return { phase: "unlocked", result: state.result, transferError: null };

    case "START_TRANSFER":
      if (state.phase !== "unlocked") return state;
      return { phase: "transferring", result: state.result };

    case "TRANSFER_SUCCEEDED":
      if (state.phase !== "transferring") return state;
      return {
        phase: "transferred",
        result: { ...state.result, registrationCode: event.newRegistrationCode },
        newRegistrationCode: event.newRegistrationCode,
        message: event.message,
      };

    case "TRANSFER_FAILED":
      if (state.phase !== "transferring") return state;
      return { phase: "unlocked", result: state.result, transferError: event.error };
  }
}

// ============================================================================
// 13. Offline BIB Expo Check-In & Sync PWA
// ============================================================================

export type ExpoConnectivity = "online" | "offline";
export type ExpoScannerPhase = "manual" | "camera_starting" | "camera_active" | "camera_error";
export type ExpoSyncPhase = "idle" | "queued" | "syncing" | "synced" | "sync_error";

export interface ExpoMachineState {
  connectivity: ExpoConnectivity;
  scanner: ExpoScannerPhase;
  sync: ExpoSyncPhase;
  banner: { tone: "ok" | "warn"; text: string } | null;
}

export type ExpoMachineEvent =
  | { type: "SET_CONNECTIVITY"; connectivity: ExpoConnectivity; queueLength: number }
  | { type: "CAMERA_START" }
  | { type: "CAMERA_READY"; message: string }
  | { type: "CAMERA_STOP"; message?: string }
  | { type: "CAMERA_FAILED"; message: string }
  | { type: "CHECKIN_RECORDED"; tone: "ok" | "warn"; message: string; queued: boolean }
  | { type: "SYNC_START" }
  | { type: "SYNC_SUCCEEDED"; message: string }
  | { type: "SYNC_FAILED"; message: string };

export const initialExpoMachineState: ExpoMachineState = {
  connectivity: "online",
  scanner: "manual",
  sync: "idle",
  banner: null,
};

export function expoMachineReducer(
  state: ExpoMachineState,
  event: ExpoMachineEvent
): ExpoMachineState {
  switch (event.type) {
    case "SET_CONNECTIVITY":
      return {
        ...state,
        connectivity: event.connectivity,
        sync:
          event.queueLength > 0 && state.sync !== "syncing"
            ? "queued"
            : state.sync,
      };

    case "CAMERA_START":
      return { ...state, scanner: "camera_starting" };

    case "CAMERA_READY":
      return {
        ...state,
        scanner: "camera_active",
        banner: { tone: "ok", text: event.message },
      };

    case "CAMERA_STOP":
      return {
        ...state,
        scanner: "manual",
        banner: event.message ? { tone: "ok", text: event.message } : state.banner,
      };

    case "CAMERA_FAILED":
      return {
        ...state,
        scanner: "camera_error",
        banner: { tone: "warn", text: event.message },
      };

    case "CHECKIN_RECORDED":
      return {
        ...state,
        sync: event.queued ? "queued" : state.sync,
        banner: { tone: event.tone, text: event.message },
      };

    case "SYNC_START":
      return { ...state, sync: "syncing" };

    case "SYNC_SUCCEEDED":
      return {
        ...state,
        sync: "synced",
        banner: { tone: "ok", text: event.message },
      };

    case "SYNC_FAILED":
      return {
        ...state,
        sync: "sync_error",
        banner: { tone: "warn", text: event.message },
      };
  }
}

// ============================================================================
// 14. Reusable Async Action & DPDPA Two-Step Erasure Machines
// ============================================================================

export type AsyncActionState<TData = string> =
  | { phase: "idle" }
  | { phase: "submitting"; pendingKey?: string }
  | { phase: "succeeded"; data: TData }
  | { phase: "failed"; error: string };

export type AsyncActionEvent<TData = string> =
  | { type: "SUBMIT"; pendingKey?: string }
  | { type: "SUCCEED"; data: TData }
  | { type: "FAIL"; error: string }
  | { type: "RESET" };

export function initialAsyncActionState<TData = string>(): AsyncActionState<TData> {
  return { phase: "idle" };
}

export function asyncActionReducer<TData = string>(
  state: AsyncActionState<TData>,
  event: AsyncActionEvent<TData>
): AsyncActionState<TData> {
  switch (event.type) {
    case "SUBMIT":
      if (state.phase === "submitting") return state;
      return { phase: "submitting", pendingKey: event.pendingKey };
    case "SUCCEED":
      if (state.phase !== "submitting") return state;
      return { phase: "succeeded", data: event.data };
    case "FAIL":
      if (state.phase !== "submitting") return state;
      return { phase: "failed", error: event.error };
    case "RESET":
      return { phase: "idle" };
  }
}

export type ErasureFlowState =
  | { phase: "idle" }
  | { phase: "confirming" }
  | { phase: "submitting" }
  | { phase: "succeeded"; message: string }
  | { phase: "failed"; error: string };

export type ErasureFlowEvent =
  | { type: "REQUEST_CONFIRM" }
  | { type: "CANCEL" }
  | { type: "CONFIRM_ERASE" }
  | { type: "ERASE_SUCCEEDED"; message: string }
  | { type: "ERASE_FAILED"; error: string };

export const initialErasureFlowState: ErasureFlowState = { phase: "idle" };

export function erasureFlowReducer(
  state: ErasureFlowState,
  event: ErasureFlowEvent
): ErasureFlowState {
  switch (event.type) {
    case "REQUEST_CONFIRM":
      if (state.phase !== "idle" && state.phase !== "failed") return state;
      return { phase: "confirming" };
    case "CANCEL":
      if (state.phase !== "confirming") return state;
      return { phase: "idle" };
    case "CONFIRM_ERASE":
      if (state.phase !== "confirming") return state;
      return { phase: "submitting" };
    case "ERASE_SUCCEEDED":
      if (state.phase !== "submitting") return state;
      return { phase: "succeeded", message: event.message };
    case "ERASE_FAILED":
      if (state.phase !== "submitting") return state;
      return { phase: "failed", error: event.error };
  }
}
