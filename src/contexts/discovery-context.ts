import { createContext } from "react";

export type DiscoveryContextValue = {
  savedIds: string[];
  joinedRoomIds: string[];
  toggleSaved: (id: string) => void;
  toggleRoom: (id: string) => void;
};

export const DiscoveryContext = createContext<DiscoveryContextValue | null>(null);
