"use client";

import { useEffect } from "react";

export function Toast({
  message,
  onDismiss,
}: {
  message: string;
  onDismiss: () => void;
}) {
  useEffect(() => {
    const timer = window.setTimeout(onDismiss, 6000);
    return () => window.clearTimeout(timer);
  }, [message, onDismiss]);

  return (
    <div
      role="status"
      className="fixed bottom-6 left-1/2 z-[1200] flex h-10 -translate-x-1/2 items-center gap-2.5 rounded-lg border border-[#3A4754] bg-[#2C3742] pr-2 pl-3 text-[12.5px] text-[#E4E9ED] shadow-[0_4px_12px_rgba(0,0,0,0.35)]"
    >
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#8BAE79"
        strokeWidth="2.4"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <path d="m5 12 5 5L20 7" />
      </svg>
      <span>{message}</span>
      <button
        type="button"
        onClick={onDismiss}
        className="h-[26px] cursor-pointer rounded px-2 font-medium text-[#A9C79A] hover:bg-[#3A4754]"
      >
        Dismiss
      </button>
    </div>
  );
}
