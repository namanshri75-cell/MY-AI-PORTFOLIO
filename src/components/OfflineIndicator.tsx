import React from "react";
import { WifiOff } from "lucide-react";
import { useOnlineStatus } from "../hooks/useOnlineStatus";

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed top-20 left-1/2 -translate-x-1/2 z-[95] flex items-center gap-2 px-3 py-1.5 rounded-none bg-[#0a0a0e]/95 border border-amber-400/70 text-amber-300 font-mono text-[11px] shadow-2xl backdrop-blur-md"
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-400" />
      <span>Offline Mode — Serving Cached Portfolio Assets</span>
    </div>
  );
};
