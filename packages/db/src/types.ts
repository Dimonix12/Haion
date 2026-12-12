// Gerado pelo Supabase (pnpm db:types). Não editar à mão.
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      alerts: {
        Row: {
          body: string | null
          client_id: string | null
          created_at: string
          dedupe_key: string
          id: string
          kind: string
          last_seen_at: string
          payload: Json | null
          piece_id: string | null
          resolution: string | null
          resolved_at: string | null
          resolved_by: string | null
          severity: Database["public"]["Enums"]["alert_severity"]
          slot_id: string | null
          status: Database["public"]["Enums"]["alert_status"]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          client_id?: string | null
          created_at?: string
          dedupe_key: string
          id?: string
          kind: string
          last_seen_at?: string
          payload?: Json | null
          piece_id?: string | null
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: Database["public"]["Enums"]["alert_severity"]
          slot_id?: string | null
          status?: Database["public"]["Enums"]["alert_status"]
          title: string
          updated_at?: string
        }
        Update: {
          body?: string | null
          client_id?: string | null
          created_at?: string
          dedupe_key?: string
          id?: string
          kind?: string
          last_seen_at?: string
          payload?: Json | null
          piece_id?: string | null
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: Database["public"]["Enums"]["alert_severity"]
          slot_id?: string | null
          status?: Database["public"]["Enums"]["alert_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "alerts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alerts_piece_id_fkey"
            columns: ["piece_id"]
            isOneToOne: false
            referencedRelation: "content_pieces"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alerts_piece_id_fkey"
            columns: ["piece_id"]
            isOneToOne: false
            referencedRelation: "slot_board"
            referencedColumns: ["piece_id"]
          },
          {
            foreignKeyName: "alerts_slot_id_fkey"
            columns: ["slot_id"]
            isOneToOne: false
            referencedRelation: "content_slots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alerts_slot_id_fkey"
            columns: ["slot_id"]
            isOneToOne: false
            referencedRelation: "slot_board"
            referencedColumns: ["slot_id"]
          },
        ]
      }
      app_owners: {
        Row: {
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          description: string
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          description?: string
          key: string
          updated_at?: string
          value: NonNullable<Json>
        }
        Update: {
          description?: string
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      audit_events: {
        Row: {
          action: string
          actor_id: string | null
          actor_kind: string
          at: string
          changes: Json | null
          client_id: string | null
          context: Json | null
          entity: string
          entity_id: string | null
          id: number
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          actor_kind: string
          at?: string
          changes?: Json | null
          client_id?: string | null
          context?: Json | null
          entity: string
          entity_id?: string | null
          id?: never
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_kind?: string
          at?: string
          changes?: Json | null
          client_id?: string | null
          context?: Json | null
          entity?: string
          entity_id?: string | null
          id?: never
        }
        Relationships: []
      }
      cadence_rules: {
        Row: {
          client_id: string
          client_product_id: string
          created_at: string
          delivery_time: string
          delivery_weekday: number
          pieces_per_week: number
          publish_weekdays: number[] | null
          scripts_due_time: string
          scripts_due_weekday: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          client_product_id: string
          created_at?: string
          delivery_time?: string
          delivery_weekday?: number
          pieces_per_week: number
          publish_weekdays?: number[] | null
          scripts_due_time?: string
          scripts_due_weekday?: number
          updated_at?: string
        }
        Update: {
          client_id?: string
          client_product_id?: string
          created_at?: string
          delivery_time?: string
          delivery_weekday?: number
          pieces_per_week?: number
          publish_weekdays?: number[] | null
          scripts_due_time?: string
          scripts_due_weekday?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cadence_rules_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cadence_rules_client_product_id_fkey"
            columns: ["client_product_id"]
            isOneToOne: true
            referencedRelation: "client_products"
            referencedColumns: ["id"]
          },
        ]
      }
      client_channels: {
        Row: {
          client_id: string
          created_at: string
          handle: string
          id: string
          meta_connected: boolean
          meta_connected_at: string | null
          platform: Database["public"]["Enums"]["channel_platform"]
          profile_url: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          handle: string
          id?: string
          meta_connected?: boolean
          meta_connected_at?: string | null
          platform: Database["public"]["Enums"]["channel_platform"]
          profile_url?: string | null
          updated_at?: string
        }
        Update: {
          client_id?: string
          created_at?: string
          handle?: string
          id?: string
          meta_connected?: boolean
          meta_connected_at?: string | null
          platform?: Database["public"]["Enums"]["channel_platform"]
          profile_url?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_channels_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      client_materials: {
        Row: {
          asset_key: string | null
          body: string | null
          client_id: string
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["material_kind"]
          processed_at: string | null
          product: Database["public"]["Enums"]["product_kind"] | null
          received_on: string
          status: Database["public"]["Enums"]["material_status"]
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          asset_key?: string | null
          body?: string | null
          client_id: string
          created_at?: string
          id?: string
          kind: Database["public"]["Enums"]["material_kind"]
          processed_at?: string | null
          product?: Database["public"]["Enums"]["product_kind"] | null
          received_on?: string
          status?: Database["public"]["Enums"]["material_status"]
          title?: string | null
          updated_at?: string
        }
        Update: {
          asset_key?: string | null
          body?: string | null
          client_id?: string
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["material_kind"]
          processed_at?: string | null
          product?: Database["public"]["Enums"]["product_kind"] | null
          received_on?: string
          status?: Database["public"]["Enums"]["material_status"]
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_materials_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      client_products: {
        Row: {
          activated_at: string | null
          client_id: string
          created_at: string
          direction_summary: string | null
          editorial_networks: Database["public"]["Enums"]["channel_platform"][]
          final_adjust_rounds: number
          id: string
          monthly_cost_cap_brl: number | null
          product: Database["public"]["Enums"]["product_kind"]
          script_adjust_rounds: number
          status: Database["public"]["Enums"]["product_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          client_id: string
          created_at?: string
          direction_summary?: string | null
          editorial_networks?: Database["public"]["Enums"]["channel_platform"][]
          final_adjust_rounds?: number
          id?: string
          monthly_cost_cap_brl?: number | null
          product: Database["public"]["Enums"]["product_kind"]
          script_adjust_rounds?: number
          status?: Database["public"]["Enums"]["product_status"]
          updated_at?: string
        }
        Update: {
          activated_at?: string | null
          client_id?: string
          created_at?: string
          direction_summary?: string | null
          editorial_networks?: Database["public"]["Enums"]["channel_platform"][]
          final_adjust_rounds?: number
          id?: string
          monthly_cost_cap_brl?: number | null
          product?: Database["public"]["Enums"]["product_kind"]
          script_adjust_rounds?: number
          status?: Database["public"]["Enums"]["product_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_products_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      client_profiles: {
        Row: {
          accepts_news: boolean
          admired_competitors: string[]
          audience: string | null
          brand_colors: string[]
          brand_fonts: string[]
          client_id: string
          council: string | null
          council_rules: string | null
          default_cta: string | null
          forbidden_topics: string[]
          has_logo: boolean
          logo_in_video: boolean
          updated_at: string
          voice_notes: string | null
          words_avoided: string[]
          words_used: string[]
        }
        ComputedFields: never
        Insert: {
          accepts_news?: boolean
          admired_competitors?: string[]
          audience?: string | null
          brand_colors?: string[]
          brand_fonts?: string[]
          client_id: string
          council?: string | null
          council_rules?: string | null
          default_cta?: string | null
          forbidden_topics?: string[]
          has_logo?: boolean
          logo_in_video?: boolean
          updated_at?: string
          voice_notes?: string | null
          words_avoided?: string[]
          words_used?: string[]
        }
        Update: {
          accepts_news?: boolean
          admired_competitors?: string[]
          audience?: string | null
          brand_colors?: string[]
          brand_fonts?: string[]
          client_id?: string
          council?: string | null
          council_rules?: string | null
          default_cta?: string | null
          forbidden_topics?: string[]
          has_logo?: boolean
          logo_in_video?: boolean
          updated_at?: string
          voice_notes?: string | null
          words_avoided?: string[]
          words_used?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "client_profiles_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: true
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          city: string | null
          contract_end_date: string | null
          created_at: string
          display_name: string
          email: string | null
          id: string
          name: string
          niche_node_id: string | null
          plan: string | null
          profession: string | null
          specialty: string
          start_date: string
          state: string | null
          status: Database["public"]["Enums"]["client_status"]
          status_changed_at: string
          timezone: string
          updated_at: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          contract_end_date?: string | null
          created_at?: string
          display_name: string
          email?: string | null
          id?: string
          name: string
          niche_node_id?: string | null
          plan?: string | null
          profession?: string | null
          specialty?: string
          start_date?: string
          state?: string | null
          status?: Database["public"]["Enums"]["client_status"]
          status_changed_at?: string
          timezone?: string
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          city?: string | null
          contract_end_date?: string | null
          created_at?: string
          display_name?: string
          email?: string | null
          id?: string
          name?: string
          niche_node_id?: string | null
          plan?: string | null
          profession?: string | null
          specialty?: string
          start_date?: string
          state?: string | null
          status?: Database["public"]["Enums"]["client_status"]
          status_changed_at?: string
          timezone?: string
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clients_niche_node_id_fkey"
            columns: ["niche_node_id"]
            isOneToOne: false
            referencedRelation: "niche_nodes"
            referencedColumns: ["id"]
          },
        ]
      }
      content_pieces: {
        Row: {
          client_id: string
          created_at: string
          id: string
          needs_owner_reason: string | null
          origin: Database["public"]["Enums"]["piece_origin"]
          paused_from: Database["public"]["Enums"]["piece_state"] | null
          product: Database["public"]["Enums"]["product_kind"]
          slot_id: string
          state: Database["public"]["Enums"]["piece_state"]
          state_changed_at: string
          substep: Database["public"]["Enums"]["production_substep"] | null
          topic_id: string | null
          topic_title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          id?: string
          needs_owner_reason?: string | null
          origin: Database["public"]["Enums"]["piece_origin"]
          paused_from?: Database["public"]["Enums"]["piece_state"] | null
          product: Database["public"]["Enums"]["product_kind"]
          slot_id: string
          state?: Database["public"]["Enums"]["piece_state"]
          state_changed_at?: string
          substep?: Database["public"]["Enums"]["production_substep"] | null
          topic_id?: string | null
          topic_title?: string | null
          updated_at?: string
        }
        Update: {
          client_id?: string
          created_at?: string
          id?: string
          needs_owner_reason?: string | null
          origin?: Database["public"]["Enums"]["piece_origin"]
          paused_from?: Database["public"]["Enums"]["piece_state"] | null
          product?: Database["public"]["Enums"]["product_kind"]
          slot_id?: string
          state?: Database["public"]["Enums"]["piece_state"]
          state_changed_at?: string
          substep?: Database["public"]["Enums"]["production_substep"] | null
          topic_id?: string | null
          topic_title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_pieces_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "topic_bank"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_pieces_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_pieces_slot_id_fkey"
            columns: ["slot_id"]
            isOneToOne: false
            referencedRelation: "content_slots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_pieces_slot_id_fkey"
            columns: ["slot_id"]
            isOneToOne: false
            referencedRelation: "slot_board"
            referencedColumns: ["slot_id"]
          },
        ]
      }
      content_slots: {
        Row: {
          client_id: string
          client_product_id: string
          created_at: string
          cycle_id: string | null
          delivery_at: string
          id: string
          kind: Database["public"]["Enums"]["slot_kind"]
          notes: string | null
          position: number | null
          product: Database["public"]["Enums"]["product_kind"]
          publish_on: string
          rescheduled_from: string | null
          scripts_due_at: string
          status: Database["public"]["Enums"]["slot_status"]
          status_changed_at: string
          status_reason: string | null
          title: string | null
          topic_due_at: string
          updated_at: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          client_product_id: string
          created_at?: string
          cycle_id?: string | null
          delivery_at: string
          id?: string
          kind: Database["public"]["Enums"]["slot_kind"]
          notes?: string | null
          position?: number | null
          product: Database["public"]["Enums"]["product_kind"]
          publish_on: string
          rescheduled_from?: string | null
          scripts_due_at: string
          status?: Database["public"]["Enums"]["slot_status"]
          status_changed_at?: string
          status_reason?: string | null
          title?: string | null
          topic_due_at: string
          updated_at?: string
          week_start: string
        }
        Update: {
          client_id?: string
          client_product_id?: string
          created_at?: string
          cycle_id?: string | null
          delivery_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["slot_kind"]
          notes?: string | null
          position?: number | null
          product?: Database["public"]["Enums"]["product_kind"]
          publish_on?: string
          rescheduled_from?: string | null
          scripts_due_at?: string
          status?: Database["public"]["Enums"]["slot_status"]
          status_changed_at?: string
          status_reason?: string | null
          title?: string | null
          topic_due_at?: string
          updated_at?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_slots_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_slots_client_product_id_fkey"
            columns: ["client_product_id"]
            isOneToOne: false
            referencedRelation: "client_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_slots_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "weekly_cycles"
            referencedColumns: ["id"]
          },
        ]
      }
      niche_nodes: {
        Row: {
          cbo_code: string | null
          created_at: string
          id: string
          level: Database["public"]["Enums"]["niche_level"]
          name: string
          parent_id: string | null
          slug: string
        }
        ComputedFields: never
        Insert: {
          cbo_code?: string | null
          created_at?: string
          id?: string
          level: Database["public"]["Enums"]["niche_level"]
          name: string
          parent_id?: string | null
          slug: string
        }
        Update: {
          cbo_code?: string | null
          created_at?: string
          id?: string
          level?: Database["public"]["Enums"]["niche_level"]
          name?: string
          parent_id?: string | null
          slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "niche_nodes_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "niche_nodes"
            referencedColumns: ["id"]
          },
        ]
      }
      piece_events: {
        Row: {
          actor_id: string | null
          at: string
          client_id: string
          from_state: Database["public"]["Enums"]["piece_state"] | null
          from_substep: Database["public"]["Enums"]["production_substep"] | null
          id: number
          piece_id: string
          reason: string | null
          to_state: Database["public"]["Enums"]["piece_state"]
          to_substep: Database["public"]["Enums"]["production_substep"] | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          at?: string
          client_id: string
          from_state?: Database["public"]["Enums"]["piece_state"] | null
          from_substep?:
            | Database["public"]["Enums"]["production_substep"]
            | null
          id?: never
          piece_id: string
          reason?: string | null
          to_state: Database["public"]["Enums"]["piece_state"]
          to_substep?: Database["public"]["Enums"]["production_substep"] | null
        }
        Update: {
          actor_id?: string | null
          at?: string
          client_id?: string
          from_state?: Database["public"]["Enums"]["piece_state"] | null
          from_substep?:
            | Database["public"]["Enums"]["production_substep"]
            | null
          id?: never
          piece_id?: string
          reason?: string | null
          to_state?: Database["public"]["Enums"]["piece_state"]
          to_substep?: Database["public"]["Enums"]["production_substep"] | null
        }
        Relationships: [
          {
            foreignKeyName: "piece_events_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "piece_events_piece_id_fkey"
            columns: ["piece_id"]
            isOneToOne: false
            referencedRelation: "content_pieces"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "piece_events_piece_id_fkey"
            columns: ["piece_id"]
            isOneToOne: false
            referencedRelation: "slot_board"
            referencedColumns: ["piece_id"]
          },
        ]
      }
      piece_sources: {
        Row: {
          client_id: string
          created_at: string
          excerpt: string | null
          id: string
          piece_id: string
          title: string | null
          url: string | null
        }
        ComputedFields: never
        Insert: {
          client_id?: string
          created_at?: string
          excerpt?: string | null
          id?: string
          piece_id: string
          title?: string | null
          url?: string | null
        }
        Update: {
          client_id?: string
          created_at?: string
          excerpt?: string | null
          id?: string
          piece_id?: string
          title?: string | null
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "piece_sources_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "piece_sources_piece_id_fkey"
            columns: ["piece_id"]
            isOneToOne: false
            referencedRelation: "content_pieces"
            referencedColumns: ["id"]
          },
        ]
      }
      topic_bank: {
        Row: {
          angle: string | null
          client_id: string | null
          created_at: string
          discarded_reason: string | null
          id: string
          material_id: string | null
          niche_node_id: string | null
          notes: string | null
          origin: Database["public"]["Enums"]["topic_origin"]
          product: Database["public"]["Enums"]["product_kind"] | null
          queue_position: number
          source_topic_id: string | null
          status: Database["public"]["Enums"]["topic_status"]
          title: string
          title_key: string | null
          updated_at: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          angle?: string | null
          client_id?: string | null
          created_at?: string
          discarded_reason?: string | null
          id?: string
          material_id?: string | null
          niche_node_id?: string | null
          notes?: string | null
          origin: Database["public"]["Enums"]["topic_origin"]
          product?: Database["public"]["Enums"]["product_kind"] | null
          queue_position?: number
          source_topic_id?: string | null
          status?: Database["public"]["Enums"]["topic_status"]
          title: string
          updated_at?: string
          used_at?: string | null
        }
        Update: {
          angle?: string | null
          client_id?: string | null
          created_at?: string
          discarded_reason?: string | null
          id?: string
          material_id?: string | null
          niche_node_id?: string | null
          notes?: string | null
          origin?: Database["public"]["Enums"]["topic_origin"]
          product?: Database["public"]["Enums"]["product_kind"] | null
          queue_position?: number
          source_topic_id?: string | null
          status?: Database["public"]["Enums"]["topic_status"]
          title?: string
          updated_at?: string
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "topic_bank_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "topic_bank_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "client_materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "topic_bank_niche_node_id_fkey"
            columns: ["niche_node_id"]
            isOneToOne: false
            referencedRelation: "niche_nodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "topic_bank_source_topic_id_fkey"
            columns: ["source_topic_id"]
            isOneToOne: false
            referencedRelation: "topic_bank"
            referencedColumns: ["id"]
          },
        ]
      }
      weekly_cycles: {
        Row: {
          client_id: string
          client_product_id: string
          created_at: string
          delivery_at: string
          id: string
          is_custom: boolean
          is_locked: boolean
          pieces_planned: number
          product: Database["public"]["Enums"]["product_kind"]
          publish_weekdays: number[]
          scripts_due_at: string
          topic_due_at: string
          updated_at: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          client_product_id: string
          created_at?: string
          delivery_at: string
          id?: string
          is_custom?: boolean
          is_locked?: boolean
          pieces_planned: number
          product: Database["public"]["Enums"]["product_kind"]
          publish_weekdays?: number[]
          scripts_due_at: string
          topic_due_at: string
          updated_at?: string
          week_start: string
        }
        Update: {
          client_id?: string
          client_product_id?: string
          created_at?: string
          delivery_at?: string
          id?: string
          is_custom?: boolean
          is_locked?: boolean
          pieces_planned?: number
          product?: Database["public"]["Enums"]["product_kind"]
          publish_weekdays?: number[]
          scripts_due_at?: string
          topic_due_at?: string
          updated_at?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "weekly_cycles_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "weekly_cycles_client_product_id_fkey"
            columns: ["client_product_id"]
            isOneToOne: false
            referencedRelation: "client_products"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      slot_board: {
        Row: {
          client_id: string | null
          client_name: string | null
          client_product_id: string | null
          client_status: Database["public"]["Enums"]["client_status"] | null
          cycle_id: string | null
          delivery_at: string | null
          is_pending: boolean | null
          kind: Database["public"]["Enums"]["slot_kind"] | null
          needs_owner_reason: string | null
          notes: string | null
          origin: Database["public"]["Enums"]["piece_origin"] | null
          piece_id: string | null
          position: number | null
          product: Database["public"]["Enums"]["product_kind"] | null
          publish_on: string | null
          rescheduled_from: string | null
          script_overdue: boolean | null
          scripts_due_at: string | null
          slot_id: string | null
          slot_status: Database["public"]["Enums"]["slot_status"] | null
          state: Database["public"]["Enums"]["piece_state"] | null
          state_changed_at: string | null
          substep: Database["public"]["Enums"]["production_substep"] | null
          timezone: string | null
          title: string | null
          topic_due_at: string | null
          topic_id: string | null
          topic_title: string | null
          week_locked: boolean | null
          week_start: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "content_slots_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_slots_client_product_id_fkey"
            columns: ["client_product_id"]
            isOneToOne: false
            referencedRelation: "client_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_slots_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "weekly_cycles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      cancel_unstarted_slots: {
        Args: { p_reason?: string; p_slot_ids: string[] }
        Returns: string[]
      }
      ensure_niche_path: {
        Args: { p_area_id: string; p_profession: string; p_specialty?: string }
        Returns: string
      }
      log_event: {
        Args: {
          p_action: string
          p_client_id?: string
          p_context?: Json
          p_entity: string
          p_entity_id?: string
        }
        Returns: number
      }
      occupy_slot_with_manual: {
        Args: { p_slot_id: string; p_title: string }
        Returns: string
      }
      raise_alert: {
        Args: {
          p_body?: string
          p_client_id?: string
          p_dedupe_key: string
          p_kind: string
          p_payload?: Json
          p_piece_id?: string
          p_severity?: Database["public"]["Enums"]["alert_severity"]
          p_slot_id?: string
          p_title: string
        }
        Returns: string
      }
      resolve_alert: {
        Args: { p_alert_id: string; p_resolution?: string }
        Returns: undefined
      }
      run_deadline_sweep: { Args: { p_now?: string }; Returns: Json }
      assign_topic: { Args: { p_piece_id: string; p_topic_id: string }; Returns: string }
      release_piece_topic: { Args: { p_piece_id: string }; Returns: undefined }
      reorder_topics: { Args: { p_client_id: string; p_topic_ids: string[] }; Returns: undefined }
      run_topic_autofill: { Args: { p_now?: string }; Returns: Json }
    }
    Enums: {
      alert_severity: "info" | "warning" | "critical"
      alert_status: "open" | "resolved"
      channel_platform: "instagram" | "tiktok" | "linkedin"
      client_status: "onboarding" | "active" | "paused" | "cancelled"
      niche_level: "global" | "area" | "profession" | "specialty"
      piece_origin: "cadence" | "extra" | "manual"
      piece_state:
        | "planned"
        | "topic_ready"
        | "script_generating"
        | "awaiting_script_approval"
        | "script_approved"
        | "production_queued"
        | "production_in_progress"
        | "awaiting_final_approval"
        | "final_approved"
        | "delivered"
        | "published"
        | "completed"
        | "paused"
        | "failed"
        | "needs_owner"
        | "cancelled"
      product_kind: "duo" | "editorial"
      product_status: "onboarding" | "active" | "paused"
      production_substep:
        | "voice"
        | "audio_check"
        | "avatar"
        | "editing"
        | "checking"
        | "repair"
        | "artwork"
      slot_kind: "cadence" | "extra" | "manual"
      slot_status: "active" | "skipped" | "cancelled"
      material_kind: "audio" | "text" | "transcript" | "free_topic"
      material_status: "new" | "awaiting_transcription" | "processed"
      topic_origin: "owner" | "client_request" | "client_material" | "niche_reserve" | "engine" | "news"
      topic_status: "pending_approval" | "available" | "reserved" | "used" | "discarded"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      alert_severity: ["info", "warning", "critical"],
      alert_status: ["open", "resolved"],
      channel_platform: ["instagram", "tiktok", "linkedin"],
      client_status: ["onboarding", "active", "paused", "cancelled"],
      niche_level: ["global", "area", "profession", "specialty"],
      piece_origin: ["cadence", "extra", "manual"],
      piece_state: [
        "planned",
        "topic_ready",
        "script_generating",
        "awaiting_script_approval",
        "script_approved",
        "production_queued",
        "production_in_progress",
        "awaiting_final_approval",
        "final_approved",
        "delivered",
        "published",
        "completed",
        "paused",
        "failed",
        "needs_owner",
        "cancelled",
      ],
      product_kind: ["duo", "editorial"],
      product_status: ["onboarding", "active", "paused"],
      production_substep: [
        "voice",
        "audio_check",
        "avatar",
        "editing",
        "checking",
        "repair",
        "artwork",
      ],
      slot_kind: ["cadence", "extra", "manual"],
      slot_status: ["active", "skipped", "cancelled"],
      material_kind: ["audio", "text", "transcript", "free_topic"],
      material_status: ["new", "awaiting_transcription", "processed"],
      topic_origin: ["owner", "client_request", "client_material", "niche_reserve", "engine", "news"],
      topic_status: ["pending_approval", "available", "reserved", "used", "discarded"],
    },
  },
} as const
