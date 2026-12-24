"use client";

import { useEffect, useState } from "react";
import Modal from "./Modal";
import PinPad, { PinDots } from "./PinPad";

const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 30_000;

export default function AdminPinPrompt({
  adminPin,
  onSuccess,
  onCancel,
}: {
  adminPin: string;
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    if (!locked) return;
    const t = setTimeout(() => {
      setLocked(false);
      setAttempts(0);
      setError(null);
    }, LOCKOUT_MS);
    return () => clearTimeout(t);
  }, [locked]);

  // Close the prompt if it is left open on the public kiosk.
  useEffect(() => {
    const t = setTimeout(onCancel, 45_000);
    return () => clearTimeout(t);
  }, [onCancel, pin]);

  const onChange = (next: string) => {
    setPin(next);
    if (next.length === 0) return;
    setError(null);
    if (next.length < 4) return;
    if (next === adminPin) {
      onSuccess();
      return;
    }
    const n = attempts + 1;
    setAttempts(n);
    setPin("");
    if (n >= MAX_ATTEMPTS) {
      setLocked(true);
      setError("Too many attempts. Please wait 30 seconds.");
    } else {
      setError("Incorrect Admin PIN.");
    }
  };

  return (
    <Modal title="Admin Access" onClose={onCancel}>
      <div className="mx-auto max-w-sm select-none">
        <p className="mb-5 text-center text-lg text-ink-600">Enter the 4-digit Admin PIN.</p>
        <PinDots value={pin} tone={error ? "error" : "default"} />
        <p className="mt-4 min-h-7 text-center text-lg font-semibold text-red-700" aria-live="assertive">
          {error}
        </p>
        <div className="mt-4">
          <PinPad value={pin} onChange={onChange} size="md" disabled={locked} />
        </div>
      </div>
    </Modal>
  );
}
