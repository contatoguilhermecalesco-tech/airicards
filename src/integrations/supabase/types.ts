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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      activity_comments: {
        Row: {
          body: string
          created_at: string
          event_id: string
          id: string
          profile_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          event_id: string
          id?: string
          profile_id: string
          updated_at?: string
        }
        Update: {
          body?: string
          created_at?: string
          event_id?: string
          id?: string
          profile_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_comments_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "activity_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_comments_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "app_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_events: {
        Row: {
          created_at: string
          id: string
          kind: string
          payload: NonNullable<Json>
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          payload?: NonNullable<Json>
          profile_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          payload?: NonNullable<Json>
          profile_id?: string
        }
        Relationships: []
      }
      activity_reactions: {
        Row: {
          created_at: string
          emoji: string
          event_id: string
          id: string
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          emoji: string
          event_id: string
          id?: string
          profile_id: string
        }
        Update: {
          created_at?: string
          emoji?: string
          event_id?: string
          id?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_reactions_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "activity_events"
            referencedColumns: ["id"]
          },
        ]
      }
      app_area_maintenance: {
        Row: {
          area_key: string
          auto_release: boolean
          block_admins: boolean
          enabled: boolean
          expected_return_at: string | null
          internal_note: string | null
          message: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          area_key: string
          auto_release?: boolean
          block_admins?: boolean
          enabled?: boolean
          expected_return_at?: string | null
          internal_note?: string | null
          message?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          area_key?: string
          auto_release?: boolean
          block_admins?: boolean
          enabled?: boolean
          expected_return_at?: string | null
          internal_note?: string | null
          message?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      app_profiles: {
        Row: {
          auth_user_id: string | null
          created_at: string
          display_name: string
          id: string
          pin_hash: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_user_id?: string | null
          created_at?: string
          display_name: string
          id: string
          pin_hash?: string | null
          updated_at?: string
        }
        Update: {
          auth_user_id?: string | null
          created_at?: string
          display_name?: string
          id?: string
          pin_hash?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      arlys_ledger: {
        Row: {
          amount: number
          balance: number | null
          created_at: string
          id: string
          profile_id: string
          reason: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          balance?: number | null
          created_at?: string
          id?: string
          profile_id: string
          reason?: string
        }
        Update: {
          amount?: number
          balance?: number | null
          created_at?: string
          id?: string
          profile_id?: string
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "arlys_ledger_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "app_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      bundle_concepts: {
        Row: {
          concept: string
          created_at: string
          gallery: NonNullable<Json>
          id: string
          palette: string
          shop_bundle_id: string | null
          splash_url: string | null
          tagline: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          concept: string
          created_at?: string
          gallery?: NonNullable<Json>
          id?: string
          palette?: string
          shop_bundle_id?: string | null
          splash_url?: string | null
          tagline?: string | null
          title: string
        }
        Update: {
          concept?: string
          created_at?: string
          gallery?: NonNullable<Json>
          id?: string
          palette?: string
          shop_bundle_id?: string | null
          splash_url?: string | null
          tagline?: string | null
          title?: string
        }
        Relationships: []
      }
      card_gifts: {
        Row: {
          back: string
          category: string
          created_at: string
          from_profile: string
          front: string
          id: string
          responded_at: string | null
          source_note: string | null
          status: string
          to_profile: string
        }
        ComputedFields: never
        Insert: {
          back: string
          category?: string
          created_at?: string
          from_profile: string
          front: string
          id?: string
          responded_at?: string | null
          source_note?: string | null
          status?: string
          to_profile: string
        }
        Update: {
          back?: string
          category?: string
          created_at?: string
          from_profile?: string
          front?: string
          id?: string
          responded_at?: string | null
          source_note?: string | null
          status?: string
          to_profile?: string
        }
        Relationships: []
      }
      changelog_entries: {
        Row: {
          body: string
          category: string
          cover_url: string | null
          created_at: string
          icon: string | null
          id: string
          notes: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          body: string
          category?: string
          cover_url?: string | null
          created_at?: string
          icon?: string | null
          id?: string
          notes?: string | null
          title: string
        }
        Update: {
          body?: string
          category?: string
          cover_url?: string | null
          created_at?: string
          icon?: string | null
          id?: string
          notes?: string | null
          title?: string
        }
        Relationships: []
      }
      daily_challenges: {
        Row: {
          challenges: NonNullable<Json>
          created_at: string
          day: string
          id: string
          profile_id: string
          surprise_claimed: boolean
          surprise_unlocked: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          challenges?: NonNullable<Json>
          created_at?: string
          day: string
          id?: string
          profile_id: string
          surprise_claimed?: boolean
          surprise_unlocked?: boolean
          updated_at?: string
        }
        Update: {
          challenges?: NonNullable<Json>
          created_at?: string
          day?: string
          id?: string
          profile_id?: string
          surprise_claimed?: boolean
          surprise_unlocked?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_challenges_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "app_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      duel_bets: {
        Row: {
          amount: number
          created_at: string
          duel_id: string
          id: string
          payout_claimed: boolean
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          duel_id: string
          id?: string
          payout_claimed?: boolean
          profile_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          duel_id?: string
          id?: string
          payout_claimed?: boolean
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "duel_bets_duel_id_fkey"
            columns: ["duel_id"]
            isOneToOne: false
            referencedRelation: "duels"
            referencedColumns: ["id"]
          },
        ]
      }
      duel_results: {
        Row: {
          accuracy: number
          answers: NonNullable<Json>
          best_combo: number
          completed_at: string
          correct: number
          duel_id: string
          finished: boolean
          id: string
          open_index: number | null
          profile_id: string
          score: number
          started_at: string
          time_ms: number
          total: number
        }
        ComputedFields: never
        Insert: {
          accuracy?: number
          answers?: NonNullable<Json>
          best_combo?: number
          completed_at?: string
          correct?: number
          duel_id: string
          finished?: boolean
          id?: string
          open_index?: number | null
          profile_id: string
          score?: number
          started_at?: string
          time_ms?: number
          total?: number
        }
        Update: {
          accuracy?: number
          answers?: NonNullable<Json>
          best_combo?: number
          completed_at?: string
          correct?: number
          duel_id?: string
          finished?: boolean
          id?: string
          open_index?: number | null
          profile_id?: string
          score?: number
          started_at?: string
          time_ms?: number
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "duel_results_duel_id_fkey"
            columns: ["duel_id"]
            isOneToOne: false
            referencedRelation: "duels"
            referencedColumns: ["id"]
          },
        ]
      }
      duels: {
        Row: {
          cards_snapshot: NonNullable<Json>
          completed_at: string | null
          created_at: string
          created_by: string
          deck_name: string
          deck_source_id: string | null
          expires_at: string
          finished_by: string[]
          forfeit_by: string | null
          format: number
          id: string
          is_friendly: boolean
          opponent: string
          opponent_deck_name: string | null
          phase: string
          reminded_at: string | null
          seconds_per_card: number
          status: string
          week_key: string
          winner: string | null
        }
        ComputedFields: never
        Insert: {
          cards_snapshot: NonNullable<Json>
          completed_at?: string | null
          created_at?: string
          created_by: string
          deck_name: string
          deck_source_id?: string | null
          expires_at?: string
          finished_by?: string[]
          forfeit_by?: string | null
          format?: number
          id?: string
          is_friendly?: boolean
          opponent: string
          opponent_deck_name?: string | null
          phase?: string
          reminded_at?: string | null
          seconds_per_card?: number
          status?: string
          week_key: string
          winner?: string | null
        }
        Update: {
          cards_snapshot?: NonNullable<Json>
          completed_at?: string | null
          created_at?: string
          created_by?: string
          deck_name?: string
          deck_source_id?: string | null
          expires_at?: string
          finished_by?: string[]
          forfeit_by?: string | null
          format?: number
          id?: string
          is_friendly?: boolean
          opponent?: string
          opponent_deck_name?: string | null
          phase?: string
          reminded_at?: string | null
          seconds_per_card?: number
          status?: string
          week_key?: string
          winner?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "duels_opponent_fkey"
            columns: ["opponent"]
            isOneToOne: false
            referencedRelation: "app_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      journey_shared: {
        Row: {
          claimed: NonNullable<Json>
          contributions: NonNullable<Json>
          created_at: string
          id: string
          updated_at: string
          xp: number
        }
        ComputedFields: never
        Insert: {
          claimed?: NonNullable<Json>
          contributions?: NonNullable<Json>
          created_at?: string
          id: string
          updated_at?: string
          xp?: number
        }
        Update: {
          claimed?: NonNullable<Json>
          contributions?: NonNullable<Json>
          created_at?: string
          id?: string
          updated_at?: string
          xp?: number
        }
        Relationships: []
      }
      notification_automations: {
        Row: {
          enabled: boolean
          key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          key: string
          updated_at?: string
        }
        Update: {
          enabled?: boolean
          key?: string
          updated_at?: string
        }
        Relationships: []
      }
      notification_reads: {
        Row: {
          notification_id: string
          profile_id: string
          read_at: string
        }
        ComputedFields: never
        Insert: {
          notification_id: string
          profile_id: string
          read_at?: string
        }
        Update: {
          notification_id?: string
          profile_id?: string
          read_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_reads_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "notifications"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_tags: {
        Row: {
          color: string
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          action_label: string | null
          action_route: string | null
          auto_key: string | null
          body: string
          created_at: string
          icon: string | null
          id: string
          tag_id: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          action_label?: string | null
          action_route?: string | null
          auto_key?: string | null
          body: string
          created_at?: string
          icon?: string | null
          id?: string
          tag_id?: string | null
          title: string
        }
        Update: {
          action_label?: string | null
          action_route?: string | null
          auto_key?: string | null
          body?: string
          created_at?: string
          icon?: string | null
          id?: string
          tag_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "notification_tags"
            referencedColumns: ["id"]
          },
        ]
      }
      pokes: {
        Row: {
          created_at: string
          emoji: string
          from_profile: string
          id: string
          seen: boolean
          to_profile: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          emoji?: string
          from_profile: string
          id?: string
          seen?: boolean
          to_profile: string
        }
        Update: {
          created_at?: string
          emoji?: string
          from_profile?: string
          id?: string
          seen?: boolean
          to_profile?: string
        }
        Relationships: [
          {
            foreignKeyName: "pokes_from_profile_fkey"
            columns: ["from_profile"]
            isOneToOne: false
            referencedRelation: "app_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pokes_to_profile_fkey"
            columns: ["to_profile"]
            isOneToOne: false
            referencedRelation: "app_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_auth_sessions: {
        Row: {
          auth_user_id: string
          created_at: string
          last_seen_at: string
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          auth_user_id: string
          created_at?: string
          last_seen_at?: string
          profile_id: string
        }
        Update: {
          auth_user_id?: string
          created_at?: string
          last_seen_at?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_auth_sessions_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "app_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_data: {
        Row: {
          data: NonNullable<Json>
          exams: NonNullable<Json>
          grammar_progress: NonNullable<Json>
          home_sessions: NonNullable<Json>
          parabel_history: NonNullable<Json>
          profile_id: string
          rank: NonNullable<Json>
          study_history: NonNullable<Json>
          updated_at: string
          writings: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          data?: NonNullable<Json>
          exams?: NonNullable<Json>
          grammar_progress?: NonNullable<Json>
          home_sessions?: NonNullable<Json>
          parabel_history?: NonNullable<Json>
          profile_id: string
          rank?: NonNullable<Json>
          study_history?: NonNullable<Json>
          updated_at?: string
          writings?: NonNullable<Json>
        }
        Update: {
          data?: NonNullable<Json>
          exams?: NonNullable<Json>
          grammar_progress?: NonNullable<Json>
          home_sessions?: NonNullable<Json>
          parabel_history?: NonNullable<Json>
          profile_id?: string
          rank?: NonNullable<Json>
          study_history?: NonNullable<Json>
          updated_at?: string
          writings?: NonNullable<Json>
        }
        Relationships: []
      }
      published_decks: {
        Row: {
          card_count: number
          cards: NonNullable<Json>
          color_key: string
          created_at: string
          description: string
          id: string
          imports: number
          likes: number
          name: string
          owner_name: string
          owner_profile_id: string
          price: number
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          card_count?: number
          cards?: NonNullable<Json>
          color_key?: string
          created_at?: string
          description?: string
          id?: string
          imports?: number
          likes?: number
          name: string
          owner_name: string
          owner_profile_id: string
          price?: number
          slug: string
          updated_at?: string
        }
        Update: {
          card_count?: number
          cards?: NonNullable<Json>
          color_key?: string
          created_at?: string
          description?: string
          id?: string
          imports?: number
          likes?: number
          name?: string
          owner_name?: string
          owner_profile_id?: string
          price?: number
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          profile_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          profile_id?: string
        }
        Relationships: []
      }
      secret_cards: {
        Row: {
          answered_at: string | null
          back: string
          created_at: string
          from_profile: string
          front: string
          id: string
          reward: number
          status: string
          to_profile: string
          week_key: string
        }
        ComputedFields: never
        Insert: {
          answered_at?: string | null
          back: string
          created_at?: string
          from_profile: string
          front: string
          id?: string
          reward?: number
          status?: string
          to_profile: string
          week_key: string
        }
        Update: {
          answered_at?: string | null
          back?: string
          created_at?: string
          from_profile?: string
          front?: string
          id?: string
          reward?: number
          status?: string
          to_profile?: string
          week_key?: string
        }
        Relationships: []
      }
      shard_gifts: {
        Row: {
          accent: string
          created_at: string
          from_profile: string
          id: string
          note: string | null
          price: number
          responded_at: string | null
          shard_key: string
          shard_name: string
          slot: string
          status: string
          tier: string
          to_profile: string
        }
        ComputedFields: never
        Insert: {
          accent?: string
          created_at?: string
          from_profile: string
          id?: string
          note?: string | null
          price?: number
          responded_at?: string | null
          shard_key: string
          shard_name: string
          slot?: string
          status?: string
          tier?: string
          to_profile: string
        }
        Update: {
          accent?: string
          created_at?: string
          from_profile?: string
          id?: string
          note?: string | null
          price?: number
          responded_at?: string | null
          shard_key?: string
          shard_name?: string
          slot?: string
          status?: string
          tier?: string
          to_profile?: string
        }
        Relationships: []
      }
      shop_featured_slots: {
        Row: {
          active: boolean
          art_url: string | null
          created_at: string
          description_override: string | null
          ends_at: string | null
          id: string
          item_id: string
          item_kind: string
          position: number
          rarity_override: string | null
          splash_url: string | null
          starts_at: string | null
          tagline: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          art_url?: string | null
          created_at?: string
          description_override?: string | null
          ends_at?: string | null
          id?: string
          item_id: string
          item_kind: string
          position?: number
          rarity_override?: string | null
          splash_url?: string | null
          starts_at?: string | null
          tagline?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          art_url?: string | null
          created_at?: string
          description_override?: string | null
          ends_at?: string | null
          id?: string
          item_id?: string
          item_kind?: string
          position?: number
          rarity_override?: string | null
          splash_url?: string | null
          starts_at?: string | null
          tagline?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      shop_gifts: {
        Row: {
          created_at: string
          from_profile: string
          id: string
          item_id: string
          item_kind: string
          item_name: string
          note: string | null
          price: number
          responded_at: string | null
          status: string
          to_profile: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_profile: string
          id?: string
          item_id: string
          item_kind?: string
          item_name: string
          note?: string | null
          price?: number
          responded_at?: string | null
          status?: string
          to_profile: string
        }
        Update: {
          created_at?: string
          from_profile?: string
          id?: string
          item_id?: string
          item_kind?: string
          item_name?: string
          note?: string | null
          price?: number
          responded_at?: string | null
          status?: string
          to_profile?: string
        }
        Relationships: [
          {
            foreignKeyName: "shop_gifts_from_profile_fkey"
            columns: ["from_profile"]
            isOneToOne: false
            referencedRelation: "app_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shop_gifts_to_profile_fkey"
            columns: ["to_profile"]
            isOneToOne: false
            referencedRelation: "app_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_items: {
        Row: {
          accent: string
          active: boolean
          created_at: string
          description: string
          icon: string
          id: string
          kind: string
          name: string
          payload: NonNullable<Json>
          price: number
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accent?: string
          active?: boolean
          created_at?: string
          description?: string
          icon?: string
          id: string
          kind: string
          name: string
          payload?: NonNullable<Json>
          price: number
          sort_order?: number
          updated_at?: string
        }
        Update: {
          accent?: string
          active?: boolean
          created_at?: string
          description?: string
          icon?: string
          id?: string
          kind?: string
          name?: string
          payload?: NonNullable<Json>
          price?: number
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      shop_purchases: {
        Row: {
          buyer_profile_id: string
          created_at: string
          deck_id: string | null
          id: string
          item_id: string | null
          item_kind: string
          payload: NonNullable<Json>
          price_paid: number
        }
        ComputedFields: never
        Insert: {
          buyer_profile_id: string
          created_at?: string
          deck_id?: string | null
          id?: string
          item_id?: string | null
          item_kind: string
          payload?: NonNullable<Json>
          price_paid: number
        }
        Update: {
          buyer_profile_id?: string
          created_at?: string
          deck_id?: string | null
          id?: string
          item_id?: string | null
          item_kind?: string
          payload?: NonNullable<Json>
          price_paid?: number
        }
        Relationships: [
          {
            foreignKeyName: "shop_purchases_deck_id_fkey"
            columns: ["deck_id"]
            isOneToOne: false
            referencedRelation: "published_decks"
            referencedColumns: ["id"]
          },
        ]
      }
      social_notes: {
        Row: {
          body: string
          color: string
          created_at: string
          id: string
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          color?: string
          created_at?: string
          id?: string
          profile_id: string
        }
        Update: {
          body?: string
          color?: string
          created_at?: string
          id?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_notes_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "app_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      system_update_reads: {
        Row: {
          profile_id: string
          read_at: string
          update_id: string
        }
        ComputedFields: never
        Insert: {
          profile_id: string
          read_at?: string
          update_id: string
        }
        Update: {
          profile_id?: string
          read_at?: string
          update_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "system_update_reads_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "app_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "system_update_reads_update_id_fkey"
            columns: ["update_id"]
            isOneToOne: false
            referencedRelation: "system_updates"
            referencedColumns: ["id"]
          },
        ]
      }
      system_updates: {
        Row: {
          action_label: string | null
          action_route: string | null
          affected_area: string | null
          body: string
          color: string
          created_at: string
          expected_return_at: string | null
          icon: string
          id: string
          related_update_id: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action_label?: string | null
          action_route?: string | null
          affected_area?: string | null
          body: string
          color?: string
          created_at?: string
          expected_return_at?: string | null
          icon?: string
          id?: string
          related_update_id?: string | null
          status: string
          title: string
          updated_at?: string
        }
        Update: {
          action_label?: string | null
          action_route?: string | null
          affected_area?: string | null
          body?: string
          color?: string
          created_at?: string
          expected_return_at?: string | null
          icon?: string
          id?: string
          related_update_id?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "system_updates_related_update_id_fkey"
            columns: ["related_update_id"]
            isOneToOne: false
            referencedRelation: "system_updates"
            referencedColumns: ["id"]
          },
        ]
      }
      user_prefs: {
        Row: {
          prefs: NonNullable<Json>
          profile_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          prefs?: NonNullable<Json>
          profile_id: string
          updated_at?: string
        }
        Update: {
          prefs?: NonNullable<Json>
          profile_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_prefs_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "app_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          profile_id: string
          role: Database["public"]["Enums"]["app_role"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          profile_id: string
          role: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          created_at?: string
          id?: string
          profile_id?: string
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "app_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      wallets: {
        Row: {
          created_at: string
          crystals: number
          inventory: NonNullable<Json>
          profile_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          crystals?: number
          inventory?: NonNullable<Json>
          profile_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          crystals?: number
          inventory?: NonNullable<Json>
          profile_id?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_duel_with_deck: {
        Args: {
          p_cards: Json
          p_deck_name: string
          p_duel_id: string
          p_expires_at: string
        }
        Returns: string
      }
      current_profile_id: { Args: Record<PropertyKey, never>; Returns: string }
      duel_result_visible: {
        Args: { p_duel: string; p_owner: string }
        Returns: boolean
      }
      duel_score_answers: {
        Args: { p_answers: Json; p_cards: Json; p_limit_ms: number }
        Returns: Record<string, unknown>
      }
      get_public_profile_snapshot: {
        Args: { _profile_id: string }
        Returns: Json
      }
      has_role: {
        Args: {
          _profile_id: string
          _role: Database["public"]["Enums"]["app_role"]
        }
        Returns: boolean
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      journey_add_progress: { Args: { _amount: number }; Returns: Json }
      journey_claim_stop: { Args: { _stop_id: string }; Returns: Json }
      link_profile: {
        Args: { _pin: string; _profile_id: string }
        Returns: Json
      }
      list_profiles: {
        Args: Record<PropertyKey, never>
        Returns: {
          display_name: string
          has_pin: boolean
          id: string
          is_linked: boolean
        }[]
      }
      notification_automation_enabled: {
        Args: { p_key: string }
        Returns: boolean
      }
      post_duel_notification: {
        Args: {
          p_action_label: string
          p_body: string
          p_duel_id: string
          p_kind: string
          p_title: string
        }
        Returns: boolean
      }
      set_profile_pin: {
        Args: { _new_pin: string; _profile_id: string }
        Returns: undefined
      }
      unlink_current_session: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "user"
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
      app_role: ["admin", "user"],
    },
  },
} as const
