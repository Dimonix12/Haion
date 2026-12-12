// Nomes em português para o painel (seção 16). No código e no banco, os nomes ficam em inglês.
import type { Database } from "./types";

type E = Database["public"]["Enums"];

export const PIECE_STATE_LABEL: Record<E["piece_state"], string> = {
  planned: "Planejada",
  topic_ready: "Tema escolhido",
  script_generating: "Gerando roteiro",
  awaiting_script_approval: "Roteiro para aprovar",
  script_approved: "Roteiro aprovado",
  production_queued: "Na fila",
  production_in_progress: "Produzindo",
  awaiting_final_approval: "Pronta para aprovar",
  final_approved: "Aprovada",
  delivered: "Entregue",
  published: "Publicada",
  completed: "Concluída",
  paused: "Pausada",
  failed: "Falhou",
  needs_owner: "Precisa do Rubens",
  cancelled: "Cancelada",
};

export const SUBSTEP_LABEL: Record<E["production_substep"], string> = {
  voice: "voz",
  audio_check: "conferência do áudio",
  avatar: "avatar",
  editing: "edição",
  checking: "checagem",
  repair: "conserto",
  artwork: "artes",
};

export const PRODUCT_LABEL: Record<E["product_kind"], string> = {
  duo: "Duo",
  editorial: "Editorial",
};

export const CLIENT_STATUS_LABEL: Record<E["client_status"], string> = {
  onboarding: "Em onboarding",
  active: "Ativo",
  paused: "Pausado",
  cancelled: "Cancelado",
};

export const PRODUCT_STATUS_LABEL: Record<E["product_status"], string> = {
  onboarding: "Em onboarding",
  active: "Ativo",
  paused: "Pausado",
};

export const PLATFORM_LABEL: Record<E["channel_platform"], string> = {
  instagram: "Instagram",
  tiktok: "TikTok",
  linkedin: "LinkedIn",
};

export const SLOT_KIND_LABEL: Record<E["slot_kind"], string> = {
  cadence: "Cadência",
  extra: "Extra",
  manual: "Manual",
};

export const SLOT_STATUS_LABEL: Record<E["slot_status"], string> = {
  active: "Ativa",
  skipped: "Pulada",
  cancelled: "Cancelada",
};

export const WEEKDAY_LABEL: Record<number, string> = {
  1: "segunda",
  2: "terça",
  3: "quarta",
  4: "quinta",
  5: "sexta",
  6: "sábado",
  7: "domingo",
};

export const WEEKDAY_SHORT: Record<number, string> = {
  1: "seg",
  2: "ter",
  3: "qua",
  4: "qui",
  5: "sex",
  6: "sáb",
  7: "dom",
};

export const TOPIC_ORIGIN_LABEL: Record<E["topic_origin"], string> = {
  owner: "Fixado pelo Rubens",
  client_request: "Pedido do cliente",
  client_material: "Material do cliente",
  niche_reserve: "Reserva da profissão",
  engine: "Destaque do nicho",
  news: "Notícia",
};

export const TOPIC_STATUS_LABEL: Record<E["topic_status"], string> = {
  pending_approval: "Para aprovar",
  available: "Na fila",
  reserved: "Na vaga",
  used: "Usado",
  discarded: "Descartado",
};

export const MATERIAL_KIND_LABEL: Record<E["material_kind"], string> = {
  audio: "Áudio",
  text: "Texto",
  transcript: "Transcrição",
  free_topic: "Tema livre",
};

export const MATERIAL_STATUS_LABEL: Record<E["material_status"], string> = {
  new: "Novo",
  awaiting_transcription: "Esperando transcrição",
  processed: "Já virou tema",
};
