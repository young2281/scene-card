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
    PostgrestVersion: "14.18"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      card_phrases: {
        Row: {
          card_id: number
          created_at: string
          id: number
          meaning: string
          occurrence: number
          owner_id: string
          text: string
        }
        ComputedFields: never
        Insert: {
          card_id: number
          created_at?: string
          id?: never
          meaning?: string
          occurrence?: number
          owner_id: string
          text: string
        }
        Update: {
          card_id?: number
          created_at?: string
          id?: never
          meaning?: string
          occurrence?: number
          owner_id?: string
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "card_phrases_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_phrases_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      card_save_events: {
        Row: {
          card_id: number
          created_at: string
          id: number
        }
        ComputedFields: never
        Insert: {
          card_id: number
          created_at?: string
          id?: never
        }
        Update: {
          card_id?: number
          created_at?: string
          id?: never
        }
        Relationships: [
          {
            foreignKeyName: "card_save_events_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id"]
          },
        ]
      }
      cards: {
        Row: {
          created_at: string
          easy_streak: number
          end_seconds: number
          id: number
          interval_days: number
          last_rating: number | null
          last_reviewed_at: string | null
          memo: string
          next_review_at: string | null
          original: string
          owner_id: string
          save_count: number
          source_card_id: number | null
          start_seconds: number
          translation: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          easy_streak?: number
          end_seconds: number
          id?: never
          interval_days?: number
          last_rating?: number | null
          last_reviewed_at?: string | null
          memo?: string
          next_review_at?: string | null
          original: string
          owner_id: string
          save_count?: number
          source_card_id?: number | null
          start_seconds?: number
          translation?: string
          video_id: string
        }
        Update: {
          created_at?: string
          easy_streak?: number
          end_seconds?: number
          id?: never
          interval_days?: number
          last_rating?: number | null
          last_reviewed_at?: string | null
          memo?: string
          next_review_at?: string | null
          original?: string
          owner_id?: string
          save_count?: number
          source_card_id?: number | null
          start_seconds?: number
          translation?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cards_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cards_source_card_id_fkey"
            columns: ["source_card_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id"]
          },
        ]
      }
      deck_cards: {
        Row: {
          added_at: string
          card_id: number
          deck_id: number
          position: number
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          card_id: number
          deck_id: number
          position?: number
        }
        Update: {
          added_at?: string
          card_id?: number
          deck_id?: number
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "deck_cards_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deck_cards_deck_id_fkey"
            columns: ["deck_id"]
            isOneToOne: false
            referencedRelation: "decks"
            referencedColumns: ["id"]
          },
        ]
      }
      deck_save_events: {
        Row: {
          created_at: string
          deck_id: number
          id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deck_id: number
          id?: never
        }
        Update: {
          created_at?: string
          deck_id?: number
          id?: never
        }
        Relationships: [
          {
            foreignKeyName: "deck_save_events_deck_id_fkey"
            columns: ["deck_id"]
            isOneToOne: false
            referencedRelation: "decks"
            referencedColumns: ["id"]
          },
        ]
      }
      decks: {
        Row: {
          card_count: number
          category: string
          cover_url: string | null
          created_at: string
          description: string
          id: number
          is_public: boolean
          is_saved: boolean
          owner_id: string
          published_at: string | null
          save_count: number
          source_deck_id: number | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          card_count?: number
          category?: string
          cover_url?: string | null
          created_at?: string
          description?: string
          id?: never
          is_public?: boolean
          is_saved?: boolean
          owner_id: string
          published_at?: string | null
          save_count?: number
          source_deck_id?: number | null
          title: string
          updated_at?: string
        }
        Update: {
          card_count?: number
          category?: string
          cover_url?: string | null
          created_at?: string
          description?: string
          id?: never
          is_public?: boolean
          is_saved?: boolean
          owner_id?: string
          published_at?: string | null
          save_count?: number
          source_deck_id?: number | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "decks_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "decks_source_deck_id_fkey"
            columns: ["source_deck_id"]
            isOneToOne: false
            referencedRelation: "decks"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar: string
          best_streak_days: number
          created_at: string
          daily_limit: number
          days_easy: number
          days_hard: number
          days_mid: number
          email: string
          id: string
          is_active: boolean
          last_study_day: string | null
          name: string
          provider: string
          star_count: number
          streak_days: number
          updated_at: string
          user_type: string
        }
        ComputedFields: never
        Insert: {
          avatar?: string
          best_streak_days?: number
          created_at?: string
          daily_limit?: number
          days_easy?: number
          days_hard?: number
          days_mid?: number
          email?: string
          id?: string
          is_active?: boolean
          last_study_day?: string | null
          name?: string
          provider?: string
          star_count?: number
          streak_days?: number
          updated_at?: string
          user_type?: string
        }
        Update: {
          avatar?: string
          best_streak_days?: number
          created_at?: string
          daily_limit?: number
          days_easy?: number
          days_hard?: number
          days_mid?: number
          email?: string
          id?: string
          is_active?: boolean
          last_study_day?: string | null
          name?: string
          provider?: string
          star_count?: number
          streak_days?: number
          updated_at?: string
          user_type?: string
        }
        Relationships: []
      }
      review_logs: {
        Row: {
          card_id: number | null
          id: number
          owner_id: string
          rating: number
          reviewed_at: string
        }
        ComputedFields: never
        Insert: {
          card_id?: number | null
          id?: never
          owner_id: string
          rating: number
          reviewed_at?: string
        }
        Update: {
          card_id?: number | null
          id?: never
          owner_id?: string
          rating?: number
          reviewed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "review_logs_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "review_logs_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      translations: {
        Row: {
          created_at: string
          engine: string
          id: number
          source_text: string
          target_lang: string
          translated: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          engine?: string
          id?: never
          source_text: string
          target_lang?: string
          translated: string
        }
        Update: {
          created_at?: string
          engine?: string
          id?: never
          source_text?: string
          target_lang?: string
          translated?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      explore_scenes: {
        Args: {
          p_at: string
          p_category?: string
          p_k?: number
          p_limit?: number
          p_offset?: number
          p_seed: string
          p_viewer?: string
        }
        Returns: {
          card_id: number
          deck_id: number
          deck_title: string
          end_seconds: number
          original: string
          owner_avatar: string
          owner_name: string
          start_seconds: number
          video_id: string
        }[]
      }
      scenecard_create_card: {
        Args: {
          p_deck_id?: number
          p_end_seconds: number
          p_memo: string
          p_original: string
          p_owner_id: string
          p_phrases?: Json
          p_start_seconds: number
          p_translation: string
          p_video_id: string
        }
        Returns: {
          created_at: string
          easy_streak: number
          end_seconds: number
          id: number
          interval_days: number
          last_rating: number | null
          last_reviewed_at: string | null
          memo: string
          next_review_at: string | null
          original: string
          owner_id: string
          save_count: number
          source_card_id: number | null
          start_seconds: number
          translation: string
          video_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "cards"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      scenecard_deactivate_account: {
        Args: { p_user_id: string }
        Returns: undefined
      }
      scenecard_delete_account: {
        Args: { p_user_id: string }
        Returns: undefined
      }
      scenecard_review_card: {
        Args: {
          p_card_id: number
          p_easy_streak: number
          p_interval_days: number
          p_next_review_at: string
          p_owner_id: string
          p_rating: number
          p_reviewed_at: string
        }
        Returns: {
          created_at: string
          easy_streak: number
          end_seconds: number
          id: number
          interval_days: number
          last_rating: number | null
          last_reviewed_at: string | null
          memo: string
          next_review_at: string | null
          original: string
          owner_id: string
          save_count: number
          source_card_id: number | null
          start_seconds: number
          translation: string
          video_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "cards"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      scenecard_set_user_type: {
        Args: { p_user_id: string; p_user_type: string }
        Returns: {
          avatar: string
          best_streak_days: number
          created_at: string
          daily_limit: number
          days_easy: number
          days_hard: number
          days_mid: number
          email: string
          id: string
          is_active: boolean
          last_study_day: string | null
          name: string
          provider: string
          star_count: number
          streak_days: number
          updated_at: string
          user_type: string
        }[]
        SetofOptions: {
          from: "*"
          to: "profiles"
          isOneToOne: false
          isSetofReturn: true
        }
      }
    }
    Enums: {
      [_ in never]: never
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
