import { ItemsDataError } from "./items";
import { supabase, supabaseConfigurationError } from "./supabase";

export type ItemsRealtimeState = "connecting" | "connected" | "interrupted";

type ItemsRealtimeHandlers = {
  onChange: () => void;
  onStateChange: (state: ItemsRealtimeState) => void;
};

export type ItemsRealtimeSubscription = {
  unsubscribe: () => void;
};

export async function subscribeToItemsRealtime(
  handlers: ItemsRealtimeHandlers,
): Promise<ItemsRealtimeSubscription> {
  const client = supabase;
  if (!client) {
    throw new ItemsDataError(
      supabaseConfigurationError ?? "Supabase no está configurado.",
      "CONFIGURATION",
    );
  }

  let session;
  try {
    const {
      data: { session: currentSession },
      error,
    } = await client.auth.getSession();

    if (error) {
      throw error;
    }
    session = currentSession;
  } catch (error) {
    throw new ItemsDataError(
      "No se pudo iniciar la sincronización. Revisa la conexión e inténtalo de nuevo.",
      "NETWORK",
      { cause: error },
    );
  }

  const userId = session?.user.id;
  if (!userId) {
    throw new ItemsDataError(
      "Tu sesión ha caducado. Inicia sesión de nuevo para sincronizar los cambios.",
      "UNAUTHENTICATED",
    );
  }

  const channelStatuses: {
    rowChanges: boolean | null;
    deletions: boolean | null;
  } = {
    rowChanges: null,
    deletions: null,
  };

  function reportConnectionState(): void {
    if (channelStatuses.rowChanges && channelStatuses.deletions) {
      handlers.onStateChange("connected");
    } else if (
      channelStatuses.rowChanges === false ||
      channelStatuses.deletions === false
    ) {
      handlers.onStateChange("interrupted");
    } else {
      handlers.onStateChange("connecting");
    }
  }

  function updateChannelStatus(
    channel: keyof typeof channelStatuses,
    status: string,
  ): void {
    if (status === "SUBSCRIBED") {
      channelStatuses[channel] = true;
    } else if (
      status === "CHANNEL_ERROR" ||
      status === "TIMED_OUT" ||
      status === "CLOSED"
    ) {
      channelStatuses[channel] = false;
    }
    reportConnectionState();
  }

  const rowChangesChannel = client
    .channel(`notas:user:${userId}:row-changes`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "notas",
        table: "items",
        filter: `user_id=eq.${userId}`,
      },
      handlers.onChange,
    )
    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "notas",
        table: "items",
        filter: `user_id=eq.${userId}`,
      },
      handlers.onChange,
    )
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "notas",
        table: "item_categories",
        filter: `user_id=eq.${userId}`,
      },
      handlers.onChange,
    )
    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "notas",
        table: "item_categories",
        filter: `user_id=eq.${userId}`,
      },
      handlers.onChange,
    )
    .subscribe((status) => updateChannelStatus("rowChanges", status));

  const deletionChannel = client
    .channel(`notas:user:${userId}:changes`, {
      config: { private: true },
    })
    .on("broadcast", { event: "DELETE" }, handlers.onChange)
    .subscribe((status) => updateChannelStatus("deletions", status));

  return {
    unsubscribe: () => {
      void client.removeChannel(rowChangesChannel);
      void client.removeChannel(deletionChannel);
    },
  };
}
