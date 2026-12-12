export * from "./types";
export * from "./rotulos";

import type { Database } from "./types";

type PublicSchema = Database["public"];
export type Row<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Row"];
export type Insert<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Insert"];
export type Update<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Update"];
export type ViewRow<T extends keyof PublicSchema["Views"]> = PublicSchema["Views"][T]["Row"];
export type Enum<T extends keyof PublicSchema["Enums"]> = PublicSchema["Enums"][T];

export type PieceState = Enum<"piece_state">;
export type ProductKind = Enum<"product_kind">;
export type ClientStatus = Enum<"client_status">;
export type ChannelPlatform = Enum<"channel_platform">;
export type SlotKind = Enum<"slot_kind">;
export type SlotStatus = Enum<"slot_status">;
export type TopicStatus = Enum<"topic_status">;
export type TopicOrigin = Enum<"topic_origin">;
