import React from "react";
import { useRouter } from "../lib/router";
import type { Network } from "../lib/types";
import { Tabs } from "./ui/Primitives";

export function useUrlNetwork(): [Network, (next: Network) => void] {
  const { search, setSearchParams } = useRouter();
  const params = new URLSearchParams(search);
  const raw = params.get("network");
  const network: Network = raw === "stellar:mainnet" ? "stellar:mainnet" : "stellar:testnet";

  const setNetwork = (next: Network) => {
    setSearchParams((prev) => {
      prev.set("network", next);
      return prev;
    });
  };

  return [network, setNetwork];
}

export function NetworkSwitcher({ size = "sm" }: { size?: "sm" | "md" }) {
  const [network, setNetwork] = useUrlNetwork();

  return (
    <Tabs<Network>
      ariaLabel="Stellar network"
      size={size}
      value={network}
      onChange={setNetwork}
      options={[
        { value: "stellar:testnet", label: "Testnet" },
        { value: "stellar:mainnet", label: "Mainnet" },
      ]}
    />
  );
}
