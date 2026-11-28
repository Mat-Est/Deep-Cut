/**
 * Questions sent to the chat from outside it (right-click "More like this").
 * Kept until the chat is ready to send them (AI connected, not busy).
 */
type Listener = () => void;
let pending: string | null = null;
const listeners = new Set<Listener>();

export const chatRequests = {
  push(question: string) {
    pending = question;
    listeners.forEach((l) => l());
  },
  /** Returns the pending question once, then forgets it. */
  take(): string | null {
    const question = pending;
    pending = null;
    return question;
  },
  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
