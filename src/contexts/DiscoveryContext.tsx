import { useMemo, useState, type PropsWithChildren } from "react";
import { DiscoveryContext, type DiscoveryContextValue } from "./discovery-context";

export function DiscoveryProvider({ children }: PropsWithChildren) {
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [joinedRoomIds, setJoinedRoomIds] = useState<string[]>([]);

  const value = useMemo<DiscoveryContextValue>(() => ({
    savedIds,
    joinedRoomIds,
    toggleSaved: (id) => setSavedIds((current) => current.includes(id)
      ? current.filter((savedId) => savedId !== id)
      : [...current, id]),
    toggleRoom: (id) => setJoinedRoomIds((current) => current.includes(id)
      ? current.filter((roomId) => roomId !== id)
      : [...current, id]),
  }), [joinedRoomIds, savedIds]);

  return <DiscoveryContext.Provider value={value}>{children}</DiscoveryContext.Provider>;
}
