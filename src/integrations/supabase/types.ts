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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      activity_logs: {
        Row: {
          action: string
          created_at: string
          id: string
          mentor_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          id?: string
          mentor_id?: string | null
          user_id: string
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          mentor_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_logs_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "mentors"
            referencedColumns: ["id"]
          },
        ]
      }
      mentor_assignments: {
        Row: {
          done: boolean
          id: string
          mentor_id: string
          slot: number
          team_code: string
        }
        ComputedFields: never
        Insert: {
          done?: boolean
          id?: string
          mentor_id: string
          slot: number
          team_code: string
        }
        Update: {
          done?: boolean
          id?: string
          mentor_id?: string
          slot?: number
          team_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "mentor_assignments_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "mentors"
            referencedColumns: ["id"]
          },
        ]
      }
      mentoring_sessions: {
        Row: {
          duration_seconds: number | null
          ended_at: string | null
          id: string
          mentor_id: string
          mentor_name: string
          organizer_email: string
          organizer_id: string
          room_number: number
          started_at: string
        }
        ComputedFields: never
        Insert: {
          duration_seconds?: number | null
          ended_at?: string | null
          id?: string
          mentor_id: string
          mentor_name: string
          organizer_email: string
          organizer_id: string
          room_number: number
          started_at?: string
        }
        Update: {
          duration_seconds?: number | null
          ended_at?: string | null
          id?: string
          mentor_id?: string
          mentor_name?: string
          organizer_email?: string
          organizer_id?: string
          room_number?: number
          started_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mentoring_sessions_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "mentors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mentoring_sessions_room_number_fkey"
            columns: ["room_number"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["number"]
          },
        ]
      }
      mentors: {
        Row: {
          active: boolean
          attendance_status: string
          deleted_at: string | null
          expertise: string | null
          expertise_detail: string | null
          external_id: string | null
          id: string
          name: string
          room_number: number | null
          selected_participants: string[]
          status: Database["public"]["Enums"]["mentor_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          attendance_status?: string
          deleted_at?: string | null
          expertise?: string | null
          expertise_detail?: string | null
          external_id?: string | null
          id?: string
          name: string
          room_number?: number | null
          selected_participants?: string[]
          status?: Database["public"]["Enums"]["mentor_status"]
          updated_at?: string
        }
        Update: {
          active?: boolean
          attendance_status?: string
          deleted_at?: string | null
          expertise?: string | null
          expertise_detail?: string | null
          external_id?: string | null
          id?: string
          name?: string
          room_number?: number | null
          selected_participants?: string[]
          status?: Database["public"]["Enums"]["mentor_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mentors_room_number_fkey"
            columns: ["room_number"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["number"]
          },
        ]
      }
      participants: {
        Row: {
          active: boolean
          deleted_at: string | null
          external_id: string | null
          first_mentor_id: string | null
          floor: string
          id: string
          mentor_ids: string[]
          name: string
          room_key: string | null
          room_number: number | null
          status: Database["public"]["Enums"]["mentor_status"]
          team_number: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          deleted_at?: string | null
          external_id?: string | null
          first_mentor_id?: string | null
          floor?: string
          id?: string
          mentor_ids?: string[]
          name: string
          room_key?: string | null
          room_number?: number | null
          status?: Database["public"]["Enums"]["mentor_status"]
          team_number?: string | null
        }
        Update: {
          active?: boolean
          deleted_at?: string | null
          external_id?: string | null
          first_mentor_id?: string | null
          floor?: string
          id?: string
          mentor_ids?: string[]
          name?: string
          room_key?: string | null
          room_number?: number | null
          status?: Database["public"]["Enums"]["mentor_status"]
          team_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "participants_first_mentor_id_fkey"
            columns: ["first_mentor_id"]
            isOneToOne: false
            referencedRelation: "mentors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "participants_room_number_fkey"
            columns: ["room_number"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["number"]
          },
        ]
      }
      room_locations: {
        Row: {
          active: boolean
          floor: string
          key: string
          label: string
          room_number: number | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          floor: string
          key: string
          label: string
          room_number?: number | null
        }
        Update: {
          active?: boolean
          floor?: string
          key?: string
          label?: string
          room_number?: number | null
        }
        Relationships: []
      }
      rooms: {
        Row: {
          first_active: boolean
          ground_active: boolean
          map_x: number
          map_y: number
          number: number
        }
        ComputedFields: never
        Insert: {
          first_active?: boolean
          ground_active?: boolean
          map_x: number
          map_y: number
          number: number
        }
        Update: {
          first_active?: boolean
          ground_active?: boolean
          map_x?: number
          map_y?: number
          number?: number
        }
        Relationships: []
      }
      session_participants: {
        Row: {
          participant_id: string
          participant_name: string
          session_id: string
        }
        ComputedFields: never
        Insert: {
          participant_id: string
          participant_name: string
          session_id: string
        }
        Update: {
          participant_id?: string
          participant_name?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_participants_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_participants_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "mentoring_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      sign_in_attempts: {
        Row: {
          attempts: number
          key: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          attempts: number
          key: string
          window_start?: string
        }
        Update: {
          attempts?: number
          key?: string
          window_start?: string
        }
        Relationships: []
      }
      team_mentors: {
        Row: {
          done: boolean
          id: string
          mentor_id: string
          participant_id: string
          started: boolean
          started_at: string | null
        }
        ComputedFields: never
        Insert: {
          done?: boolean
          id?: string
          mentor_id: string
          participant_id: string
          started?: boolean
          started_at?: string | null
        }
        Update: {
          done?: boolean
          id?: string
          mentor_id?: string
          participant_id?: string
          started?: boolean
          started_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "team_mentors_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "mentors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_mentors_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "participants"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      dashboard_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      list_app_users: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }[]
      }
      return_sign_in_attempt: { Args: { _key: string }; Returns: undefined }
      server_clock: { Args: Record<PropertyKey, never>; Returns: string }
      set_user_role: {
        Args: { _role: Database["public"]["Enums"]["app_role"]; _user: string }
        Returns: undefined
      }
      take_sign_in_attempt: {
        Args: { _key: string; _limit: number; _window: string }
        Returns: boolean
      }
      update_mentoring: {
        Args: {
          _expected: string
          _mentor: string
          _participants: string[]
          _status: Database["public"]["Enums"]["mentor_status"]
        }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "organizer"
      mentor_status: "available" | "busy" | "completed"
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
      app_role: ["admin", "organizer"],
      mentor_status: ["available", "busy", "completed"],
    },
  },
} as const
