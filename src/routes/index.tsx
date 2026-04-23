import { createFileRoute } from "@tanstack/react-router";
import { useConnection } from "@/store/connection";
import { ConnectScreen } from "@/components/ConnectScreen";
import { Workspace } from "@/components/Workspace";

export const Route = createFileRoute("/")({
  component: Index,
});

function Index() {
  const connected = useConnection((s) => s.connected);
  return connected ? <Workspace /> : <ConnectScreen />;
}
